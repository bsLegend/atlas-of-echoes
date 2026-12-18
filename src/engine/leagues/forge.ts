import { BIOMES } from '../../data/biomes';
import { TILE_SIZE } from '../../data/constants';
import { audio } from '../../render/audio';
import { FORGE, FORGE_MILESTONES, TRIALS, type Boon, type ForgeOrb } from '../../data/forge';
import { computeMapTotals } from '../../data/mapMods';
import { Engine3D } from '../../render/engine3d';
import { saveGame } from '../../state/save';
import { runtime, state } from '../../state/store';
import { recordCurrencyDrop } from '../../state/tracker';
import { showLootBanner, updateHUD } from '../../ui/hud';
import { openModal } from '../../ui/modals/modalManager';
import { enterHideout } from '../mapGen';
import { rebuildSpatial } from '../spatial';
import { spawnLeagueMob } from './shared';

type Trial = typeof TRIALS[number];
type Offer = { trial: Trial, until: number, orb: ForgeOrb, amount: number, boon?: Boon };
export interface ForgeRun {
  heat: number;
  gates: number;
  wave: number;
  offers: Offer[];
  active: Offer[];
  pending?: Offer;
  queued: number;
  timer: number;
  chest: Partial<Record<ForgeOrb, number>>;
  coffer?: { type: 'forge_chest', x: number, y: number, opened: boolean };
  gold: number;
  bonus: number;
  protected: boolean;
  summoned: boolean;
  bossWave: number;
}

const size = 17;
const center = size * TILE_SIZE / 2;
const gates = [0, 3, 1, 4, 2, 5].map(i => ({
  x: center + Math.cos(i * Math.PI / 3) * 340,
  y: center + Math.sin(i * Math.PI / 3) * 340
}));

export function bossChance(run: ForgeRun, wave: number) {
  return run.bossWave || wave % 5 ? 0 : Math.min(100, wave + (run.summoned ? 40 : 0));
}

export function forgeClears() {
  // Echoes Eternal tracks all T16 clears up to 25, including repeats.
  const progress = state.atlasQuestProgress;
  const done = state.completedAtlasQuests;
  return Math.min(FORGE.requiredClears, Math.max(progress.aq_eth16 || 0, progress.aq_t16 || 0,
    progress.aq_pin16 || 0, state.atlasT16Biomes.length,
    done.includes('aq_eth16') || done.includes('aq_t16') ? FORGE.requiredClears : 0));
}

export function forgeRewards(run: ForgeRun, wave: number) {
  const scale = 1 + .5 * (run.heat - 1) + run.bonus;
  const chaos = Math.floor((12 + wave) * scale);
  const milestone = FORGE_MILESTONES[wave];
  return { chaos, milestone, scale: scale * (1 + (wave - 1) / 25) };
}

function rollOffers(run: ForgeRun): Offer[] {
  const pool = [...TRIALS];
  const wave = run.wave + 1;
  const { scale } = forgeRewards(run, wave);
  const boon: Boon = !run.protected && Math.random() < .04 ? 'ward'
    : !run.summoned && !run.bossWave && wave < 60 && Math.random() < .4 ? 'summon' : 'bounty';
  const pick = () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
  return [
    { trial: pick(), until: wave, orb: Math.random() < .5 ? 'vaal' : 'exalted', amount: Math.floor(4 * scale) },
    { trial: pick(), until: Math.min(wave + 2, FORGE.waves), orb: Math.random() < .5 ? 'annulment' : 'exalted', amount: Math.floor(7 * scale) },
    { trial: pick(), until: FORGE.waves, orb: 'divine', amount: Math.floor(scale), boon: wave === FORGE.waves ? undefined : boon }
  ];
}

export function canEnterForge() {
  return runtime.mode === 'hideout' && !runtime.forge && forgeClears() >= FORGE.requiredClears &&
    state.currencies.alchemy >= FORGE.cost;
}

