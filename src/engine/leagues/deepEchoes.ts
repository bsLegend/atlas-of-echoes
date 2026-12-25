import { atlasOpen } from '../campaign/progress';
import { FRAGMENT_COST, PINNACLE, DEEP_ECHO_CLEARS, DEEP_ECHO_COLOR, DEEP_ECHO_DROP_CHANCE, DEEP_ECHO_DRY_LIMIT, DEEP_ECHO_NODES, DEEP_ECHO_NODE_IDS, DEEP_ECHO_REPEAT_CHANCE,
  computeDeepEchoTotals, deepEchoMods } from '../../data/deepEchoes';
import { audio } from '../../render/audio';
import { createDeepEcho } from '../../state/deepEchoes';
import { saveGame } from '../../state/save';
import { runtime, state } from '../../state/store';
import { recordDropFeed, showLootBanner, updateHUD } from '../../ui/hud';
import type { DeepEchoItem, DeepEchoNodeId, DeepEchoRun } from '../../types';
import { dropLootAt, passesLootFilter } from '../loot';
import { generateEndgameMap } from '../mapGen';
import { LASER_SECONDS } from './pinnacleBoss';

type Point = { x: number; y: number };

// ---- Progression on T16 maps ----

/** Called once per completed map, however many bosses it held. */
export function onMapCleared(at: Point) {
  const echoes = state.deepEchoes;
  if (runtime.mapTier !== 16 || runtime.deepEcho || !echoes) return;
  if (!echoes.awakened) {
    echoes.awakened = true;
    echoes.t16BossClears = 1;
    startAwakening();
  } else if (!echoes.starUnlocked) {
    echoes.t16BossClears = Math.min(DEEP_ECHO_CLEARS, echoes.t16BossClears + 1);
  }
  if (echoes.t16BossClears >= DEEP_ECHO_CLEARS && !echoes.starUnlocked) {
    echoes.starUnlocked = true;
    audio.playMirrorReflect();
    showLootBanner('Your Map Device has fractured. Return to the Sanctuary.', 'text-violet-200');
  }
  if (echoes.dryStreak >= DEEP_ECHO_DRY_LIMIT || Math.random() < DEEP_ECHO_DROP_CHANCE) {
    echoes.dryStreak = 0;
    dropDeepEcho(at);
  } else echoes.dryStreak++;
  saveGame();
}

/** Drops a Normal Deepecho, and a second one with a chance of `dupPct` percent. */
export function dropDeepEcho({ x, y }: Point, dupPct = 0) {
  const count = 1 + Number(Math.random() * 100 < dupPct);
  for (let i = 0; i < count; i++) {
    const drop = { kind: 'deepecho', echo: createDeepEcho(), amt: 1, label: 'Deepecho', color: DEEP_ECHO_COLOR, tier: 6,
      x, y, tx: x + 34 * (i ? 1 : -1), ty: y + 42, t: 0 };
    runtime.groundLoot.push(drop);
    recordDropFeed(drop);
    if (!i && passesLootFilter(drop)) audio.playDeepEchoDrop();
  }
  return count;
}

// ---- Awakening ----

const FREEZE = 0.12, SHAKE_END = 1.6, DARK_START = 0.5, DARK_END = 5.4;

function startAwakening() {
  audio.playDeepEchoAwakening();
  startDread('The Echoes in the vast cosmos have begun to notice you.', 'Return to your Sanctuary. Your Map Device resonates.');
}

/** Shakes the screen, darkens the world and lets the given lines linger over it. */
export function startDread(...lines: string[]) {
  runtime.deepEchoAwakening = { t: 0 };
  const banner = document.getElementById('deepEchoBanner');
  banner.classList.remove('hidden');
  // Restart the animation if it is still attached from an earlier save.
  banner.replaceChildren(...lines.map((text, i) => {
    const line = document.createElement(i ? 'p' : 'h2');
    line.textContent = text;
    return line;
  }));
}

export function clearAwakening() {
  runtime.deepEchoAwakening = null;
  document.getElementById('deepEchoBanner')?.classList.add('hidden');
}

/** Advances the sequence. True while the world holds still. */
export function tickAwakening(dt: number) {
  const scene = runtime.deepEchoAwakening;
  if (!scene) return false;
  const frozen = scene.t < FREEZE;
  scene.t += dt;
  if (scene.t > DARK_END) clearAwakening();
  return frozen;
}

/** The player cannot die while the screen shakes. */
export const awakeningProtects = () => !!runtime.deepEchoAwakening && runtime.deepEchoAwakening.t < SHAKE_END;

