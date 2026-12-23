// The Cosmic Being: a round arena in the void, watched by eyes. The rest of the Deep Echo pipeline lives in deepEchoNodes.ts.
import { PINNACLE } from '../../data/deepEchoes';
import { computeMonsterDamage, createEnemyAiFields, rollPack } from '../../data/enemyArchetypes';
import { PINNACLE_UNIQUES } from '../../data/uniques';
import { audio } from '../../render/audio';
import { makeItem, makeJewel } from '../../state/items';
import { saveGame } from '../../state/save';
import { runtime, state } from '../../state/store';
import type { Enemy } from '../../types';
import { recordDropFeed, showLootBanner, updateHUD } from '../../ui/hud';
import { damagePlayer } from '../combat';
import { computeMobBaseHp } from '../mapGen';
import { addEnemy, carveArena, isWalkable } from '../placement';
import { spawnFloater } from '../update';
import { startDread, unlockRepeats } from './deepEchoes';
import { spawnLeagueMob } from './shared';

type Point = { x: number; y: number };
const { PI, cos, sin, hypot, min, max, random, floor, abs, atan2 } = Math;

const RADIUS = 1000;
/** Against an ordinary T17 map boss. */
const LIFE = 18;
/** Five times the body of an ordinary map boss. */
const SIZE = 5, BODY = 46 * SIZE;
/** Distance from its body at which it notices the player. */
const WAKE_RANGE = 260;
const ROAR_SECONDS = 1.2;
const BEAM_SPEED = 2.1, BEAM_WARM = 1.6, BEAM_HIT_SECONDS = .45;
export const BEAM_HALF_WIDTH = 34, BEAM_FLICKER = .8;
const LINE_WARN = 1.05, LINE_WIDTH = 64;
const RAIN_WARN = 2.3, RAIN_SECONDS = 6.5, POCKET = 75;
/** Seconds the player flies when the arena breaks, and the distance from the middle where the flight ends. */
const THROW_SECONDS = .8, THROW_TO = RADIUS - 130;
/** Half the width of the rifts between the quadrants. */
export const RIFT = 28;
const ADDS = 8, ADD_SECONDS = 12;

const between = (a: number, b: number) => a + random() * (b - a);
const distance = (a: Point, b: Point) => hypot(a.x - b.x, a.y - b.y);
/** Signed way from angle `b` to angle `a`. */
const turnTo = (a: number, b: number) => atan2(sin(a - b), cos(a - b));

export function populatePinnacle() {
  const run = runtime.deepEcho, arena = carveArena(RADIUS), middle = arena.x;
  runtime.explored.fill(1);
  Object.assign(runtime.player, { x: middle, y: middle + RADIUS - 200 });
  runtime.portalPos = { x: middle, y: middle + RADIUS - 110 };

  const life = computeMobBaseHp(runtime.monsterLevel, 1 + runtime.mapStats.hp / 100) * 28 * LIFE;
  const being: Enemy = {
    id: 99990, type: 'boss', biomeId: PINNACLE.biome.id, name: PINNACLE.biome.boss, rarity: 'boss', isBoss: true, sealed: true,
    x: middle, y: middle - RADIUS + BODY + 60, r: BODY, bodyScale: SIZE, hp: life, maxHp: life, es: 0, maxEs: 0,
    dmg: computeMonsterDamage({ tier: 17, rarity: 'boss', archetype: 'boss', mapStats: runtime.mapStats }), speed: 0,
    mods: [], burn: 0, chill: 0, shock: 0, poison: 0, bleed: 0, hitFlash: 0, ...createEnemyAiFields('boss', true),
    // Its attacks all come from this file.
    atkCd: Infinity, specialCd: Infinity, canLunge: false, canStrafe: false
  };
  addEnemy(being);
  Object.assign(run.data, { being, home: { x: being.x, y: being.y }, roar: 0, beamCd: 0, flickered: false, lines: [] });

  const arenaEyes = Array.from({ length: 40 }, (_, i) => {
    const a = i / 40 * 2 * PI + between(-.05, .05), r = RADIUS + (i % 2 ? between(230, 420) : between(95, 160));
    return { x: middle + r * cos(a), y: middle + r * sin(a), pupilAngle: 0 };
  });
  runtime.pinnacleBoss = { active: true, started: false, phase: 1, abilityTimer: 5, activeAbility: null, beamAngle: 0, beamDir: 1,
    beamSwitchTimer: 0, lineVolleyTimer: 3, rainTimer: 0, quadrantSplit: false, splitAge: null, arenaEyes, defeated: false, arena, beamPower: null, rain: null };
}