export function enterForge(heat: number) {
  if (!canEnterForge() || !FORGE.heats.includes(heat)) return false;
  const run: ForgeRun = {
    heat, gates: 2, wave: 0, queued: 0, timer: 0, active: [], offers: [],
    chest: {}, gold: 0, bonus: 0, protected: false, summoned: false, bossWave: 0
  };
  run.offers = rollOffers(run);
  state.currencies.alchemy -= FORGE.cost;
  enterHideout(); // Discard training effects and restore flasks before the first wave.
  const tier = 16;
  const grid = new Uint8Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (Math.hypot(x - 8, y - 8) <= 7) grid[y * size + x] = 1;
  }
  Object.assign(runtime, {
    forge: run, mode: 'map', biome: { ...BIOMES.find(b => b.id === 'ashen_wood'), name: 'The Great Forge' },
    mapTier: tier, monsterLevel: state.level + (tier - 1) * 2, mapMods: [], mapBlessedPets: [],
    mapStats: computeMapTotals([]), mapTime: 0, totalMapMobs: 0, mapW: size, mapH: size, grid,
    explored: new Uint8Array(size * size).fill(1),
    props: gates.map((g, seed) => ({ ...g, type: 'brazier', seed, color: '#fb923c' }))
  });
  runtime.player.x = runtime.player.y = center;
  document.getElementById('zoneTitle').textContent = 'The Great Forge · T' + tier;
  document.getElementById('zoneSub').textContent = 'Heat ' + heat + ' · [F] War Chest';
  document.getElementById('minimapBox').classList.remove('in-hideout');
  document.getElementById('btnPortal').classList.remove('hidden');
  rebuildSpatial();
  if (Engine3D.active) Engine3D.rebuildLevel();
  updateHUD();
  saveGame();
  return true;
}

function total(run: ForgeRun, key: 'life' | 'speed' | 'damage' | 'count' | 'rares') {
  return run.active.reduce((sum, o) => sum + (o.trial[key] || 0), 0);
}

export function forgeDifficulty(run: ForgeRun, wave: number) {
  return {
    life: (1 + .1 * (wave - 1)) * (1 + .6 * (run.heat - 1)) * (1 + total(run, 'life')),
    damage: (1 + .03 * (wave - 1)) * (1 + .2 * (run.heat - 1)) * (1 + total(run, 'damage'))
  };
}

export function startForgeWave(index: number) {
  const run = runtime.forge;
  if (!run || run.coffer || run.pending || !run.offers[index] || run.wave >= FORGE.waves) return false;
  run.pending = run.offers[index];
  run.active.push(run.pending);
  run.offers = [];
  run.wave++;
  if (Math.random() * 100 < bossChance(run, run.wave)) run.bossWave = run.wave;
  run.queued = Math.min(290, 22 + run.wave + total(run, 'count') + total(run, 'rares'));
  runtime.totalMapMobs = run.queued + Number(run.bossWave === run.wave);
  run.timer = 0;
  return true;
}

function spawn(run: ForgeRun, gate: number, boss = false) {
  const pos = gates[gate];
  const rarity = run.queued <= total(run, 'rares') || run.queued % 12 === 0 ? 'rare'
    : run.queued % 4 === 0 ? 'magic' : 'normal';
  const types = runtime.biome.mobs;
  const mob = spawnLeagueMob(pos.x, pos.y, boss ? 'juggernaut' : types[Math.floor(Math.random() * types.length)],
    rarity, { aggroRange: 1500, ...(boss ? { isLeagueBoss: true, hammerCd: 2, customName: 'Vorr, the Siege Smith' } : {}) });
  const { life, damage } = forgeDifficulty(run, run.wave);
  mob.hp = mob.maxHp *= life;
  mob.es = mob.maxEs *= life;
  mob.speed *= 1 + Math.min(2, total(run, 'speed'));
  mob.dmg *= damage;
}

function grant(id: string, amount: number) {
  state.currencies[id] = (state.currencies[id] || 0) + amount;
  recordCurrencyDrop(id, amount);
}

