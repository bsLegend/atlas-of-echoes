import { TETHER_REFILL_SECONDS, TETHER_SECONDS } from '../../data/deepEchoes';
import { TILE_SIZE } from '../../data/constants';
import { computeMonsterDamage, rollPack } from '../../data/enemyArchetypes';
import { EXPEDITION_CHEST_TIERS, EXPEDITION_DANGER_MODS, EXPEDITION_REWARD_MODS } from '../../data/leagues';
import { audio } from '../../render/audio';
import type { LeagueArt } from '../../render/leagueArt';
import { makeJewel } from '../../state/items';
import { runtime } from '../../state/store';
import type { Enemy, GeneratedLayout, RitualOffer } from '../../types';
import { setLeaguePill, showLootBanner, updateHUD } from '../../ui/hud';
import { openModal } from '../../ui/modals/modalManager';
import { populateMap } from '../mapGen';
import { isWalkable } from '../placement';
import { spawnExileSquad } from '../rogueExiles';
import { spawnFloater } from '../update';
import { dropAbyssChestHoard } from './abyss';
import { bankLoot, completeDeepEcho, eruptLoot, failDeepEcho, rewardScale, tickEruptions } from './deepEchoes';
import { burstFog, startUnbrokenFog, updateDelirium } from './delirium';
import { aggregateExpeditionMods, detonateExpeditionCharge } from './expedition';
import { rollExperimentalModId } from './outlaw';
import { rollRitualOfferings } from './ritual';
import { getLeagueBonuses, spawnLeagueMob } from './shared';

type Point = { x: number; y: number };
const { PI, cos, sin, hypot, min, max, random, round, floor } = Math;
const pick = <T>(pool: readonly T[]) => pool[floor(random() * pool.length)];
const distance = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);
const alive = (test: (e: Enemy) => unknown) => runtime.enemies.reduce((n, e) => n + Number(!e.dead && !!test(e)), 0);

/** Picks points that lie as far apart as possible, starting with the one furthest from `from`. */
function spread(points: Point[], count: number, from: Point) {
  const left = [...points], chosen: Point[] = [];
  while (left.length && chosen.length < count) {
    const gap = (p: Point) => min(...[from, ...chosen].map(q => distance(p, q)));
    left.sort((a, b) => gap(b) - gap(a));
    chosen.push(left.shift());
  }
  return chosen;
}

/** The nearest walkable spot between a wanted point and an anchor that is known to be open. */
function towards(anchor: Point, a: number, r: number): Point {
  for (; r > 0; r -= 16) {
    const x = anchor.x + r * cos(a), y = anchor.y + r * sin(a);
    if (isWalkable(x, y)) return { x, y };
  }
  return { x: anchor.x, y: anchor.y };
}

function spawnRing(at: Point, count: number, radius: number, types: string[], tags: Record<string, any>, rares = 1) {
  const next = rollPack(types);
  return Array.from({ length: count }, (_, i) => {
    const p = towards(at, i / count * 2 * PI + random() * .3, radius * (.55 + (i % 4) * .15));
    return spawnLeagueMob(p.x, p.y, next(), i < rares ? 'rare' : i < rares + count * .25 ? 'magic' : 'normal', tags);
  });
}

// ---- Setup ----

export function populateDeepEcho(layout: GeneratedLayout) {
  const { rooms, startRoom, bossRoom } = layout, run = runtime.deepEcho;
  const at = (room: { cx: number; cy: number }) => ({ x: room.cx * TILE_SIZE + 32, y: room.cy * TILE_SIZE + 32 });
  if (run.nodeId === 'unbroken_fog') {
    populateMap(layout);
    run.data.boss = runtime.enemies.find(e => e.isBoss);
    run.data.boss.hp = run.data.boss.maxHp *= 1.4;
    run.deliriumPhase = 0;
    startUnbrokenFog(run.data.boss, rewardScale(run));
    return;
  }
  runtime.mapBlessedPets = [];
  runtime.leagues = { breaches: [], abysses: [], rituals: [], legions: [], expeditions: [], afterlights: [], outlaws: [] };
  runtime.ritual = { tribute: 0, completed: 0, activeAltarId: null, offerings: [], rerolls: 0,
    freeRerolls: getLeagueBonuses().ritualFreeRerolls || 0, blessedPets: [] };
  const start = at(startRoom), anchors = rooms.filter(r => r !== startRoom).map(at);
  switch (run.nodeId) {
    case 'usurpers_wake': return populateUsurpers(start, anchors);
    case 'green_maw': return populateMaw(start, anchors);
    case 'mourning_engine': return populateEngine(rooms.map(at));
    case 'blood_convoy': return populateConvoy(start, anchors.filter(p => distance(p, at(bossRoom)) > 1 || anchors.length < 8));
  }
}

// ---- Node 1: The Usurpers' Wake ----

