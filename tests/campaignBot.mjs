// Plays the Constellation Path without a browser, like a careful but ordinary player. Used by the pacing report
// (`node tests/perf/campaignPacing.mjs <class>`) and by campaign.test.mjs.
import { load, r, getPlayerStats } from './brandTotemFixture.mjs';

globalThis.matchMedia ??= () => ({ matches: false });
globalThis.localStorage ??= { data: {}, getItem(k) { return this.data[k] ?? null; }, setItem(k, v) { this.data[k] = v; }, removeItem(k) { delete this.data[k]; } };
const { update } = await load('engine/update');
const { rebuildSpatial } = await load('engine/spatial');
const { useFlask } = await load('ui/hud');
const { enterStar } = await load('engine/campaign/encounter');
const { walkingDistance } = await load('engine/campaign/layouts');
const { besideStrip } = await load('engine/campaign/gatekeepers');
const { openStars, allRoutes } = await load('engine/campaign/route');
const { enterHideout, generateEndgameMap } = await load('engine/mapGen');
const { BIOMES } = await load('data/biomes');
const { isWalkable } = await load('engine/placement');
const { passivePath } = await load('engine/treeRefund');
const { PASSIVE_NODES } = await load('data/passiveTree');
const { SKILLS } = await load('data/skills');
const { changeSupport, changeSocket } = await load('state/gems');
const { createCharacterInSlot, deleteSlot, loadSaveContainer } = await load('state/save');
const store = await load('state/store');
export { store, r, load, allRoutes, enterStar, enterHideout, getPlayerStats, loadSaveContainer };

document.getElementById('deliriumHud').querySelector = () => document.createElement('button');
const { hypot, floor, min, max, abs } = Math;
export function newHero(classId) {
  loadSaveContainer();
  deleteSlot(0);
  createCharacterInSlot(0, classId);
  enterHideout();
  return store.state;
}

/** Wears better gear, links supports and spends points, as a player would between two fights. */
export function upkeep() {
  const s = store.state;
  const value = it => {
    if (!it) return -1;
    const q = it.stats || {}, res = ['fireRes', 'coldRes', 'lightRes'].reduce((n, k) => n + (q[k] || 0) + (q.elemRes || 0), 0);
    const base = (it.armor || 0) + (it.evasion || 0) + (it.es || 0);
    return it.slot === 'weapon' ? (it.totalDps || 0) + ['spellDamage', 'castSpeed', 'attackSpeed', 'elemDmgPct', 'fireSpellPct', 'chaosSpellPct', 'coldSpellPct', 'physSpellPct', 'lightSpellPct', 'critMulti'].reduce((n, k) => n + (q[k] || 0), 0)
      : (q.hp || 0) * 2 + res * 2.5 + base * .15 + (it.ilvl || 0) * .5;
  };
  for (const it of [...s.inventory, ...s.stash]) {
    const slots = it.slot === 'ring1' ? ['ring1', 'ring2'] : [it.slot];
    if (it.slot === 'weapon' && it.weaponType.replace(s.equipped.offhand ? '' : '_2h', s.equipped.offhand ? '' : '_1h') !== s.equipped.weapon.weaponType.replace(s.equipped.offhand ? '' : '_2h', s.equipped.offhand ? '' : '_1h')) continue;
    if (it.slot === 'offhand' || it.slot === 'jewel') continue;
    if (it.slot === 'weapon' && s.equipped.offhand?.slot === 'weapon') slots.push('offhand');
    const slot = slots.sort((a, b) => value(s.equipped[a]) - value(s.equipped[b]))[0];
    if (value(it) > value(s.equipped[slot])) s.equipped[slot] = it;
  }
  s.inventory = []; s.stash = [];
  const main = s.hotbar[0];
  while (!changeSocket(main, false, true));
  for (const g of s.gemInventory.filter(g => g.kind === 'support')) for (let slot = 0; slot < 5; slot++)
    if (!s.equippedGems[main].supports[slot] && !changeSupport(main, slot, g.id)) break;
  const useful = PASSIVE_NODES.filter(n => n?.type === 'notable' && /damage|life|attack speed|cast speed|area|crit/i.test(JSON.stringify(n.stats || n)));
  for (let guard = 0; s.unspentPts > 0 && guard < 60; guard++) {
    const owned = new Set(s.allocatedNodes.map(Number)), paths = useful.filter(n => !owned.has(n.id)).map(n => passivePath(owned, n.id)).filter(p => p?.length).map(p => p.filter(id => !owned.has(id))).filter(p => p.length);
    if (!paths.length) break;
    const path = paths.reduce((a, b) => b.length < a.length ? b : a);
    for (const id of path) { if (!s.unspentPts) break; s.allocatedNodes.push(id); s.unspentPts--; }
  }
}

