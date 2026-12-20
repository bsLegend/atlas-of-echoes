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
    monsterDesc: '+50% Crit Chance'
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
    playerDesc: '+100% Armour & Evasion, +25% Phys DR, Immune to Chill/Freeze/Stun',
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
  box_armour: {
    id: 'box_armour',
    name: "Armourer's Strongbox",
    icon: '\uE105',
    color: '#94a3b8',
    weight: 20,
    desc: '4–7 Armour pieces (Helm, Chest, Gloves, Boots, Offhand) with +50% Rarity'
  },
  box_blacksmith: {
    id: 'box_blacksmith',
    name: "Blacksmith's Strongbox",
    icon: '\uE101',
    color: '#f97316',
    weight: 20,
    desc: '3–6 Weapons with +50% Rarity'
  },
  box_jeweller: {
    id: 'box_jeweller',
    name: "Jeweller's Strongbox",
    icon: '\uE120',
    color: '#ec4899',
    weight: 16,
    desc: '3–5 Accessories (Rings, Amulets, Belts)'
  },
  box_arcanist: {
    id: 'box_arcanist',
    name: "Arcanist's Strongbox",
    icon: '\uE10B',
    color: '#eab308',
    weight: 15,
    desc: '4–8 Crafting Currencies / Orbs (weighted toward mid/high-tier orbs)'
  },
  box_gemcutter: {
    id: 'box_gemcutter',
    name: "Gemcutter's Strongbox",
    icon: '\uE113',
    color: '#06b6d4',
    weight: 12,
    desc: '2–4 Energy Cores'
  },
  box_cartographer: {
    id: 'box_cartographer',
    name: "Cartographer's Strongbox",
    icon: '\uE11B',
    color: '#a855f7',
    weight: 9,
    desc: '2–4 League Fragments, Scarabs & Mapping Orbs'
  },
  box_echo: {
    id: 'box_echo',
    name: 'Echo Strongbox',
    icon: '\uE104',
    color: '#facc15',
    weight: 8,
    desc: '2–4 High-value chase drops: Uniques, high-tier Currencies, or League rewards'
  }
};

export const STRONGBOX_TYPE_LIST = Object.values(STRONGBOX_TYPES);

export const STRONGBOX_RARITY_META: Record<string, { label: string; color: string; border: string }> = {
  normal: { label: 'Normal', color: '#e2e8f0', border: '#e2e8f0' },
  magic:  { label: 'Magic',  color: '#60a5fa', border: '#60a5fa' },
  rare:   { label: 'Rare',   color: '#facc15', border: '#facc15' },
  unique: { label: 'Unique', color: '#f97316', border: '#f97316' }
};

export const STRONGBOX_DANGER_MODS = [
  { id: 'mod_ice_nova',    kind: 'danger', name: 'Casts Ice Nova on Open',               desc: '1.1s telegraphed frost ring (r = 170px, high Cold damage + Chill)' },
  { id: 'mod_fire_nova',   kind: 'danger', name: 'Explodes on Open',                     desc: '1.1s telegraphed molten ring (r = 170px, high Fire damage + Burn)' },
  { id: 'mod_freeze',      kind: 'danger', name: 'Freezes You When Activated',           desc: 'Freezes you for 1.5s unless immune to Freeze' },
  { id: 'mod_extra_rares', kind: 'danger', name: 'Guarded by 2 Additional Rare Monsters', desc: 'Spawns 2 extra Rare guardians in the ambush ring' },
  { id: 'mod_boss_guard',  kind: 'danger', name: 'Guarded by a Rogue Exile',             desc: 'Spawns a named Rogue Exile Mini-Boss with bonus loot' },
  { id: 'mod_stream',      kind: 'danger', name: 'Guarded by a Stream of Monsters',      desc: 'Spawns 2 sequential monster waves 2.5s apart' }
];

export const STRONGBOX_REWARD_MODS = [
  { id: 'mod_iiq',               kind: 'reward', name: 'Increased Contained Quantity', desc: '+{val}% Increased Quantity of Contained Items', min: 40, max: 80, weight: 30 },
  { id: 'mod_iir',               kind: 'reward', name: 'Increased Contained Rarity',   desc: '+{val}% Increased Rarity of Contained Items',   min: 80, max: 150, weight: 30 },
  { id: 'mod_add_items',         kind: 'reward', name: 'Additional Contained Items',   desc: 'Contains +{val} Additional Items',              min: 3,  max: 6,   weight: 26 },
  { id: 'mod_guaranteed_unique', kind: 'reward', name: 'Unique Vault',                 desc: 'Contains 1 Additional Unique Item',             min: 1,  max: 1,   weight: 7  },
  { id: 'mod_mirrored',          kind: 'reward', name: 'Mirrored Coffer',              desc: 'Contained Items are Duplicated',                min: 2,  max: 2,   weight: 7  }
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
  return 'box_armour';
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

export function rollStrongboxMods(rarity: string): Array<{ id: string; kind: 'danger' | 'reward'; name: string; desc: string; val?: number }> {
  if (rarity === 'normal') return [];
  const mods: Array<{ id: string; kind: 'danger' | 'reward'; name: string; desc: string; val?: number }> = [];
  const usedIds = new Set<string>();

  const pickDanger = () => {
    const avail = STRONGBOX_DANGER_MODS.filter(m => !usedIds.has(m.id));
    if (!avail.length) return null;
    const m = avail[Math.floor(Math.random() * avail.length)];
    usedIds.add(m.id);
    return { id: m.id, kind: 'danger' as const, name: m.name, desc: m.desc };
  };

  const pickReward = () => {
    const avail = STRONGBOX_REWARD_MODS.filter(m => !usedIds.has(m.id));
    if (!avail.length) return null;
    const totalW = avail.reduce((s, m) => s + (m.weight || 1), 0);
    let roll = Math.random() * totalW;
    let picked = avail[0];
    for (const m of avail) {
      roll -= (m.weight || 1);
      if (roll <= 0) { picked = m; break; }
    }
    usedIds.add(picked.id);
    const val = picked.min === picked.max
      ? picked.min
      : picked.min + Math.floor(Math.random() * (picked.max - picked.min + 1));
    return {
      id: picked.id,
      kind: 'reward' as const,
      name: picked.name,
      desc: picked.desc.replace('{val}', String(val)),
      val
    };
  };

  if (rarity === 'magic') {
    const total = Math.random() < 0.5 ? 1 : 2;
    const d = pickDanger();
    if (d) mods.push(d);
    if (total === 2) {
      const rw = pickReward();
      if (rw) mods.push(rw);
    }
  } else if (rarity === 'rare') {
    const total = Math.random() < 0.5 ? 3 : 4;
    const d1 = pickDanger(); if (d1) mods.push(d1);
    const r1 = pickReward(); if (r1) mods.push(r1);
    const d2 = pickDanger(); if (d2) mods.push(d2);
    if (total >= 4) {
      const r2 = pickReward(); if (r2) mods.push(r2);
    }
  } else if (rarity === 'unique') {
    const d1 = pickDanger(); if (d1) mods.push(d1);
    const d2 = pickDanger(); if (d2) mods.push(d2);
    const gUniq = STRONGBOX_REWARD_MODS.find(m => m.id === 'mod_guaranteed_unique');
    if (gUniq) {
      usedIds.add(gUniq.id);
      mods.push({ id: gUniq.id, kind: 'reward', name: gUniq.name, desc: gUniq.desc, val: 1 });
    }
    const r1 = pickReward(); if (r1) mods.push(r1);
  }
  return mods;
}
