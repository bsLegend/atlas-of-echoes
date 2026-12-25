// The Gatekeeper fights. All six share one arena and one set of moves. The data decides who uses which.
import { CHART_COUNT, encounterLevel, STEPS } from '../../data/campaign';
import { CRUCIBLE } from '../../data/campaignMaps';
import { CRUCIBLE_RADIUS, GATEKEEPERS, type GatekeeperDef, type MoveId } from '../../data/gatekeepers';
import { computeMonsterDamage, createEnemyAiFields, rollPack } from '../../data/enemyArchetypes';
import { emit } from '../../events';
import { audio } from '../../render/audio';
import { getPlayerStats } from '../../state/stats';
import { runtime, state } from '../../state/store';
import type { Enemy } from '../../types';
import { showLootBanner } from '../../ui/hud';
import { damagePlayer, fireEnemyProjectile } from '../combat';
import { generateLayout } from '../layouts';
import { spawnLeagueMob } from '../leagues/shared';
import { clearPlace, computeMapBossHp, computeMobBaseHp, layFloor } from '../mapGen';
import { addEnemy, carveArena, isWalkable } from '../placement';
import { spawnFloater } from '../update';
import { campaignStats, shareExperience, startRun } from './encounter';

type Point = { x: number; y: number };
const { hypot, cos, sin, PI, min, max, random, atan2, abs } = Math, TAU = 2 * PI;

/** A strip on the floor. It warns while `age` is below zero, then burns for `live` seconds. A spinning one turns meanwhile. */
export interface Strip { x: number; y: number; angle: number; length: number; width: number; warn: number; age: number; live: number; spin: number; mult: number; source: string }
/** A ring that grows from its centre and leaves gaps. */
export interface Wave { x: number; y: number; r: number; warn: number; age: number; gaps: number[]; passed: boolean }
export interface Pool { x: number; y: number; r: number; age: number; life: number }
export interface GatekeeperFight {
  def: GatekeeperDef; chart: number; boss: Enemy; arena: Point & { r: number };
  /** Seconds left of the introduction, in which nothing can be hurt. */
  intro: number;
  phase: number; next: number; rest: number; cast: number; basic: number; hitCd: number;
  strips: Strip[]; waves: Wave[]; pools: Pool[];
  pull: (Point & { r: number; left: number; total: number }) | null;
  dash: { dx: number; dy: number; left: number; speed: number } | null;
  /** Seconds since the kill, or -1 while the fight lasts. */
  victory: number;
}

export const INTRO = 3, WAVE_SPEED = 290, GAP = .4, WAVE_WARN = 1;
/** The victory of the last Gatekeeper: each monument lights in turn, then the gate opens. */
export const MONUMENT_SECONDS = .55, GATE_AT = MONUMENT_SECONDS * CHART_COUNT + .6;
const HIT_SECONDS = .55;

export function openCrucible(chart: number) {
  const def = GATEKEEPERS[chart];
  clearPlace();
  Object.assign(runtime, { biome: { ...CRUCIBLE, boss: def.name, accent: def.color, accentColor: def.color }, mapTier: 1, monsterLevel: encounterLevel(chart, STEPS), mapMods: [],
    mapCorrupted: false, mapVaalImplicit: null, mapRarity: 'normal', mapStats: campaignStats(chart), mapSeed: state.campaign.stars.I.seed });
  layFloor(generateLayout({ archetype: 'crucible', seed: 1 }));
  const arena = carveArena(CRUCIBLE_RADIUS);
  runtime.explored.fill(1);
  Object.assign(runtime.player, { x: arena.x, y: arena.y + arena.r - 190 });
  runtime.portalPos = { x: arena.x, y: arena.y + arena.r - 95 };
  runtime.leagues = { breaches: [], abysses: [], rituals: [], legions: [], expeditions: [], afterlights: [], outlaws: [] };
  runtime.ritual = { tribute: 0, completed: 0, activeAltarId: null, offerings: [], rerolls: 0, freeRerolls: 0 };
  const run = startRun(chart, 'I', 'crucible', { x: arena.x, y: arena.y - 90 });
  const { hp, es } = computeMapBossHp(computeMobBaseHp(runtime.monsterLevel), 1);
  const boss: Enemy = {
    id: 99990, type: 'boss', biomeId: def.id, name: def.name + ', ' + def.title, rarity: 'boss', isBoss: true, sealed: true, x: arena.x, y: arena.y - 90, r: def.r, bodyScale: def.scale,
    hp: hp * def.life, maxHp: hp * def.life, es: es * def.life, maxEs: es * def.life,
    dmg: computeMonsterDamage({ tier: 1, rarity: 'boss', archetype: 'boss', mapStats: runtime.mapStats }), speed: def.speed,
    mods: [], burn: 0, chill: 0, shock: 0, poison: 0, bleed: 0, hitFlash: 0, ...createEnemyAiFields('boss', true),
    // Its attacks all come from this file.
    atkCd: Infinity, specialCd: Infinity, combatRange: def.r + 95, aggroRange: 3000, canLunge: false, canStrafe: false
  };
  addEnemy(boss);
  run.target = boss;
  run.gatekeeper = { def, chart, boss, arena, intro: INTRO, phase: 0, next: 0, rest: 1.2, cast: 0, basic: 1.6, hitCd: 0, strips: [], waves: [], pools: [], pull: null, dash: null, victory: -1 };
  runtime.totalMapMobs = 1;
  shareExperience(run);
  emit('gatekeeper-intro', def);
  audio.playPinnacleRoar();
}

