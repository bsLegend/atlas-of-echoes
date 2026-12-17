export const ABYSSAL_MODS = {
  abyss_soul_eater: { id:'abyss_soul_eater', name:'Abyssal Soul-Eater', color:'#4ade80' },
  lightless_nova:   { id:'lightless_nova',   name:'Lightless Nova',     color:'#a3e635' },
  stygian_barrage:  { id:'stygian_barrage',  name:'Stygian Barrage',    color:'#86efac' },
  lichborn:         { id:'lichborn',         name:'Lichborn',           color:'#34d399' }
};

export const ABYSS_CHEST_TYPES = {
  trove:   { id:'trove',   name:'Abyssal Trove',     icon:'🟢', color:'#a3e635', bias:'mixed' },
  coffer:  { id:'coffer',  name:'Hoarders Coffer',   icon:'💰', color:'#facc15', bias:'currency' },
  armoury: { id:'armoury', name:'Forgotten Armoury', icon:'⚔️', color:'#4ade80', bias:'gear' },
  cache:   { id:'cache',   name:"Kulemak's Cache",   icon:'💎', color:'#34d399', bias:'gems' }
};

export function rollAbyssChestType() {
  const r = Math.random();
  return r < 0.34 ? 'trove' : r < 0.58 ? 'coffer' : r < 0.80 ? 'armoury' : 'cache';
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
];

export const AFTERLIGHT_COFFIN_TYPES = {
  standard:      { id:'standard',      name:'Vigil Coffin',         icon:'🕯️', color:'#2dd4bf', weight:38, rolls:8,  uniqueBoost:0.25, curBonus:2, rareFloor:3 },
  ghost_bride:   { id:'ghost_bride',   name:"Ghost Bride's Coffin", icon:'👰', color:'#f472b6', weight:21, rolls:10, uniqueBoost:0.85, curBonus:2, rareFloor:4 },
  veteran:       { id:'veteran',       name:"Veteran's Coffin",     icon:'🛡️', color:'#60a5fa', weight:21, rolls:10, uniqueBoost:0.35, curBonus:2, rareFloor:4 },
  gilded_hearse: { id:'gilded_hearse', name:'Gilded Hearse',        icon:'⚱️', color:'#fbbf24', weight:20, rolls:11, uniqueBoost:0.40, curBonus:5, rareFloor:4 }
};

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
  { id:'smart_rare',      name:'Chests: Guaranteed T3+ Rare',  short:'T3+ Chest Rare',smartRare:true }
];

export const EXPEDITION_CHEST_TIERS = {
  normal: { id:'normal', name:'Kalguuran Strongbox', icon:'📦', color:'#e2e8f0', rolls:2, artMin:2, artMax:4 },
  rare:   { id:'rare',   name:'Runic Coffer',        icon:'🏺', color:'#facc15', rolls:4, artMin:4, artMax:7 },
  relic:  { id:'relic',  name:'Ancient Relic Vault', icon:'💎', color:'#fb7185', rolls:6, artMin:7, artMax:12 }
};

export const MAX_BREACH_RADIUS = 1050;
export const MAX_CONCURRENT_BREACH_MOBS = 100;

export const BOSS_REALMS = {
  breach: {
    id: 'breach',
    name: "Chayula's Rift Domain",
    shortName: 'Breach Domain',
    bossName: 'Chayula, Who Dreamt',
    bossSubtitle: 'Breachlord Sovereign',
    currencyId: 'breach_splinter',
    cost: 300,
    icon: '🟣',
    color: '#c084fc',
    bannerCls: 'text-purple-300',
    desc: 'Carve through a sprawling Breach-warped rift path and Clasped Hands before entering the circular Rift Arena of Chayula, Who Dreamt.',
    dropSummary: 'Clasped Hands (gems/jewellers/Breach loot) • Chayula: guaranteed Unique + high-tier Rare, gems/jewellers & currency'
  },
  legion: {
    id: 'legion',
    name: 'Domain of Timeless Conflict',
    shortName: 'Timeless Domain',
    bossName: 'General Marceus, Eternal Lioneye',
    bossSubtitle: 'Eternal Legion Commander',
    currencyId: 'legion_splinter',
    cost: 200,
    icon: '⚔️',
    color: '#f59e0b',
    bannerCls: 'text-amber-300',
    desc: 'March up the grand Eternal Causeway through three War Plazas and War Hoards to challenge General Marceus in the Timeless Colosseum Arena.',
    dropSummary: 'War Hoards & Rewarded Champions • Marceus: full 5-reward Legion burst + currency, Unique/Rare drops'
  }
} as const;

export const LEGION_REWARDS = {
  currency: { id:'currency', icon:'🪙', label:'Currency', color:'#fbbf24' },
  unique:   { id:'unique',   icon:'✨', label:'Unique',   color:'#fb923c' },
  gem:      { id:'gem',      icon:'💠', label:'Gem',      color:'#38bdf8' },
  jeweller: { id:'jeweller', icon:'💎', label:'Jeweller', color:'#fde047' },
  splinter: { id:'splinter', icon:'⚔️', label:'Splinter', color:'#f59e0b' },
  armor:    { id:'armor',    icon:'🛡️', label:'Rare Gear',color:'#e2e8f0' }
};