/** Camera offset in world units, also while the arena of the Cosmic Being breaks apart. */
export function awakeningShake() {
  const scene = runtime.deepEchoAwakening, split = runtime.pinnacleBoss?.splitAge ?? Infinity;
  const t = scene ? scene.t : split + FREEZE;
  const laser = runtime.pinnacleBoss?.lasers.find(l => l.age >= 0), struck = -(runtime.pinnacleBoss?.gaze?.left ?? 1), big = t >= FREEZE && t < SHAKE_END;
  const slam = struck >= 0 && struck < .7;
  if (!(big || laser || slam) || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
  const k = big ? 24 * (1 - (t - FREEZE) / (SHAKE_END - FREEZE)) ** 2 : slam ? 20 * (1 - struck / .7) ** 2 : 8 * Math.max(0, 1 - laser.age / LASER_SECONDS) ** 2;
  const at = slam ? struck : laser?.age;
  if (!big) return { x: k * Math.sin(at * 71), y: k * Math.sin(at * 93 + 1) };
  return { x: k * Math.sin(t * 71), y: k * Math.sin(t * 93 + 1) };
}

/** 0 in normal light, 1 at the darkest moment. */
export function awakeningDarkness() {
  const t = runtime.deepEchoAwakening?.t ?? 0;
  if (t < DARK_START) return 0;
  return Math.min(1, (t - DARK_START) / 0.6, Math.max(0, (DARK_END - t) / 1.2));
}

// ---- Runs ----

/** Why the node cannot be entered, or an empty string. */
export function deepEchoEntryError(nodeId: DeepEchoNodeId, item: DeepEchoItem | null = null) {
  const echoes = state.deepEchoes;
  if (!DEEP_ECHO_NODES[nodeId] || !echoes?.starUnlocked || runtime.mode !== 'hideout') return 'Return to the Sanctuary first';
  if (!echoes.repeatUnlocked) {
    if (!echoes.clearedNodes.includes(nodeId)) return '';
    return echoes.clearedNodes.length < DEEP_ECHO_NODE_IDS.length ? 'Clear the remaining star nodes first' : 'Defeat the Cosmic Being first';
  }
  if (!item || !echoes.inventory.includes(item)) return 'Socket a Deepecho first';
  return item.locked ? 'Unlock this Deepecho first' : '';
}

/** Enters a node. The first clear of each node is free, repeats consume the given Deepecho. */
export function enterDeepEcho(nodeId: DeepEchoNodeId, uid: string | null = null) {
  const echoes = state.deepEchoes;
  const item = echoes?.repeatUnlocked ? echoes.inventory.find(it => it.uid === uid) ?? null : null;
  if (!atlasOpen(state) || deepEchoEntryError(nodeId, item)) return false;
  if (item) {
    echoes.inventory.splice(echoes.inventory.indexOf(item), 1);
    echoes.socketedUid = null;
  }
  const node = DEEP_ECHO_NODES[nodeId];
  const isFirstClear = !echoes.clearedNodes.includes(nodeId), lootless = isFirstClear && echoes.failedNodes.includes(nodeId);
  const deepEcho: DeepEchoRun = {
    active: true, nodeId, isFirstClear, lootless, echoItem: item,
    totals: computeDeepEchoTotals(item), cargoLootBuffer: [], data: { eruptions: [] }
  };
  generateEndgameMap(node.biome, 17, (item ? deepEchoMods(item) : []).map(m => ({ ...m, text: m.desc })),
    { rarity: item?.rarity ?? 'normal', corrupted: !!item?.corrupted, deepEcho });
  updateHUD();
  saveGame();
  showLootBanner(`${node.name.toUpperCase()} · ${lootless ? 'You died here before. No loot drops until it is cleared.' : node.objective}`, 'text-violet-200');
  return true;
}

/** Before its first death the Cosmic Being can be faced as often as needed, once five fragments or all five nodes are earned. */
export function pinnacleUnlocked() {
  const { fragments, pinnacleDefeated, clearedNodes } = state.deepEchoes;
  return fragments >= FRAGMENT_COST || !pinnacleDefeated && clearedNodes.length === DEEP_ECHO_NODE_IDS.length;
}

export function enterPinnacle() {
  const echoes = state.deepEchoes;
  if (!atlasOpen(state) || !echoes?.starUnlocked || runtime.mode !== 'hideout' || !pinnacleUnlocked()) return false;
  if (echoes.pinnacleDefeated) echoes.fragments -= FRAGMENT_COST;
  const deepEcho: DeepEchoRun = { active: true, nodeId: 'pinnacle_boss', isFirstClear: !echoes.pinnacleDefeated, echoItem: null,
    lootless: !echoes.pinnacleDefeated && echoes.failedNodes.includes('pinnacle_boss'),
    totals: computeDeepEchoTotals(null), cargoLootBuffer: [], data: { eruptions: [] } };
  generateEndgameMap(PINNACLE.biome, 17, [], { rarity: 'normal', deepEcho });
  updateHUD();
  saveGame();
  showLootBanner('Something waits at the far end of the void.', 'text-violet-200');
  return true;
}

/** Repeats need all five nodes and the Cosmic Being. True when this call unlocks them. */
export function unlockRepeats() {
  const echoes = state.deepEchoes;
  if (echoes.repeatUnlocked || !echoes.pinnacleDefeated || echoes.clearedNodes.length < DEEP_ECHO_NODE_IDS.length) return false;
  return echoes.repeatUnlocked = true;
}

/** Call before the player leaves. Dying on a free attempt takes the loot out of the next ones, so nobody farms a node by dying before its end. */
export function onDeepEchoDeath() {
  const run = runtime.deepEcho, { failedNodes } = state.deepEchoes;
  if (!run?.isFirstClear || run.completed || failedNodes.includes(run.nodeId)) return;
  failedNodes.push(run.nodeId);
  saveGame();
}

export const rewardScale = (run = runtime.deepEcho) => 1 + (run?.totals.rewardMultPct || 0) / 100;

/** Pays the node's progress and bonus Deepecho, and opens the way home. */
export function completeDeepEcho(at: Point) {
  const run = runtime.deepEcho, echoes = state.deepEchoes;
  if (!run || run.completed || run.objectiveFailed || run.nodeId === 'pinnacle_boss') return;
  run.completed = true;
  runtime.mapCompleted = true;
  runtime.portalPos = { x: at.x, y: at.y - 68 };
  runtime.effects.push({ type: 'nova', x: at.x, y: at.y, r: 260, life: .8, maxLife: .8, color: DEEP_ECHO_COLOR });
  audio.playMirrorReflect();
  echoes.nodeClears[run.nodeId] = (echoes.nodeClears[run.nodeId] || 0) + 1;
  if (!echoes.clearedNodes.includes(run.nodeId)) echoes.clearedNodes.push(run.nodeId);
  echoes.failedNodes = echoes.failedNodes.filter(id => id !== run.nodeId);
  echoes.fragments++;
  audio.playDeepEchoDrop();
  runtime.effects.push({ type: 'fragment', x: at.x, y: at.y, r: 60, life: 6, maxLife: 6, color: DEEP_ECHO_COLOR });
  const opened = !echoes.pinnacleDefeated && echoes.clearedNodes.length === DEEP_ECHO_NODE_IDS.length;
  if (unlockRepeats()) showLootBanner('All Five Echoes Answered. The Star is now repeatable.', 'text-amber-200');
  else showLootBanner(`+1 Fragment of the Echoes (${echoes.fragments} / ${FRAGMENT_COST}) · ${opened ? 'An eye opens beneath the star' : DEEP_ECHO_NODES[run.nodeId].name + ' falls silent'}`, 'text-violet-200');
  if (Math.random() < DEEP_ECHO_REPEAT_CHANCE) dropDeepEcho(at, run.totals.echoDupChance);
  updateHUD();
  saveGame();
}

export function failDeepEcho(reason: string) {
  const run = runtime.deepEcho;
  if (!run || run.completed || run.objectiveFailed) return;
  run.objectiveFailed = true;
  run.cargoLootBuffer = [];
  runtime.portalPos = { x: runtime.player.x, y: runtime.player.y - 68 };
  audio.playDeliriumEnd();
  showLootBanner(reason, 'text-rose-300');
}

// ---- Banked loot ----

type Banked = { rarityBonus: number; opts: Record<string, any>; bonuses?: any } | { curId: string; amt: number };

/** Stores a roll that would otherwise land in the middle of the fight. */
export function bankLoot(entry: Banked) {
  if (runtime.deepEcho.lootless) return;
  runtime.deepEcho.cargoLootBuffer.push(entry);
}

/** The Green Maw and the Mourning Engine pay their loot at pits, bosses and the depot. */
export function banksLoot() {
  const run = runtime.deepEcho;
  return !!run && !run.completed && !run.objectiveFailed && (run.nodeId === 'green_maw' || run.nodeId === 'mourning_engine');
}

/** Releases everything banked so far as a fountain. */
export function eruptLoot({ x, y }: Point, extra: Banked[] = []) {
  const run = runtime.deepEcho;
  if (run.lootless) return;
  run.data.eruptions.push({ x, y, entries: [...run.cargoLootBuffer, ...extra] });
  run.cargoLootBuffer = [];
}

/** A few drops per tick keep item generation and the renderer smooth. */
export function tickEruptions() {
  const queue = runtime.deepEcho.data.eruptions;
  const next = queue[0];
  if (!next) return;
  for (const entry of next.entries.splice(0, 5)) {
    const a = Math.random() * 2 * Math.PI, r = 30 + Math.random() * 130;
    const x = next.x + r * Math.cos(a), y = next.y + r * Math.sin(a);
    if ('curId' in entry) runtime.groundLoot.push({ kind: 'currency', curId: entry.curId, amt: entry.amt, x: next.x, y: next.y, tx: x, ty: y, t: 0 });
    else dropLootAt(x, y, entry.rarityBonus, entry.opts, entry.bonuses);
  }
  if (!next.entries.length) queue.shift();
}
