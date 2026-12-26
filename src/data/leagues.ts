import { tagged } from './modTags';
export const ABYSSAL_MODS = {
  abyss_soul_eater: { id:'abyss_soul_eater', name:'Abyssal Soul-Eater', color:'#4ade80' },
  lightless_nova:   { id:'lightless_nova',   name:'Lightless Nova',     color:'#a3e635' },
  stygian_barrage:  { id:'stygian_barrage',  name:'Stygian Barrage',    color:'#86efac' },
  lichborn:         { id:'lichborn',         name:'Lichborn',           color:'#34d399' }
};

export const ABYSS_CHEST_TYPES = {
  trove:   { id:'trove',   name:'Abyssal Trove',     icon:'\uE139', color:'#a3e635', bias:'mixed' },
  coffer:  { id:'coffer',  name:'Hoarders Coffer',   icon:'\uE108', color:'#facc15', bias:'currency' },
  armory: { id:'armory', name:'Forgotten Armory', icon:'\uE101', color:'#4ade80', bias:'gear' },
  cache:   { id:'cache',   name:"Kulemak's Cache",   icon:'\uE113', color:'#34d399', bias:'gems' }
};

export function rollAbyssChestType() {
  const r = Math.random();
  return r < 0.34 ? 'trove' : r < 0.58 ? 'coffer' : r < 0.80 ? 'armory' : 'cache';
}

export const DESECRATED_MOD_POOL = [
  { stat:'physDmgPct',      min:26, max:48, label:'Desecrated Brutality' },
  { stat:'fireDmgPct',      min:26, max:48, label:'Cinder of the Abyss' },
  { stat:'coldDmgPct',      min:26, max:48, label:'Rime of the Depths' },
  { stat:'lightDmgPct',     min:26, max:48, label:'Tempest of the Pit' },
  { stat:'chaosDmgPct',     min:26, max:48, label:'Abyssal Blight' },
  { stat:'crit',            min:3,  max:6,  label:'Abyssal Precision' },
  { stat:'critMulti',       min:28, max:52, label:'Lich-Forged Ferocity' },
  { stat:'atkSpd',          min:14, max:26, label:'Stygian Alacrity' },
  { stat:'hpPct',           min:12, max:22, label:'Undying Vigor' },
  { stat:'speed',           min:16, max:30, label:'Lightless Stride' },
  { stat:'res',             min:14, max:24, label:'Veil of Darkness' },
  { stat:'skillLvl',        min:1,  max:2,  label:'Ancient Mastery' },
  { stat:'extraProj',       min:1,  max:1,  label:'Splitting Chasm' },
  { stat:'powerOnCrit',     min:20, max:36, label:'Desecrated Conduit' },
  { stat:'frenzyOnShatter', min:30, max:55, label:'Shattering Fissure' },
  { stat:'endOnHit',        min:18, max:32, label:'Monolith Fortitude' },
  { stat:'chargeDurPct',    min:22, max:40, label:'Eternal Echo' },
  { stat:'lifeOnKill',      min:18, max:34, label:'Soul Siphon' }
].map(tagged);

export const AFTERLIGHT_COFFIN_TYPES = {
  standard:      { id:'standard',      name:'Vigil Coffin',         icon:'\uE117', color:'#2dd4bf', weight:62, rolls:8,  uniqueBoost:0.25, curBonus:1, rareFloor:3 },
  ghost_bride:   { id:'ghost_bride',   name:"Ghost Bride's Coffin", icon:'\uE104', color:'#f472b6', weight:13, rolls:10, uniqueBoost:0.85, curBonus:1, rareFloor:4 },
  veteran:       { id:'veteran',       name:"Veteran's Coffin",     icon:'\uE105', color:'#60a5fa', weight:13, rolls:10, uniqueBoost:0.35, curBonus:1, rareFloor:4 },
  gilded_hearse: { id:'gilded_hearse', name:'Gilded Hearse',        icon:'\uE118', color:'#fbbf24', weight:12, rolls:11, uniqueBoost:0.40, curBonus:2, rareFloor:4 }
};

