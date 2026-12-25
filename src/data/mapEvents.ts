import type { StrongboxEntity, StrongboxMod } from '../types';

export const SHRINE_AURA_RADIUS = 240;

export const SHRINES: Record<string, any> = {
  shrine_accel: {
    id: 'shrine_accel',
    name: 'Acceleration Shrine',
    icon: '\uE102',
    color: '#38bdf8',
    duration: 45,
    weight: 12,
    playerDesc: '+50% Move Speed, +50% Attack & Cast Speed, +50% Proj Speed',
    monsterDesc: '+35% Move & Attack Speed'
  },
  shrine_brutal: {
    id: 'shrine_brutal',
    name: 'Brutal Shrine',
    icon: '\uE101',
    color: '#ef4444',
    duration: 45,
    weight: 12,
    playerDesc: '+40% More Damage, +25% AoE, +30% Knockback/Stun',
    monsterDesc: '+35% Damage'
  },
  shrine_diamond: {
    id: 'shrine_diamond',
    name: 'Diamond Shrine',
    icon: '\uE113',
    color: '#facc15',
    duration: 45,
    weight: 10,
    playerDesc: 'All hits are Guaranteed Crits (100% Crit Chance)',
    monsterDesc: 'No bonus'
  },
  shrine_echo: {
    id: 'shrine_echo',
    name: 'Echoing Shrine',
    icon: '\uE10A',
    color: '#a855f7',
    duration: 45,
    weight: 10,
    playerDesc: '+45% Attack/Cast Speed + skills Echo (1 repeat at 80% dmg)',
    monsterDesc: '+30% Attack Speed'
  },
  shrine_massive: {
    id: 'shrine_massive',
    name: 'Massive Shrine',
    icon: '\uE105',
    color: '#22c55e',
    duration: 45,
    weight: 12,
    playerDesc: '+40% Max Life, +40% AoE, 1.25× Hero Size',
    monsterDesc: '+40% Max Life, 1.2× Size'
  },
  shrine_replenish: {
    id: 'shrine_replenish',
    name: 'Replenishing Shrine',
    icon: '\uE133',
    color: '#10b981',
    duration: 45,
    weight: 12,
    playerDesc: 'Regenerate 10% Max Life, Mana & ES per second',
    monsterDesc: 'Regenerate 4% Max Life/s'
  },
  shrine_impenetrable: {
    id: 'shrine_impenetrable',
    name: 'Impenetrable Shrine',
    icon: '\uE110',
    color: '#94a3b8',
    duration: 45,
    weight: 10,
    playerDesc: '+100% Armor & Evasion, +25% Phys DR, Immune to Chill/Freeze/Stun',
    monsterDesc: '+40% Damage Reduction'
  },
  shrine_gloom: {
    id: 'shrine_gloom',
    name: 'Gloom Shrine',
    icon: '\uE121',
    color: '#6366f1',
    duration: 45,
    weight: 10,
    playerDesc: 'Gain 25% of Damage as Extra Chaos; slain foes explode for 15% Max HP Chaos AoE',
    monsterDesc: '+25% Extra Chaos Damage'
  },
  shrine_covetous: {
    id: 'shrine_covetous',
    name: 'Covetous Shrine',
    icon: '\uE108',
    color: '#f59e0b',
    duration: 45,
    weight: 8,
    playerDesc: '+60% Item Quantity (IIQ), +100% Item Rarity (IIR)',
    monsterDesc: 'Drops +25% extra Gold'
  },
  shrine_divine: {
    id: 'shrine_divine',
    name: 'Divine Shrine',
    icon: '\uE100',
    color: '#fde047',
    duration: 15,
    weight: 3,
    playerDesc: 'Invulnerable (cannot take damage)',
    monsterDesc: '75% Damage Reduction'
  }
};

export const SHRINE_LIST = Object.values(SHRINES);

export function rollRandomShrineId(excludeId?: string): string {
  const pool = excludeId ? SHRINE_LIST.filter(s => s.id !== excludeId) : SHRINE_LIST;
  const total = pool.reduce((sum, s) => sum + (s.weight || 1), 0);
  let r = Math.random() * total;
  for (const s of pool) {
    r -= (s.weight || 1);
    if (r <= 0) return s.id;
  }
  return pool[0]?.id || 'shrine_accel';
}

