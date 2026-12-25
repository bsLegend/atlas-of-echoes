// One encounter of the Constellation Path: entering it, its objective, its experience and what a clear pays.
import { objectiveText } from './objective';
import { CAMPAIGN_LEVEL, CHARTS, CHART_COUNT, DIFFICULTY, LEAGUE_PLAN, RESIST_STEPS, STEP, STEPS, encounterLevel, targetLevel,
  type LeagueKey, type SkirmishId, type StarId } from '../../data/campaign';
import { CAMPAIGN_MAPS, type CampaignMapId } from '../../data/campaignMaps';
import { TILE_SIZE } from '../../data/constants';
import { rollPack } from '../../data/enemyArchetypes';
import { computeMapTotals } from '../../data/mapMods';
import { createMap } from '../../state/maps';
import { getXpForNextLevel } from '../../data/experience';
import { emit } from '../../events';
import { audio } from '../../render/audio';
import { Engine3D } from '../../render/engine3d';
import { makeItem } from '../../state/items';
import { saveGame } from '../../state/save';
import { runtime, state } from '../../state/store';
import type { CampaignRun, Enemy, SaveState } from '../../types';
import { showLootBanner, updateBarsHUD, updateHUD } from '../../ui/hud';
import { keyHints } from '../../ui/keyHints';
import { awardAscendancy } from '../ascendancy';
import { gainXp } from '../combat';
import type { Wants } from '../encounterSlots';
import { mulberry32 } from '../grid';
import { generateLayout } from '../layouts';
import { spawnLeagueMob } from '../leagues/shared';
import { clearPlace, layFloor, populateMap, readyPlayer } from '../mapGen';
import { isWalkable } from '../placement';
import { spawnFloater } from '../update';
import { ARRIVAL, GOAL_SPACE } from './layouts';
import { allowedCurrency, allowedRarity, atlasOpen, jewelsOpen, openLeagues, resistancePenalty } from './progress';
import { collectReward, payoutFor, unlockedBetween, type Payout } from './rewards';
import { advance, commit, entryError } from './route';
import { gatekeeperDone, openCrucible, tickGatekeeper } from './gatekeepers';

type Point = { x: number; y: number };
const { hypot, min, max, floor, cos, sin, PI } = Math;
/** Radius of the trial altar and the seconds it takes to light. */
export const ALTAR_RADIUS = 115;
const ALTAR_SECONDS = 1, TRIAL_WAVES = 3;
/** Steps from the reward chest at which it opens on its own, and at which [F] or a click opens it. */
const CHEST_TOUCH = 46, CHEST_REACH = 130;
/** Share of the campaign experience that monsters carry. The clear pays the rest. */
const KILL_SHARE = .85;
/** Share of the monsters that must fall for `cull`. */
const CULL_SHARE = .72;

/** What a clear changed, for the notice and the chart. */
export interface ClearReport {
  chart: number; step: number; star: StarId; payout: Payout; levels: [number, number]; penalty: [number, number];
  unlocked: ReturnType<typeof unlockedBetween>; trial: '' | 'trial1' | 'trial2'; finished: boolean;
}

const LEAGUE_PAIRS: LeagueKey[][] = [['breach', 'ritual'], ['outlaw', 'expedition'], ['legion'], ['abyss', 'afterlight'], ['abyss', 'overrealm']];
/** Leagues of an encounter. The same seed always brings the same ones. */
export function leaguesFor(hero: Pick<SaveState, 'level' | 'campaign'>, chart: number, step: number, seed: number): LeagueKey[] {
  const planned = LEAGUE_PLAN[chart + '-' + step];
  if (planned) return [...planned];
  const open = openLeagues(hero), rand = mulberry32(seed ^ 0x2545f491);
  if (!open.length) return [];
  const sets = LEAGUE_PAIRS.map(p => p.filter(l => open.includes(l))).filter(p => p.length), set = sets[floor(rand() * sets.length)];
  return chart >= 4 ? set : [set[floor(rand() * set.length)]];
}

/** Experience between two levels. */
const xpBetween = (from: number, to: number) => { let sum = 0; for (let l = from; l < to; l++) sum += getXpForNextLevel(l); return sum; };
const entryLevel = (chart: number, step: number) => step > 1 ? targetLevel(chart, step - 1) : chart ? targetLevel(chart - 1, STEPS) : 1;