export const AFTERLIGHT_EVENTS = {
  gilded_toll:    { id:'gilded_toll',    name:'Gilded Toll',       short:'+Currency',       icon:'\uE108', color:'#fbbf24', kind:'golden',  subtitle:'Golden Wraith ambush — boosted Currency & Rare Orb odds for this Vigil!', mods:{ curChanceMult:1.25, highCurMult:1.45 } },
  bridal_shroud:  { id:'bridal_shroud',  name:'Bridal Shroud',     short:'+Uniques',        icon:'\uE104', color:'#f472b6', kind:'anomaly', subtitle:'Anomaly pack — shifted toward Gear with +85% Unique & T0/T1 odds!', mods:{ curChanceMult:0.72, uniqueMult:1.85, tierBoost:0.45 } },
  armory_requiem: { id:'armory_requiem', name:'Armory Requiem',    short:'+Rare Gear',      icon:'\uE101', color:'#60a5fa', kind:'anomaly', subtitle:'Anomaly pack — more Gear, +90% Rare & +20% Fractured odds!', mods:{ curChanceMult:0.62, rareMult:1.9, fracturedBonus:0.20, rareFloorBonus:1 } },
  gemcutter_dirge:{ id:'gemcutter_dirge',name:"Gemcutter's Dirge", short:'+Energy Cores', icon:'\uE113', color:'#38bdf8', kind:'anomaly', subtitle:"Anomaly pack — 2.2× Energy Core odds for this Vigil!", mods:{ gemJewelMult:2.2 } },
  vaal_eclipse:   { id:'vaal_eclipse',   name:'Vaal Eclipse',      short:'+Crafting Orbs',  icon:'\uE138', color:'#f87171', kind:'anomaly', subtitle:'Anomaly pack — boosted Vaal, Chaos, Exalted & Crafting Orb odds!', mods:{ curChanceMult:1.15, craftCurMult:1.9 } }
};

export function getAfterlightEventMods(eventIds: string[] = []) {
  const acc = { curChanceMult:1, highCurMult:1, craftCurMult:1, gemJewelMult:1, uniqueMult:1, rareMult:1, tierBoost:0, fracturedBonus:0, rareFloorBonus:0 };
  if (!Array.isArray(eventIds) || eventIds.length === 0) return acc;
  for (const id of eventIds) {
    const m = AFTERLIGHT_EVENTS[id]?.mods;
    if (!m) continue;
    if (m.curChanceMult) acc.curChanceMult *= m.curChanceMult;
    if (m.highCurMult) acc.highCurMult *= m.highCurMult;
    if (m.craftCurMult) acc.craftCurMult *= m.craftCurMult;
    if (m.gemJewelMult) acc.gemJewelMult *= m.gemJewelMult;
    if (m.uniqueMult) acc.uniqueMult *= m.uniqueMult;
    if (m.rareMult) acc.rareMult *= m.rareMult;
    if (m.tierBoost) acc.tierBoost += m.tierBoost;
    if (m.fracturedBonus) acc.fracturedBonus += m.fracturedBonus;
    if (m.rareFloorBonus) acc.rareFloorBonus += m.rareFloorBonus;
  }
  acc.curChanceMult = Math.min(1.5, Math.max(0.35, acc.curChanceMult));
  acc.rareFloorBonus = Math.min(2, acc.rareFloorBonus);
  return acc;
}

export const EXPEDITION_DANGER_MODS = [
  { id:'resist_fire',  name:'80% Less Fire Dmg Taken',            short:'-80% Fire Taken',  color:'#f97316', drElem:'fire',  drPct:0.80 },
  { id:'resist_cold',  name:'80% Less Cold Dmg Taken',            short:'-80% Cold Taken',  color:'#7dd3fc', drElem:'cold',  drPct:0.80 },
  { id:'resist_light', name:'80% Less Light Dmg Taken',           short:'-80% Light Taken', color:'#fde047', drElem:'light', drPct:0.80 },
  { id:'resist_chaos', name:'80% Less Chaos Dmg Taken',           short:'-80% Chaos Taken', color:'#a855f7', drElem:'chaos', drPct:0.80 },
  { id:'resist_phys',  name:'80% Less Phys Dmg Taken',            short:'-80% Phys Taken',  color:'#cbd5e1', drElem:'phys',  drPct:0.80 },
  { id:'warded',       name:'Runic Ward (+35% ES, +20% HP)',      short:'Runic Ward',       color:'#38bdf8', esBonus:0.35,  hpBonus:0.20 },
  { id:'crit_res',     name:'Runic Resilience (-65% Crit Dmg)',   short:'-65% Crit Dmg',    color:'#f43f5e', critDr:0.65 },
  { id:'lethal',       name:'Kalguuran Fury (+35% Dmg, +20% Spd)',short:'+35% Fury',        color:'#ef4444', dmgBonus:0.35, spdBonus:0.20 }
];