const fight = () => runtime.campaign?.gatekeeper;
const distance = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);
const turn = (a: number, b: number) => atan2(sin(a - b), cos(a - b));
const aim = (from: Point, to: Point = runtime.player) => atan2(to.y - from.y, to.x - from.x);

function hurt(f: GatekeeperFight, mult: number, source: string, spell = true) {
  damagePlayer(f.boss.dmg * mult, false, { spell, dmgType: f.def.dmgType, attacker: f.boss, source: f.def.name + ' (' + source + ')' });
}
function circle(f: GatekeeperFight, at: Point, r: number, delay: number, mult: number, source: string) {
  runtime.effects.push({ type: 'telegraph', x: at.x, y: at.y, r, life: delay, maxLife: delay, dmg: f.boss.dmg * mult, color: f.def.color, dmgType: f.def.dmgType, spell: true, attacker: f.boss, source: f.def.name + ' (' + source + ')' });
}
function strip(f: GatekeeperFight, from: Point, angle: number, warn: number, source: string, more: Partial<Strip> = {}) {
  f.strips.push({ x: from.x, y: from.y, angle, length: 2 * f.arena.r, width: 92, warn, age: -warn, live: .22, spin: 0, mult: 1, source, ...more });
}

/** Starts a move and returns how long the Gatekeeper stands still for it. Later charts shorten the warnings. */
const moves: Record<MoveId, (f: GatekeeperFight, pace: number) => number> = {
  slam(f, pace) {
    circle(f, runtime.player, 135, 1.25 * pace, 1.25, 'Star Slam');
    return .7;
  },
  // Fires that follow the player's steps.
  chain(f, pace) {
    const count = 4 + min(2, f.phase);
    for (let i = 0; i < count; i++) f.pools.push({ x: 0, y: 0, r: 92, age: -(.55 + i * .42) - pace * .2, life: -1 });
    return .5;
  },
  dash(f, pace) {
    const warn = 1 * pace, a = aim(f.boss), d = min(620, distance(f.boss, runtime.player) + 150);
    strip(f, f.boss, a, warn, 'Falling Star', { length: d + f.boss.r, width: 2 * f.boss.r + 26, mult: 1.2 });
    f.dash = { dx: cos(a), dy: sin(a), left: warn + .24, speed: d / .24 };
    return warn + .45;
  },
  fan(f, pace) {
    const { boss, def, chart } = f, a = aim(boss), n = 7 + 2 * min(3, chart), gap = floorOdd(random() * n);
    for (let volley = 0; volley < 2; volley++) for (let i = 0; i < n; i++) {
      if (i === gap) continue;
      fireEnemyProjectile(boss.x, boss.y, a + (i - (n - 1) / 2 + volley * .5) * .2, (235 - volley * 55) / pace, boss.dmg * .6,
        { dmgType: def.dmgType, spell: true, life: 4.5, color: def.color, r: 9, attacker: boss, source: def.name + ' (Starfall Fan)', volleyId: ++runtime._volleySeq });
    }
    return .5;
  },
  // Lines through the whole arena, crossing where the player stands.
  cross(f, pace) {
    const base = random() * PI, p = { ...runtime.player }, count = f.chart > 3 || f.phase ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const a = base + i * PI / count;
      strip(f, { x: p.x - cos(a) * f.arena.r, y: p.y - sin(a) * f.arena.r }, a, (1.15 + i * .12) * pace, 'Crossing Lines', { width: 84 });
    }
    return .6;
  },
  // Three wide strips in front of the Gatekeeper. His sides are safe.
  cleave(f, pace) {
    const a = aim(f.boss);
    for (const o of [-.42, 0, .42]) strip(f, f.boss, a + o, .95 * pace, 'Sundering Cleave', { length: 430, width: 165, mult: 1.5 });
    return 1.15 * pace;
  },
  wave(f) {
    const count = f.phase ? 2 : 1, a = aim(f.boss);
    for (let i = 0; i < count; i++) {
      const g = a + (random() < .5 ? 1 : -1) * (.5 + random() * .7);
      f.waves.push({ x: f.boss.x, y: f.boss.y, r: 0, warn: WAVE_WARN + i * 1.15, age: 0, gaps: [g, g + TAU / 3, g + 2 * TAU / 3], passed: false });
    }
    return WAVE_WARN;
  },
  pull(f) {
    const p = runtime.player, a = random() * TAU, d = min(210, f.arena.r - 260);
    let at = { x: p.x + d * cos(a), y: p.y + d * sin(a) };
    if (distance(at, f.arena) > f.arena.r - 260) at = { x: f.arena.x + (p.x - f.arena.x) * .4, y: f.arena.y + (p.y - f.arena.y) * .4 };
    f.pull = { ...at, r: 235, left: 2.7, total: 2.7 };
    spawnFloater(at.x, at.y - 60, 'A STAR COLLAPSES', f.def.glow, true);
    return .8;
  },
  pools(f, pace) {
    const p = runtime.player;
    for (let i = 0; i < 4; i++) {
      const a = random() * TAU, r = i ? 120 + random() * 210 : 0;
      f.pools.push({ x: p.x + r * cos(a), y: p.y + r * sin(a), r: 84, age: -1.1 * pace, life: 7 });
    }
    return .5;
  },
  beam(f, pace) {
    const away = aim(f.boss) + PI / 2, dir = random() < .5 ? 1 : -1, arms = f.phase > 1 ? 3 : 2;
    for (let i = 0; i < arms; i++) strip(f, f.boss, away + i * TAU / arms, 1.4 * pace, 'Turning Light', { width: 62, live: 4.6, spin: dir * .5, mult: .8 });
    return 1.4 * pace + 4.6;
  },
  // Draws a constellation: star after star, line after line, then every line strikes in that order.
  pattern(f, pace) {
    const { arena } = f, p = runtime.player, base = random() * TAU, stars: Point[] = [];
    for (let i = 0; i < 6 + f.phase; i++) {
      const a = base + i * 2.4, r = i ? arena.r * (.35 + .55 * random()) : min(arena.r * .8, distance(p, arena));
      stars.push(i ? { x: arena.x + r * cos(a), y: arena.y + r * sin(a) } : { x: p.x, y: p.y });
    }
    for (let i = 1; i < stars.length; i++) strip(f, stars[i - 1], aim(stars[i - 1], stars[i]), (1.3 + i * .16) * pace, 'Constellation', { length: distance(stars[i - 1], stars[i]), width: 78, mult: 1.1 });
    return .9;
  },
  adds(f) {
    const next = rollPack(['bats', 'cultist', 'stalker']), alive = runtime.enemies.filter(e => !e.dead && !e.isBoss).length;
    for (let i = alive; i < 5 + f.phase; i++) {
      const a = i * TAU / 6 + random(), at = { x: f.boss.x + 190 * cos(a), y: f.boss.y + 190 * sin(a) };
      if (!isWalkable(at.x, at.y)) continue;
      const mob = spawnLeagueMob(at.x, at.y, next(), 'normal', { hunter: true, customName: 'Summoned Star', gateSpawn: true });
      Object.assign(mob, { hp: mob.hp * .5, maxHp: mob.maxHp * .5 });
      runtime.effects.push({ type: 'nova', ...at, r: 60, life: .35, maxLife: .35, color: f.def.color });
    }
    return .5;
  }
};
const floorOdd = (v: number) => Math.floor(v);

