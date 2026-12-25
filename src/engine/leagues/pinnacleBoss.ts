// The Cosmic Being: a round arena in the void, watched by eyes. The rest of the Deep Echo pipeline lives in deepEchoNodes.ts.
import { areaItemLevel } from '../campaign/area';
import { PINNACLE } from '../../data/deepEchoes';
import { computeMonsterDamage, createEnemyAiFields, rollPack } from '../../data/enemyArchetypes';
import { PINNACLE_UNIQUES } from '../../data/uniques';
import { audio } from '../../render/audio';
import { makeItem, makeJewel } from '../../state/items';
import { saveGame } from '../../state/save';
import { getPlayerStats } from '../../state/stats';
import { runtime, state } from '../../state/store';
import type { Enemy, PinnacleBoss } from '../../types';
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
export const BEAM_HALF_WIDTH = 62, BEAM_FLICKER = .8;
/** Lasers: seconds of warning, seconds at full strength in which they hurt, and seconds until they are gone. */
const LINE_WARN = 1.05, LASER_HURTS = .35;
export const LASER_WIDTH = 124, LASER_SECONDS = .75;
/** The gaze: seconds until the staff strikes, seconds until wave and stones are gone, and the size of the stones. */
export const GAZE_WARN = 3.8, GAZE_FADE = 1.8;
export const WAVE_SPEED = 760;
const STONE = 70, HOVER = 180, PLUNGE = .26;
/** Radius of the shockwave. It starts at the body and crosses the arena in one second. */
export const waveRadius = (left: number) => left > 0 ? 0 : BODY - WAVE_SPEED * left;
export const LASER_REACH = 2 * RADIUS + 900;
/** The dying star: seconds it pulls, seconds it fades, its blast, and its pull as a share of the player's own speed. */
export const STAR_SECONDS = 3.4, STAR_FADE = .6;
const STAR_RADIUS = 280, STAR_PULL = .4;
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
  Object.assign(run.data, { being, home: { x: being.x, y: being.y }, roar: 0, beamCd: 0, laserCd: 0, gazeCd: 8, rains: 0, flickered: false });

  const arenaEyes = Array.from({ length: 40 }, (_, i) => {
    const a = i / 40 * 2 * PI + between(-.05, .05), r = RADIUS + (i % 2 ? between(230, 420) : between(95, 160));
    return { x: middle + r * cos(a), y: middle + r * sin(a), pupilAngle: 0 };
  });
  runtime.pinnacleBoss = { active: true, started: false, phase: 1, abilityTimer: 5, activeAbility: null, beamAngle: 0, beamDir: 1,
    beamSwitchTimer: 0, lineVolleyTimer: 3, rainTimer: 0, quadrantSplit: false, splitAge: null, arenaEyes, defeated: false, arena, beamPower: null, lasers: [], gaze: null, star: null, rain: null };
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

function hurt(mult: number, dmgType: string, source: string, spell = true) {
  const { being } = runtime.deepEcho.data;
  damagePlayer(being.dmg * mult, false, { spell, dmgType, attacker: being, source });
}