/** Wakes the being. It roars, then appears in the middle. */
function startPinnacle() {
  const { data } = runtime.deepEcho, { being } = data;
  runtime.pinnacleBoss.started = true;
  data.roar = ROAR_SECONDS;
  runtime.portalPos = null;
  runtime.effects.push({ type: 'nova', x: being.x, y: being.y, r: 420, life: ROAR_SECONDS, maxLife: ROAR_SECONDS, color: '#c4b5fd' });
  audio.playPinnacleRoar();
  showLootBanner('THE COSMIC BEING OPENS ITS EYES', 'text-violet-200');
}

/** True when a step on foot would pass a barrier of phase 2. Movement skills set the position directly and ignore this. */
export function crossesBarrier(from: Point, x: number, y: number) {
  const b = runtime.pinnacleBoss;
  if (!b?.quadrantSplit || b.defeated) return false;
  // A step may leave a rift, never enter or cross it.
  const blocked = (was: number, now: number) => was < 0 !== now < 0 || abs(now) < RIFT && abs(now) < abs(was);
  return blocked(from.x - b.arena.x, x - b.arena.x) || blocked(from.y - b.arena.y, y - b.arena.y);
}

function hurt(mult: number, dmgType: string, source: string) {
  const { being } = runtime.deepEcho.data;
  damagePlayer(being.dmg * mult, false, { dmgType, attacker: being, source });
}

function tickBeam(dt: number) {
  const b = runtime.pinnacleBoss, { data } = runtime.deepEcho, p = runtime.player;
  b.beamPower = min(1, b.beamPower + dt / BEAM_WARM);
  if (b.beamPower < 1) return;
  b.beamSwitchTimer -= dt;
  if (b.beamSwitchTimer <= BEAM_FLICKER && !data.flickered) {
    data.flickered = true;
    audio.playPinnacleWarning();
  }
  if (b.beamSwitchTimer <= 0) {
    b.beamDir = b.beamDir === 1 ? -1 : 1;
    b.beamSwitchTimer = between(5, 10);
    data.flickered = false;
  }
  // Angles grow clockwise on screen, because y points down. The beam hits everything it swept over since the last tick.
  const sweep = BEAM_SPEED * dt, ahead = b.beamDir * turnTo(atan2(p.y - b.arena.y, p.x - b.arena.x), b.beamAngle);
  b.beamAngle += b.beamDir * sweep;
  data.beamCd -= dt;
  const d = distance(p, b.arena), gap = max(0, -ahead, ahead - sweep);
  if (data.beamCd <= 0 && gap < PI / 2 && d * sin(gap) < BEAM_HALF_WIDTH + 8) {
    data.beamCd = BEAM_HIT_SECONDS;
    hurt(1.1, 'light', 'Unblinking Beam');
  }
}

/** Several lines from beyond the rim. The first is aimed at the player, the others beside them. */
function castLines() {
  const b = runtime.pinnacleBoss, p = runtime.player, start = random() * 2 * PI, count = b.phase === 1 ? 3 : 4;
  b.activeAbility = 'line_volley';
  for (let i = 0; i < count; i++) {
    const a = start + i / count * 2 * PI + between(-.3, .3), side = i ? between(90, 220) * (i % 2 ? 1 : -1) : 0;
    const from = { x: b.arena.x + (RADIUS + 240) * cos(a), y: b.arena.y + (RADIUS + 240) * sin(a) };
    const heading = atan2(p.y - from.y, p.x - from.x);
    const x = from.x - side * sin(heading), y = from.y + side * cos(heading), reach = 2 * RADIUS + 480;
    const line = { x, y, heading, x2: x + reach * cos(heading), y2: y + reach * sin(heading), left: LINE_WARN };
    runtime.deepEcho.data.lines.push(line);
    runtime.effects.push({ type: 'lunge_line', x, y, x2: line.x2, y2: line.y2, r: LINE_WIDTH / .9, life: LINE_WARN, maxLife: LINE_WARN, color: '#fbbf24' });
  }
}