/** Opens a star. Returns why it stays shut, or an empty string. */
export function enterStar(chart: number, id: StarId): string {
  if (runtime.mode === 'map' && !runtime.campaign?.cleared) return 'Return to your hideout first.';
  const c = state.campaign, error = entryError(c, chart, id);
  if (error) return error;
  // The chart also opens the next star straight from a cleared one.
  collectReward();
  commit(c, chart, id);
  // The choice is stored before the fight, so leaving or reloading never opens the siblings again.
  saveGame();
  if (id === 'I') openCrucible(chart);
  else openSkirmish(chart, id);
  readyPlayer();
  showZone();
  if (typeof Engine3D !== 'undefined' && Engine3D.active) Engine3D.rebuildLevel();
  updateHUD();
  updateBarsHUD();
  emit('campaign-entered', runtime.campaign);
  return '';
}

/** Monster values of a chart. The gentle early numbers come from here, not from a hidden map tier. */
export function campaignStats(chart: number) {
  const d = DIFFICULTY[chart], stats = computeMapTotals([], null) as Record<string, any>;
  return { ...stats, damageScale: d.damage, hp: Math.round((d.life - 1) * 100), iiq: 140, iir: 20 };
}

export function startRun(chart: number, star: StarId, map: string, goal: Point): CampaignRun {
  const step = STEP[star], objective = star === 'I' ? 'gatekeeper' : CHARTS[chart].stars[star as SkirmishId].objective;
  return runtime.campaign = { chart, step, star, map, objective, goal, done: 0, need: 1, altar: null, chest: null, received: null, target: null, trial: null, xp: 0, cleared: false, gatekeeper: null };
}

const weight = (e: Record<string, any>) => e.isBoss ? 22 : e.rarity === 'rare' ? 4.5 : e.rarity === 'magic' ? 2.2 : 1;
/** Shares the experience of the step among the monsters of the floor. */
export function shareExperience(run: CampaignRun) {
  const total = runtime.enemies.reduce((n, e) => n + weight(e), 0);
  run.xp = KILL_SHARE * xpBetween(entryLevel(run.chart, run.step), targetLevel(run.chart, run.step)) / max(1, total);
}
export const campaignXp = (e: Record<string, any>) => runtime.campaign.xp * weight(e);
/** Character experience stops here until the encounter is cleared. Gems keep learning. */
export const campaignCap = () => runtime.campaign ? targetLevel(runtime.campaign.chart, runtime.campaign.step) : Infinity;

function openSkirmish(chart: number, id: SkirmishId) {
  const { map, seed } = state.campaign.stars[id], biome = CAMPAIGN_MAPS[map as CampaignMapId], d = DIFFICULTY[chart], step = STEP[id];
  const { reward, objective } = CHARTS[chart].stars[id];
  clearPlace();
  Object.assign(runtime, { biome, mapTier: 1, monsterLevel: encounterLevel(chart, step), mapMods: [], mapCorrupted: false, mapVaalImplicit: null,
    mapRarity: 'normal', mapStats: campaignStats(chart), mapSeed: seed });
  const layout = generateLayout({ archetype: biome.layoutArchetype, seed, floorTiles: biome.floorTiles, paths: d.paths });
  layFloor(layout);
  const px = (v: number) => v * TILE_SIZE + 32, goal = { x: px(layout.bossRoom.cx), y: px(layout.bossRoom.cy) };
  const run = startRun(chart, id, map, goal);
  if (objective === 'trial') {
    run.altar = { ...goal, charge: 0, lit: false };
    run.need = TRIAL_WAVES;
  }
  const wants: Wants = { shrine: reward === 'shrines' ? 4 : d.shrines, strongbox: d.boxes, chest: 1 }, leagues = leaguesFor(state, chart, step, seed);
  for (const l of leagues) if (l !== 'delirium') wants[l] = 1;
  const keep = [{ x: goal.x / TILE_SIZE, y: goal.y / TILE_SIZE, r: GOAL_SPACE }];
  const start = layout.startRoom, far = hypot(goal.x - px(start.cx), goal.y - px(start.cy));
  // A wide goal room keeps its middle free for the target.
  populateMap(layout, { plan: { mobs: d.mobs, packs: d.packs, magic: d.magic, rares: d.rares, rareMods: chart < 3 ? 1 : chart < 5 ? 2 : 3, wants, delirium: leagues.includes('delirium'),
    keep: far > (ARRIVAL + GOAL_SPACE) * TILE_SIZE ? keep : [], goal } });
  if (objective === 'cull') run.need = Math.ceil(CULL_SHARE * runtime.enemies.length);
  if (objective === 'hunt' || objective === 'captain') run.target = spawnTarget(chart, objective === 'captain', goal, biome.mobs);
  runtime.totalMapMobs = runtime.enemies.length;
  shareExperience(run);
}

