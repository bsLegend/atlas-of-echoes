import { areaItemLevel } from '../campaign/area';
import { T17_PACK, TETHER_REFILL_SECONDS, TETHER_SECONDS } from '../../data/deepEchoes';
import { TILE_SIZE } from '../../data/constants';
import { computeMonsterDamage, rollPack } from '../../data/enemyArchetypes';
import { EXPEDITION_CHEST_TIERS, EXPEDITION_DANGER_MODS, EXPEDITION_REWARD_MODS } from '../../data/leagues';
import { audio } from '../../render/audio';
import type { LeagueArt } from '../../render/leagueArt';
import { makeJewel } from '../../state/items';
import { rollGroundTier } from '../dropRoll';
import { areaRarity } from '../loot';
import { runtime } from '../../state/store';
import type { Enemy, GeneratedLayout, RitualOffer } from '../../types';
import { setLeaguePill, showLootBanner, updateHUD } from '../../ui/hud';
import { openModal } from '../../ui/modals/modalManager';
import { populateMap } from '../mapGen';
import { carveArena, isWalkable } from '../placement';
import { fireEnemyProjectile } from '../combat';
import { spawnEchoExile } from '../rogueExiles';
import { spawnFloater } from '../update';
import { dropAbyssChestHoard } from './abyss';
import { bankLoot, completeDeepEcho, eruptLoot, failDeepEcho, rewardScale, tickEruptions } from './deepEchoes';
import { burstFog, startUnbrokenFog, updateDelirium } from './delirium';
import { aggregateExpeditionMods, detonateExpeditionCharge } from './expedition';
import { dropLegionReward } from './legion';
import { rollExperimentalModId } from './outlaw';
import { onPinnacleEnemyKilled, pinnaclePings, pinnacleStatus, populatePinnacle, updatePinnacle } from './pinnacleBoss';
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

/** Applies the density of the Deepecho to a monster count. */
const dense = (count: number) => round(count * (1 + runtime.deepEcho.totals.pack / 100));

/** Hunting packs at random spots between two distances from `at`, never on top of the player. */
function swarm(at: Point, count: number, inner: number, outer: number, types: string[], tags: Record<string, any>, facing?: number) {
  const mobs = [], p = runtime.player;
  for (let tries = 0; mobs.length < count && tries < count; tries++) {
    const a = facing === undefined ? random() * 2 * PI : facing + (random() - .5) * PI * 1.2;
    const r = inner + (outer - inner) * Math.sqrt(random()), spot = { x: at.x + r * cos(a), y: at.y + r * sin(a) };
    if (!isWalkable(spot.x, spot.y) || distance(spot, p) < 260) continue;
    const next = rollPack(types);
    for (let i = min(10, count - mobs.length); i > 0; i--) {
      const q = towards(spot, random() * 2 * PI, random() * 90), roll = random();
      mobs.push(spawnLeagueMob(q.x, q.y, next(), roll < .02 ? 'rare' : roll < .2 ? 'magic' : 'normal', { hunter: true, ...tags }));
    }
  }
  return mobs;
}

// ---- Setup ----

export function populateDeepEcho(layout: GeneratedLayout) {
  const { rooms, startRoom, bossRoom } = layout, run = runtime.deepEcho;
  const at = (room: { cx: number; cy: number }) => ({ x: room.cx * TILE_SIZE + 32, y: room.cy * TILE_SIZE + 32 });
  if (run.nodeId === 'unbroken_fog') {
    populateMap(layout);
    const boss = runtime.enemies.find(e => e.isBoss);
    boss.hp = boss.maxHp *= 1.4;
    boss.sealed = true;
    boss.speed = 0;
    const pillars = [[24, 24], [76, 24], [24, 76], [76, 76]].map(([cx, cy], i) => {
      const spot = at({ cx, cy });
      spawnRing(spot, dense(30), 300, runtime.biome.mobs, { isDelirium: true }, 2);
      const pillar = spawnLeagueMob(spot.x, spot.y, 'golem', 'rare', { isLeagueBoss: true, echoPillar: true, customName: 'Pillar of ' + ['Dread', 'Grief', 'Silence', 'Longing'][i] });
      const life = pillar.maxHp / 2;
      return Object.assign(pillar, { hp: life, maxHp: life, es: 0, maxEs: 0, mods: [], r: 44, speed: 0, atkCd: Infinity, canLunge: false, canStrafe: false, magmaBarrierActive: false });
    });
    Object.assign(run, { deliriumPhase: 0, pillarsDestroyed: 0 });
    Object.assign(run.data, { boss, pillars, home: [boss, ...pillars].map(e => ({ e, x: e.x, y: e.y })), patternCd: 4, last: -1, spiral: null });
    startUnbrokenFog(run.data.boss, rewardScale(run));
    return;
  }
  runtime.mapBlessedPets = [];
  runtime.leagues = { breaches: [], abysses: [], rituals: [], legions: [], expeditions: [], afterlights: [], outlaws: [] };
  runtime.ritual = { tribute: 0, completed: 0, activeAltarId: null, offerings: [], rerolls: 0,
    freeRerolls: getLeagueBonuses().ritualFreeRerolls || 0, blessedPets: [] };
  const start = at(startRoom), anchors = rooms.filter(r => r !== startRoom).map(at);
  switch (run.nodeId) {
    case 'usurpers_wake': return populateUsurpers();
    case 'green_maw': return populateMaw(start, anchors);
    case 'mourning_engine': return populateEngine(rooms.map(at));
    case 'pinnacle_boss': return populatePinnacle();
    case 'blood_convoy': return populateConvoy(start, anchors.filter(p => distance(p, at(bossRoom)) > 1 || anchors.length < 8));
  }
}