export const EXPEDITION_REWARD_MODS = [
  { id:'pack_size',       name:'+35% Runic Pack Size',         short:'+35% Pack',     pack:0.35 },
  { id:'iiq',             name:'+45% Expedition IIQ',          short:'+45% IIQ',      iiq:45 },
  { id:'iir',             name:'+120% Expedition IIR',         short:'+120% IIR',     iir:120 },
  { id:'artifacts',       name:'+50% Kalguuran Artifacts',     short:'+50% Artifacts',artifactMult:0.50 },
  { id:'currency_chests', name:'Chests: +2 Currency Rolls',    short:'+2 Cur Rolls',  chestCurRolls:2 },
  { id:'unique_runic',    name:'Runics: +60% Unique Odds',     short:'+60% Uniques',  uniqueBoost:0.60 },
  { id:'coinage',         name:'+40% Exotic Coinage Chance',   short:'+40% Coinage',  coinChance:0.40 },
  { id:'smart_rare',      name:'Chests: Guaranteed T3-T5 Rare',  short:'T3-T5 Chest Rare',smartRare:true }
];

export const EXPEDITION_CHEST_TIERS = {
  normal: { id:'normal', name:'Kalguuran Strongbox', icon:'\uE112', color:'#e2e8f0', rolls:2, artMin:2, artMax:4 },
  rare:   { id:'rare',   name:'Runic Coffer',        icon:'\uE118', color:'#facc15', rolls:4, artMin:4, artMax:7 },
  relic:  { id:'relic',  name:'Ancient Relic Vault', icon:'\uE113', color:'#fb7185', rolls:6, artMin:7, artMax:12 }
};

export const MAX_BREACH_RADIUS = 1050;
export const MAX_CONCURRENT_BREACH_MOBS = 100;

export const SIMULACRUM = {
  id: 'simulacrum',
  name: 'Simulacrum',
  shortName: 'Delirium',
  currencyId: 'simulacrum_splinter',
  cost: 100,
  icon: '\uE10E',
  color: '#cbd5e1',
  desc: 'Survive 15 waves of escalating Delirium with six lives. Face Omniphobia and Kosis together in the final wave.',
  dropSummary: 'Currency after every wave • Guaranteed Delirium Orb every fifth wave'
} as const;

export const BOSS_REALMS = {
  breach: {
    id: 'breach',
    name: "Chayula's Rift Domain",
    shortName: 'Breach Domain',
    bossName: 'Chayula, Who Dreamt',
    bossSubtitle: 'Breachlord Sovereign',
    currencyId: 'breach_splinter',
    cost: 300,
    icon: '\uE13B',
    color: '#c084fc',
    bannerCls: 'text-purple-300',
    desc: 'Carve through a sprawling Breach-warped rift path and Clasped Hands before entering the circular Rift Arena of Chayula, Who Dreamt.',
    dropSummary: 'Clasped Hands (Energy Cores/Breach loot) • Chayula: guaranteed Unique + high-tier Rare, Energy Cores & currency'
  },
  legion: {
    id: 'legion',
    name: 'Domain of Timeless Conflict',
    shortName: 'Timeless Domain',
    bossName: 'General Marceus, Eternal Lioneye',
    bossSubtitle: 'Eternal Legion Commander',
    currencyId: 'legion_splinter',
    cost: 200,
    icon: '\uE101',
    color: '#f59e0b',
    bannerCls: 'text-amber-300',
    desc: 'March up the grand Eternal Causeway through three War Plazas and War Hoards to challenge General Marceus in the Timeless Colosseum Arena.',
    dropSummary: 'War Hoards & Rewarded Champions • Marceus: full 5-reward Legion burst + currency, Unique/Rare drops'
  }
} as const;