function tickLines(dt: number) {
  const { data } = runtime.deepEcho, p = runtime.player;
  let hit = false, struck = false;
  data.lines = data.lines.filter(line => {
    if ((line.left -= dt) > 0) return true;
    struck = true;
    hit ||= abs((p.x - line.x) * sin(line.heading) - (p.y - line.y) * cos(line.heading)) < LINE_WIDTH / 2 + 6;
    runtime.effects.push({ type: 'beam', x1: line.x, y1: line.y, x2: line.x2, y2: line.y2, life: .22, maxLife: .22, color: '#fecaca' });
    return false;
  });
  if (struck) audio.playLightning();
  // Crossing lines of one volley count once.
  if (hit) hurt(1.2, 'phys', 'Slash from Beyond');
}

function summonAdds() {
  const b = runtime.pinnacleBoss, p = runtime.player;
  const missing = ADDS - runtime.enemies.reduce((n, e) => n + Number(!e.dead && !e.isBoss), 0);
  if (missing <= 0) return;
  b.activeAbility = 'summon_mobs';
  const next = rollPack(runtime.biome.mobs);
  for (let i = 0; i < missing; i++) {
    // Always on the player's side of the barriers.
    for (let tries = 0; tries < 12; tries++) {
      const a = random() * 2 * PI, r = between(170, 330), x = p.x + r * cos(a), y = p.y + r * sin(a);
      if (!isWalkable(x, y) || crossesBarrier(p, x, y)) continue;
      const mob = spawnLeagueMob(x, y, next(), 'normal', { hunter: true, cosmicSpawn: true, customName: 'Stray Gaze' });
      Object.assign(mob, { hp: mob.hp * .2, maxHp: mob.maxHp * .2, dmg: mob.dmg * .4 });
      runtime.effects.push({ type: 'nova', x, y, r: 46, life: .35, maxLife: .35, color: '#a78bfa' });
      break;
    }
  }
}

/** Impact circles over the whole arena that leave two pockets open in every quadrant, about a tenth of its floor. */
export function planRain(arena: { x: number; y: number; r: number }, player: Point) {
  const pockets: Point[] = [], edge = POCKET + 45;
  for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const own = player.x >= arena.x === sx > 0 && player.y >= arena.y === sy > 0, chosen: Point[] = [];
    // Dry ground never lies under the body of the being.
    const fits = (q: Point) => distance(q, arena) > BODY + POCKET && (q.x - arena.x) * sx > edge && (q.y - arena.y) * sy > edge
      && distance(q, arena) < arena.r - edge && chosen.every(o => distance(o, q) > 2 * POCKET + 60);
    for (let tries = 0; chosen.length < 2 && tries < 400; tries++) {
      const a = random() * PI / 2, r = arena.r * Math.sqrt(random()), q = { x: arena.x + sx * r * cos(a), y: arena.y + sy * r * sin(a) };
      // The player's own slice always holds a pocket within reach.
      if (own && !chosen.length && tries < 300 && distance(q, player) > 380) continue;
      if (fits(q)) chosen.push(q);
    }
    pockets.push(...chosen);
  }
  const circles: { x: number; y: number; r: number }[] = [], size = 85, step = size * Math.sqrt(3), rows = Math.ceil(arena.r / (size * 1.5));
  for (let row = -rows; row <= rows; row++) for (let col = -8; col <= 8; col++) {
    const x = arena.x + (col + (row & 1) / 2) * step, y = arena.y + row * size * 1.5;
    if (hypot(x - arena.x, y - arena.y) > arena.r + 40) continue;
    const r = min(size, ...pockets.map(q => distance(q, { x, y }) - POCKET));
    if (r > 22) circles.push({ x, y, r });
  }
  return { circles, pockets: pockets.map(q => ({ ...q, r: POCKET })) };
}