function enterPhase(f: GatekeeperFight) {
  const { phases, glow } = f.def;
  f.phase++;
  f.next = 0;
  f.rest = 1.4;
  const { line } = phases[f.phase];
  if (line) showLootBanner(line, 'text-amber-200');
  runtime.effects.push({ type: 'nova', x: f.boss.x, y: f.boss.y, r: 330, life: .7, maxLife: .7, color: glow });
  audio.playPinnacleWarning();
}

/** Keeps everything inside the wall of the arena. */
function contain(at: Point, f: GatekeeperFight, margin: number) {
  const d = distance(at, f.arena), limit = f.arena.r - margin;
  if (d > limit) Object.assign(at, { x: f.arena.x + (at.x - f.arena.x) * limit / d, y: f.arena.y + (at.y - f.arena.y) * limit / d });
}

export function tickGatekeeper(dt: number) {
  const f = fight(), { boss, def } = f;
  if (f.victory >= 0) return tickVictory(f, dt);
  if (f.intro > 0) {
    boss.speed = 0;
    if ((f.intro -= dt) <= 0) boss.sealed = false;
    return;
  }
  if (boss.dead) return;
  const left = boss.hp / boss.maxHp;
  if (def.phases[f.phase + 1] && left <= def.phases[f.phase + 1].at) enterPhase(f);
  f.hitCd -= dt;
  f.cast -= dt;
  boss.speed = f.cast > 0 ? 0 : def.speed * (1 + .12 * f.phase);
  if (f.dash && (f.dash.left -= dt) < .24) {
    boss.x += f.dash.dx * f.dash.speed * dt;
    boss.y += f.dash.dy * f.dash.speed * dt;
    if (f.dash.left <= 0) f.dash = null;
  }
  contain(boss, f, def.r + 20);
  // Every hit may kill the player and leave the arena.
  tickStrips(f, dt);
  if (fight() === f) tickWaves(f, dt);
  if (fight() === f) tickPools(f, dt);
  if (fight() === f) tickPull(f, dt);
  if (fight() !== f || f.cast > 0) return;
  if ((f.basic -= dt) <= 0) {
    f.basic = 1.9;
    if (distance(boss, runtime.player) < def.r + 120) circle(f, { x: boss.x + 60 * cos(aim(boss)), y: boss.y + 60 * sin(aim(boss)) }, 95, .75, .8, 'Strike');
    else fireEnemyProjectile(boss.x, boss.y, aim(boss), 330, boss.dmg * .55, { dmgType: def.dmgType, spell: true, life: 3, color: def.color, r: 8, attacker: boss, source: def.name + ' (Star Bolt)' });
  }
  if ((f.rest -= dt) > 0) return;
  const { moves: list, rest } = def.phases[f.phase], pace = 1.12 - .05 * f.chart;
  f.cast = moves[list[f.next++ % list.length]](f, pace);
  f.rest = f.cast + rest;
  audio.playPinnacleWarning();
}