export const LEGION_REWARDS = {
  currency: { id:'currency', icon:'\uE108', label:'Currency', color:'#fbbf24' },
  unique:   { id:'unique',   icon:'\uE100', label:'Unique',   color:'#fb923c' },
  energy_core: { id:'energy_core', icon:'\uE113', label:'Energy Cores', color:'#60a5fa' },
  splinter: { id:'splinter', icon:'\uE101', label:'Splinter', color:'#f59e0b' },
  armor:    { id:'armor',    icon:'\uE105', label:'Rare Gear',color:'#e2e8f0' }
};

// Overrealm bonuses use percentage points, like the Atlas travel nodes.
export const OVERREALM_MAP_FRACTION = 0.5;
export const OVERREALM_DAMAGE_MULT = { mob: 0.5, boss: 0.7 };
/** Share of a floor's monsters that must fall before the player may move on. */
export const OVERREALM_CONTAIN_SHARE = 0.54;
export const OVERREALM_FLOORS = [
  { seconds: 27, secondShadow: 25, advance: 72, life: 1.00 },
  { seconds: 25, secondShadow: 50, advance: 52, life: 1.15 },
  { seconds: 23, secondShadow: 100, advance: 28, life: 1.30 },
  { seconds: 21, secondShadow: 100, advance: 0,  life: 1.45 }
];
export const SHADOW_QUALITIES = [
  { name:'Blue', weight:45, multiplier:1 },
  { name:'Purple', weight:30, multiplier:1.5 },
  { name:'Orange', weight:17, multiplier:2 },
  { name:'Red', weight:7, multiplier:3 },
  { name:'Rainbow', weight:1, multiplier:5 }
] as const;
export const OVERREALM_SHADOWS = [
  { name:'Abundance', stat:'iiq', label:'item quantity', weight:5, amount:10 },
  { name:'Fortune', stat:'iir', label:'item rarity', weight:5, amount:20 },
  { name:'Reflection', stat:'echo', label:'chance to duplicate loot', weight:5, amount:3 },
  { name:'Wealth', stat:'currency', label:'currency quantity', weight:5, amount:12 },
  { name:'Treasure', stat:'rare', label:'rare equipment chance', weight:5, amount:15 },
  { name:'Destiny', stat:'unique', label:'unique drop chance', weight:5, amount:25 },
  { name:'Prosperity', stat:'currencyEcho', label:'chance to double currency', weight:5, amount:3 },
  { name:'Ascension', stat:'upgrade', label:'chance to upgrade gear', weight:5, amount:1 },
  { name:'Multiplicity', stat:'extra', label:'extra drop chance per kill', weight:5, amount:1 },
  { name:'Resonance', stat:'cache', label:'containment & boss loot', weight:5, amount:16 },
  { name:'Prophecy', stat:'cardDropBonus', label:'Divination Card drop rate', weight:1, amount:100 }
] as const;
export const OVERREALM_DOSSIER = {
  clock: { at: 1, name: 'Reverse Clock (+4s on touch)' },
  hunter: { at: 3, name: 'Doorhunter encounters' },
  secondShadow: { at: 6, name: '+20% second Shadow chance' }
};
export const OVERREALM_DISTURBANCES = ['Fall', 'Resurrection', 'Imprisonment'] as const;
export const OVERREALM_MARKERS = {
  entry: { label: 'Overrealm Door [F]', color: '#a5b4fc', icon: '\uE11E' },
  deeper: { label: 'Next Floor [F]', color: '#a5b4fc', icon: '\uE11E' },
  guarded: { label: 'Guarded Door', color: '#fbbf24', icon: '\uE11E' },
  clock: { label: 'Reverse Clock · +4s', color: '#67e8f9', icon: '\uE123' },
  exit: { label: 'Return to Map [F]', color: '#fde68a', icon: '\uE11E' }
};

// === OUTLAW LEAGUE DATA ===
export const EXP_MOD_IDS = ['exp_mod_warlock', 'exp_mod_vanguard', 'exp_mod_sniper', 'exp_mod_tank'] as const;