export const STRONGBOX_TYPES: Record<string, any> = {
  box_armor: {
    id: 'box_armor',
    name: "Armorer's Strongbox",
    icon: '\uE105',
    color: '#94a3b8',
    weight: 20,
    desc: '6–11 Armor pieces (Helm, Chest, Gloves, Boots, Offhand) with +50% Rarity'
  },
  box_blacksmith: {
    id: 'box_blacksmith',
    name: "Blacksmith's Strongbox",
    icon: '\uE101',
    color: '#f97316',
    weight: 20,
    desc: '5–9 Weapons with +50% Rarity'
  },
  box_jeweller: {
    id: 'box_jeweller',
    name: "Jeweller's Strongbox",
    icon: '\uE120',
    color: '#ec4899',
    weight: 16,
    desc: '5–8 Accessories (Rings, Amulets, Belts)'
  },
  box_arcanist: {
    id: 'box_arcanist',
    name: "Arcanist's Strongbox",
    icon: '\uE10B',
    color: '#eab308',
    weight: 15,
    desc: '6–12 Crafting Currencies / Orbs (weighted toward mid/high-tier orbs)'
  },
  box_gemcutter: {
    id: 'box_gemcutter',
    name: "Gemcutter's Strongbox",
    icon: '\uE113',
    color: '#06b6d4',
    weight: 12,
    desc: '3–6 Energy Cores'
  },
  box_cartographer: {
    id: 'box_cartographer',
    name: "Cartographer's Strongbox",
    icon: '\uE11B',
    color: '#a855f7',
    weight: 9,
    desc: '3–6 League Fragments, Scarabs & Mapping Orbs'
  },
  box_echo: {
    id: 'box_echo',
    name: 'Echo Strongbox',
    icon: '\uE104',
    color: '#facc15',
    weight: 8,
    desc: '3–6 High-value chase drops: Uniques, high-tier Currencies, or League rewards'
  }
};

export const STRONGBOX_TYPE_LIST = Object.values(STRONGBOX_TYPES);

export const STRONGBOX_RARITY_META: Record<string, { label: string; color: string; border: string }> = {
  normal: { label: 'Normal', color: '#e2e8f0', border: '#e2e8f0' },
  magic:  { label: 'Magic',  color: '#60a5fa', border: '#60a5fa' },
  rare:   { label: 'Rare',   color: '#facc15', border: '#facc15' },
  unique: { label: 'Unique', color: '#f97316', border: '#f97316' }
};

export interface StrongboxModTemplate {
  id: string;
  slot: 'prefix' | 'suffix';
  kind: 'danger' | 'reward';
  group: string;
  name: string;
  desc: string;
  weight: number;
  min?: number;
  max?: number;
  variants?: Array<{ id: string; label: string }>;
  allowedTypes?: string[];
  rewardIiq?: number;
  rewardIir?: number;
  iiqPerVal?: number;
  iirPerVal?: number;
}