const CHAMPIONS: Record<string, string> = {
  forgotten_grove: 'Rootbound Hunter', shattered_sanctum: 'Silent Warden', emberfall_depths: 'Forge Tyrant', frostbound_ruins: 'Winter Marshal', astral_fracture: 'Void Shepherd'
};
/** A champion with a small guard. The captain is larger and strikes the ground around it. */
function spawnTarget(chart: number, captain: boolean, at: Point, pool: string[]) {
  const mob = spawnLeagueMob(at.x, at.y, captain ? 'juggernaut' : pool[0], 'rare', {
    customName: captain ? 'Starbound Captain' : CHAMPIONS[runtime.biome.id], campaignTarget: true, bodyScale: captain ? 1.5 : 1.25 }) as Enemy;
  mob.r = captain ? 30 : 25;
  mob.combatRange = max(mob.combatRange || 0, mob.r + 28);
  const life = captain ? 2.4 : 1.5 + .15 * chart;
  mob.maxHp = mob.hp = mob.hp * life;
  mob.maxEs = mob.es = mob.es * life;
  if (captain) mob.mods = [];
  const next = rollPack(pool);
  for (let i = 0; i < 4 + min(4, chart); i++) { const a = i * 1.1; spawnLeagueMob(at.x + 150 * cos(a), at.y + 150 * sin(a), next(), i ? 'normal' : 'magic'); }
  return mob;
}

/** A pack that appears around a point. */
function ambush(at: Point, count: number, elites: number, reach = 230) {
  const next = rollPack(runtime.biome.mobs), foes: Enemy[] = [];
  for (let i = 0; i < count; i++) {
    let spot = at;
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * 2 * PI, r = reach * (.7 + Math.random() * .5), p = { x: at.x + r * cos(a), y: at.y + r * sin(a) };
      if (isWalkable(p.x, p.y)) { spot = p; break; }
    }
    const foe = spawnLeagueMob(spot.x, spot.y, next(), i < elites ? (runtime.campaign.chart > 1 && !i ? 'rare' : 'magic') : 'normal', { hunter: true, wasAggroed: true }) as Enemy;
    foes.push(foe);
    runtime.effects.push({ type: 'nova', x: spot.x, y: spot.y, r: 60, life: .35, maxLife: .35, color: runtime.biome.accentColor });
  }
  return foes;
}

const away = () => runtime.inAbyssDepths || runtime.inOutlawVault || runtime.overrealm || runtime.mirage || runtime.bossRealm;

/** Every kill on the campaign floor. */
export function onCampaignKill(e: Record<string, any>) {
  const run = runtime.campaign;
  if (!run || run.cleared) return;
  if (run.objective === 'cull') run.done = min(run.need, run.done + 1);
  else if (run.target === e) run.done = 1;
}

export function tickCampaign(dt: number) {
  const run = runtime.campaign;
  if (!run) return;
  vetLoot();
  if (away()) return;
  if (run.gatekeeper) tickGatekeeper(dt);
  const p = runtime.player;
  if (run.cleared) {
    if (!run.chest && state.campaign.reward && runtime.portalPos) placeChest(run);
    if (run.chest && !run.chest.opened && hypot(run.chest.x - p.x, run.chest.y - p.y) < CHEST_TOUCH) openRewardChest();
    return showZone();
  }
  const { altar } = run;
  if (altar && !altar.lit) {
    const near = hypot(p.x - altar.x, p.y - altar.y) < ALTAR_RADIUS;
    altar.charge = max(0, min(1, altar.charge + (near ? dt / ALTAR_SECONDS : -dt / 6)));
    if (altar.charge === 1) {
      altar.lit = true;
      run.trial = { rest: 0, foes: [] };
      runtime.effects.push({ type: 'nova', x: altar.x, y: altar.y, r: 170, life: .5, maxLife: .5, color: '#fde68a' });
      showLootBanner('The trial begins', 'text-amber-200');
      audio.playSlam();
    }
  }
  if (run.trial) tickTrial(run, dt);
  if (run.target?.dead) run.done = 1;
  if (run.objective === 'captain') captainStrike(run, dt);
  // Monsters that ended up out of reach can never hold a cull open.
  if (run.objective === 'cull' && !runtime.enemies.some(e => !e.dead)) run.done = run.need;
  if (run.done >= run.need) clearRun();
  showZone();
}