/** The beam gathers on the far side of the player. */
function gatherBeam() {
  const b = runtime.pinnacleBoss, p = runtime.player;
  Object.assign(b, { beamPower: 0, beamAngle: atan2(p.y - b.arena.y, p.x - b.arena.x) + PI, activeAbility: 'beam' });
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

/** Several lines, each from one of the watching eyes. The first is aimed at the player, the others beside them. */
function castLines() {
  const b = runtime.pinnacleBoss, p = runtime.player, start = random() * 2 * PI, count = b.phase === 1 ? 3 : 4;
  b.activeAbility = 'line_volley';
  for (let i = 0; i < count; i++) {
    const a = start + i / count * 2 * PI + between(-.3, .3), side = i ? between(190, 330) * (i % 2 ? 1 : -1) : 0;
    const from = b.arenaEyes[floor((a / (2 * PI) + 1) * b.arenaEyes.length) % b.arenaEyes.length];
    const heading = atan2(p.y - from.y, p.x - from.x);
    // Shots beside the player leave the same eye at a slant.
    const slant = heading + atan2(side, distance(from, p));
    b.lasers.push({ x: from.x, y: from.y, heading: slant, age: -LINE_WARN });
    runtime.effects.push({ type: 'lunge_line', x: from.x, y: from.y, x2: from.x + LASER_REACH * cos(slant), y2: from.y + LASER_REACH * sin(slant), r: LASER_WIDTH / .9, life: LINE_WARN, maxLife: LINE_WARN, color: '#fbbf24' });
  }
}

function tickLasers(dt: number) {
  const b = runtime.pinnacleBoss, { data } = runtime.deepEcho, p = runtime.player;
  data.laserCd -= dt;
  let hit = false;
  b.lasers = b.lasers.filter(l => {
    const warned = l.age < 0;
    l.age += dt;
    if (l.age < 0) return true;
    if (warned) audio.playVoidBeam();
    hit ||= l.age < LASER_HURTS + dt && abs((p.x - l.x) * sin(l.heading) - (p.y - l.y) * cos(l.heading)) < LASER_WIDTH / 2 + 6;
    return l.age < LASER_SECONDS;
  });
  // Crossing lasers of one volley count once.
  if (!hit || data.laserCd > 0) return;
  data.laserCd = LASER_SECONDS;
  hurt(1.2, 'phys', 'Slash from Beyond', false);
}

// ---- Phase 1: the gaze ----

/** Three stones rise. The first stands close to the direction of the player, so its shadow is always in reach. */
function openGaze() {
  const b = runtime.pinnacleBoss, p = runtime.player, a = atan2(p.y - b.arena.y, p.x - b.arena.x);
  const stones = [0, 1, 2].map(i => {
    const angle = a + i * 2 * PI / 3 + between(.15, .35) * (random() < .5 ? 1 : -1), d = between(430, 520);
    return { x: b.arena.x + d * cos(angle), y: b.arena.y + d * sin(angle), r: STONE, d, angle, half: Math.asin(STONE / d) };
  });
  Object.assign(b, { gaze: { left: GAZE_WARN, passed: false, stones }, beamPower: null, activeAbility: 'gaze', lineVolleyTimer: max(b.lineVolleyTimer, GAZE_WARN + GAZE_FADE + .8) });
  spawnFloater(b.arena.x, b.arena.y - 80, 'IT SEES YOU', '#fda4af', true);
  audio.playPinnacleWarning();
}

/** True in the shadow of a stone, seen from the middle of the arena. */
export function inShadow(b: { arena: Point; gaze: PinnacleBoss['gaze'] }, at: Point) {
  const d = distance(at, b.arena), a = atan2(at.y - b.arena.y, at.x - b.arena.x);
  return b.gaze.stones.some(s => d > s.d && abs(turnTo(a, s.angle)) < s.half);
}

/** How far the camera leans towards the hovering being, from 0 to 1, so that its slam stays in view. */
export function gazeView() {
  const gaze = runtime.pinnacleBoss?.gaze;
  if (!gaze) return 0;
  const k = max(0, min(1, (GAZE_WARN - gaze.left) / .8, (gaze.left + GAZE_FADE) / .8));
  return k * k * (3 - 2 * k);
}

/** The being rises, holds its staff high, then drops and drives it into the ground at the end of the warning. */
function poseBeing() {
  const { gaze } = runtime.pinnacleBoss, being: Enemy = runtime.deepEcho.data.being;
  if (!gaze) { being.lift = 0; being.slam = undefined; return; }
  const { left } = gaze, t = GAZE_WARN - left, rise = min(1, t / 1.1), plunge = max(0, min(1, 1 - left / PLUNGE));
  being.lift = (HOVER * rise * rise * (3 - 2 * rise) + 9 * sin(t * 3) * rise) * (1 - plunge ** 2);
  // The thresholds match the clip 'slam' in render/astral/poses.ts.
  being.slam = left > PLUNGE ? min(.3, t * .3) + .2 * min(1, t / (GAZE_WARN - PLUNGE)) : left > 0 ? .5 + .15 * plunge : min(1, .65 - left * .35);
}

function tickGaze(dt: number) {
  const b = runtime.pinnacleBoss, { data } = runtime.deepEcho, p = runtime.player;
  if (!b.gaze) {
    if ((data.gazeCd -= dt) <= 0 && b.beamPower === 1 && !b.lasers.length) openGaze();
    return;
  }
  const { gaze } = b, waiting = gaze.left > 0;
  gaze.left -= dt;
  if (gaze.left > -GAZE_FADE + .5) for (const s of gaze.stones) keepOutside(s, s.r);
  if (waiting && gaze.left <= 0) {
    runtime.effects.push({ type: 'slam', x: b.arena.x, y: b.arena.y, r: BODY + 90, life: .5, maxLife: .5, color: '#c4b5fd' });
    audio.playEnemySlam();
    audio.playVoidBeam();
  }
  if (gaze.left <= 0 && !gaze.passed && distance(p, b.arena) <= waveRadius(gaze.left)) {
    // The wave meets the player once. Only the shadow of a stone breaks it.
    gaze.passed = true;
    if (!inShadow(b, p)) hurt(1.8, 'phys', 'Staff of the Unseen');
  }
  if (gaze.left <= -GAZE_FADE && runtime.pinnacleBoss === b) {
    b.gaze = null;
    data.gazeCd = between(12, 16);
    gatherBeam();
  }
}

// ---- Phase 2: the dying star ----

/** Opens in the middle of the player's own quadrant, where every way out is long enough. */
function openStar() {
  const b = runtime.pinnacleBoss, p = runtime.player, off = 430;
  b.star = { x: b.arena.x + (p.x >= b.arena.x ? off : -off), y: b.arena.y + (p.y >= b.arena.y ? off : -off), r: STAR_RADIUS, left: STAR_SECONDS };
  b.activeAbility = 'dying_star';
  spawnFloater(b.star.x, b.star.y - 70, 'A STAR DIES', '#fda4af', true);
  audio.playPinnacleWarning();
}

function tickStar(dt: number) {
  const b = runtime.pinnacleBoss, { star } = b, p = runtime.player;
  if (!star) return;
  const waiting = star.left > 0, d = distance(p, star);
  star.left -= dt;
  if (star.left <= -STAR_FADE) b.star = null;
  if (!waiting) return;
  // The barriers also stop the pull, so a leap into another quadrant escapes it.
  if (d > 12 && !crossesBarrier(p, star.x, star.y)) {
    const step = min(d, getPlayerStats().speed * STAR_PULL * dt), x = p.x + (star.x - p.x) / d * step, y = p.y + (star.y - p.y) / d * step;
    if (isWalkable(x, y)) Object.assign(p, { x, y });
  }
  if (star.left > 0) return;
  runtime.effects.push({ type: 'nova', x: star.x, y: star.y, r: star.r, life: .5, maxLife: .5, color: '#c4b5fd' }, { type: 'slam', x: star.x, y: star.y, r: star.r, life: .4, maxLife: .4, color: '#a78bfa' });
  audio.playEnemySlam();
  audio.playVoidBeam();
  if (distance(p, star) <= star.r) hurt(1.7, 'cold', 'Dying Star');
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
  const b = runtime.pinnacleBoss, { data } = runtime.deepEcho, p = runtime.player;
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
    audio.playEnemySlam();
    // Every other rain is followed by a dying star, which is over before the next one falls.
    if (data.rains++ % 2 === 0) openStar();
    // Overlapping circles count once.
    if (circles.some(c => distance(c, p) <= c.r)) hurt(1.5, 'cold', 'Cosmic Rain');
  }
}

