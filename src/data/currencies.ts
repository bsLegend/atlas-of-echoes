import { tagged } from './modTags';

export const CURRENCIES = {
  simulacrum_splinter: { id:'simulacrum_splinter', name:'Simulacrum Splinter', icon:'\uE10E', color:'#cbd5e1', beam:'#94a3b8', tier:3 },
  delirium_orb_currency: { id:'delirium_orb_currency', name:'Fine Delirium Orb', icon:'\uE10B', color:'#eab308', beam:'#ca8a04', tier:4 },
  delirium_orb_unique: { id:'delirium_orb_unique', name:'Singular Delirium Orb', icon:'\uE13C', color:'#f97316', beam:'#ea580c', tier:4 },
  delirium_orb_gem: { id:'delirium_orb_gem', name:'Thaumaturge’s Delirium Orb', icon:'\uE113', color:'#06b6d4', beam:'#0891b2', tier:4 },
  delirium_orb_map: { id:'delirium_orb_map', name:'Cartographer’s Delirium Orb', icon:'\uE11B', color:'#a855f7', beam:'#9333ea', tier:4 },
  delirium_orb_gear: { id:'delirium_orb_gear', name:'Forged Delirium Orb', icon:'\uE105', color:'#94a3b8', beam:'#64748b', tier:4 },
  gold:             { id:'gold',             name:'Gold',                    icon:'\uE108', color:'#fbbf24', beam:'#d97706', tier:0 },
  transmute:        { id:'transmute',        name:'Orb of Transmutation',    icon:'\uE113', color:'#60a5fa', beam:'#3b82f6', tier:1 },
  augmentation:     { id:'augmentation',     name:'Orb of Augmentation',     icon:'\uE113', color:'#93c5fd', beam:'#3b82f6', tier:1, desc:'Adds a modifier to a Magic item that has only one.' },
  alteration:       { id:'alteration',       name:'Orb of Alteration',       icon:'\uE119', color:'#7dd3fc', beam:'#0ea5e9', tier:1, desc:'Rerolls the modifiers of a Magic item.' },
  essence:          { id:'essence',          name:'Star Essence',            icon:'\uE106', color:'#f0abfc', beam:'#c026d3', tier:5, desc:'Makes a Normal or Magic item Rare with one guaranteed modifier: damage on weapons, Energy Shield on Energy Shield bases and focuses, Life on other armour and belts, resistances on rings and amulets.' },
  regal:            { id:'regal',            name:'Regal Orb',               icon:'\uE104', color:'#a5b4fc', beam:'#818cf8', tier:2 },
  alchemy:          { id:'alchemy',          name:'Orb of Alchemy',          icon:'\uE13C', color:'#fb923c', beam:'#ea580c', tier:2 },
  scouring:         { id:'scouring',         name:'Orb of Scouring',         icon:'\uE119', color:'#cbd5e1', beam:'#94a3b8', tier:2 },
  breach_splinter:  { id:'breach_splinter',  name:'Breach Splinter',         icon:'\uE13B', color:'#c084fc', beam:'#9333ea', tier:2 },
  chaos:            { id:'chaos',            name:'Chaos Orb',               icon:'\uE13C', color:'#facc15', beam:'#eab308', tier:3 },
  energy_core:      { id:'energy_core',      name:'Energy Core',             icon:'\uE113', color:'#60a5fa', beam:'#2563eb', tier:3 },
  abyss_eye:        { id:'abyss_eye',        name:'Abyssal Eye',             icon:'\uE139', color:'#4ade80', beam:'#16a34a', tier:3 },
  abyss_bone:       { id:'abyss_bone',       name:'Preserved Bone',          icon:'\uE111', color:'#a3e635', beam:'#65a30d', tier:3 },
  ancient_bone:     { id:'ancient_bone',     name:'Ancient Bone',            icon:'\uE109', color:'#bef264', beam:'#4ade80', tier:5 },
  abyss_omen:       { id:'abyss_omen',       name:'Omen of Abyssal Echoes',  icon:'\uE121', color:'#34d399', beam:'#10b981', tier:4 },
  legion_splinter:  { id:'legion_splinter',  name:'Timeless Splinter',       icon:'\uE101', color:'#f59e0b', beam:'#d97706', tier:3 },
  expedition_artifact: { id:'expedition_artifact', name:'Kalguuran Artifact', icon:'\uE118', color:'#38bdf8', beam:'#0284c7', tier:3 },
  expedition_coin:     { id:'expedition_coin',     name:'Exotic Coinage',     icon:'\uE119', color:'#67e8f9', beam:'#0ea5e9', tier:4 },
  exalted:          { id:'exalted',          name:'Exalted Orb',             icon:'\uE113', color:'#fb7185', beam:'#e11d48', tier:4 },
  vaal:             { id:'vaal',             name:'Vaal Orb',                icon:'\uE138', color:'#f87171', beam:'#dc2626', tier:4 },
  annulment:        { id:'annulment', name:'Orb of Annulment', icon:'◎', color:'#a5f3fc', beam:'#22d3ee', tier:5, desc:'Removes a random non-fractured modifier from a Magic or Rare item.' },
  divine:           { id:'divine',           name:'Divine Orb',              icon:'✦',  color:'#fff7ed', beam:'#fde047', tier:5 },
  fracturing:       { id:'fracturing',       name:'Fracturing Orb',          icon:'\uE100', color:'#fbbf24', beam:'#f59e0b', tier:5 },
  reflecting_mist:  { id:'reflecting_mist',  name:'Reflecting Mist',         icon:'\uE10D', color:'#38bdf8', beam:'#0ea5e9', tier:5, desc:'Reflects a Rare Ring or Amulet at 1.50×–2.10× multiplier, creating 2 opposite Mirrored halves.' },
  volatile_vaal:    { id:'volatile_vaal',    name:'Volatile Vaal Orb',       icon:'\uE106', color:'#ef4444', beam:'#dc2626', tier:5, desc:'Corrupts an uncorrupted Unique: 50% chance to DESTROY it, or 50% chance to Divine & over-roll every mod (0.78×–1.22×).' },
  hinekora:         { id:'hinekora',         name:"Hinekora's Lock",         icon:'\uE10B', color:'#e879f9', beam:'#c026d3', tier:5 },
  mirror:           { id:'mirror',           name:'Mirror of Kalandra',      icon:'\uE10D', color:'#e0f2fe', beam:'#38bdf8', tier:5 },
  tower_coin:       { id:'tower_coin',       name:'TOWER Coin',              icon:'\uE108', color:'#fbbf24', beam:'#f59e0b', tier:3, desc:'Contraband scrip seized from TOWER Co. Convoys. Spend at the Black Market Fixer to reroll Sequence values.' },
  tower_token:      { id:'tower_token',      name:'TOWER Token',             icon:'\uE115', color:'#f59e0b', beam:'#d97706', tier:3, desc:'Syndicate calibration token used to roll Base Sequences onto Weapons and Offhands at the Fixer R&D Bench.' },
  vault_keycard:    { id:'vault_keycard',    name:'Vault Keycard',           icon:'\uE115', color:'#38bdf8', beam:'#0284c7', tier:4, desc:'Encrypted TOWER Co. Keycard unlocking entry into the 5-Chamber Central Vault subrealm.' },
  base_mod:         { id:'base_mod',         name:'Base Mod Chip',           icon:'\uE115', color:'#94a3b8', beam:'#64748b', tier:2, desc:'Standard Sequence R&D module. Installs a random Base Sequence onto a Weapon or Offhand.' },
  exp_mod_warlock:  { id:'exp_mod_warlock',  name:'Warlock R&D Mod',         icon:'\uE10B', color:'#c084fc', beam:'#a855f7', tier:4, desc:'Experimental Syndicate Sequence (Warlock). Rolls Spell, Elemental, DoT, or Arcane Surge Sequences on a Weapon or Offhand.' },
  exp_mod_vanguard: { id:'exp_mod_vanguard', name:'Vanguard R&D Mod',        icon:'\uE101', color:'#f87171', beam:'#ef4444', tier:4, desc:'Experimental Syndicate Sequence (Vanguard). Rolls Physical, Melee AoE, Explode, or Culling Sequences on a Weapon or Offhand.' },
  exp_mod_sniper:   { id:'exp_mod_sniper',   name:'Sniper R&D Mod',          icon:'\uE119', color:'#4ade80', beam:'#22c55e', tier:4, desc:'Experimental Syndicate Sequence (Sniper). Rolls Attack, Crit, Double Damage, or Projectile Sequences on a Weapon or Offhand.' },
  exp_mod_tank:     { id:'exp_mod_tank',     name:'Tank R&D Mod',            icon:'\uE105', color:'#60a5fa', beam:'#3b82f6', tier:4, desc:'Experimental Syndicate Sequence (Tank). Rolls Aura Effect, Max-Res, Regen, or Recoup Sequences on a Weapon or Offhand.' }
};