function populateUsurpers(start: Point, anchors: Point[]) {
  const run = runtime.deepEcho, { pack, extraRares } = run.totals;
  const squads = round(13 * (1 + pack / 100));
  const spots = spread(anchors.filter(p => distance(p, start) > 640), squads, start);
  let total = 0;
  for (let i = 0; i < squads; i++) {
    // Dense Deepechoes place more squads than there are anchors.
    const base = spots[i % spots.length], spot = i < spots.length ? base : towards(base, random() * 2 * PI, 360);
    total += spawnExileSquad(spot.x, spot.y, i + 1, 2 + i % 2, i < extraRares).length;
  }
  run.exilesTotal = total;
  run.exilesKilled = 0;
}

function onExileKilled(e: Enemy) {
  const run = runtime.deepEcho;
  run.exilesKilled++;
  for (const kin of runtime.enemies) {
    if (kin.dead || kin === e || kin.echoSquad !== e.echoSquad) continue;
    kin.hp = min(kin.maxHp, kin.hp + kin.maxHp * .25);
    if ((kin.frenzyLinks = (kin.frenzyLinks || 0) + 1) <= 2) {
      kin.speed *= 1.15;
      kin.atkSpeedMult = (kin.atkSpeedMult || 1) * 1.15;
      kin.dmg *= 1.1;
    }
    runtime.effects.push({ type: 'beam', x1: e.x, y1: e.y, x2: kin.x, y2: kin.y, life: .45, maxLife: .45, color: '#fb7185' });
    spawnFloater(kin.x, kin.y - 40, 'DEATH-LINK', '#fb7185', true);
  }
  if (random() < .2 * rewardScale(run)) {
    const item = makeJewel(runtime.monsterLevel, random() < .12 ? 'unique' : 'rare', random() < .4);
    runtime.groundLoot.push({ kind: 'item', item, x: e.x, y: e.y, tx: e.x + 40, ty: e.y - 30, t: 0 });
  }
  if (run.exilesKilled >= run.exilesTotal) completeDeepEcho(e);
}

// ---- Node 2: The Unbroken Fog ----

function updateFog(dt: number) {
  const run = runtime.deepEcho, boss: Enemy = run.data.boss;
  updateDelirium(dt);
  if (run.completed || boss.dead) return;
  while (run.deliriumPhase < 2 && boss.hp / boss.maxHp <= [.66, .33][run.deliriumPhase]) {
    run.deliriumPhase++;
    audio.playDeliriumTierUp();
    spawnFloater(boss.x, boss.y - 60, 'THE FOG ANSWERS', '#e9e4ff', true);
    // Rings with gaps: step between them or walk out.
    for (const [ring, count] of [[150, 7], [300, 11], [450, 15]]) for (let i = 0; i < count; i++) {
      const a = i / count * 2 * PI + ring;
      runtime.effects.push({ type: 'telegraph', x: boss.x + ring * cos(a), y: boss.y + ring * sin(a), r: 58,
        life: .9 + ring / 500, maxLife: .9 + ring / 500, dmg: boss.dmg * 1.3, dmgType: 'cold', color: '#ef4444', attacker: boss, source: 'Fog Shockwave' });
    }
    const p = towards(boss, random() * 2 * PI, 150);
    const echo = spawnLeagueMob(p.x, p.y, 'revenant', 'rare', {
      isDelirium: true, isLeagueBoss: true, mirrorEcho: true, biomeId: boss.biomeId, customName: 'Mirrored Echo of ' + boss.name, r: 34 });
    echo.hp = echo.maxHp = boss.maxHp * .18;
  }
}

function onFogBossKilled(boss: Enemy) {
  for (const e of runtime.enemies) if (e.mirrorEcho) e.dead = true;
  burstFog(boss);
  const scale = rewardScale();
  for (let i = 0; i < round(3 * scale); i++) {
    const item = makeJewel(runtime.monsterLevel, random() < .7 ? 'rare' : 'magic', true);
    runtime.groundLoot.push({ kind: 'item', item, x: boss.x, y: boss.y, tx: boss.x + 90 * cos(i), ty: boss.y + 90 * sin(i), t: 0 });
  }
  const orbs = ['chaos', 'exalted', 'alchemy', 'vaal', 'regal', 'scouring'];
  eruptLoot(boss, orbs.map(curId => ({ curId, amt: max(1, round((curId === 'exalted' || curId === 'vaal' ? 2 : 5) * scale)) })));
  completeDeepEcho(boss);
}

// ---- Node 3: The Green Maw ----

const MAW_SECONDS = 100, MAW_MOBS = 85;