/** Nobody can hide inside the being or a stone. */
function keepOutside(body: Point, least: number) {
  const p = runtime.player, d = distance(p, body);
  if (d >= least) return;
  const a = d ? atan2(p.y - body.y, p.x - body.x) : PI / 2;
  Object.assign(p, { x: body.x + least * cos(a), y: body.y + least * sin(a) });
}

/** Half life: the arena breaks into four, and the shock hurls the player to the rim. */
function splitArena() {
  const b = runtime.pinnacleBoss, { data } = runtime.deepEcho, p = runtime.player;
  Object.assign(b, { phase: 2, quadrantSplit: true, splitAge: 0, beamPower: null, rainTimer: 3, lineVolleyTimer: 3.5, activeAbility: null, lasers: [], gaze: null });
  poseBeing();
  runtime.effects = runtime.effects.filter(f => f.type !== 'lunge_line');
  data.thrown = { angle: atan2(p.y - b.arena.y, p.x - b.arena.x), from: distance(p, b.arena), t: 0 };
  runtime.effects.push({ type: 'nova', ...data.home, r: RADIUS, life: 1, maxLife: 1, color: '#7dd3fc' });
  spawnFloater(data.home.x, data.home.y - 80, 'THE VOID DIVIDES', '#bae6fd', true);
  showLootBanner('Only movement skills pass the rifts', 'text-sky-200');
  audio.playPinnacleRoar();
  audio.playSceneSlam();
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
    Object.assign(b, { beamDir: 1, beamSwitchTimer: between(5, 10) });
    gatherBeam();
  }
  keepOutside(being, being.r * .8);
  if (b.phase === 1 && being.hp <= being.maxHp / 2) splitArena();
  if (b.splitAge !== null) b.splitAge += dt;
  tickThrow(dt);
  if (b.phase === 1) {
    if (b.beamPower !== null) tickBeam(dt);
    if (runtime.pinnacleBoss === b) tickGaze(dt);
    if (runtime.pinnacleBoss === b) poseBeing();
  } else {
    tickStar(dt);
    if (runtime.pinnacleBoss === b) tickRain(dt);
  }
  // Every hit may kill the player and leave the arena.
  if (runtime.pinnacleBoss !== b) return;
  // Lines never strike together with the rain, or a pocket could offer no way out.
  if ((b.lineVolleyTimer -= dt) <= 0 && !b.gaze && !b.star && !(b.rain && abs(b.rain.life - LINE_WARN) < .8)) {
    b.lineVolleyTimer = between(2, 3);
    castLines();
  }
  if ((b.abilityTimer -= dt) <= 0) {
    b.abilityTimer = ADD_SECONDS;
    summonAdds();
  }
  tickLasers(dt);
}