// ---- Node 1: The Usurpers' Wake ----

const COURT_RADIUS = 1500, STASIS_RADIUS = 1380;

function populateUsurpers() {
  const run = runtime.deepEcho, { x, y } = carveArena(COURT_RADIUS);
  Object.assign(runtime.player, { x, y: y + COURT_RADIUS - 160 });
  runtime.portalPos = { x, y: y + COURT_RADIUS - 80 };
  runtime.leagues.legions.push({ id: 'echo', x, y, state: 'dormant', radius: 0, scale: 2.4 });
  Object.assign(run, { pylonActivated: false, stasisExiles: [], exilesTotal: dense(60), exilesKilled: 0 });
}

function activatePylon() {
  const run = runtime.deepEcho, [pylon] = runtime.leagues.legions, total = run.exilesTotal, leaders = min(total, 8 + run.totals.extraRares);
  run.pylonActivated = true;
  pylon.state = 'stasis';
  // Even steps between 6 and 35 seconds, dealt out at random, never let the whole crowd loose at once.
  const delays = Array.from({ length: total }, (_, i) => 6 + 29 * (i + random()) / total).sort(() => random() - .5);
  // Five rings with the same gap between neighbours fill the whole circle.
  const rings = [340, 567, 795, 1022, 1250], sum = rings.reduce((a, b) => a + b);
  let placed = 0, share = 0;
  for (const ring of rings) {
    share += ring;
    const count = round(total * share / sum) - placed, turn = random() * 2 * PI;
    for (let i = 0; i < count; i++, placed++) {
      const at = towards(pylon, turn + i / count * 2 * PI, ring);
      const e = spawnEchoExile(at.x, at.y, floor(placed * leaders / total) !== floor((placed + 1) * leaders / total));
      const shell = round(e.maxHp * .12);
      e.inStasis = true;
      e.stasisHp = e.maxStasisHp = shell;
      e.stasis = { enemyId: e.id, inStasis: true, stasisHp: shell, stasisMaxHp: shell, breakDelay: delays[placed], breakRemaining: delays[placed] };
      run.stasisExiles.push(e.stasis);
    }
  }
  pylon.radius = STASIS_RADIUS;
  runtime.totalMapMobs = runtime.enemies.length;
  runtime.effects.push({ type: 'nova', x: pylon.x, y: pylon.y, r: pylon.radius, life: .9, maxLife: .9, color: '#fbbf24' });
  audio.playRitualBell();
  showLootBanner(`${total} EXILES STIR IN STASIS`, 'text-amber-300');
  return true;
}

/** Shatters the shell of a frozen exile, early or on its own. It hunts the player from then on. */
export function releaseExile(e: Enemy) {
  Object.assign(e.stasis, { inStasis: false, stasisHp: 0, breakRemaining: 0 });
  Object.assign(e, { inStasis: false, stasisHp: 0, hunter: true, atkCd: .5, hitFlash: 0, ailments: undefined, bane: undefined });
  runtime.effects.push({ type: 'nova', x: e.x, y: e.y, r: 60, life: .3, maxLife: .3, color: '#fbbf24' });
  spawnFloater(e.x, e.y - 34, 'BROKEN OUT!', '#fbbf24', false);
  audio.playDrop(1);
}

function updateUsurpers(dt: number) {
  const run = runtime.deepEcho;
  for (const e of runtime.enemies) {
    if (!e.inStasis || e.dead || !e.stasis) continue;
    e.stasis.stasisHp = e.stasisHp;
    e.stasis.breakRemaining = max(0, e.stasis.breakRemaining - dt);
    if (!e.stasis.breakRemaining) releaseExile(e);
  }
  if (run.pylonActivated && !run.stasisExiles.some(s => s.inStasis)) runtime.leagues.legions[0].state = 'combat';
}

const LEGION_BURSTS = ['currency', 'armor', 'splinter', 'energy_core', 'unique'];

function legionBurst(at: Point, types: string[]) {
  runtime.effects.push({ type: 'nova', x: at.x, y: at.y, r: 150, life: .5, maxLife: .5, color: '#fbbf24' });
  for (const type of types) dropLegionReward(at.x, at.y, type);
}