function populateMaw(start: Point, anchors: Point[]) {
  const run = runtime.deepEcho, middle = { x: runtime.mapW * TILE_SIZE / 2, y: runtime.mapH * TILE_SIZE / 2 };
  let hand = middle;
  // An obstacle may cover the exact centre.
  for (let r = 0; r < 600 && !isWalkable(hand.x, hand.y); r += 24)
    for (let i = 0; i < 12 && !isWalkable(hand.x, hand.y); i++) hand = { x: middle.x + r * cos(i * PI / 6), y: middle.y + r * sin(i * PI / 6) };
  // Every second anchor from the centre outwards, so the wave keeps opening pits on all sides.
  const ring = (p: Point) => round(distance(p, middle) / 100), angle = (p: Point) => Math.atan2(p.y - middle.y, p.x - middle.x);
  const pits = [...anchors, start].sort((a, b) => ring(a) - ring(b) || angle(a) - angle(b)).filter((_, i) => i % 2 === 0).slice(0, 8);
  runtime.leagues.breaches.push({
    id: 1, x: hand.x, y: hand.y, state: 'closed', radius: 26, maxR: distance(pits[pits.length - 1], hand) + 420,
    timer: 15, maxTimer: 15, elapsed: 0, spawnCd: 0, kills: 0, bossSpawned: false, hands: [], blessedPets: [], dropMult: 1, emerald: true
  });
  runtime.leagues.abysses.push(...pits.map(({ x, y }, i) => ({
    id: i + 1, x, y, headX: x, headY: y, pts: [{ x, y }], pitIdx: 0, state: 'waiting', trail: [],
    soulsFed: 0, empoweredLevel: 0, pitWave: 0, trove: null, depthsPortal: null, allowAbyssDepths: false, blessedPets: [], dropMult: 1
  })));
  Object.assign(run, { breachHandOpened: false, breachExpansion: 0, abyssPitsTotal: pits.length, abyssPitsCleared: 0,
    breachBossesTotal: 2 + run.totals.extraEvents, breachBossesKilled: 0 });
  run.data.bossesSpawned = 0;
}

function openHand() {
  const run = runtime.deepEcho;
  if (run.breachHandOpened) return false;
  run.breachHandOpened = true;
  runtime.leagues.breaches[0].state = 'open';
  audio.playBreachOpen();
  showLootBanner('THE MAW OPENS · It will not close again', 'text-emerald-300');
  return true;
}

function spawnBreachBoss(at: Point) {
  const run = runtime.deepEcho, names = ['Esh, Verdant Breachlord', 'Uul-Netol, the Rooted', 'Tul, Pale Bloom', 'Xoph, Ember in the Moss'];
  const p = towards(at, random() * 2 * PI, 190);
  spawnLeagueMob(p.x, p.y, 'weaver', 'rare', { isBreach: true, breachId: 1, isLeagueBoss: true, echoBoss: true, customName: names[run.data.bossesSpawned % 4] });
  run.data.bossesSpawned++;
  spawnFloater(p.x, p.y - 44, 'BREACH BOSS', '#4ade80', true);
  audio.playBreachOpen();
}

function updateMaw(dt: number) {
  const run = runtime.deepEcho, p = runtime.player, hand = runtime.leagues.breaches[0], pits = runtime.leagues.abysses;
  if (!run.breachHandOpened) {
    if (distance(p, hand) < 95) openHand();
    return;
  }
  run.breachExpansion = min(1, run.breachExpansion + dt / MAW_SECONDS);
  // Fast at first, so the wave soon reaches the innermost pit.
  hand.radius = 26 + (hand.maxR - 26) * run.breachExpansion ** .75;

  let previous: Point = hand;
  for (const pit of pits) {
    const mine = (e: Enemy) => e.abyssId === pit.id;
    if (pit.state === 'waiting' && distance(pit, hand) <= hand.radius) {
      pit.state = 'fighting';
      const steps = Math.ceil(distance(previous, pit) / 22), from = previous;
      pit.trail = Array.from({ length: steps + 1 }, (_, i) => ({ x: from.x + (pit.x - from.x) * i / steps, y: from.y + (pit.y - from.y) * i / steps }));
      audio.playAbyssCrack();
      spawnRing(pit, round(16 * (1 + run.totals.pack / 100)), 150, ['stalker', 'juggernaut', 'bats', 'golem'], { isAbyss: true, abyssId: pit.id }, 2);
      pit.pitWave = 1;
      if (pits.every(o => o.state !== 'waiting')) while (run.data.bossesSpawned < run.breachBossesTotal) spawnBreachBoss(pit);
    } else if (pit.state === 'fighting') {
      const left = alive(mine);
      if (pit.pitWave === 1 && left <= 4) {
        pit.pitWave = 2;
        spawnRing(pit, round(12 * (1 + run.totals.pack / 100)), 150, ['stalker', 'weaver', 'juggernaut', 'golem'], { isAbyss: true, abyssId: pit.id }, 2);
      } else if (!left) {
        pit.state = 'done';
        run.abyssPitsCleared++;
        const scale = rewardScale(run);
        eruptLoot(pit, [{ curId: 'abyss_eye', amt: round(3 * scale) }, { curId: 'breach_splinter', amt: round(5 * scale) }]);
        if (run.abyssPitsCleared % 3 === 0) dropAbyssChestHoard(pit.x, pit.y, 'trove');
        spawnFloater(pit.x, pit.y - 40, 'PIT SEALED', '#4ade80', true);
        runtime.effects.push({ type: 'nova', x: pit.x, y: pit.y, r: 170, life: .5, maxLife: .5, color: '#4ade80' });
      }
    }
    previous = pit;
  }
  // The last boss always waits for the final pit.
  const due = min(run.breachBossesTotal - 1, Number(run.breachExpansion >= .5) + Math.max(0, floor((run.breachExpansion - .5) / .15)));
  if (run.data.bossesSpawned < due) spawnBreachBoss(p);

  if (run.completed) return;
  hand.spawnCd -= dt;
  if (hand.spawnCd <= 0) {
    hand.spawnCd = run.breachExpansion < 1 ? .4 : .8;
    if (alive(e => e.isBreach) < MAW_MOBS) {
      const next = rollPack(['weaver', 'stalker', 'cultist', 'bats']);
      for (let i = 0; i < 5; i++) {
        const a = random() * 2 * PI, r = 280 + random() * 330, x = p.x + r * cos(a), y = p.y + r * sin(a);
        if (distance({ x, y }, hand) < hand.radius && isWalkable(x, y))
          spawnLeagueMob(x, y, next(), random() < .08 ? 'rare' : random() < .3 ? 'magic' : 'normal', { isBreach: true, breachId: 1 });
      }
    }
  }
  if (run.abyssPitsCleared === run.abyssPitsTotal && run.breachBossesKilled >= run.breachBossesTotal) {
    dropAbyssChestHoard(p.x, p.y - 60, 'coffer');
    eruptLoot(p, [{ curId: 'breach_splinter', amt: round(20 * rewardScale(run)) }]);
    completeDeepEcho(p);
  }
}