export const STRONGBOX_PREFIX_MODS: StrongboxModTemplate[] = [
  { id: 'mod_ice_nova',         slot: 'prefix', kind: 'danger', group: 'trap_cold',       name: 'Casts Ice Nova',                   desc: '1.1s telegraphed frost ring (r = 175px, Cold dmg + Chill)',          weight: 16, rewardIiq: 20, rewardIir: 35 },
  { id: 'mod_fire_nova',        slot: 'prefix', kind: 'danger', group: 'trap_fire_burst', name: 'Explodes on Open',                 desc: '1.1s molten ring (r = 175px, Fire dmg + Burning Ground)',            weight: 16, rewardIiq: 20, rewardIir: 35 },
  { id: 'mod_firestorm',        slot: 'prefix', kind: 'danger', group: 'trap_firestorm',  name: 'Casts Firestorm',                  desc: 'Rains 6 staggered fire meteor telegraphs during ambush',             weight: 14, rewardIiq: 25, rewardIir: 40 },
  { id: 'mod_lightning_storm',  slot: 'prefix', kind: 'danger', group: 'trap_lightning',  name: 'Casts Lightning Storms',           desc: 'Calls 5 staggered lightning strikes near you',                       weight: 14, rewardIiq: 25, rewardIir: 40 },
  { id: 'mod_chaos_barrage',    slot: 'prefix', kind: 'danger', group: 'trap_chaos',      name: 'Casts Chaos Barrages',             desc: 'Fires 2 radial volleys of 10 Chaos projectiles (Poison)',            weight: 12, rewardIiq: 30, rewardIir: 45 },
  { id: 'mod_caustic_ground',   slot: 'prefix', kind: 'danger', group: 'trap_ground',     name: 'Spreads Caustic Ground',           desc: 'Spawns 3 timed Caustic Ground pools (Chaos DoT)',                    weight: 14, rewardIiq: 20, rewardIir: 30 },
  { id: 'mod_freeze',           slot: 'prefix', kind: 'danger', group: 'trap_freeze',     name: 'Freezes You When Activated',       desc: 'Freezes you for 1.5s unless immune to Freeze',                       weight: 14, rewardIiq: 15, rewardIir: 30 },
  { id: 'mod_ignite_activate',  slot: 'prefix', kind: 'danger', group: 'trap_ignite',     name: 'Ignites You When Activated',       desc: 'Ignites you for 4.0s on open (Fire DoT)',                            weight: 14, rewardIiq: 15, rewardIir: 30 },
  { id: 'mod_curse_hex',        slot: 'prefix', kind: 'danger', group: 'trap_curse',      name: 'Casts a Hex Curse on Open',        desc: 'Applies a random 10s Hex Curse (Vulnerability / Elem Weak / Enfeeble)', weight: 12, rewardIiq: 25, rewardIir: 40 },
  { id: 'mod_guard_packs',      slot: 'prefix', kind: 'danger', group: 'guard_packs',     name: 'Guarded by Additional Packs',      desc: 'Guarded by +{val} Packs of Monsters',                                weight: 18, min: 2, max: 4, iiqPerVal: 8,  iirPerVal: 12 },
  { id: 'mod_guard_magic',      slot: 'prefix', kind: 'danger', group: 'guard_magic',     name: 'Guarded by Magic Monsters',        desc: 'Guarded by {val} Packs of Magic Monsters',                           weight: 16, min: 2, max: 3, iiqPerVal: 10, iirPerVal: 15 },
  { id: 'mod_extra_rares',      slot: 'prefix', kind: 'danger', group: 'guard_rares',     name: 'Guarded by Rare Monsters',         desc: 'Guarded by {val} Additional Rare Monsters',                          weight: 15, min: 2, max: 3, iiqPerVal: 12, iirPerVal: 20 },
  { id: 'mod_boss_guard',       slot: 'prefix', kind: 'danger', group: 'guard_exile',     name: 'Guarded by a Rogue Exile',         desc: 'Spawns a full Rogue Exile with bonus Exile loot',                    weight: 10, rewardIiq: 35, rewardIir: 60 },
  { id: 'mod_stream',           slot: 'prefix', kind: 'danger', group: 'guard_stream',    name: 'Guarded by a Stream of Monsters',  desc: 'Spawns 2 sequential ambush reinforcement waves',                     weight: 14, rewardIiq: 25, rewardIir: 35 },
  { id: 'mod_onslaught_guards', slot: 'prefix', kind: 'danger', group: 'guard_buff',      name: 'Guards Have Onslaught & Frenzy',   desc: 'Guards gain +30% Speed, +30% Attack Speed & +25% Damage',            weight: 13, rewardIiq: 25, rewardIir: 45 },
  { id: 'mod_summon_skeletons', slot: 'prefix', kind: 'danger', group: 'guard_skeletons', name: 'Summons Skeletons',                desc: 'Raises 2 waves of 5 Skeletons during ambush',                        weight: 12, rewardIiq: 20, rewardIir: 30 },
  {
    id: 'mod_armor_base', slot: 'prefix', kind: 'danger', group: 'box_focus',
    name: 'Specialized Armor Base', desc: 'Contained Armor Pieces are {variantLabel}-Based',
    weight: 10, allowedTypes: ['box_armor'], rewardIiq: 0, rewardIir: 35,
    variants: [
      { id: 'str', label: 'Armor (Str)' },
      { id: 'dex', label: 'Evasion (Dex)' },
      { id: 'int', label: 'Energy Shield (Int)' }
    ]
  },
  {
    id: 'mod_weapon_focus', slot: 'prefix', kind: 'danger', group: 'box_focus',
    name: 'Specialized Weapon Class', desc: 'Contained Weapons are {variantLabel}',
    weight: 10, allowedTypes: ['box_blacksmith'], rewardIiq: 0, rewardIir: 35,
    variants: [
      { id: 'martial', label: 'Martial' },
      { id: 'caster', label: 'Caster' }
    ]
  },
  {
    id: 'mod_jewellery_focus', slot: 'prefix', kind: 'danger', group: 'box_focus',
    name: 'Specialized Accessories', desc: 'Contained Accessories are {variantLabel}',
    weight: 10, allowedTypes: ['box_jeweller'], rewardIiq: 0, rewardIir: 35,
    variants: [
      { id: 'ring', label: 'Rings' },
      { id: 'amulet', label: 'Amulets' },
      { id: 'belt', label: 'Belts' }
    ]
  }
];