function tickTrial(run: CampaignRun, dt: number) {
  const { trial } = run;
  if (trial.foes.some(e => !e.dead && runtime.enemies.includes(e))) return;
  if (trial.foes.length) { trial.foes = []; run.done++; trial.rest = 1.4; if (run.done < run.need) spawnFloater(run.goal.x, run.goal.y - 60, 'WAVE ' + (run.done + 1), '#fde68a', true); }
  if (run.done >= run.need || (trial.rest -= dt) > 0) return;
  trial.foes = ambush(run.goal, 7 + 2 * run.done, run.done + 1, 260);
}

/** The first mini-boss teaches telegraphs: one slow, clearly marked slam. */
function captainStrike(run: CampaignRun, dt: number) {
  const c = run.target;
  if (!c || c.dead || hypot(c.x - runtime.player.x, c.y - runtime.player.y) > 460) return;
  if ((c.strikeCd = (c.strikeCd ?? 2) - dt) > 0) return;
  c.strikeCd = 4.2;
  runtime.effects.push({ type: 'telegraph', x: runtime.player.x, y: runtime.player.y, r: 105, life: 1.3, maxLife: 1.3, dmg: c.dmg * 1.3, color: '#f59e0b', dmgType: 'phys', spell: false, attacker: c, source: 'Starbound Captain (Slam)' });
}

const vetted = new WeakSet<object>();
/** Leagues make their own drops. Anything the character has not unlocked yet becomes something that is open. */
function vetLoot() {
  if (atlasOpen(state)) return;
  for (const drop of runtime.groundLoot) {
    if (vetted.has(drop)) continue;
    vetted.add(drop);
    if (drop.kind === 'currency') {
      const id = allowedCurrency(state, drop.curId);
      if (id !== drop.curId) { drop.curId = id; delete drop.label; }
    } else if (drop.kind === 'item') {
      const { slot, rarity } = drop.item, open = allowedRarity(state, rarity);
      if (open !== rarity || slot === 'jewel' && !jewelsOpen(state)) drop.item = makeItem(slot === 'jewel' ? null : slot, open, runtime.monsterLevel);
    }
  }
}

/** Marks the star as cleared. The guaranteed reward is saved with it and waits in the chest beside the portal. */
export function clearRun() {
  const run = runtime.campaign;
  if (!run || run.cleared) return;
  run.cleared = true;
  run.done = run.need;
  const c = state.campaign, { chart, step, star } = run, key = chart + '-' + step, before = state.level, penalty = resistancePenalty(state);
  if (!advance(c, chart, star)) return;
  const trial = chart === 2 && step === 3 ? 'trial1' : chart === 4 && step === STEPS ? 'trial2' : '', finished = c.complete;
  let payout: Payout = { items: [], gems: [], orbs: {}, notes: [] };
  if (!c.claimed.includes(key)) {
    c.claimed = [...c.claimed, key];
    payout = payoutFor(chart, step, star === 'I' ? undefined : CHARTS[chart].stars[star as SkirmishId].reward);
    c.reward = payout;
    if (trial) awardAscendancy(trial);
    if (finished) state.maps.push(...Array.from({ length: 3 }, () => createMap(1)));
  }
  topUp(targetLevel(chart, step));
  const report: ClearReport = { chart, step, star, payout, levels: [before, state.level], penalty: [penalty, resistancePenalty(state)],
    unlocked: unlockedBetween(before, state.level), trial, finished };
  runtime.player.hp = runtime.player.maxHp;
  if (run.gatekeeper) gatekeeperDone();
  else openExit();
  runtime.mapCompleted = true;
  updateHUD();
  saveGame();
  showZone();
  emit('campaign-cleared', report);
}