// ---- Node 4: The Mourning Engine ----

// The train ignores monster action speed. No modifier may push it past the elastic cap.
const TRAIN_SPEED = 112, TRAIN_CAP = 122, TETHER_RADIUS = 430;

/** Rounds the corners of the rail. Every new point lies on the old, walkable line. */
function roundCorners(points: Point[]) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) for (const q of [points[i - 1], points[i + 1]]) {
    const d = distance(points[i], q), k = min(.4, 170 / d);
    out.push({ x: points[i].x + (q.x - points[i].x) * k, y: points[i].y + (q.y - points[i].y) * k });
  }
  return [...out, points[points.length - 1]];
}

function railPoint(rail: { pts: Point[]; at: number[] }, d: number) {
  let i = 0;
  while (i < rail.pts.length - 2 && rail.at[i + 1] < d) i++;
  const a = rail.pts[i], b = rail.pts[i + 1], t = min(1, max(0, (d - rail.at[i]) / (rail.at[i + 1] - rail.at[i])));
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, segment: i, angle: Math.atan2(b.y - a.y, b.x - a.x) };
}

function populateEngine(route: Point[]) {
  const run = runtime.deepEcho, pts = roundCorners(route), at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + distance(pts[i - 1], pts[i]));
  const rail = { pts, at }, length = at[at.length - 1], platform = railPoint(rail, 240);
  const count = min(12, 9 + run.totals.extraEvents + Number(run.totals.pack > 0));
  const sites = Array.from({ length: count }, (_, i) => {
    const d = 900 + (length - 1650) * i / (count - 1), p = railPoint(rail, d);
    return { d, ...towards(p, p.angle + (i % 2 ? PI / 2 : -PI / 2), 120), major: i % 3 === 2 };
  });
  const dangers = [...EXPEDITION_DANGER_MODS].sort(() => random() - .5), rewards = [...EXPEDITION_REWARD_MODS].sort(() => random() - .5);
  const tiers = ['normal', 'rare', 'rare', 'relic'];
  runtime.leagues.expeditions.push({
    // The site follows the train, which keeps the props around it inside the draw distance.
    id: 1, x: platform.x, y: platform.y, state: 'done', activeMods: [], blastIdx: 0, blastTimer: 0, kills: 0, blessedPets: [], dropMult: 1,
    remnants: [0, 1, 2].map(i => ({ id: i + 1, ...towards(platform, platform.angle + PI / 2 + i * 2 * PI / 3, 170), danger: dangers[i], reward: rewards[i], detonated: false })),
    explosives: sites.map(({ x, y }) => ({ x, y, r: 190, detonated: false })),
    runicMarkers: sites.flatMap((s, i) => [0, 1, 2].map(k => ({ id: i * 3 + k, ...towards(s, k * 2 * PI / 3 + i, 105), unearthed: false }))),
    chests: sites.map((s, i) => ({ id: i + 1, x: s.x, y: s.y, tier: tiers[min(3, floor(i / count * 4))], unearthed: false, opened: false, modsSnapshot: [] }))
  });
  runtime.leagues.afterlights.push({
    id: 1, x: platform.x, y: platform.y, curX: platform.x, curY: platform.y, pts, segIdx: platform.segment, segT: 0, progress: 0,
    coffinType: 'standard', state: 'dormant', timer: 2, maxTimer: 2, auraR: TETHER_RADIUS, inAura: true, activeEvents: [], reliquary: null,
    blessedPets: [], dropMult: 1, cargo: true
  });
  Object.assign(run, { trainStarted: false, trainProgress: 0, trainSpeed: 0, tetherGrace: 1, tetherMaxSec: TETHER_SECONDS, remnantsChosen: [] });
  Object.assign(run.data, { rail, length, sites, d: 240, next: 0, pause: 0, waveCd: 2 });
  // Sentries at the platform keep the remnant choice from being free.
  spawnRing(railPoint(rail, 760), 12, 150, runtime.biome.mobs, { isAfterlight: true, afterlightId: 1 }, 1);
}