export const DIVINE_DROP_WEIGHT = 0.28;

export const SCOURING_DROP_WEIGHT = 36.0;

export const FRACTURING_DROP_WEIGHT = DIVINE_DROP_WEIGHT / 10;

export const VOLATILE_VAAL_DROP_WEIGHT = FRACTURING_DROP_WEIGHT;

export const HINEKORA_DROP_WEIGHT = DIVINE_DROP_WEIGHT / 50;

export const REFLECTING_MIST_DROP_WEIGHT = Math.sqrt(FRACTURING_DROP_WEIGHT * HINEKORA_DROP_WEIGHT);

export const MIRROR_DROP_WEIGHT = DIVINE_DROP_WEIGHT / 200;

export const FRACTURED_DROP_CHANCE = 0.14;

export const ORB_RARITY_FACTOR = { chaos: 6, exalted: 3, vaal: 5 };
export const VAAL_DROP_WEIGHT = 8 / ORB_RARITY_FACTOR.vaal;

// Fixed-size bonus pools keep their stack counts and unrelated reward odds.
export function balanceBonusOrb(id: string): string {
  if (id === 'chaos' || id === 'exalted' || id === 'vaal') {
    if (Math.random() < 1 / ORB_RARITY_FACTOR[id]) return id;
  } else if (id !== 'alchemy') return id;
  return Math.random() < 0.5 ? 'alchemy' : 'regal';
}