function tickRain(dt: number) {
  const b = runtime.pinnacleBoss, p = runtime.player;
  b.rainTimer -= dt;
  if (!b.rain && b.rainTimer <= 0) {
    b.rainTimer = RAIN_SECONDS;
    b.activeAbility = 'cosmic_rain';
    b.rain = { life: RAIN_WARN, maxLife: RAIN_WARN, ...planRain(b.arena, p) };
    audio.playPinnacleWarning();
  } else if (b.rain && (b.rain.life -= dt) <= 0) {
    const { circles } = b.rain;
    b.rain = null;
    for (const c of circles) if (distance(c, p) < 620) runtime.effects.push({ type: 'slam', ...c, life: .3, maxLife: .3, color: '#f472b6' });
    audio.playSlam();
    // Overlapping circles count once.
    if (circles.some(c => distance(c, p) <= c.r)) hurt(1.5, 'cold', 'Cosmic Rain');
  }
}

/** The being stands in the middle, so nobody can hide inside it. */
function keepOutside(being: Enemy) {
  const p = runtime.player, d = distance(p, being), least = being.r * .8;
  if (d >= least) return;
  const a = d ? atan2(p.y - being.y, p.x - being.x) : PI / 2;
  Object.assign(p, { x: being.x + least * cos(a), y: being.y + least * sin(a) });
}

/** Half life: the arena breaks into four, and the shock hurls the player to the rim. */
function splitArena() {
  const b = runtime.pinnacleBoss, { data } = runtime.deepEcho, p = runtime.player;
  Object.assign(b, { phase: 2, quadrantSplit: true, splitAge: 0, beamPower: null, rainTimer: 3, lineVolleyTimer: 3.5, activeAbility: null });
  data.lines = [];
  runtime.effects = runtime.effects.filter(f => f.type !== 'lunge_line');
  data.thrown = { angle: atan2(p.y - b.arena.y, p.x - b.arena.x), from: distance(p, b.arena), t: 0 };
  runtime.effects.push({ type: 'nova', ...data.home, r: RADIUS, life: 1, maxLife: 1, color: '#7dd3fc' });
  spawnFloater(data.home.x, data.home.y - 80, 'THE VOID DIVIDES', '#bae6fd', true);
  showLootBanner('Only movement skills pass the rifts', 'text-sky-200');
  audio.playPinnacleRoar();
  audio.playSlam();
}

/** Carries the player outwards along a straight line, which never leaves their quadrant. */
function tickThrow(dt: number) {
  const b = runtime.pinnacleBoss, { data } = runtime.deepEcho, { thrown } = data;
  if (!thrown) return;
  thrown.t = min(1, thrown.t + dt / THROW_SECONDS);
  const r = thrown.from + max(0, THROW_TO - thrown.from) * (1 - (1 - thrown.t) ** 3);
  Object.assign(runtime.player, { x: b.arena.x + r * cos(thrown.angle), y: b.arena.y + r * sin(thrown.angle) });
  if (thrown.t === 1) data.thrown = null;
}