export const OUTLAW_BASE_BOUNTY_CHANCE = 0.10;

export const OUTLAW_RAID_EFFECTS = [
  {
    id:'loot_overcharge', name:'Loot Overcharge', icon:'\uE108', color:'#fbbf24',
    desc:'Bounty Cargo IIQ +120%, +40% TOWER Coins & Tokens, Enemy Damage +25%',
    iiqBonus: 1.20, coinBonus: 0.40, tokenBonus: 0.40, dmgMult: 1.25, speedMult: 1.0, extraChests: 0, extraEscorts: 0, drMult: 1.0, t0Boost: 0.25
  },
  {
    id:'armored_convoy', name:'Armored Vault Rig', icon:'\uE105', color:'#38bdf8',
    desc:'Syndicate Guards take 25% less damage; Drops +2 Extra Bounty Chests',
    iiqBonus: 0.45, coinBonus: 0, tokenBonus: 0, dmgMult: 1.0, speedMult: 1.0, extraChests: 2, extraEscorts: 0, drMult: 0.75, t0Boost: 0.25
  },
  {
    id:'turbo_escort', name:'High-Speed Breach', icon:'\uE102', color:'#a78bfa',
    desc:'Hijack Progress & Guards +30% Speed; +1 Bounty Chest & +75% Keycard / Exp. Mod odds',
    iiqBonus: 0.55, coinBonus: 0, tokenBonus: 0, dmgMult: 1.15, speedMult: 1.30, extraChests: 1, extraEscorts: 0, drMult: 1.0, t0Boost: 0.75
  },
  {
    id:'syndicate_ambush', name:'Syndicate Ambush', icon:'\uE109', color:'#fb7185',
    desc:'+3 Rare Enforcers; +1 Bounty Chest, Bonus Experimental Mod chance & +125% T0/T1 Weight',
    iiqBonus: 0.70, coinBonus: 0, tokenBonus: 0, dmgMult: 1.20, speedMult: 1.0, extraChests: 1, extraEscorts: 3, drMult: 1.0, t0Boost: 1.25
  }
];

export const OUTLAW_CHEST_TYPES = {
  bounty_small:  { id:'bounty_small',  name:'TOWER Supply Crate',    icon:'\uE112', color:'#cbd5e1', tier:1, rolls:3, coinMin:4, coinMax:8  },
  bounty_silver: { id:'bounty_silver', name:'Syndicate Lockbox',     icon:'\uE112', color:'#38bdf8', tier:2, rolls:5, coinMin:7, coinMax:13 },
  bounty_gold:   { id:'bounty_gold',   name:'Vault Contraband Safe', icon:'\uE103', color:'#fbbf24', tier:3, rolls:8, coinMin:12, coinMax:22 }
};

export interface SequenceDef {
  id: string;
  tier: 'basic' | 'warlock' | 'vanguard' | 'sniper' | 'tank';
  slot?: 'weapon' | 'offhand' | 'both';
  stat: string;
  min: number;
  max: number;
  weight: number;
  label: string;
  unit?: string;
}

const sequences = (defs:SequenceDef[]) => defs.map(tagged);