function startTrain() {
  const run = runtime.deepEcho;
  if (run.trainStarted) return false;
  run.trainStarted = true;
  runtime.leagues.afterlights[0].state = 'escort';
  // Switches lock once the train rolls.
  for (const rm of runtime.leagues.expeditions[0].remnants) rm.detonated = true;
  audio.playAfterlightBell();
  showLootBanner('THE ENGINE DEPARTS · Stay inside the golden ring', 'text-amber-200');
  return true;
}

function chooseRemnant(rm) {
  const run = runtime.deepEcho;
  rm.detonated = true;
  runtime.leagues.expeditions[0].activeMods.push({ danger: rm.danger, reward: rm.reward });
  run.remnantsChosen.push(rm.reward.id + ':' + rm.danger.id);
  audio.playExpeditionFuse();
  spawnFloater(rm.x, rm.y - 34, `${rm.reward.short} • ${rm.danger.short}`, rm.danger.color, true);
  return true;
}

function excavate(index: number) {
  const run = runtime.deepEcho, ex = runtime.leagues.expeditions[0], scale = rewardScale(run);
  detonateExpeditionCharge(ex, index);
  const chest = ex.chests[index], meta = EXPEDITION_CHEST_TIERS[chest.tier];
  const mods = aggregateExpeditionMods(ex.activeMods), relic = chest.tier === 'relic';
  chest.opened = true;
  for (let i = round((meta.rolls + mods.chestCurRolls) * scale); i > 0; i--)
    bankLoot({ rarityBonus: relic ? 2.5 : 1.8, opts: { source: 'expedition', rarity: relic ? 'rare' : 'magic', tierBoost: (relic ? .55 : .2) + mods.uniqueBoost } });
  bankLoot({ curId: 'expedition_artifact', amt: round((meta.artMin + meta.artMax) / 2 * (1 + mods.artifactMult) * scale) });
  if (random() < .35 + mods.coinChance) bankLoot({ curId: 'expedition_coin', amt: max(1, round(scale)) });
  spawnFloater(chest.x, chest.y - 40, '+ CARGO', '#fbbf24', true);
}

function updateEngine(dt: number) {
  const run = runtime.deepEcho, { data } = run, p = runtime.player;
  if (!run.trainStarted || run.completed || run.objectiveFailed) return;
  const al = runtime.leagues.afterlights[0], ex = runtime.leagues.expeditions[0];
  al.timer = max(0, al.timer - dt);
  data.pause = max(0, data.pause - dt);
  run.trainSpeed = data.pause ? 0 : min(TRAIN_CAP, TRAIN_SPEED * min(1, .4 + data.d / 1200));
  data.d = min(data.length, data.d + run.trainSpeed * dt);
  const pos = railPoint(data.rail, data.d);
  run.trainProgress = al.progress = data.d / data.length;
  al.curX = al.x = ex.x = pos.x;
  al.curY = al.y = ex.y = pos.y;
  al.segIdx = pos.segment;

  const site = data.sites[data.next];
  if (site && data.d >= site.d) {
    excavate(data.next++);
    if (site.major) data.pause = 2.5;
  }
  al.inAura = distance(p, pos) <= al.auraR;
  run.tetherGrace = min(1, max(0, run.tetherGrace + (al.inAura ? dt / TETHER_REFILL_SECONDS : -dt / run.tetherMaxSec)));
  if (run.tetherGrace <= 0) {
    al.state = 'done';
    return failDeepEcho('THE TETHER SNAPS · All cargo is lost. Use the portal to leave.');
  }
  data.waveCd -= dt;
  if (data.waveCd <= 0) {
    data.waveCd = 5;
    // Pursuers rise from the rail behind the train.
    if (alive(e => e.isAfterlight || e.isExpedition) < 80)
      spawnRing(railPoint(data.rail, max(0, data.d - 360)), round(9 * (1 + run.totals.pack / 100)), 120, ['revenant', 'cultist', 'stalker', 'weaver'],
        { isAfterlight: true, afterlightId: 1 }, Number(random() < .5));
  }
  if (data.d >= data.length) {
    al.state = 'done';
    audio.playAfterlightBell();
    const scale = rewardScale(run);
    for (let i = 0; i < round(8 * scale); i++) bankLoot({ rarityBonus: 2.8, opts: { source: 'expedition', rarity: 'rare', tierBoost: .8 } });
    eruptLoot(pos, [{ curId: 'expedition_artifact', amt: round(20 * scale) }, { curId: 'expedition_coin', amt: round(3 * scale) }]);
    completeDeepEcho(pos);
  }
}