export function updatePinnacle(dt: number) {
  const b = runtime.pinnacleBoss, { data } = runtime.deepEcho, being: Enemy = data.being, p = runtime.player;
  for (const eye of b.arenaEyes) eye.pupilAngle = atan2(p.y - eye.y, p.x - eye.x);
  if (b.defeated) return;
  // Neither knockback nor pulls may move the being.
  Object.assign(being, data.home);
  if (!b.started) {
    if (distance(p, being) < BODY + WAKE_RANGE) startPinnacle();
    return;
  }
  if (data.roar > 0) {
    if ((data.roar -= dt) > 0) return;
    data.home = { x: b.arena.x, y: b.arena.y };
    Object.assign(being, data.home, { sealed: false });
    runtime.effects.push({ type: 'nova', ...data.home, r: 300, life: .6, maxLife: .6, color: '#e9e4ff' });
    // The beam starts on the far side of the player, clockwise.
    Object.assign(b, { beamPower: 0, beamDir: 1, beamAngle: atan2(p.y - b.arena.y, p.x - b.arena.x) + PI, beamSwitchTimer: between(5, 10), activeAbility: 'beam' });
  }
  keepOutside(being);
  if (b.phase === 1 && being.hp <= being.maxHp / 2) splitArena();
  if (b.splitAge !== null) b.splitAge += dt;
  tickThrow(dt);
  if (b.phase === 1) tickBeam(dt);
  else tickRain(dt);
  // Every hit may kill the player and leave the arena.
  if (runtime.pinnacleBoss !== b) return;
  // Lines never strike together with the rain, or a pocket could offer no way out.
  if ((b.lineVolleyTimer -= dt) <= 0 && !(b.rain && abs(b.rain.life - LINE_WARN) < .5)) {
    b.lineVolleyTimer = between(2, 3);
    castLines();
  }
  if ((b.abilityTimer -= dt) <= 0) {
    b.abilityTimer = ADD_SECONDS;
    summonAdds();
  }
  tickLines(dt);
}

/** One certain unique, and a second one in ten percent of all kills. Every unique is equally likely. */
export function rollPinnacleUniques() {
  const roll = () => PINNACLE_UNIQUES[floor(random() * PINNACLE_UNIQUES.length)];
  return random() < .1 ? [roll(), roll()] : [roll()];
}

function dropUniques(at: Point) {
  rollPinnacleUniques().forEach((id, i) => {
    const item = id === 'watchersEye' ? makeJewel(runtime.monsterLevel, 'unique', false, false, id)
      : makeItem(null, 'unique', runtime.monsterLevel, 0, { uniqueId: id, source: 'pinnacle' });
    const drop = { kind: 'item', prize: true, item, x: at.x, y: at.y, tx: at.x + (i ? 80 : -80), ty: at.y + 70, t: 0 };
    runtime.groundLoot.push(drop);
    recordDropFeed(drop);
  });
}

export function onPinnacleEnemyKilled(e: Enemy) {
  const { flasks } = runtime.player;
  if (e.cosmicSpawn && random() < .4) {
    flasks.hp = min(5, flasks.hp + 1);
    flasks.mp = min(5, flasks.mp + 1);
  }
  const b = runtime.pinnacleBoss, run = runtime.deepEcho, echoes = state.deepEchoes;
  if (!e.isBoss || b.defeated) return;
  Object.assign(b, { defeated: true, active: false, quadrantSplit: false, beamPower: null, rain: null, activeAbility: null });
  run.completed = true;
  run.data.lines = [];
  runtime.mapCompleted = true;
  runtime.effects = runtime.effects.filter(f => f.type !== 'lunge_line');
  for (const mob of runtime.enemies) if (mob.cosmicSpawn) mob.dead = true;
  runtime.portalPos = { x: e.x, y: e.y - 150 };
  echoes.pinnacleDefeated = true;
  echoes.pinnacleClears++;
  audio.playPinnacleFall();
  startDread("You feel like you shouldn't have killed him...", ...(unlockRepeats() ? ['The star is now repeatable.'] : []));
  dropUniques(e);
  updateHUD();
  saveGame();
}

export function pinnacleStatus() {
  const b = runtime.pinnacleBoss;
  if (!b.started) return 'Something waits at the far end · It wakes when you come near';
  return b.phase === 1 ? 'Phase 1 / 2 • Dodge through the beam' : 'Phase 2 / 2 • Stand where no rain will fall';
}

export function pinnaclePings() {
  const { x, y } = runtime.deepEcho.data.being;
  return runtime.pinnacleBoss.started ? [] : [{ x, y, color: '#c4b5fd' }];
}