export const VAAL_OUTCOMES = ['implicit', 'brick', 'none'];

export const VAAL_RING_IMPLICITS = [
  { stat:'physDmgPct',  min:18, max:28, weight:20  },
  { stat:'fireDmgPct',  min:18, max:28, weight:20  },
  { stat:'coldDmgPct',  min:18, max:28, weight:20  },
  { stat:'lightDmgPct', min:18, max:28, weight:20  },
  { stat:'chaosDmgPct', min:18, max:28, weight:20  },
  { stat:'res',         min:6,  max:10, weight:100 },
  { stat:'critMulti',   min:15, max:20, weight:80  },
  { stat:'dotMulti',    min:10, max:15, weight:80  },
  { stat:'iir',         min:15, max:25, weight:60  }
].map(tagged);

export const VAAL_IMPLICIT_POOL = {
  weapon: [
    { stat:'physDmgPct',  min:18, max:34, weight:20  },
    { stat:'fireDmgPct',  min:18, max:34, weight:20  },
    { stat:'coldDmgPct',  min:18, max:34, weight:20  },
    { stat:'lightDmgPct', min:18, max:34, weight:20  },
    { stat:'chaosDmgPct', min:18, max:34, weight:20  },
    { stat:'atkSpd',      min:5,  max:8,  weight:100 },
    { stat:'critMulti',  min:20, max:30, weight:100 },
    { stat:'aoe',        min:10, max:20, weight:80  },
    { stat:'explodePct', min:5,  max:8,  weight:25  },
    { stat:'skillLvl',   min:1,  max:1,  weight:15  },
    { stat:'extraProj',  min:1,  max:1,  weight:10  }
  ].map(tagged),
  offhand: [
    { stat:'es',       min:20, max:40, weight:100 },
    { stat:'res',      min:6,  max:10, weight:100 },
    { stat:'physDr',   min:3,  max:5,  weight:60  },
    { stat:'dotMulti', min:10, max:15, weight:60  },
    { stat:'skillLvl', min:1,  max:1,  weight:15  }
  ].map(tagged),
  helm: [
    { stat:'hpPct',    min:4,  max:6,  weight:100 },
    { stat:'hpRegen',  min:8,  max:14, weight:100 },
    { stat:'dotMulti', min:10, max:15, weight:80  },
    { stat:'resEff',   min:5,  max:10, weight:60  },
    { stat:'skillLvl', min:1,  max:1,  weight:15  },
    { stat:'maxPower', min:1,  max:1,  weight:10  }
  ].map(tagged),
  chest: [
    { stat:'hpPct',       min:6,  max:10, weight:100 },
    { stat:'physDmgPct',  min:22, max:34, weight:16  },
    { stat:'fireDmgPct',  min:22, max:34, weight:16  },
    { stat:'coldDmgPct',  min:22, max:34, weight:16  },
    { stat:'lightDmgPct', min:22, max:34, weight:16  },
    { stat:'chaosDmgPct', min:22, max:34, weight:16  },
    { stat:'physDr',      min:3,  max:5,  weight:80  },
    { stat:'res',      min:8,  max:12, weight:60  },
    { stat:'skillLvl', min:1,  max:1,  weight:15  }
  ].map(tagged),
  gloves: [
    { stat:'atkSpd',          min:6,  max:10, weight:100 },
    { stat:'crit',            min:1,  max:2,  weight:80  },
    { stat:'hpPct',           min:4,  max:6,  weight:80  },
    { stat:'projChain',       min:1,  max:1,  weight:20  },
    { stat:'maxFrenzy',       min:1,  max:1,  weight:10  },
    { stat:'convPhysToLight', min:20, max:35, weight:15  },
    { stat:'convLightToFire', min:20, max:35, weight:15  },
    { stat:'convColdToFire',  min:20, max:35, weight:15  }
  ].map(tagged),
  boots: [
    { stat:'speed',   min:8, max:12, weight:100 },
    { stat:'hpPct',   min:4, max:6,  weight:80  },
    { stat:'cdr',     min:5, max:8,  weight:60  },
    { stat:'hpRegen', min:8, max:14, weight:60  },
    { stat:'maxEnd',  min:1, max:1,  weight:10  }
  ].map(tagged),
  belt: [
    { stat:'hpPct',  min:6,  max:10, weight:100 },
    { stat:'aoe',    min:8,  max:10, weight:80  },
    { stat:'cdr',    min:6,  max:10, weight:80  },
    { stat:'atkSpd', min:6,  max:10, weight:60  },
    { stat:'iir',    min:15, max:25, weight:60  }
  ].map(tagged),
  ring: VAAL_RING_IMPLICITS,
  ring1: VAAL_RING_IMPLICITS,
  ring2: VAAL_RING_IMPLICITS,
  amulet: [
    { stat:'speed',     min:8,  max:10, weight:80  },
    { stat:'atkSpd',    min:8,  max:10, weight:100 },
    { stat:'res',       min:8,  max:12, weight:80  },
    { stat:'iir',       min:20, max:30, weight:60  },
    { stat:'skillLvl',  min:1,  max:1,  weight:15  },
    { stat:'extraProj', min:1,  max:1,  weight:10  }
  ].map(tagged)
};

export const SILENT_CURRENCIES = new Set(['gold', 'transmute', 'augmentation', 'alteration', 'alchemy', 'regal']);

export function shouldPlayCurrencySound(curId) { return !!CURRENCIES[curId] && !SILENT_CURRENCIES.has(curId); }