// ---- Node 5: The Blood Convoy ----

const CONVOY_RADIUS = 600, ARM_SECONDS = 1.75, SLIDE_SECONDS = .9;

function populateConvoy(start: Point, anchors: Point[]) {
  const run = runtime.deepEcho, rituals = spread(anchors.filter(p => distance(p, start) > 700), 4, start)
    .sort((a, b) => distance(a, start) - distance(b, start));
  rituals.forEach(({ x, y }, i) => {
    const id = i + 1, cars = [2, 3, 3, 4][i] + run.totals.extraEvents;
    runtime.leagues.rituals.push({ id, x, y, state: 'guarded', wave: 0, maxWaves: cars + 1, waveCd: 0, r: CONVOY_RADIUS, blessedPets: [], dropMult: 1 });
    spawnRing({ x, y }, 12, 170, runtime.biome.mobs, { ritualGuardId: id, customName: 'Bloodsworn Outrider' }, 1);
    // Cars stay out of sight until the ritual starts. The fourth ritual also brings three ghost cars.
    for (let c = 0; c < cars + (i === 3 ? 3 : 0); c++) runtime.leagues.outlaws.push({
      id: id * 100 + c, ritualId: id, echoCar: true, ghost: c >= cars, x, y, state: 'done', heading: 0, auraR: 64, inZone: true, progress: 0, chests: [], arm: 0, slide: 0 });
  });
  Object.assign(run, { ritualsTotal: rituals.length, ritualsCompleted: 0, activeRitualIdx: null, carsArmedThisRitual: 0, carsTotalThisRitual: 0, tributePool: 0, contrabandBonus: 0 });
  Object.assign(run.data, { armed: 0, fallen: [], tributeBefore: 0, market: 0 });
}

function startConvoyRitual(rt) {
  const run = runtime.deepEcho;
  if (rt.state !== 'ready' || runtime.ritual.activeAltarId) return false;
  rt.state = 'active';
  rt.wave = 1;
  runtime.ritual.activeAltarId = rt.id;
  const cars = runtime.leagues.outlaws.filter(c => c.ritualId === rt.id), turn = random() * 2 * PI;
  cars.forEach((car, i) => {
    const a = turn + i / cars.length * 2 * PI, stop = towards(rt, a, rt.r * (car.ghost ? .5 : .74));
    Object.assign(car, { state: 'escort', stop, from: { x: stop.x + 420 * cos(a + .5), y: stop.y + 420 * sin(a + .5) }, slide: SLIDE_SECONDS, label: car.ghost ? 'Ghost Car' : 'Armoured Car' });
    car.pts = [car.from, stop];
    Object.assign(car, car.from);
  });
  run.activeRitualIdx = rt.id - 1;
  run.carsArmedThisRitual = 0;
  run.carsTotalThisRitual = cars.filter(c => !c.ghost).length;
  run.data.tributeBefore = runtime.ritual.tribute;
  ambush(rt, rt, 16);
  if (rt.id === 4) raiseGhosts(rt, run.data.fallen.slice(-6));
  audio.playRitualBell();
  audio.playOutlawSiren();
  showLootBanner(`RITUAL ${rt.id} · Arm all ${run.carsTotalThisRitual} Outlaw cars`, 'text-rose-300');
  return true;
}

function ambush(rt, at: Point, count: number) {
  const run = runtime.deepEcho, mobs = spawnRing(at, round(count * (1 + run.totals.pack / 100)), 130, runtime.biome.mobs,
    { ritualWaveId: rt.id, isOutlaw: true, outlawRole: 'courier', customName: 'Outlaw Ambusher' }, 1);
  Object.assign(mobs[0], { outlawRole: 'enforcer', name: pick(['Bonecutter', 'Red Ledger', 'Slag', 'Widowmaker']) + ', Convoy Lieutenant' });
}

function raiseGhosts(at: Point, fallen: { type: string; name: string }[]) {
  fallen.forEach(({ type, name }, i) => {
    const p = towards(at, i / fallen.length * 2 * PI, 210);
    spawnLeagueMob(p.x, p.y, type, 'rare', { ritualWaveId: 4, echoGhost: true, customName: 'Ghost of ' + name });
  });
}

function armCar(car) {
  if (car.ghost || car.state !== 'dormant') return false;
  car.state = 'escort';
  car.arm = ARM_SECONDS;
  car.label = 'Arming';
  audio.playExpeditionFuse();
  return true;
}