/** Distance from the player to the middle line of a strip, or Infinity beyond its ends. */
export function besideStrip(s: Strip, p: Point) {
  const along = (p.x - s.x) * cos(s.angle) + (p.y - s.y) * sin(s.angle);
  return along < -8 || along > s.length + 8 ? Infinity : abs((p.x - s.x) * sin(s.angle) - (p.y - s.y) * cos(s.angle));
}

function tickStrips(f: GatekeeperFight, dt: number) {
  let hit: Strip;
  for (const s of f.strips) {
    const waiting = s.age < 0;
    s.age += dt;
    if (s.age < 0) continue;
    if (waiting) audio.playSlam();
    s.angle += s.spin * dt;
    if (besideStrip(s, runtime.player) < s.width / 2 + 6) hit ??= s;
  }
  f.strips = f.strips.filter(s => s.age < s.live);
  if (!hit || f.hitCd > 0) return;
  f.hitCd = HIT_SECONDS;
  hurt(f, hit.mult, hit.source, false);
}

function tickWaves(f: GatekeeperFight, dt: number) {
  const p = runtime.player;
  let hit = false;
  for (const w of f.waves) {
    w.age += dt;
    if (w.age < w.warn) continue;
    w.r += WAVE_SPEED * dt;
    if (w.passed || distance(w, p) > w.r) continue;
    // The ring meets the player once. A gap lets them through.
    w.passed = true;
    const a = atan2(p.y - w.y, p.x - w.x);
    hit ||= w.gaps.every(g => abs(turn(a, g)) > GAP);
  }
  f.waves = f.waves.filter(w => w.r < 2 * f.arena.r);
  if (hit) hurt(f, 1.2, 'Closing Ring');
}