export function updateForge(dt: number) {
  const run = runtime.forge;
  if (!run?.pending) return;
  if (run.queued) {
    run.timer -= dt;
    if (run.timer > 0 || runtime.enemies.length >= 100) return;
    if (run.bossWave === run.wave && run.queued === runtime.totalMapMobs - 1) spawn(run, 0, true);
    for (let i = 0; i < run.gates && run.queued; i++, run.queued--) spawn(run, i);
    run.timer = .6 - .0025 * run.wave;
    return;
  }
  if (runtime.enemies.some(e => !e.dead)) return;
  const { orb, amount, boon } = run.pending;
  run.pending = undefined;
  const { chaos, milestone } = forgeRewards(run, run.wave);
  const add = (id: ForgeOrb, n: number) => { run.chest[id] = (run.chest[id] || 0) + n; };
  add('chaos', chaos);
  add(orb, amount);
  if (milestone) add(...milestone);
  if (run.bossWave === run.wave) add('divine', 5 * run.heat);
  if (boon === 'ward') run.protected = true;
  if (boon === 'summon') run.summoned = true;
  if (boon === 'bounty') run.bonus += .25;
  run.active = run.active.filter(o => o.until > run.wave);
  if (run.wave < FORGE.waves) run.offers = rollOffers(run);
  const gold = run.heat * (100 + 20 * run.wave);
  grant('gold', gold);
  run.gold += gold;
  state.forgeBest = Math.max(state.forgeBest || 0, run.wave);
  Object.assign(runtime, { enemyProjs: [], projectiles: [], effects: [], hazards: [], pendingEchoCasts: [], pendingBarrageShots: [] });
  runtime.player.bleedT = runtime.player.exilePoison = 0;
  saveGame();
  updateHUD();
  if (run.wave === FORGE.waves) summonChest();
  else openModal('forge');
}

export function summonChest() {
  const run = runtime.forge;
  if (!run?.wave || run.pending || run.coffer) return false;
  run.offers = [];
  run.active = [];
  // Keep the lid clear of a player fighting directly on the centre seal.
  const dx = runtime.player.x - center, dy = runtime.player.y - center;
  const offset = Math.hypot(dx, dy) < 70 ? (dy < 0 ? 90 : -90) : 0;
  run.coffer = { type: 'forge_chest', x: center, y: center + offset, opened: false };
  runtime.props.push(run.coffer);
  document.getElementById('zoneSub').textContent = 'Open the War Chest at the centre [F]';
  if (Engine3D.active) Engine3D.rebuildLevel();
  showLootBanner('Wave ' + run.wave + ' cleared · Your War Chest awaits', 'text-amber-300');
  return true;
}

function payChest(run: ForgeRun) {
  for (const [id, amount] of Object.entries(run.chest)) grant(id, amount);
}

export function openForgeChest() {
  const run = runtime.forge;
  const chest = run?.coffer;
  if (!chest || chest.opened) return false;
  if (Math.hypot(runtime.player.x - chest.x, runtime.player.y - chest.y) > 125) {
    showLootBanner('Move closer to the War Chest at the centre', 'text-amber-300');
    return false;
  }
  chest.opened = true;
  payChest(run);
  saveGame();
  updateHUD();
  document.getElementById('zoneSub').textContent = '[F] View spoils · [T] Return to Hideout';
  audio.playDrop(5);
  for (let i = 0; i < 50; i++) {
    const angle = Math.random() * Math.PI * 2;
    runtime.particles.push({ x: chest.x, y: chest.y, vx: Math.cos(angle) * 145, vy: Math.sin(angle) * 145,
      color: i % 2 ? '#fbbf24' : '#fff1be', life: .35 + Math.random() * .6, sz: 4 });
  }
  showLootBanner('War Chest collected · [F] View spoils · [T] Return', 'text-amber-300');
  return true;
}

export function settleForge(outcome: 'exit' | 'death' | 'retreat' = 'exit') {
  const run = runtime.forge;
  if (!run || (outcome === 'exit' && run.wave && !run.coffer?.opened)) return;
  const keep = run.coffer?.opened || (outcome === 'death' && run.protected);
  if (keep && !run.coffer?.opened) payChest(run);
  runtime.forge = null;
  if (run.wave) showLootBanner('Forge · ' + (keep ? 'Chest banked' : 'Chest lost') + ' · ' + run.gold + ' gold kept',
    keep ? 'text-amber-300' : 'text-red-400');
  if (outcome !== 'death') enterHideout();
}