function updateConvoy(dt: number) {
  const run = runtime.deepEcho, { data } = run, p = runtime.player;
  if (data.market > 0 && (data.market -= dt) <= 0) openModal('ritual');
  const rt = runtime.leagues.rituals.find(r => r.state === 'active');
  if (!rt) return;
  // The ring holds the player like every other ritual.
  const d = distance(p, rt), limit = rt.r - 16;
  if (d > limit) {
    p.x = rt.x + (p.x - rt.x) / d * limit;
    p.y = rt.y + (p.y - rt.y) / d * limit;
  }
  const scale = rewardScale(run);
  for (const car of runtime.leagues.outlaws) {
    if (car.ritualId !== rt.id) continue;
    if (car.slide > 0) {
      car.slide = max(0, car.slide - dt);
      const k = 1 - (car.slide / SLIDE_SECONDS) ** 2;
      car.x = car.from.x + (car.stop.x - car.from.x) * k;
      car.y = car.from.y + (car.stop.y - car.from.y) * k;
      if (!car.slide) {
        car.state = car.ghost ? 'finale' : 'dormant';
        if (car.ghost) raiseGhosts(car, [{ type: 'archer', name: 'the Driver' }]);
      }
    } else if (car.arm > 0) {
      car.arm = max(0, car.arm - dt);
      car.progress = 1 - car.arm / ARM_SECONDS;
      if (car.arm) continue;
      car.state = 'finale';
      car.label = 'Armed';
      run.carsArmedThisRitual++;
      data.armed++;
      rt.wave++;
      run.contrabandBonus += .12 * scale;
      runtime.ritual.tribute += round(90 * scale);
      runtime.effects.push({ type: 'nova', x: car.x, y: car.y, r: 130, life: .4, maxLife: .4, color: '#fbbf24' });
      audio.playOutlawSiren();
      ambush(rt, towards(car, Math.atan2(rt.y - car.y, rt.x - car.x), 110), 13);
      updateHUD();
    }
  }
  if (run.carsArmedThisRitual < run.carsTotalThisRitual || alive(e => e.ritualWaveId === rt.id)) return;
  rt.state = 'done';
  runtime.ritual.activeAltarId = null;
  runtime.ritual.completed++;
  run.ritualsCompleted++;
  run.activeRitualIdx = null;
  runtime.ritual.tribute += round((runtime.ritual.tribute - data.tributeBefore) * (run.contrabandBonus + scale - 1));
  run.tributePool = runtime.ritual.tribute;
  for (const car of runtime.leagues.outlaws) if (car.ritualId === rt.id) car.state = 'done';
  if (run.ritualsCompleted === run.ritualsTotal) {
    runtime.ritual.freeRerolls += data.armed;
    data.market = 2;
    completeDeepEcho(rt);
  } else {
    showLootBanner(`RITUAL ${run.ritualsCompleted} / ${run.ritualsTotal} COMPLETE`, 'text-rose-300');
  }
  rollRitualOfferings();
  updateHUD();
}

/** Outlaw goods that join the ritual favors, better with every armed car. */
export function contrabandOffers(): RitualOffer[] {
  const run = runtime.deepEcho;
  if (run?.nodeId !== 'blood_convoy') return [];
  const k = 1 + run.contrabandBonus;
  return [
    { kind: 'currency', curId: 'tower_coin', amt: round(8 * k), cost: 260 },
    { kind: 'currency', curId: 'tower_token', amt: round(5 * k), cost: 320 },
    { kind: 'currency', curId: 'base_mod', amt: round(2 * k), cost: 380 },
    { kind: 'currency', curId: rollExperimentalModId(), amt: 1, cost: 700 }
  ];
}

// ---- Shared hooks ----

export function updateDeepEcho(dt: number) {
  const run = runtime.deepEcho;
  switch (run.nodeId) {
    case 'unbroken_fog': updateFog(dt); break;
    case 'green_maw': updateMaw(dt); break;
    case 'mourning_engine': updateEngine(dt); break;
    case 'blood_convoy': updateConvoy(dt); break;
  }
  tickEruptions();
  const [art, message] = deepEchoStatus();
  setLeaguePill(message, art);
}