function danger(x, y, soon) {
  let bad = 0;
  for (const e of r.effects) if (e.type === 'telegraph' && e.maxLife - e.life > .3 && hypot(e.x - x, e.y - y) < e.r + 14) bad += 3;
  const f = r.campaign?.gatekeeper;
  if (!f) return bad;
  for (const s of f.strips) if (s.age > -s.warn + .3) {
    const angle = s.angle + (s.age > 0 ? s.spin * soon : 0), d = besideStrip({ ...s, angle }, { x, y });
    if (d < s.width / 2 + 16) bad += 3;
  }
  for (const q of f.pools) if (q.x && hypot(q.x - x, q.y - y) < q.r + 12) bad += 2;
  if (f.pull && hypot(f.pull.x - x, f.pull.y - y) < f.pull.r + 20) bad += 3;
  for (const w of f.waves) if (!w.passed) {
    const a = Math.atan2(y - w.y, x - w.x), off = min(...w.gaps.map(g => abs(Math.atan2(Math.sin(a - g), Math.cos(a - g)))));
    bad += off * 2;
  }
  return bad;
}

/** True when nothing solid stands between two points. */
function sees(a, b) {
  const n = Math.ceil(hypot(a.x - b.x, a.y - b.y) / 24);
  for (let i = 1; i < n; i++) if (!isWalkable(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false;
  return true;
}
/** The point a few tiles further along the shortest way. */
function waypoint(field, p) {
  const w = r.mapW;
  let i = floor(p.y / 64) * w + floor(p.x / 64);
  for (let k = 0; k < 2; k++) { const next = [i + 1, i - 1, i + w, i - w].filter(j => field[j] >= 0 && field[j] < field[i]); if (!next.length) break; i = next[0]; }
  return { x: (i % w + .5) * 64, y: (floor(i / w) + .5) * 64 };
}
const DIRS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** Fights the open encounter. Returns seconds, whether the hero died, and where the time went. */
export function play({ limit = 420, dt = 1 / 24 } = {}) {
  const s = store.state, c = s.controls, run = r.campaign ?? { cleared: false, seals: [], target: null, objective: 'cull' }, inCampaign = !!r.campaign, p = r.player, main = s.hotbar[0], skill = SKILLS[main];
  const reach = /bow/.test(s.equipped.weapon.weaponType) ? 280 : Math.min(230, skill.range || 120) * .8;
  let field = null, fieldAt = -1, t = 0, low = 1, deaths = false, speed = 240, tick = 0;
  let aim = { x: 0, y: 0 };
  // The pointer always rests on the nearest monster.
  for (const [k, at] of [['wx', 'x'], ['wy', 'y']]) Object.defineProperty(r.mouse, k, { configurable: true, get: () => aim[at], set() {} });
  while (t < limit) {
    if (r.mode !== 'map' || inCampaign && !r.campaign) { deaths = true; break; }
    if (run.cleared) break;
    let foe = null, near = 1e9;
    for (const e of r.enemies) if (!e.dead && !e.inStasis) { const d = hypot(e.x - p.x, e.y - p.y); if (d < near) { near = d; foe = e; } }
    const seal = run.seals.filter(q => !q.broken).sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0];
    const goal = seal && near > 330 ? seal : run.target && !run.target.dead && near > 380 ? run.target : foe && (near < 700 || run.objective === 'cull') ? foe : seal || run.target || foe;
    const wanted = goal === foe || goal === run.target ? reach : 30, inRing = seal && hypot(seal.x - p.x, seal.y - p.y) < 90;
    if (goal && t - fieldAt > .25) {
      fieldAt = t;
      field = walkingDistance(r.grid, r.mapW, floor(goal.y / 64) * r.mapW + floor(goal.x / 64));
    }
    const far = goal ? hypot(goal.x - p.x, goal.y - p.y) : 0;
    if (tick++ % 30 === 0) speed = getPlayerStats().speed;
    const clear = goal && far < 700 && sees(p, goal), to = !goal ? p : clear ? goal : waypoint(field, p), keep = clear && !(inRing || goal === seal) ? wanted : 0;
    const step = clear ? max(26, speed * .2) : max(8, speed * dt);
    let best = DIRS[0], score = 1e9;
    for (const d of DIRS) {
      const k = d[0] && d[1] ? Math.SQRT1_2 : 1, x = p.x + d[0] * k * step, y = p.y + d[1] * k * step;
      if (!isWalkable(x, y)) continue;
      const v = danger(x, y, .25) * 4 + (inRing ? hypot(seal.x - x, seal.y - y) / 60 : abs(hypot(to.x - x, to.y - y) - keep) / 64) + (d[0] || d[1] ? 0 : .05);
      if (v < score) { score = v; best = d; }
    }
    r.keys = { [c.left]: best[0] < 0, [c.right]: best[0] > 0, [c.up]: best[1] < 0, [c.down]: best[1] > 0 };
    if (foe) aim = { x: foe.x, y: foe.y };
    r.mouse.left = r.mouse.right = false;
    const fire = foe && near < reach + 90 && sees(p, foe), key = s.skillKeys[0];
    if (key === 'LMB') r.mouse.left = fire; else if (key === 'RMB') r.mouse.right = fire; else r.keys[key] = fire;
    if (p.hp < p.maxHp * .5) useFlask('hp');
    if (p.mp < (p.effectiveMaxMp || p.maxMp) * .25) useFlask('mp');
    rebuildSpatial();
    r.modalOpen = null;
    update(dt);
    t += dt;
    if (r.mode === 'map') low = min(low, p.hp / p.maxHp);
  }
  return { seconds: t, died: deaths, cleared: run.cleared, low, killer: deaths ? r.lastDeathSummary?.lastHit?.source : '' };
}

/** Walks one legal route through every chart. */
export function journey(classId, { route = () => 0, charts = 6, tries = 6, log } = {}) {
  newHero(classId);
  const rows = [];
  while (!store.state.campaign.complete && store.state.campaign.chart < charts) {
    upkeep();
    const cam = store.state.campaign, options = openStars(cam), id = options[route(options, cam) % options.length], chart = cam.chart;
    let deaths = 0, res;
    for (;;) {
      const error = enterStar(chart, id);
      if (error) throw Error(error);
      const info = { map: r.biome.name, mobs: r.enemies.length, objective: r.campaign.objective, mlvl: r.monsterLevel };
      res = { chart: chart + 1, id, ...info, ...play() };
      if (res.cleared) break;
      enterHideout();
      if (++deaths >= tries) return { rows, stuck: res };
    }
    if (!res.boss && res.objective === 'gatekeeper') for (let k = 0; k < 160; k++) update(1 / 30);
    enterHideout();
    rows.push({ ...res, deaths, level: store.state.level, hp: getPlayerStats().maxHp });
    log?.(rows.at(-1));
  }
  return { rows };
}

/** Plays part of the first T1 map with the character as the campaign left it. */
export function firstAtlasMap(seconds = 90) {
  upkeep();
  generateEndgameMap(BIOMES[0], 1, []);
  const count = () => r.enemies.filter(e => !e.dead).length, before = count();
  const res = play({ limit: seconds });
  return { ...res, slain: before - count(), of: before };
}
