import { BIOMES } from '../../data/biomes';
import { TILE_SIZE } from '../../data/constants';
import { FORGE, TRIALS, type Boon, type ForgeOrb } from '../../data/forge';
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
  return run.bossWave || wave % 5 ? 0 : Math.min(100, wave * 5 + (run.summoned ? 40 : 0));
}

function rollOffers(run: ForgeRun): Offer[] {
  const pool = [...TRIALS];
  const wave = run.wave + 1;
  const scale = 1 + .5 * (run.heat - 1) + run.bonus + .05 * (wave - 1);
  const boon: Boon = !run.protected && Math.random() < .25 ? 'ward'
    : !run.summoned && !run.bossWave && wave < 15 && Math.random() < .4 ? 'summon' : 'bounty';
  const pick = () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
  return [
    { trial: pick(), until: wave, orb: Math.random() < .5 ? 'alchemy' : 'chaos', amount: Math.floor(2 * scale) },
    { trial: pick(), until: Math.min(wave + 2, FORGE.waves), orb: Math.random() < .5 ? 'vaal' : 'chaos', amount: Math.floor(4 * scale) },
    { trial: pick(), until: FORGE.waves, orb: 'exalted', amount: Math.floor(scale), boon: wave === FORGE.waves ? undefined : boon }
  ];
}

export function canEnterForge() {
  return runtime.mode === 'hideout' && !runtime.forge && state.maxTierUnlocked >= FORGE.tier &&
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
  const tier = state.maxTierUnlocked;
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

export function startForgeWave(index: number) {
  const run = runtime.forge;
  if (!run || run.pending || !run.offers[index] || run.wave >= FORGE.waves) return false;
  run.pending = run.offers[index];
  run.active.push(run.pending);
  run.offers = [];
  run.wave++;
  if (Math.random() * 100 < bossChance(run, run.wave)) run.bossWave = run.wave;
  run.queued = 14 + run.wave * 2 + total(run, 'count') + total(run, 'rares');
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
  const life = (1 + .1 * (run.wave - 1)) * (1 + .6 * (run.heat - 1)) * (1 + total(run, 'life'));
  mob.hp = mob.maxHp *= life;
  mob.es = mob.maxEs *= life;
  mob.speed *= 1 + total(run, 'speed');
  mob.dmg *= (1 + .03 * (run.wave - 1)) * (1 + .2 * (run.heat - 1)) * (1 + total(run, 'damage'));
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
    if (run.timer > 0) return;
    if (run.bossWave === run.wave && run.queued === runtime.totalMapMobs - 1) spawn(run, 0, true);
    for (let i = 0; i < run.gates && run.queued; i++, run.queued--) spawn(run, i);
    run.timer = .65;
    return;
  }
  if (runtime.enemies.some(e => !e.dead)) return;
  const { orb, amount, boon } = run.pending;
  run.pending = undefined;
  run.chest[orb] = (run.chest[orb] || 0) + amount;
  if (run.bossWave === run.wave) run.chest.divine = run.heat;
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
  openModal('forge');
}

export function settleForge(outcome: 'bank' | 'death' | 'retreat' = 'bank') {
  const run = runtime.forge;
  if (!run || (outcome === 'bank' && run.pending)) return;
  const keep = outcome === 'bank' || (outcome === 'death' && run.protected);
  if (keep) for (const [id, amount] of Object.entries(run.chest)) grant(id, amount);
  runtime.forge = null;
  showLootBanner('Forge · ' + (keep ? 'Chest banked' : 'Chest lost') + ' · ' + run.gold + ' gold kept',
    keep ? 'text-amber-300' : 'text-red-400');
  if (outcome !== 'death') enterHideout();
}