export const STRONGBOX_SUFFIX_MODS: StrongboxModTemplate[] = [
  { id: 'mod_iiq',               slot: 'suffix', kind: 'reward', group: 'suf_iiq',     name: 'Increased Contained Quantity', desc: '+{val}% Increased Quantity of Contained Items',                weight: 28, min: 30, max: 80 },
  { id: 'mod_iir',               slot: 'suffix', kind: 'reward', group: 'suf_iir',     name: 'Increased Contained Rarity',   desc: '+{val}% Increased Rarity of Contained Items',                  weight: 28, min: 60, max: 160, allowedTypes: ['box_armor', 'box_blacksmith', 'box_jeweller', 'box_echo'] },
  { id: 'mod_add_items',         slot: 'suffix', kind: 'reward', group: 'suf_add',     name: 'Additional Contained Items',   desc: 'Contains +{val} Additional Items',                             weight: 24, min: 2,  max: 6 },
  { id: 'mod_chest_level',       slot: 'suffix', kind: 'reward', group: 'suf_lvl',     name: 'Elevated Chest Level',         desc: '+{val} to Chest Level (Higher Item Level)',                    weight: 16, min: 1,  max: 3, allowedTypes: ['box_armor', 'box_blacksmith', 'box_jeweller', 'box_echo'] },
  { id: 'mod_high_tier',         slot: 'suffix', kind: 'reward', group: 'suf_tier',    name: 'Masterwork Gear',              desc: 'Contained Gear drops {val} Loot Tier(s) higher',                   weight: 15, min: 1,  max: 2, allowedTypes: ['box_armor', 'box_blacksmith', 'box_jeweller', 'box_echo'] },
  { id: 'mod_corrupted_loot',    slot: 'suffix', kind: 'reward', group: 'suf_corrupt', name: 'Vaal-Touched Coffer',          desc: 'Contained Gear is Corrupted with a Vaal Implicit (+50% IIR)',  weight: 12, allowedTypes: ['box_armor', 'box_blacksmith', 'box_jeweller', 'box_echo'], rewardIir: 50 },
  { id: 'mod_guaranteed_unique', slot: 'suffix', kind: 'reward', group: 'suf_unique',  name: 'Unique Vault',                 desc: 'Contains 1 Additional Unique Item',                            weight: 8,  min: 1,  max: 1 },
  { id: 'mod_mirrored',          slot: 'suffix', kind: 'reward', group: 'suf_mirror',  name: 'Mirrored Coffer',              desc: 'Contained Items are Duplicated',                               weight: 6,  min: 2,  max: 2 },
  { id: 'mod_extra_currency',    slot: 'suffix', kind: 'reward', group: 'suf_cur',     name: 'Treasury Cache',               desc: 'Contains +{val} Additional Currency Orbs',                     weight: 14, min: 2,  max: 5 },
  { id: 'mod_extra_jewels',      slot: 'suffix', kind: 'reward', group: 'suf_jewel',   name: 'Jewelled Reliquary',           desc: 'Contains +{val} Additional Rare Jewels',                       weight: 10, min: 1,  max: 2, allowedTypes: ['box_jeweller', 'box_arcanist', 'box_echo'] },
  { id: 'mod_extra_cores',       slot: 'suffix', kind: 'reward', group: 'suf_cores',   name: 'Energised Vault',              desc: 'Contains +{val} Additional Energy Cores',                      weight: 14, min: 2,  max: 4, allowedTypes: ['box_gemcutter', 'box_arcanist', 'box_echo'] },
  { id: 'mod_extra_fragments',   slot: 'suffix', kind: 'reward', group: 'suf_frags',   name: 'Charted Cache',                desc: 'Contains +{val} Additional League Fragments',                  weight: 14, min: 2,  max: 4, allowedTypes: ['box_cartographer', 'box_echo'] }
];

// Backwards-compatible aliases
export const STRONGBOX_DANGER_MODS = STRONGBOX_PREFIX_MODS;
export const STRONGBOX_REWARD_MODS = STRONGBOX_SUFFIX_MODS;

const STRONGBOX_MOD_BY_ID: Record<string, StrongboxModTemplate> = Object.fromEntries(
  [...STRONGBOX_PREFIX_MODS, ...STRONGBOX_SUFFIX_MODS].map(m => [m.id, m])
);

export interface StrongboxCraftOrbMeta {
  id: string;
  label: string;
  coinCls: string;
  textCls: string;
  tip: string;
}