export function deepEchoStatus(): [LeagueArt | null, string] {
  const run = runtime.deepEcho;
  if (run.objectiveFailed) return [null, 'Objective failed · [T] Return to the Sanctuary'];
  if (run.completed) return [null, 'Echo answered · [T] Return to the Sanctuary'];
  switch (run.nodeId) {
    case 'usurpers_wake': return [null, `Exiles Remaining: ${run.exilesTotal - run.exilesKilled} / ${run.exilesTotal}`];
    case 'unbroken_fog': return ['delirium', `Kill ${run.data.boss.name} • Phase ${run.deliriumPhase + 1} / 3`];
    case 'green_maw': return ['breach', run.breachHandOpened
      ? `Pits: ${run.abyssPitsCleared} / ${run.abyssPitsTotal} | Bosses: ${run.breachBossesKilled} / ${run.breachBossesTotal}`
      : 'Reach the giant hand at the centre · [F] Open'];
    case 'mourning_engine': return ['afterlight', run.trainStarted
      ? `Depot: ${floor(run.trainProgress * 100)}% • Tether: ${Math.ceil(run.tetherGrace * 100)}% • Cargo: ${run.cargoLootBuffer.length}`
      : `Track Remnants: ${run.remnantsChosen.length} / 3 [F] • Pull the lever at the train [F]`];
    case 'blood_convoy': return ['ritual', run.activeRitualIdx === null ? `Ritual ${run.ritualsCompleted} / ${run.ritualsTotal} • Find the next altar`
      : `Ritual ${run.activeRitualIdx + 1} / ${run.ritualsTotal} • Cars Armed: ${run.carsArmedThisRitual} / ${run.carsTotalThisRitual}`];
  }
}

/** Handles [F] at the player, or a click at `point`. */
export function interactDeepEcho(point?: Point) {
  const run = runtime.deepEcho, p = runtime.player;
  if (!run) return false;
  const near = (o: Point) => distance(o, p) < (point ? 150 : 130) && (!point || distance(o, point) < 60);
  switch (run.nodeId) {
    case 'green_maw': return near(runtime.leagues.breaches[0]) && openHand();
    case 'mourning_engine': {
      if (run.trainStarted) return false;
      const rm = runtime.leagues.expeditions[0].remnants.filter(o => !o.detonated && near(o)).sort((a, b) => distance(a, p) - distance(b, p))[0];
      const train = runtime.leagues.afterlights[0];
      if (rm && (point || distance(rm, p) < distance(train, p))) return chooseRemnant(rm);
      return near(train) && startTrain();
    }
    case 'blood_convoy': {
      const car = runtime.leagues.outlaws.filter(c => c.state === 'dormant' && near(c)).sort((a, b) => distance(a, p) - distance(b, p))[0];
      if (car) return armCar(car);
      const rt = runtime.leagues.rituals.find(r => near(r) && r.state !== 'guarded' && r.state !== 'active');
      if (rt?.state === 'done') { openModal('ritual'); return true; }
      return !!rt && startConvoyRitual(rt);
    }
  }
  return false;
}

export function onDeepEchoEnemyKilled(e: Enemy) {
  const run = runtime.deepEcho;
  if (!run || run.objectiveFailed) return;
  if (e.isBoss && run.nodeId === 'unbroken_fog' && !run.completed) onFogBossKilled(e);
  if (e.echoSquad) onExileKilled(e);
  if (e.echoBoss) {
    run.breachBossesKilled++;
    eruptLoot(e, [{ curId: 'breach_splinter', amt: round(8 * rewardScale(run)) }]);
  }
  if (run.nodeId === 'blood_convoy' && e.ritualWaveId && e.ritualWaveId < 4 && e.outlawRole === 'enforcer')
    run.data.fallen.push({ type: e.type, name: e.name });
  if (run.totals.volatileOrbs && !run.completed && random() < .3 && runtime.effects.filter(f => f.echoOrb).length < 14) {
    runtime.effects.push({ type: 'telegraph', echoOrb: true, x: e.x, y: e.y, r: 74, life: 1.3, maxLife: 1.3, dmgType: 'chaos', color: '#a78bfa',
      dmg: computeMonsterDamage({ tier: 17, rarity: 'magic', mapStats: runtime.mapStats }), attacker: e, source: 'Volatile Echo Orb' });
  }
}

/** Objectives that both maps point at, even when they lie beyond the edge. */
export function deepEchoPings(): (Point & { color: string })[] {
  const run = runtime.deepEcho;
  if (!run || run.completed || run.objectiveFailed) return [];
  const live = (test: (e: Enemy) => unknown, color: string) => runtime.enemies.filter(e => !e.dead && test(e)).map(({ x, y }) => ({ x, y, color }));
  switch (run.nodeId) {
    case 'usurpers_wake': return run.exilesTotal - run.exilesKilled <= 5 ? live(e => e.echoSquad, '#fb7185') : [];
    case 'unbroken_fog': return live(e => e.isBoss, '#e9e4ff');
    case 'green_maw': return run.breachHandOpened
      ? [...runtime.leagues.abysses.filter(a => a.state === 'fighting').map(a => ({ x: a.headX, y: a.headY, color: '#4ade80' })), ...live(e => e.echoBoss, '#e879f9')]
      : [{ x: runtime.leagues.breaches[0].x, y: runtime.leagues.breaches[0].y, color: '#4ade80' }];
    case 'mourning_engine': return [{ x: runtime.leagues.afterlights[0].curX, y: runtime.leagues.afterlights[0].curY, color: '#fbbf24' }];
    case 'blood_convoy': return runtime.leagues.rituals.filter(r => r.state === 'guarded' || r.state === 'ready').map(({ x, y }) => ({ x, y, color: '#fb7185' }));
  }
}