/** Lifts the character to the level the step promises. */
function topUp(level: number) {
  const missing = xpBetween(state.level, level) - state.xp;
  if (state.level < level && missing > 0) gainXp(Math.ceil(missing), true);
}

/** The way home opens beside the player. */
function openExit() {
  const p = runtime.player;
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4, r = 95 + i * 6, at = { x: p.x + r * cos(a), y: p.y + r * sin(a) };
    if (isWalkable(at.x, at.y)) { runtime.portalPos = at; break; }
  }
  runtime.effects.push({ type: 'nova', x: runtime.portalPos.x, y: runtime.portalPos.y, r: 130, life: .7, maxLife: .7, color: '#93c5fd' });
}

/** The guaranteed reward stands beside the portal, never under the player. */
function placeChest(run: CampaignRun) {
  const p = runtime.player, gate = runtime.portalPos;
  let at = gate;
  for (let i = 0; i < 24; i++) {
    const a = i * PI / 4, r = 92 + 14 * floor(i / 8), spot = { x: gate.x + r * cos(a), y: gate.y + r * sin(a) };
    if (isWalkable(spot.x, spot.y) && hypot(spot.x - p.x, spot.y - p.y) > CHEST_TOUCH + 24) { at = spot; break; }
  }
  run.chest = { type: 'reward_chest', x: at.x, y: at.y, opened: false };
  runtime.props.push(run.chest);
  if (Engine3D?.active) Engine3D.addProp(run.chest);
  runtime.effects.push({ type: 'nova', ...at, r: 110, life: .7, maxLife: .7, color: '#fde68a' });
}

/** Opens the reward chest. With a point, only a click on the chest counts. */
export function openRewardChest(click?: Point) {
  const run = runtime.campaign, chest = run?.chest, p = runtime.player;
  if (!chest || chest.opened || !runtime.props.includes(chest) || hypot(chest.x - p.x, chest.y - p.y) > CHEST_REACH) return false;
  if (click && hypot(chest.x - click.x, chest.y - click.y) > 52) return false;
  chest.opened = true;
  run.received = collectReward();
  spawnFloater(chest.x, chest.y - 50, 'STAR REWARDS', '#fde68a', true);
  runtime.effects.push({ type: 'slam', x: chest.x, y: chest.y, r: 90, life: .35, maxLife: .35, color: '#f59e0b' });
  audio.playDrop(4);
  updateHUD();
  saveGame();
  return true;
}

/** What both maps point at: the target, the altar, the nearest pack when none is close, then the chest and the way out. */
export function campaignPings(): (Point & { color: string })[] {
  const run = runtime.campaign, p = runtime.player;
  if (!run || away()) return [];
  if (run.cleared) return run.chest && !run.chest.opened ? [{ ...point(run.chest), color: '#fde047' }] : runtime.portalPos ? [{ ...point(runtime.portalPos), color: '#38bdf8' }] : [];
  if (run.target) return [{ ...point(run.target), color: '#fde047' }];
  if (run.altar && !run.altar.lit) return [{ ...point(run.altar), color: '#fde047' }];
  let nearest: Point = null, low = Infinity;
  for (const e of runtime.enemies) if (!e.dead) { const d = hypot(e.x - p.x, e.y - p.y); if (d < low) { low = d; nearest = e; } }
  return nearest && low > 620 ? [{ ...point(nearest), color: '#fb7185' }] : [];
}
const point = ({ x, y }: Point): Point => ({ x, y });

let shown = '';
function showZone() {
  const run = runtime.campaign, text = keyHints(objectiveText(run)), key = run.chart + run.star + text;
  const sub = document.getElementById('zoneSub');
  if (key === shown && sub?.textContent === text) return;
  shown = key;
  document.getElementById('zoneTitle').textContent = `${runtime.biome.name} (Level ${runtime.monsterLevel})`;
  if (sub) sub.textContent = text;
  document.getElementById('minimapBox').classList.remove('in-hideout');
  document.getElementById('btnPortal').classList.remove('hidden');
  document.getElementById('activeMapModsPanel').classList.add('hidden');
}

/** Resistance lost once a step is cleared, for the warnings before it. */
export function penaltyAfter(chart: number, step: number) {
  if (chart === CHART_COUNT - 1 && step === STEPS) return 60;
  return RESIST_STEPS.find(s => min(CAMPAIGN_LEVEL, targetLevel(chart, step)) >= s.level).penalty;
}