function onExileKilled(e: Enemy) {
  const run = runtime.deepEcho, scale = rewardScale(run);
  run.exilesKilled++;
  if (e.rogueExile.isPossessed) legionBurst(e, [pick(LEGION_BURSTS), pick(LEGION_BURSTS)]);
  if (random() < .2 * scale) {
    const rarity = random() < .12 ? 'unique' : 'rare';
    const item = makeJewel(areaItemLevel(), rarity, random() < .4, false, undefined, rollGroundTier(rarity, areaRarity()));
    runtime.groundLoot.push({ kind: 'item', item, x: e.x, y: e.y, tx: e.x + 40, ty: e.y - 30, t: 0 });
  }
  if (run.exilesKilled < run.exilesTotal) return;
  for (let i = 0; i < round(2 * scale); i++) legionBurst(towards(e, i * 2.4, 110), LEGION_BURSTS);
  completeDeepEcho(e);
}

// ---- Node 2: The Unbroken Fog ----

/** Seconds between two patterns: while the boss is sealed, then in each phase. */
const PATTERN_SECONDS = [2.8, 2.4, 2, 1.6];

function fogBlast(boss: Enemy, x: number, y: number, r: number, life: number, color: string, source: string, dmgType = 'cold') {
  if (isWalkable(x, y)) runtime.effects.push({ type: 'telegraph', x, y, r, life, maxLife: life, dmg: boss.dmg * 1.2, dmgType, color, attacker: boss, source });
}

/** Crimson explodes first, gold second. Violet would vanish in the fog. Every pattern leaves a way out and starts at the boss, or beside a player who is far away from it. */
const fogPatterns: ((boss: Enemy, from: Point) => void)[] = [
  // Shockwave: rings with gaps. Step between the circles or walk out.
  (boss, from) => {
    for (const ring of [150, 300, 450, 600, 750]) for (let n = floor(2 * PI * ring / 134), i = 0; i < n; i++) {
      const a = i / n * 2 * PI + ring;
      fogBlast(boss, from.x + ring * cos(a), from.y + ring * sin(a), 58, .9 + ring / 500, '#ef4444', 'Fog Shockwave');
    }
  },
  // Rain: keep moving.
  boss => {
    const p = runtime.player;
    for (let i = 0; i < 16; i++) {
      const a = random() * 2 * PI, r = i % 4 ? 90 + random() * 340 : random() * 50;
      fogBlast(boss, p.x + r * cos(a), p.y + r * sin(a), 80, .9 + i * .09, '#ef4444', 'Falling Memories', 'chaos');
    }
  },
  // Beams: four arms sweep after a warning. Run with the sweep or slip behind it.
  (boss, from) => {
    const start = Math.atan2(runtime.player.y - from.y, runtime.player.x - from.x) + PI / 4, side = random() < .5 ? 1 : -1;
    for (let i = 0; i < 4; i++) {
      const angle = start + i * PI / 2, tip = angle + side * .55;
      runtime.effects.push({ type: 'lunge_line', x: from.x, y: from.y, x2: from.x + 950 * cos(tip), y2: from.y + 950 * sin(tip), r: 26, reach: 950,
        life: 2, maxLife: 2, sweep: side, angle, color: '#fbbf24', hot: '#ef4444', dmg: boss.dmg * 1.2, attacker: boss, source: 'Sweeping Regret' });
    }
  },
  // Checkerboard: the free cells explode second.
  boss => {
    const { x, y } = runtime.player;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++)
      fogBlast(boss, x + i * 150, y + j * 150, 72, (i + j) % 2 ? 1.9 : 1.05, (i + j) % 2 ? '#fbbf24' : '#ef4444', 'Shattered Mirror');
  },
  // Cage: leave the middle, then stay off the ring.
  boss => {
    const { x, y } = runtime.player, gap = random() * 2 * PI;
    fogBlast(boss, x, y, 190, 1.25, '#ef4444', 'Closing Silence', 'chaos');
    for (let i = 2; i < 15; i++) fogBlast(boss, x + 270 * cos(gap + i / 16 * 2 * PI), y + 270 * sin(gap + i / 16 * 2 * PI), 60, 2, '#fbbf24', 'Closing Silence', 'chaos');
  },
  // Spiral of bullets from the boss itself.
  () => { runtime.deepEcho.data.spiral = { left: 22, cd: 0, angle: random() * 2 * PI, turn: random() < .5 ? .19 : -.19 }; }
];

function castPattern(boss: Enemy) {
  const { data } = runtime.deepEcho, p = runtime.player, far = distance(p, boss) > 850;
  // Bullets would not reach a distant player.
  const pool = fogPatterns.map((_, i) => i).filter(i => i !== data.last && !(far && i === 5));
  data.last = pick(pool);
  fogPatterns[data.last](boss, far ? towards(p, random() * 2 * PI, 320) : boss);
}