export const STRONGBOX_CRAFT_ORBS: StrongboxCraftOrbMeta[] = [
  { id: 'transmute', label: 'Trans',  coinCls: 'currency-icon coin-transmute', textCls: 'text-blue-300 border-blue-400/60',      tip: 'Upgrade Normal to Magic or add/reroll a Magic modifier' },
  { id: 'alchemy',   label: 'Alch',   coinCls: 'currency-icon coin-alchemy',   textCls: 'text-orange-300 border-orange-400/60',  tip: 'Upgrade Normal Strongbox to Rare (4–6 modifiers)' },
  { id: 'regal',     label: 'Regal',  coinCls: 'currency-icon coin-regal',     textCls: 'text-indigo-300 border-indigo-400/60',  tip: 'Upgrade Magic Strongbox to Rare and add 1 modifier' },
  { id: 'chaos',     label: 'Chaos',  coinCls: 'currency-icon coin-chaos',     textCls: 'text-yellow-300 border-yellow-400/60',  tip: 'Reforge Rare Strongbox with new random modifiers' },
  { id: 'exalted',   label: 'Exalt',  coinCls: 'currency-icon coin-exalted',   textCls: 'text-rose-300 border-rose-400/60',      tip: 'Add 1 random modifier to a Rare Strongbox (max 6)' },
  { id: 'scouring',  label: 'Scour',  coinCls: '',                             textCls: 'text-slate-200 border-slate-400/60',    tip: 'Remove all modifiers and revert Strongbox to Normal' },
  { id: 'annulment', label: 'Annul',  coinCls: '',                             textCls: 'text-cyan-300 border-cyan-400/60',      tip: 'Remove 1 random modifier from a Magic or Rare Strongbox' },
  { id: 'divine',    label: 'Divine', coinCls: 'currency-icon coin-divine',    textCls: 'text-amber-100 border-amber-300/70',    tip: 'Reroll numeric values of modifiers on this Strongbox' },
  { id: 'vaal',      label: 'Vaal',   coinCls: 'currency-icon coin-vaal',      textCls: 'text-red-300 border-red-400/70',        tip: 'Corrupt Strongbox unpredictably (prevents further crafting)' }
];

export const ROGUE_EXILE_NAMES = [
  'Orra Greengate',
  'Thena Moga',
  'Antalie Napora',
  'Torr Olgosso',
  'Igna Phoenix',
  'Magnus Stonethorn',
  'Minara Anemina',
  'Xandro Blooddrinker'
];

export function rollStrongboxTypeId(): string {
  const total = STRONGBOX_TYPE_LIST.reduce((sum, t) => sum + (t.weight || 1), 0);
  let r = Math.random() * total;
  for (const t of STRONGBOX_TYPE_LIST) {
    r -= (t.weight || 1);
    if (r <= 0) return t.id;
  }
  return 'box_armor';
}

export function rollStrongboxRarity(rareFloor = false, bonusRareChancePct = 0): 'normal' | 'magic' | 'rare' | 'unique' {
  const r = Math.random();
  if (rareFloor) {
    return r < 0.04 ? 'unique' : 'rare';
  }
  const extraRare = Math.max(0, bonusRareChancePct) / 100;
  const rareCut = Math.min(0.45, 0.13 * (1 + extraRare));
  if (r < 0.02) return 'unique';
  if (r < 0.02 + rareCut) return 'rare';
  if (r < 0.02 + rareCut + 0.35) return 'magic';
  return 'normal';
}

export function getStrongboxAffixCaps(rarity: string): { maxPrefixes: number; maxSuffixes: number } {
  if (rarity === 'magic') return { maxPrefixes: 1, maxSuffixes: 1 };
  if (rarity === 'rare') return { maxPrefixes: 3, maxSuffixes: 3 };
  if (rarity === 'unique') return { maxPrefixes: 2, maxSuffixes: 2 };
  return { maxPrefixes: 0, maxSuffixes: 0 };
}

function getModSlot(m: StrongboxMod): 'prefix' | 'suffix' {
  if (m.slot === 'prefix' || m.slot === 'suffix') return m.slot;
  return m.kind === 'reward' ? 'suffix' : 'prefix';
}

function getModGroup(m: StrongboxMod): string {
  return m.group || STRONGBOX_MOD_BY_ID[m.id]?.group || m.id;
}

