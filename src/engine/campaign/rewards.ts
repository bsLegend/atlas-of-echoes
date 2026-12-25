// Guaranteed rewards of the Constellation Path. They always fit the class, the unlocks and the needs of the next fights.
import { CHART_COUNT, STEPS, UNLOCKS, gift, targetLevel, type RewardId } from '../../data/campaign';
import { STASH_SIZE } from '../../data/constants';
import { SKILLS } from '../../data/skills';
import { SUPPORT_GEMS, isSupportCompatible } from '../../data/supports';
import { starters, weapons } from '../../data/weapons';
import { createGem, spaceError } from '../../state/gems';
import { makeItem } from '../../state/items';
import { state } from '../../state/store';
import type { GemItem, Item, WeaponType } from '../../types';
import { inventoryCapacity } from '../ascendancy';
import { RARE_LEVEL } from '../../data/campaign';

export interface Payout { items: Item[]; gems: GemItem[]; orbs: Record<string, number>; notes: string[] }

const RESISTANCES = ['fireRes', 'coldRes', 'lightRes'], ARMOUR = ['chest', 'helm', 'gloves', 'boots', 'belt'];
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const stats = (it: Item) => it.stats as Record<string, number>;

/** The weapon type in hand, so that the gift works with the skills the player chose. With an empty second hand it is the two-handed kind. */
function weaponType() {
  const held = (state.equipped.weapon?.weaponType || starters[state.classId]) as string, both = held.replace('_1h', '_2h');
  return (!state.equipped.offhand && both in weapons ? both : held) as WeaponType;
}

function weaponScore(it: Item) {
  const s = stats(it), sum = (...keys: string[]) => keys.reduce((n, k) => n + (s[k] || 0), 0);
  if (weapons[it.weaponType]?.[1].includes('caster'))
    return sum('spellDamage', 'elemDmgPct', 'fireSpellPct', 'coldSpellPct', 'lightSpellPct', 'chaosSpellPct', 'physSpellPct', 'spellCrit') + 2 * sum('castSpeed') + sum('critMulti') / 2;
  return (it.totalDps || 0) * (1 + sum('attackSpeed', 'attackCrit', 'physAttack', 'elementalAttack') / 100 + sum('critMulti') / 200);
}
/** Life and resistances carry a character through the Gatekeepers. */
const defenceScore = (it: Item) => {
  const s = stats(it), res = RESISTANCES.reduce((n, k) => n + (s[k] || 0) + (s.elemRes || 0), 0) + (s.chaosRes || 0) / 2;
  return { life: s.hp || 0, res };
};

/** Best of several rolls. The rolls themselves follow the ordinary affix rules. */
function best(slot: string, level: number, rarity: string, score: (it: Item) => number, opts = {}) {
  let top: Item, high = -1;
  for (let i = 0; i < 8; i++) {
    const it = makeItem(slot, rarity, level, 0, { classId: state.classId, ...opts }) as Item, value = score(it);
    if (value > high) { high = value; top = it; }
  }
  return top;
}

/** The slot whose item is oldest, so that gifts reach every slot in turn. */
function weakest(slots: string[], used: Set<string>) {
  const free = slots.filter(s => !used.has(s)), level = (s: string) => state.equipped[s]?.ilvl ?? 0;
  const list = free.length ? free : slots, low = Math.min(...list.map(level)), slot = pick(list.filter(s => level(s) === low));
  used.add(slot);
  return slot;
}

/** A support that works with an equipped skill and is not owned yet. */
export function usefulSupport(): GemItem | null {
  const owned = new Set([...state.gemInventory.map(g => g.gemId), ...Object.values(state.skillSupports || {}).flat() as string[]]);
  for (const id of state.hotbar) {
    const skill = id && SKILLS[id];
    if (!skill) continue;
    const linked = state.skillSupports[id] || [];
    const fits = Object.keys(SUPPORT_GEMS).filter(s => !SUPPORT_GEMS[s].dropOnly && !owned.has(s) && isSupportCompatible(skill, s, linked));
    // Plain damage supports come first, because they need no other setup.
    const plain = STARTER_SUPPORTS.filter(s => fits.includes(s));
    if (fits.length) return createGem('support', plain[0] ?? pick(fits));
  }
  return null;
}
const STARTER_SUPPORTS = ['melee_phys_dmg', 'multistrike', 'lmp', 'spell_echo', 'controlled_destruction', 'elem_dmg_attacks', 'flat_fire', 'flat_cold', 'void_manipulation'];