export const SYNDICATE_SEQUENCES = {
  basic: sequences([
    { id:'seq_b_dmgpct',   tier:'basic', slot:'both', stat:'dmgPct',       min:35, max:65,  weight:100, label:'Increased Global Damage',      unit:'%' },
    { id:'seq_b_atkspd',   tier:'basic', slot:'both', stat:'atkSpd',       min:18, max:30,  weight:95,  label:'Increased Attack & Cast Speed',unit:'%' },
    { id:'seq_b_crit',     tier:'basic', slot:'both', stat:'crit',         min:10, max:18,  weight:90,  label:'to Critical Strike Chance',    unit:'%' },
    { id:'seq_b_critm',    tier:'basic', slot:'both', stat:'critMulti',    min:30, max:55,  weight:90,  label:'to Critical Strike Multiplier',unit:'%' },
    { id:'seq_b_hp',       tier:'basic', slot:'both', stat:'hp',           min:70, max:120, weight:90,  label:'to Maximum Life',              unit:''  },
    { id:'seq_b_es',       tier:'basic', slot:'both', stat:'es',           min:75, max:130, weight:85,  label:'to Maximum Energy Shield',     unit:''  },
    { id:'seq_b_res',      tier:'basic', slot:'both', stat:'res',          min:18, max:28,  weight:90,  label:'to All Elemental Resistances', unit:'%' },
    { id:'seq_b_aoespd',   tier:'basic', slot:'both', stat:'seqAoeSpeed',  min:14, max:22,  weight:85,  label:'Increased Area of Effect & Move Speed', unit:'%' },
    { id:'seq_b_cdr',      tier:'basic', slot:'both', stat:'cdr',          min:15, max:25,  weight:75,  label:'Increased Cooldown Recovery',  unit:'%' },
    { id:'seq_b_phys_ext', tier:'basic', slot:'both', stat:'seqPhysExtra', min:18, max:30,  weight:75,  label:'of Physical Damage as Extra Random Element', unit:'%' }
  ]),
  warlock: sequences([
    { id:'seq_w_more_el',  tier:'warlock', slot:'both', stat:'seqMoreElem',      min:24, max:38, weight:95, label:'More Elemental Damage',                    unit:'%' },
    { id:'seq_w_el_pen',   tier:'warlock', slot:'both', stat:'seqElemPen',       min:18, max:30, weight:90, label:'Elemental Resistance Penetration',         unit:'%' },
    { id:'seq_w_dot',      tier:'warlock', slot:'both', stat:'seqMoreDot',       min:30, max:48, weight:85, label:'More Damage over Time',                    unit:'%' },
    { id:'seq_w_spellvl',  tier:'warlock', slot:'both', stat:'seqSpellLvl',      min:2,  max:3,  weight:65, label:'to Level of all Spell Skills',             unit:''  },
    { id:'seq_w_surge',    tier:'warlock', slot:'both', stat:'seqArcaneSurge',   min:25, max:40, weight:85, label:'More Spell Dmg & +20% Cast Spd on Hit (4s)', unit:'%' },
    { id:'seq_w_nonchaos', tier:'warlock', slot:'both', stat:'seqNonChaosAsChaos',min:20,max:35, weight:75, label:'of Non-Chaos Damage as Extra Chaos Damage', unit:'%' }
  ]),
  vanguard: sequences([
    { id:'seq_v_more_ph',  tier:'vanguard', slot:'both', stat:'seqMorePhys',   min:28, max:44, weight:95, label:'More Physical Damage',              unit:'%' },
    { id:'seq_v_double',   tier:'vanguard', slot:'both', stat:'seqDoubleDmg',  min:22, max:36, weight:85, label:'Chance to Deal Double Damage',      unit:'%' },
    { id:'seq_v_explode',  tier:'vanguard', slot:'both', stat:'seqExplodePct', min:14, max:22, weight:75, label:'Enemies Explode for Max Life',      unit:'%' },
    { id:'seq_v_cull',     tier:'vanguard', slot:'both', stat:'seqCull12',     min:18, max:25, weight:80, label:'HP Culling Strike & +15% Attack Speed', unit:'%' },
    { id:'seq_v_melee_aoe',tier:'vanguard', slot:'both', stat:'seqMeleeAoeDmg',min:30, max:48, weight:85, label:'More Melee Damage & +35% AoE',      unit:'%' },
    { id:'seq_v_atklvl',   tier:'vanguard', slot:'both', stat:'seqAttackLvl',  min:2,  max:3,  weight:65, label:'to Level of all Attack Skills',     unit:''  }
  ]),
  sniper: sequences([
    { id:'seq_s_critm',    tier:'sniper', slot:'both', stat:'critMulti',       min:65, max:110, weight:95, label:'to Critical Strike Multiplier',      unit:'%' },
    { id:'seq_s_extproj',  tier:'sniper', slot:'both', stat:'extraProj',       min:2,  max:3,   weight:70, label:'Additional Projectiles',             unit:''  },
    { id:'seq_s_chain',    tier:'sniper', slot:'both', stat:'projChain',       min:2,  max:2,   weight:75, label:'Additional Projectile Chains',       unit:''  },
    { id:'seq_s_longrng',  tier:'sniper', slot:'both', stat:'seqProjLongRange',min:30, max:50,  weight:90, label:'More Projectile Damage with Distance',unit:'%' },
    { id:'seq_s_prjspd',   tier:'sniper', slot:'both', stat:'seqProjSpd',      min:35, max:55,  weight:85, label:'Proj Speed, +20% Spd & +2 Pierce', unit:'%' },
    { id:'seq_s_focus',    tier:'sniper', slot:'both', stat:'seqSniperFocus',  min:12, max:20,  weight:80, label:'Critical Strike Chance & +1 Proj Fork', unit:'%' }
  ]),
  tank: sequences([
    { id:'seq_t_aura',     tier:'tank', slot:'both', stat:'seqAuraEffPct',  min:25, max:42, weight:90, label:'Increased Aura Effect',              unit:'%' },
    { id:'seq_t_reseff',   tier:'tank', slot:'both', stat:'resEff',         min:20, max:32, weight:85, label:'Increased Mana Reservation Efficiency',unit:'%' },
    { id:'seq_t_maxres',   tier:'tank', slot:'both', stat:'seqMaxRes',      min:4,  max:6,  weight:75, label:'to Maximum All Elemental Resistances',unit:'%' },
    { id:'seq_t_regen',    tier:'tank', slot:'both', stat:'seqLifeEsRegen', min:5,  max:8,  weight:90, label:'Life & ES Regenerated per Second',   unit:'%' },
    { id:'seq_t_recoup',   tier:'tank', slot:'both', stat:'seqRecoupPct',   min:30, max:45, weight:85, label:'of Hit Damage Recouped as Life',     unit:'%' },
    { id:'seq_t_fortress', tier:'tank', slot:'both', stat:'seqFortress',    min:12, max:18, weight:75, label:'Phys & Elem DR + Freeze/Chill Immunity', unit:'%' }
  ])
};