function instantiateStrongboxMod(tpl: StrongboxModTemplate): StrongboxMod {
  let val: number | undefined;
  let variant: string | undefined;
  let variantLabel = '';
  if (typeof tpl.min === 'number' && typeof tpl.max === 'number') {
    val = tpl.min === tpl.max
      ? tpl.min
      : tpl.min + Math.floor(Math.random() * (tpl.max - tpl.min + 1));
  }
  if (tpl.variants && tpl.variants.length) {
    const picked = tpl.variants[Math.floor(Math.random() * tpl.variants.length)];
    variant = picked.id;
    variantLabel = picked.label;
  }
  const desc = tpl.desc
    .replace('{val}', val !== undefined ? String(val) : '')
    .replace('{variantLabel}', variantLabel);
  const rewardIiq = (tpl.rewardIiq || 0) + ((tpl.iiqPerVal || 0) * (val || 0));
  const rewardIir = (tpl.rewardIir || 0) + ((tpl.iirPerVal || 0) * (val || 0));
  const mod: StrongboxMod = {
    id: tpl.id,
    kind: tpl.kind,
    slot: tpl.slot,
    group: tpl.group,
    name: tpl.name,
    desc
  };
  if (val !== undefined) mod.val = val;
  if (tpl.min !== undefined) mod.min = tpl.min;
  if (tpl.max !== undefined) mod.max = tpl.max;
  if (variant !== undefined) mod.variant = variant;
  if (rewardIiq > 0) mod.rewardIiq = rewardIiq;
  if (rewardIir > 0) mod.rewardIir = rewardIir;
  return mod;
}

function pickWeightedTemplate(pool: StrongboxModTemplate[]): StrongboxModTemplate | null {
  if (!pool.length) return null;
  const totalW = pool.reduce((s, m) => s + (m.weight || 1), 0);
  let r = Math.random() * totalW;
  for (const m of pool) {
    r -= (m.weight || 1);
    if (r <= 0) return m;
  }
  return pool[pool.length - 1];
}

export function rollSingleStrongboxMod(
  box: Pick<StrongboxEntity, 'rarity' | 'boxType' | 'mods'>,
  preferredSlot?: 'prefix' | 'suffix',
  ignoreCap = false
): StrongboxMod | null {
  const mods = box.mods || [];
  const usedIds = new Set(mods.map(m => m.id));
  const usedGroups = new Set(mods.map(getModGroup));
  const caps = getStrongboxAffixCaps(box.rarity);
  const pCount = mods.filter(m => getModSlot(m) === 'prefix').length;
  const sCount = mods.filter(m => getModSlot(m) === 'suffix').length;
  const boxType = box.boxType || '';

  const filterPool = (list: StrongboxModTemplate[]) =>
    list.filter(t =>
      !usedIds.has(t.id) &&
      !usedGroups.has(t.group) &&
      (!t.allowedTypes || !boxType || t.allowedTypes.includes(boxType))
    );

  const canPrefix = ignoreCap || pCount < caps.maxPrefixes;
  const canSuffix = ignoreCap || sCount < caps.maxSuffixes;
  let candidateSlots: Array<'prefix' | 'suffix'> = [];
  if (preferredSlot === 'prefix' && canPrefix) candidateSlots = ['prefix'];
  else if (preferredSlot === 'suffix' && canSuffix) candidateSlots = ['suffix'];
  else {
    if (canPrefix) candidateSlots.push('prefix');
    if (canSuffix) candidateSlots.push('suffix');
  }
  if (!candidateSlots.length) return null;

  let slotToPick: 'prefix' | 'suffix';
  if (candidateSlots.length === 1) {
    slotToPick = candidateSlots[0];
  } else {
    slotToPick = pCount < sCount ? 'prefix' : sCount < pCount ? 'suffix' : (Math.random() < 0.5 ? 'prefix' : 'suffix');
  }

  let pool = filterPool(slotToPick === 'prefix' ? STRONGBOX_PREFIX_MODS : STRONGBOX_SUFFIX_MODS);
  if (!pool.length && !preferredSlot && candidateSlots.length === 2) {
    const fallbackSlot = slotToPick === 'prefix' ? 'suffix' : 'prefix';
    pool = filterPool(fallbackSlot === 'prefix' ? STRONGBOX_PREFIX_MODS : STRONGBOX_SUFFIX_MODS);
  }
  const picked = pickWeightedTemplate(pool);
  return picked ? instantiateStrongboxMod(picked) : null;
}