/** The best basic orbs of a level, for the star bonus. */
export function orbBundle(level: number): Record<string, number> {
  if (level >= 41) return { chaos: 4, regal: 2, exalted: 1 };
  if (level >= 26) return { alchemy: 3, chaos: 3, essence: 1 };
  if (level >= RARE_LEVEL) return { transmute: 3, alteration: 6, alchemy: 2 };
  return { transmute: 4, augmentation: 4 };
}

function add(out: Payout, reward: RewardId, level: number, used: Set<string>) {
  const rarity = level >= RARE_LEVEL ? 'rare' : 'magic';
  if (reward === 'weapon') out.items.push(best('weapon', level, rarity, weaponScore, { weaponType: weaponType() }));
  else if (reward === 'armour') out.items.push(best(weakest(ARMOUR, used), level, rarity, it => { const d = defenceScore(it); return 3 * d.life + 2 * d.res; }));
  else if (reward === 'jewellery') out.items.push(best(weakest(['ring1', 'ring2', 'amulet'], used).replace('ring2', 'ring1'), level, rarity, it => { const d = defenceScore(it); return d.life + 5 * d.res; }));
  else if (reward === 'currency') merge(out.orbs, orbBundle(level));
  else if (reward === 'supports') {
    const gem = usefulSupport();
    if (gem) out.gems.push(gem);
    // Items below level 40 have no Energy to raise.
    merge(out.orbs, level >= 41 ? { energy_core: 2 } : level >= RARE_LEVEL ? { alteration: 3 } : { transmute: 2 });
  } else merge(out.orbs, { gold: 200 + 40 * level });
}
const merge = (into: Record<string, number>, from: Record<string, number> = {}) => { for (const id in from) into[id] = (into[id] || 0) + from[id]; };

/** Everything one clear pays: the bonus shown on the star, and the gifts every route receives. */
export function payoutFor(chart: number, step: number, bonus?: RewardId): Payout {
  const out: Payout = { items: [], gems: [], orbs: { gold: 60 + 30 * (chart * STEPS + step) }, notes: [] }, used = new Set<string>();
  // Drops for the first Atlas map already use its item level.
  const level = chart === CHART_COUNT - 1 && step === STEPS ? 68 : targetLevel(chart, step), extra = gift(chart, step);
  if (bonus) add(out, bonus, level, used);
  extra?.items?.forEach(id => add(out, id, level, used));
  merge(out.orbs, extra?.orbs);
  if (extra) out.notes.push(extra.note);
  return out;
}

/** Hands everything over at once. The backpack fills first, then the stash. Nothing is ever lost. */
export function grant({ items, gems, orbs }: Payout) {
  for (const id in orbs) state.currencies[id] = (state.currencies[id] || 0) + orbs[id];
  for (const it of items) {
    delete it.lootTier;
    (state.inventory.length < inventoryCapacity() || state.stash.length >= STASH_SIZE ? state.inventory : state.stash).push(it);
  }
  for (const gem of gems) (spaceError() ? state.pendingGems : state.gemInventory).push(gem);
}

/** Hands over the reward that still waits in a chest. Returns null when there is none, so it can never be paid twice. */
export function collectReward(): Payout | null {
  const reward = state.campaign?.reward;
  if (!reward) return null;
  delete state.campaign.reward;
  grant(reward);
  return reward;
}

/** Newly opened systems between two levels, for the notices after a clear. */
export const unlockedBetween = (before: number, after: number) => UNLOCKS.filter(b => b.level > before && b.level <= after);