function tickSpiral(boss: Enemy, dt: number) {
  const { data } = runtime.deepEcho, s = data.spiral;
  if (!s || (s.cd -= dt) > 0) return;
  s.cd = .11;
  s.angle += s.turn;
  for (let i = 0; i < 5; i++) fireEnemyProjectile(boss.x, boss.y, s.angle + i / 5 * 2 * PI, 300, boss.dmg * .8,
    { life: 4, color: '#e9e4ff', r: 9, dmgType: 'cold', spell: true, attacker: boss, source: 'Spiral of Whispers' });
  if (!--s.left) data.spiral = null;
}

function onPillarKilled(pillar: Enemy) {
  const run = runtime.deepEcho, boss: Enemy = run.data.boss;
  run.pillarsDestroyed++;
  runtime.effects.push({ type: 'nova', x: pillar.x, y: pillar.y, r: 260, life: .6, maxLife: .6, color: '#c4b5fd' });
  audio.playMirrorReflect();
  if (run.pillarsDestroyed < 4) return showLootBanner(`PILLAR ${run.pillarsDestroyed} / 4 DESTROYED`, 'text-violet-200');
  boss.sealed = false;
  showLootBanner('THE SHIELD BREAKS · Kill The Unanswered', 'text-rose-300');
}

function updateFog(dt: number) {
  const run = runtime.deepEcho, boss: Enemy = run.data.boss;
  updateDelirium(dt);
  if (run.completed || boss.dead) return;
  // Neither knockback nor blinks may move the boss or its pillars.
  for (const { e, x, y } of run.data.home) Object.assign(e, { x, y });
  run.data.patternCd -= dt;
  if (run.data.patternCd <= 0) {
    run.data.patternCd = PATTERN_SECONDS[boss.sealed ? 0 : run.deliriumPhase + 1];
    castPattern(boss);
    if (run.deliriumPhase === 2) castPattern(boss);
  }
  tickSpiral(boss, dt);
  while (run.deliriumPhase < 2 && boss.hp / boss.maxHp <= [.66, .33][run.deliriumPhase]) {
    run.deliriumPhase++;
    audio.playDeliriumTierUp();
    spawnFloater(boss.x, boss.y - 60, 'THE FOG ANSWERS', '#e9e4ff', true);
    fogPatterns[0](boss, boss);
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
    const rarity = random() < .7 ? 'rare' : 'magic';
    const item = makeJewel(areaItemLevel(), rarity, true, false, undefined, rollGroundTier(rarity, areaRarity()));
    runtime.groundLoot.push({ kind: 'item', item, x: boss.x, y: boss.y, tx: boss.x + 90 * cos(i), ty: boss.y + 90 * sin(i), t: 0 });
  }
  const orbs = ['chaos', 'exalted', 'alchemy', 'vaal', 'regal', 'scouring'];
  eruptLoot(boss, orbs.map(curId => ({ curId, amt: max(1, round((curId === 'exalted' || curId === 'vaal' ? 2 : 5) * scale)) })));
  completeDeepEcho(boss);
}

// ---- Node 3: The Green Maw ----

const MAW_SECONDS = 40, MAW_MOBS = 425, MAW_BURST = 25, PIT_WAVES = [80, 60];