export function rollStrongboxMods(rarity: string, boxType?: string): StrongboxMod[] {
  if (rarity === 'normal') return [];
  const tempBox: Pick<StrongboxEntity, 'rarity' | 'boxType' | 'mods'> = {
    rarity: (rarity as StrongboxEntity['rarity']),
    boxType: boxType || '',
    mods: []
  };

  if (rarity === 'magic') {
    const total = Math.random() < 0.5 ? 1 : 2;
    const p = rollSingleStrongboxMod(tempBox, 'prefix');
    if (p) tempBox.mods.push(p);
    if (total === 2) {
      const s = rollSingleStrongboxMod(tempBox, 'suffix');
      if (s) tempBox.mods.push(s);
    }
    return tempBox.mods;
  }

  if (rarity === 'rare') {
    const target = 4 + Math.floor(Math.random() * 3); // 4-6 mods
    const targetPrefixes = target === 4 ? 2 : target === 5 ? (Math.random() < 0.5 ? 3 : 2) : 3;
    const targetSuffixes = target - targetPrefixes;
    for (let i = 0; i < targetPrefixes; i++) {
      const m = rollSingleStrongboxMod(tempBox, 'prefix');
      if (m) tempBox.mods.push(m);
    }
    for (let i = 0; i < targetSuffixes; i++) {
      const m = rollSingleStrongboxMod(tempBox, 'suffix');
      if (m) tempBox.mods.push(m);
    }
    return tempBox.mods;
  }

  if (rarity === 'unique') {
    const p1 = rollSingleStrongboxMod(tempBox, 'prefix');
    if (p1) tempBox.mods.push(p1);
    const p2 = rollSingleStrongboxMod(tempBox, 'prefix');
    if (p2) tempBox.mods.push(p2);
    const gUniq = STRONGBOX_SUFFIX_MODS.find(m => m.id === 'mod_guaranteed_unique');
    if (gUniq) tempBox.mods.push(instantiateStrongboxMod(gUniq));
    const s1 = rollSingleStrongboxMod(tempBox, 'suffix');
    if (s1) tempBox.mods.push(s1);
    return tempBox.mods;
  }

  return [];
}

export function divineStrongboxMods(box: Pick<StrongboxEntity, 'mods'>): boolean {
  const mods = box.mods || [];
  let divined = false;
  for (const m of mods) {
    const tpl = STRONGBOX_MOD_BY_ID[m.id];
    const min = typeof m.min === 'number' ? m.min : tpl?.min;
    const max = typeof m.max === 'number' ? m.max : tpl?.max;
    if (typeof min !== 'number' || typeof max !== 'number' || min === max) continue;
    const val = min + Math.floor(Math.random() * (max - min + 1));
    m.val = val;
    m.min = min;
    m.max = max;
    if (tpl) {
      const variantLabel = m.variant && tpl.variants
        ? (tpl.variants.find(v => v.id === m.variant)?.label || m.variant)
        : '';
      m.desc = tpl.desc
        .replace('{val}', String(val))
        .replace('{variantLabel}', variantLabel);
      const rewardIiq = (tpl.rewardIiq || 0) + ((tpl.iiqPerVal || 0) * val);
      const rewardIir = (tpl.rewardIir || 0) + ((tpl.iirPerVal || 0) * val);
      if (rewardIiq > 0) m.rewardIiq = rewardIiq; else delete m.rewardIiq;
      if (rewardIir > 0) m.rewardIir = rewardIir; else delete m.rewardIir;
    }
    divined = true;
  }
  return divined;
}

export function canApplyOrbToStrongbox(
  box: Pick<StrongboxEntity, 'state' | 'rarity' | 'corrupted' | 'mods'> | null | undefined,
  orbId: string
): boolean {
  if (!box || box.state !== 'closed' || box.rarity === 'unique' || box.corrupted) return false;
  const mods = box.mods || [];
  if (orbId === 'transmute') return box.rarity === 'normal' || box.rarity === 'magic';
  if (orbId === 'alchemy') return box.rarity === 'normal';
  if (orbId === 'regal') return box.rarity === 'magic';
  if (orbId === 'chaos') return box.rarity === 'rare';
  if (orbId === 'exalted') return box.rarity === 'rare' && mods.length < 6;
  if (orbId === 'scouring') return box.rarity === 'magic' || box.rarity === 'rare';
  if (orbId === 'annulment') return (box.rarity === 'magic' || box.rarity === 'rare') && mods.length > 0;
  if (orbId === 'divine') {
    return (box.rarity === 'magic' || box.rarity === 'rare') && mods.some(m => {
      const tpl = STRONGBOX_MOD_BY_ID[m.id];
      const min = typeof m.min === 'number' ? m.min : tpl?.min;
      const max = typeof m.max === 'number' ? m.max : tpl?.max;
      return typeof min === 'number' && typeof max === 'number' && min !== max;
    });
  }
  if (orbId === 'vaal') return box.rarity === 'normal' || box.rarity === 'magic' || box.rarity === 'rare';
  return false;
}