function tickPools(f: GatekeeperFight, dt: number) {
  const p = runtime.player;
  let burning = false;
  for (const q of f.pools) {
    // Following fires choose their place when they light up.
    if (q.life < 0 && q.age + dt >= -.95 && !q.x) Object.assign(q, { x: p.x, y: p.y });
    const waiting = q.age < 0;
    q.age += dt;
    if (q.life < 0) { if (waiting && q.age >= 0) circleHit(f, q); }
    else if (q.age >= 0 && distance(q, p) < q.r) burning = true;
  }
  f.pools = f.pools.filter(q => q.age < max(.25, q.life));
  if (burning) damagePlayer(f.boss.dmg * .55 * dt, true, { dmgType: f.def.dmgType, attacker: f.boss, source: f.def.name + ' (Burning Ground)' });
}
function circleHit(f: GatekeeperFight, q: Pool) {
  runtime.effects.push({ type: 'slam', x: q.x, y: q.y, r: q.r, life: .3, maxLife: .3, color: f.def.color });
  if (distance(q, runtime.player) < q.r + 6 && f.hitCd <= 0) { f.hitCd = .3; hurt(f, .8, 'Following Fire'); }
}

function tickPull(f: GatekeeperFight, dt: number) {
  const { pull } = f, p = runtime.player;
  if (!pull) return;
  pull.left -= dt;
  const d = distance(p, pull);
  if (pull.left > 0) {
    // Always slower than walking away.
    const step = min(d, getPlayerStats().speed * .38 * dt), x = p.x + (pull.x - p.x) / (d || 1) * step, y = p.y + (pull.y - p.y) / (d || 1) * step;
    if (d > 12 && isWalkable(x, y)) Object.assign(p, { x, y });
    return;
  }
  f.pull = null;
  runtime.effects.push({ type: 'nova', x: pull.x, y: pull.y, r: pull.r, life: .5, maxLife: .5, color: f.def.glow }, { type: 'slam', x: pull.x, y: pull.y, r: pull.r, life: .4, maxLife: .4, color: f.def.color });
  audio.playVoidBeam();
  if (d < pull.r) hurt(f, 1.6, 'Collapsing Star');
}

/** Ends the fight: nothing on the floor may hurt anymore, and the monument of this Gatekeeper takes light. */
export function gatekeeperDone() {
  const f = fight();
  Object.assign(f, { victory: 0, strips: [], waves: [], pools: [], pull: null, dash: null });
  runtime.enemyProjs = [];
  runtime.effects = runtime.effects.filter(e => e.type !== 'telegraph');
  for (const e of runtime.enemies) if (e.gateSpawn) e.dead = true;
  audio.playPinnacleFall();
  // The last gate only opens after every monument has answered.
  if (f.chart < CHART_COUNT - 1) openGate(f);
  else runtime.portalPos = null;
}

function openGate(f: GatekeeperFight) {
  runtime.portalPos = { x: f.arena.x, y: f.arena.y - f.arena.r + 170 };
  runtime.effects.push({ type: 'nova', ...runtime.portalPos, r: 220, life: .9, maxLife: .9, color: f.def.glow });
}

function tickVictory(f: GatekeeperFight, dt: number) {
  const before = f.victory;
  f.victory += dt;
  if (f.chart < CHART_COUNT - 1) return;
  const lit = (t: number) => min(CHART_COUNT, Math.floor(t / MONUMENT_SECONDS));
  if (lit(f.victory) > lit(before)) audio.playPinnacleWarning();
  if (before < GATE_AT && f.victory >= GATE_AT) {
    openGate(f);
    audio.playPinnacleRoar();
    emit('atlas-gate-open');
  }
}

/** Monuments that burn in the arena right now. */
export function litMonuments(f: GatekeeperFight) {
  if (f.victory < 0) return f.chart;
  return f.chart < CHART_COUNT - 1 ? f.chart + 1 : max(f.chart, min(CHART_COUNT, Math.floor(f.victory / MONUMENT_SECONDS)));
}