function populateMaw(start: Point, anchors: Point[]) {
  const run = runtime.deepEcho, middle = { x: runtime.mapW * TILE_SIZE / 2, y: runtime.mapH * TILE_SIZE / 2 };
  let hand = middle;
  // An obstacle may cover the exact centre.
  for (let r = 0; r < 600 && !isWalkable(hand.x, hand.y); r += 24)
    for (let i = 0; i < 12 && !isWalkable(hand.x, hand.y); i++) hand = { x: middle.x + r * cos(i * PI / 6), y: middle.y + r * sin(i * PI / 6) };
  // From the centre outwards, so the wave keeps opening pits on all sides.
  const pits = [...anchors, start].sort((a, b) => distance(a, middle) - distance(b, middle)).slice(0, 16);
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
      spawnRing(pit, dense(PIT_WAVES[0]), 280, ['stalker', 'juggernaut', 'bats', 'golem'], { isAbyss: true, abyssId: pit.id }, 4);
      pit.pitWave = 1;
      if (pits.every(o => o.state !== 'waiting')) while (run.data.bossesSpawned < run.breachBossesTotal) spawnBreachBoss(pit);
    } else if (pit.state === 'fighting') {
      const left = alive(mine);
      if (pit.pitWave === 1 && left <= PIT_WAVES[0] / 4) {
        pit.pitWave = 2;
        spawnRing(pit, dense(PIT_WAVES[1]), 280, ['stalker', 'weaver', 'juggernaut', 'golem'], { isAbyss: true, abyssId: pit.id }, 4);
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
      for (let i = 0; i < MAW_BURST; i++) {
        const a = random() * 2 * PI, r = 280 + random() * 330, x = p.x + r * cos(a), y = p.y + r * sin(a);
        if (distance({ x, y }, hand) < hand.radius && isWalkable(x, y))
          spawnLeagueMob(x, y, next(), random() < .03 ? 'rare' : random() < .3 ? 'magic' : 'normal', { isBreach: true, breachId: 1, hunter: true });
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

// The train ignores monster action speed. It outruns a slow hero, so it falls back to TRAIN_WAIT
// while the hero trails near the edge of the ring or outside it.
const TRAIN_SPEED = 336, TRAIN_WAIT = 112, TETHER_RADIUS = 650, SWARM_MOBS = 170, SWARM_BURST = 16;
/** Monsters per buried marker, against an ordinary expedition. */
const SITE_HORDE = 3;
const WARDENS = ['Olmec, Warden of the Depot', 'Sister Cinder, the Last Mourner', 'The Gilded Stoker'];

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
  const count = 2 * min(12, 9 + run.totals.extraEvents + Number(run.totals.pack > 0));
  const sites = Array.from({ length: count }, (_, i) => {
    const d = 900 + (length - 1650) * i / (count - 1), p = railPoint(rail, d);
    return { d, ...towards(p, p.angle + (i % 2 ? PI / 2 : -PI / 2), 120), major: i % 6 === 5 };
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
  Object.assign(run.data, { rail, length, sites, d: 240, next: 0, pause: 0, waveCd: 0, wardens: null });
  // Sentries at the platform keep the remnant choice from being free.
  spawnRing(railPoint(rail, 900), 12 * T17_PACK, 190, runtime.biome.mobs, { isAfterlight: true, afterlightId: 1 }, 1);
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
  detonateExpeditionCharge(ex, index, SITE_HORDE);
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
  if (data.wardens) return updateWardens();
  const back = railPoint(data.rail, data.d).angle;
  const lagging = distance(p, al) > al.auraR * .75 && (p.x - al.x) * cos(back) + (p.y - al.y) * sin(back) < 0;
  run.trainSpeed = data.pause ? 0 : lagging ? TRAIN_WAIT : TRAIN_SPEED * min(1, .4 + data.d / 1200);
  data.d = min(data.length, data.d + run.trainSpeed * dt);
  const pos = railPoint(data.rail, data.d);
  run.trainProgress = al.progress = data.d / data.length;
  al.curX = al.x = ex.x = pos.x;
  al.curY = al.y = ex.y = pos.y;
  al.segIdx = pos.segment;

  const site = data.sites[data.next];
  if (site && data.d >= site.d) {
    excavate(data.next++);
    if (site.major) data.pause = 1.2;
  }
  al.inAura = distance(p, pos) <= al.auraR;
  run.tetherGrace = min(1, max(0, run.tetherGrace + (al.inAura ? dt / TETHER_REFILL_SECONDS : -dt / run.tetherMaxSec)));
  if (run.tetherGrace <= 0) {
    al.state = 'done';
    return failDeepEcho('THE TETHER SNAPS · All cargo is lost. Use the portal to leave.');
  }
  data.waveCd -= dt;
  if (data.waveCd <= 0) {
    data.waveCd = .5;
    // Whatever the train has left far behind makes room for new hunters ahead.
    for (const e of runtime.enemies) if (e.echoSwarm && distance(e, p) > 1500) e.dead = true;
    const room = dense(SWARM_MOBS) - alive(e => e.echoSwarm);
    if (room > 0) swarm(p, min(room, dense(SWARM_BURST)), 380, 680, ['revenant', 'cultist', 'stalker', 'weaver'],
      { isAfterlight: true, afterlightId: 1, echoSwarm: true }, pos.angle);
  }
  if (data.d >= data.length) {
    al.state = 'done';
    audio.playAfterlightBell();
    showLootBanner('THE FINAL DEPOT · Kill the three Wardens', 'text-amber-200');
    data.wardens = WARDENS.map((customName, i) => {
      const at = towards(pos, i / 3 * 2 * PI, 220);
      return spawnLeagueMob(at.x, at.y, ['juggernaut', 'cultist', 'revenant'][i], 'rare',
        { isAfterlight: true, afterlightId: 1, isLeagueBoss: true, hunter: true, customName });
    });
  }
}

/** The tether no longer matters at the depot. The cargo erupts once all three Wardens are dead. */
function updateWardens() {
  const run = runtime.deepEcho, al = runtime.leagues.afterlights[0], depot = { x: al.curX, y: al.curY };
  run.tetherGrace = 1;
  if (run.data.wardens.some((e: Enemy) => !e.dead)) return;
  const scale = rewardScale(run);
  for (let i = 0; i < round(8 * scale); i++) bankLoot({ rarityBonus: 2.8, opts: { source: 'expedition', rarity: 'rare', tierBoost: .8 } });
  eruptLoot(depot, [{ curId: 'expedition_artifact', amt: round(20 * scale) }, { curId: 'expedition_coin', amt: round(3 * scale) }]);
  completeDeepEcho(depot);
}

// ---- Node 5: The Blood Convoy ----

const CONVOY_RADIUS = 1200, OPEN_SECONDS = 1.75, SLIDE_SECONDS = .9;
/** Four waves, three seconds apart. Monsters beyond the limit wait until there is room. */
const WAVES = 4, WAVE_SECONDS = 3, WAVE_MOBS = [400, 520, 660, 800], CAR_MOBS = [80, 100, 130, 160], RITUAL_LIFE = [1, 1.4, 1.8, 2.3], CONVOY_LIMIT = 2200;

function populateConvoy(start: Point, anchors: Point[]) {
  const run = runtime.deepEcho, rituals = spread(anchors.filter(p => distance(p, start) > 700), 4, start)
    .sort((a, b) => distance(a, start) - distance(b, start));
  rituals.forEach(({ x, y }, i) => {
    const id = i + 1, cars = [2, 3, 3, 4][i] + run.totals.extraEvents;
    runtime.leagues.rituals.push({ id, x, y, state: 'guarded', wave: 0, maxWaves: WAVES, waveCd: 0, r: CONVOY_RADIUS, blessedPets: [], dropMult: 1 });
    spawnRing({ x, y }, 24 * T17_PACK, 260, runtime.biome.mobs, { ritualGuardId: id, customName: 'Bloodsworn Outrider' }, 1);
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
  rt.wave = 0;
  Object.assign(run.data, { clock: 0, waiting: 0 });
  runtime.ritual.activeAltarId = rt.id;
  const cars = runtime.leagues.outlaws.filter(c => c.ritualId === rt.id), turn = random() * 2 * PI;
  cars.forEach((car, i) => {
    const a = turn + i / cars.length * 2 * PI, stop = towards(rt, a, rt.r * (car.ghost ? .3 : .5));
    Object.assign(car, { state: 'escort', stop, from: { x: stop.x + 420 * cos(a + .5), y: stop.y + 420 * sin(a + .5) }, slide: SLIDE_SECONDS, openAt: 2.5 + 7 * i / cars.length, label: car.ghost ? 'Ghost Car' : 'Armored Car' });
    car.pts = [car.from, stop];
    Object.assign(car, car.from);
  });
  run.activeRitualIdx = rt.id - 1;
  run.carsArmedThisRitual = 0;
  run.carsTotalThisRitual = cars.filter(c => !c.ghost).length;
  run.data.tributeBefore = runtime.ritual.tribute;
  if (rt.id === 4) raiseGhosts(rt, run.data.fallen.slice(-6));
  audio.playRitualBell();
  audio.playOutlawSiren();
  showLootBanner(`RITUAL ${rt.id} · Survive the flood`, 'text-rose-300');
  return true;
}

/** Every further ritual has tougher monsters. */
function harden(rt, mobs: Record<string, any>[]) {
  const k = RITUAL_LIFE[rt.id - 1];
  for (const e of mobs) for (const key of ['hp', 'maxHp', 'es', 'maxEs']) e[key] *= k;
  return mobs;
}

function ambush(rt, at: Point, count: number) {
  const mobs = harden(rt, spawnRing(at, dense(count), 240, runtime.biome.mobs,
    { ritualWaveId: rt.id, isOutlaw: true, outlawRole: 'courier', customName: 'Outlaw Ambusher', hunter: true }, 1));
  Object.assign(mobs[0], { outlawRole: 'enforcer', name: pick(['Bonecutter', 'Red Ledger', 'Slag', 'Widowmaker']) + ', Convoy Lieutenant' });
}

function raiseGhosts(at: Point, fallen: { type: string; name: string }[]) {
  fallen.forEach(({ type, name }, i) => {
    const p = towards(at, i / fallen.length * 2 * PI, 210);
    spawnLeagueMob(p.x, p.y, type, 'rare', { ritualWaveId: 4, echoGhost: true, hunter: true, customName: 'Ghost of ' + name });
  });
}

const STANCE_WARN = 5, STANCE_HOLD = 2, STANCE_STUN = 3;

/** The altar demands movement, then stillness, in turns. Each demand counts down before it is enforced. */
function tickStance(dt: number) {
  const run = runtime.deepEcho, p = runtime.player;
  const s = run.stance ??= { kind: 'move', phase: 'warn', left: STANCE_WARN, fault: 0, x: p.x, y: p.y };
  const step = distance(p, s);
  s.x = p.x;
  s.y = p.y;
  s.left -= dt;
  if (s.phase === 'warn') {
    if (s.left > 0) return;
    Object.assign(s, { phase: 'hold', left: STANCE_HOLD, fault: 0 });
    audio.playPinnacleWarning();
    return;
  }
  // A moment to react: .4 seconds of rest, or 90 units of movement.
  s.fault += s.kind === 'move' ? step < 30 * dt ? dt / .4 : 0 : step / 90;
  const failed = s.fault >= 1;
  if (failed) {
    p.stunT = STANCE_STUN;
    runtime.effects.push({ type: 'nova', x: p.x, y: p.y, r: 110, life: .45, maxLife: .45, color: '#fbbf24' });
    spawnFloater(p.x, p.y - 46, 'STUNNED', '#fbbf24', true);
    audio.playEnemySlam();
  }
  if (failed || s.left <= 0) Object.assign(s, { kind: s.kind === 'move' ? 'stand' : 'move', phase: 'warn', left: STANCE_WARN, fault: 0 });
}

function updateConvoy(dt: number) {
  const run = runtime.deepEcho, { data } = run, p = runtime.player;
  if (run.lootless) runtime.ritual.tribute = 0;
  if (data.market > 0 && (data.market -= dt) <= 0) openModal('ritual');
  const rt = runtime.leagues.rituals.find(r => r.state === 'active');
  if (!rt) return;
  // The ring holds the player like every other ritual.
  const d = distance(p, rt), limit = rt.r - 16;
  if (d > limit) {
    p.x = rt.x + (p.x - rt.x) / d * limit;
    p.y = rt.y + (p.y - rt.y) / d * limit;
  }
  tickStance(dt);
  data.clock += dt;
  if (rt.wave < WAVES && data.clock >= rt.wave * WAVE_SECONDS) {
    data.waiting += dense(WAVE_MOBS[rt.id - 1]);
    rt.wave++;
    audio.playRitualBell();
  }
  const living = alive(e => e.ritualWaveId === rt.id), arrivals = min(data.waiting, 80, CONVOY_LIMIT - living);
  if (arrivals > 0) data.waiting -= harden(rt, swarm(rt, arrivals, 200, rt.r - 40, runtime.biome.mobs, { ritualWaveId: rt.id, customName: 'Bloodsworn' })).length;
  data.hudCd = (data.hudCd || 0) - dt;
  if (data.hudCd <= 0) {
    data.hudCd = .5;
    updateHUD();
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
    } else if (car.state === 'dormant' && data.clock >= car.openAt) {
      Object.assign(car, { state: 'escort', arm: OPEN_SECONDS, label: 'Opening' });
      audio.playExpeditionFuse();
    } else if (car.arm > 0) {
      car.arm = max(0, car.arm - dt);
      car.progress = 1 - car.arm / OPEN_SECONDS;
      if (car.arm) continue;
      car.state = 'finale';
      car.label = 'Open';
      run.carsArmedThisRitual++;
      data.armed++;
      run.contrabandBonus += .12 * scale;
      runtime.ritual.tribute += round(90 * scale);
      runtime.effects.push({ type: 'nova', x: car.x, y: car.y, r: 130, life: .4, maxLife: .4, color: '#fbbf24' });
      audio.playOutlawSiren();
      ambush(rt, towards(car, Math.atan2(rt.y - car.y, rt.x - car.x), 110), CAR_MOBS[rt.id - 1]);
      updateHUD();
    }
  }
  if (rt.wave < WAVES || data.waiting || run.carsArmedThisRitual < run.carsTotalThisRitual || alive(e => e.ritualWaveId === rt.id)) return;
  rt.state = 'done';
  run.stance = null;
  runtime.ritual.activeAltarId = null;
  runtime.ritual.completed++;
  run.ritualsCompleted++;
  run.activeRitualIdx = null;
  runtime.ritual.tribute += round((runtime.ritual.tribute - data.tributeBefore) * (run.contrabandBonus + scale - 1));
  run.tributePool = runtime.ritual.tribute;
  for (const car of runtime.leagues.outlaws) if (car.ritualId === rt.id) car.state = 'done';
  if (run.ritualsCompleted === run.ritualsTotal) {
    runtime.ritual.freeRerolls += data.armed;
    // Without tribute there is nothing to trade.
    if (!run.lootless) data.market = 2;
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
    case 'usurpers_wake': updateUsurpers(dt); break;
    case 'pinnacle_boss': updatePinnacle(dt); break;
    case 'unbroken_fog': updateFog(dt); break;
    case 'green_maw': updateMaw(dt); break;
    case 'mourning_engine': updateEngine(dt); break;
    case 'blood_convoy': updateConvoy(dt); break;
  }
  // A fatal hit has already sent the player back to the Sanctuary.
  if (runtime.deepEcho !== run) return;
  tickEruptions();
  const [art, message] = deepEchoStatus();
  setLeaguePill(message, art);
}

export function deepEchoStatus(): [LeagueArt | null, string] {
  const run = runtime.deepEcho;
  if (run.objectiveFailed) return [null, 'Objective failed · [T] Return to the Sanctuary'];
  if (run.completed) return [null, 'Echo answered · [T] Return to the Sanctuary'];
  switch (run.nodeId) {
    case 'usurpers_wake': return ['legion', run.pylonActivated ? `Exiles Remaining: ${run.exilesTotal - run.exilesKilled} / ${run.exilesTotal}`
      : 'Reach the giant pylon at the centre · [F] Awaken'];
    case 'pinnacle_boss': return [null, pinnacleStatus()];
    case 'unbroken_fog': return ['delirium', run.data.boss.sealed ? `Pillars: ${run.pillarsDestroyed} / 4 • The boss is shielded` : `Kill ${run.data.boss.name} • Phase ${run.deliriumPhase + 1} / 3`];
    case 'green_maw': return ['breach', run.breachHandOpened
      ? `Pits: ${run.abyssPitsCleared} / ${run.abyssPitsTotal} | Bosses: ${run.breachBossesKilled} / ${run.breachBossesTotal}`
      : 'Reach the giant hand at the centre · [F] Open'];
    case 'mourning_engine': return ['afterlight', run.data.wardens
      ? `Wardens slain: ${run.data.wardens.filter((e: Enemy) => e.dead).length} / 3 • Cargo: ${run.cargoLootBuffer.length}` : run.trainStarted
      ? `Depot: ${floor(run.trainProgress * 100)}% • Tether: ${Math.ceil(run.tetherGrace * 100)}% • Cargo: ${run.cargoLootBuffer.length}`
      : `Track Remnants: ${run.remnantsChosen.length} / 3 [F] • Pull the lever at the train [F]`];
    case 'blood_convoy': return ['ritual', run.activeRitualIdx === null ? `Ritual ${run.ritualsCompleted} / ${run.ritualsTotal} • Find the next altar`
      : `Ritual ${run.activeRitualIdx + 1} / ${run.ritualsTotal} • Wave ${runtime.leagues.rituals[run.activeRitualIdx].wave} / ${WAVES} • Cars Open: ${run.carsArmedThisRitual} / ${run.carsTotalThisRitual}`];
  }
}

/** Handles [F] at the player, or a click at `point`. */
export function interactDeepEcho(point?: Point) {
  const run = runtime.deepEcho, p = runtime.player;
  if (!run) return false;
  const near = (o: Point, size = 0) => distance(o, p) < (point ? 150 : 130) + size && (!point || distance(o, point) < 60 + size);
  switch (run.nodeId) {
    case 'usurpers_wake': return !run.pylonActivated && near(runtime.leagues.legions[0], 50) && activatePylon();
    case 'green_maw': return near(runtime.leagues.breaches[0]) && openHand();
    case 'mourning_engine': {
      if (run.trainStarted) return false;
      const rm = runtime.leagues.expeditions[0].remnants.filter(o => !o.detonated && near(o)).sort((a, b) => distance(a, p) - distance(b, p))[0];
      const train = runtime.leagues.afterlights[0];
      if (rm && (point || distance(rm, p) < distance(train, p))) return chooseRemnant(rm);
      return near(train) && startTrain();
    }
    case 'blood_convoy': {
      const rt = runtime.leagues.rituals.find(r => near(r) && r.state !== 'guarded' && r.state !== 'active');
      if (rt?.state === 'done') { if (run.lootless) return false; openModal('ritual'); return true; }
      return !!rt && startConvoyRitual(rt);
    }
  }
  return false;
}

export function onDeepEchoEnemyKilled(e: Enemy) {
  const run = runtime.deepEcho;
  if (!run || run.objectiveFailed) return;
  if (e.isBoss && run.nodeId === 'unbroken_fog' && !run.completed) onFogBossKilled(e);
  if (e.echoPillar) onPillarKilled(e);
  if (e.stasis) onExileKilled(e);
  if (run.nodeId === 'pinnacle_boss') onPinnacleEnemyKilled(e);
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
export function deepEchoPings(): (Point & { color: string; skull?: boolean })[] {
  const run = runtime.deepEcho;
  if (!run || run.completed || run.objectiveFailed) return [];
  const live = (test: (e: Enemy) => unknown, color: string) => runtime.enemies.filter(e => !e.dead && test(e)).map(({ x, y }) => ({ x, y, color }));
  switch (run.nodeId) {
    case 'usurpers_wake': return !run.pylonActivated ? [{ x: runtime.leagues.legions[0].x, y: runtime.leagues.legions[0].y, color: '#fbbf24' }]
      : run.exilesTotal - run.exilesKilled <= 5 ? live(e => e.stasis, '#fb7185').map(p => ({ ...p, skull: true })) : [];
    case 'pinnacle_boss': return pinnaclePings();
    case 'unbroken_fog': return run.data.boss.sealed ? live(e => e.echoPillar, '#c4b5fd') : live(e => e.isBoss, '#e9e4ff');
    case 'green_maw': return run.breachHandOpened
      ? [...runtime.leagues.abysses.filter(a => a.state === 'fighting').map(a => ({ x: a.headX, y: a.headY, color: '#4ade80' })), ...live(e => e.echoBoss, '#e879f9')]
      : [{ x: runtime.leagues.breaches[0].x, y: runtime.leagues.breaches[0].y, color: '#4ade80' }];
    case 'mourning_engine': return [{ x: runtime.leagues.afterlights[0].curX, y: runtime.leagues.afterlights[0].curY, color: '#fbbf24' }];
    case 'blood_convoy': return runtime.leagues.rituals.filter(r => r.state === 'guarded' || r.state === 'ready').map(({ x, y }) => ({ x, y, color: '#fb7185' }));
  }
}