export interface StrongboxTotals {
  iiqPct: number;
  iirPct: number;
  extraItems: number;
  chestLevelBonus: number;
  lootTierBonus: number;
  guaranteedUniques: number;
  isMirrored: boolean;
  allCorrupted: boolean;
  extraCurrency: number;
  extraJewels: number;
  extraCores: number;
  extraFragments: number;
  defenseBase: 'str' | 'dex' | 'int' | null;
  weaponCategory: 'martial' | 'caster' | null;
  jewelleryType: 'ring' | 'amulet' | 'belt' | null;
  prefixCount: number;
  suffixCount: number;
  maxPrefixes: number;
  maxSuffixes: number;
}

export function computeStrongboxTotals(box: Pick<StrongboxEntity, 'rarity' | 'mods'> | null | undefined): StrongboxTotals {
  const rarity = box?.rarity || 'normal';
  const mods = box?.mods || [];
  const caps = getStrongboxAffixCaps(rarity);
  const baseIiq = rarity === 'unique' ? 60 : rarity === 'rare' ? 35 : rarity === 'magic' ? 15 : 0;
  const baseIir = rarity === 'unique' ? 120 : rarity === 'rare' ? 60 : rarity === 'magic' ? 25 : 0;

  let iiqPct = baseIiq;
  let iirPct = baseIir;
  let extraItems = 0;
  let chestLevelBonus = 0;
  let lootTierBonus = 0;
  let guaranteedUniques = 0;
  let isMirrored = false;
  let allCorrupted = false;
  let extraCurrency = 0;
  let extraJewels = 0;
  let extraCores = 0;
  let extraFragments = 0;
  let defenseBase: 'str' | 'dex' | 'int' | null = null;
  let weaponCategory: 'martial' | 'caster' | null = null;
  let jewelleryType: 'ring' | 'amulet' | 'belt' | null = null;
  let prefixCount = 0;
  let suffixCount = 0;

  for (const m of mods) {
    if (getModSlot(m) === 'prefix') prefixCount++;
    else suffixCount++;

    if (m.rewardIiq) iiqPct += m.rewardIiq;
    if (m.rewardIir) iirPct += m.rewardIir;

    switch (m.id) {
      case 'mod_iiq': iiqPct += (m.val || 0); break;
      case 'mod_iir': iirPct += (m.val || 0); break;
      case 'mod_add_items': extraItems += (m.val || 0); break;
      case 'mod_chest_level': chestLevelBonus += (m.val || 0); break;
      case 'mod_high_tier': lootTierBonus += (m.val || 0); break;
      case 'mod_corrupted_loot':
        allCorrupted = true;
        if (!m.rewardIir) iirPct += 50;
        break;
      case 'mod_guaranteed_unique': guaranteedUniques += (m.val || 1); break;
      case 'mod_mirrored': isMirrored = true; break;
      case 'mod_extra_currency': extraCurrency += (m.val || 0); break;
      case 'mod_extra_jewels': extraJewels += (m.val || 0); break;
      case 'mod_extra_cores': extraCores += (m.val || 0); break;
      case 'mod_extra_fragments': extraFragments += (m.val || 0); break;
      case 'mod_armor_base':
        if (m.variant === 'str' || m.variant === 'dex' || m.variant === 'int') defenseBase = m.variant;
        break;
      case 'mod_weapon_focus':
        if (m.variant === 'martial' || m.variant === 'caster') weaponCategory = m.variant;
        break;
      case 'mod_jewellery_focus':
        if (m.variant === 'ring' || m.variant === 'amulet' || m.variant === 'belt') jewelleryType = m.variant;
        break;
      case 'mod_vaal_surge':
        if (!m.rewardIiq) iiqPct += (m.val || 40);
        break;
    }
  }

  return {
    iiqPct,
    iirPct,
    extraItems,
    chestLevelBonus,
    lootTierBonus,
    guaranteedUniques,
    isMirrored,
    allCorrupted,
    extraCurrency,
    extraJewels,
    extraCores,
    extraFragments,
    defenseBase,
    weaponCategory,
    jewelleryType,
    prefixCount,
    suffixCount,
    maxPrefixes: caps.maxPrefixes,
    maxSuffixes: caps.maxSuffixes
  };
}