export function rollSyndicateSequence(tier: 'basic' | 'warlock' | 'vanguard' | 'sniper' | 'tank' = 'basic', slot: 'weapon' | 'offhand' = 'weapon', maxRoll = false) {
  const pool = (SYNDICATE_SEQUENCES[tier] || SYNDICATE_SEQUENCES.basic).filter(s => !s.slot || s.slot === 'both' || s.slot === slot);
  const totalW = pool.reduce((a, b) => a + b.weight, 0) || 1;
  let r = Math.random() * totalW;
  let chosen = pool[0];
  for (const s of pool) {
    r -= s.weight;
    if (r <= 0) { chosen = s; break; }
  }
  const val = maxRoll
    ? chosen.max
    : Math.round(chosen.min + Math.random() * (chosen.max - chosen.min));
  return {
    id: chosen.id,
    tags: chosen.tags,
    tier: chosen.tier,
    stat: chosen.stat,
    val,
    min: chosen.min,
    max: chosen.max,
    label: chosen.label,
    unit: chosen.unit || ''
  };
}

export const DELIRIUM_REWARD_TYPES = ['Currency','Weapons','Armor','Jewellery','Unique','Gems','Maps','League Fragments'];
export const DELIRIUM_ORBS = {
  delirium_orb_currency:'Currency', delirium_orb_unique:'Unique', delirium_orb_gem:'Gems',
  delirium_orb_map:'Maps & Fragments', delirium_orb_gear:'Gear'
};
export const DELIRIUM_MONSTER_MODS = ['Vengeful Blast', 'Cascading Storm', 'Winter Whorl'];
export const SIMULACRUM_WAVE_MODS = ['Extra lightning', 'Action speed', 'Ailment resistance'];
export const DELIRIUM_BONUSES = {
  deliriumChance:0, deliriumProgress:0, deliriumDelay:0, deliriumPersist:0, deliriumExtraReward:0,
  deliriumEndless:false, deliriumBossChance:0, deliriumSplinterMult:0, deliriumBossSplinters:0,
  deliriumOrbChance:0, deliriumDifficulty:0, deliriumIiq:0, deliriumTierBoost:0, deliriumGuarantee:false,
  deliriumBonusTile:0, deliriumHoarder:0
};