/** One certain unique, and a second one in ten percent of all kills. Every unique is equally likely. */
export function rollPinnacleUniques() {
  const roll = () => PINNACLE_UNIQUES[floor(random() * PINNACLE_UNIQUES.length)];
  return random() < .1 ? [roll(), roll()] : [roll()];
}

function dropUniques(at: Point) {
  rollPinnacleUniques().forEach((id, i) => {
    const item = id === 'watchersEye' ? makeJewel(areaItemLevel(), 'unique', false, false, id)
      : makeItem(null, 'unique', areaItemLevel(), 0, { uniqueId: id, source: 'pinnacle' });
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
  Object.assign(b, { defeated: true, active: false, quadrantSplit: false, beamPower: null, rain: null, lasers: [], gaze: null, star: null, activeAbility: null });
  run.completed = true;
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
  if (b.gaze && !b.gaze.passed) return 'The staff rises • Hide behind a stone';
  if (b.star?.left > 0) return 'A star dies • Run from its pull';
  return b.phase === 1 ? 'Phase 1 / 2 • Dodge through the beam' : 'Phase 2 / 2 • Stand where no rain will fall';
}

export function pinnaclePings() {
  const { x, y } = runtime.deepEcho.data.being;
  return runtime.pinnacleBoss.started ? [] : [{ x, y, color: '#c4b5fd' }];
}
