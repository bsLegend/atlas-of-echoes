import { STAT_META } from './statsMeta';
import { state } from '../state/store';



export const MASTERY_POOLS = {
  fire: {
    id:'fire', name:'Fire Mastery', icon:'\uE107', color:'#f97316',
    effects: [
      { id:'fire_conv',       desc:'40% of Physical Damage Converted to Fire Damage',                                  stats:{ convPhysToFire:40 } },
      { id:'fire_l2f',        desc:'35% of Lightning Damage Converted to Fire Damage',                                 stats:{ convLightToFire:35 } },
      { id:'fire_explode',    desc:'Burning Enemies you kill have 12% chance to Explode for 12% Max Life as Fire',     stats:{ masteryFlag:'fire_explode' } },
      { id:'fire_dot',        desc:'+20% DoT Multiplier & +15% Fire Damage',                                           stats:{ dotMulti:20, fireDmgPct:15 } },
      { id:'fire_regen',      desc:'Regenerate +1 Life/s per 2% All Elemental Resistance',                             stats:{ masteryFlag:'fire_res_regen' } },
      { id:'fire_ignite_hit', desc:'+35% Fire Damage & +25% More Hit Damage against Burning Enemies',                  stats:{ fireDmgPct:35, masteryFlag:'fire_vs_burn' } }
    ]
  },
  cold: {
    id:'cold', name:'Cold Mastery', icon:'\uE10C', color:'#38bdf8',
    effects: [
      { id:'cold_conv',      desc:'40% of Physical Damage Converted to Cold Damage',        stats:{ convPhysToCold:40 } },
      { id:'cold_l2c',       desc:'35% of Lightning Damage Converted to Cold Damage',       stats:{ convLightToCold:35 } },
      { id:'cold_lvl',       desc:'+1 to Level of all Active Skills, -15% All Resistances', stats:{ skillLvl:1, res:-15 } },
      { id:'cold_shatter',   desc:'+30% Frenzy Charge on Shatter & +25% Cold Damage',       stats:{ frenzyOnShatter:30, coldDmgPct:25 } },
      { id:'cold_chill_dmg', desc:'+20% More Hit Damage against Chilled Enemies',           stats:{ masteryFlag:'cold_vs_chill' } },
      { id:'cold_dot',       desc:'+25% DoT Multiplier & +10% All Elemental Resistances',   stats:{ dotMulti:25, res:10 } }
    ]
  },
  lightning: {
    id:'lightning', name:'Lightning Mastery', icon:'\uE102', color:'#facc15',
    effects: [
      { id:'light_conv',       desc:'40% of Physical Damage Converted to Lightning Damage',                     stats:{ convPhysToLight:40 } },
      { id:'light_shock_more', desc:'15% increased Shock effect',          stats:{ masteryFlag:'light_max_shock' } },
      { id:'light_crit',       desc:'+4% Crit Chance & +25% Crit Multi against Shocked Enemies',                stats:{ crit:4, masteryFlag:'light_shock_crit' } },
      { id:'light_mana_dmg',   desc:'+1% Lightning Damage per 12 Maximum Mana',                                 stats:{ masteryFlag:'light_mana_scale' } },
      { id:'light_chain',      desc:'+1 Additional Projectile Chain',                                          stats:{ projChain:1 } },
      { id:'light_speed',      desc:'+16% Attack & Cast Speed & +15% Lightning Damage',                         stats:{ atkSpd:16, lightDmgPct:15 } }
    ]
  },
  elemental: {
    id:'elemental', name:'Elemental Mastery', icon:'\uE125', color:'#fbbf24',
    effects: [
      { id:'elem_invert',  desc:'Hits have 25% chance to ignore Enemy Elemental Resistances',              stats:{ masteryFlag:'elem_invert' } },
      { id:'elem_extra',   desc:'Hits deal +12% More Elemental Damage (Fire, Cold, Lightning)',            stats:{ masteryFlag:'elem_more_12' } },
      { id:'elem_all_dmg', desc:'+22% Increased Fire, Cold, and Lightning Damage',                         stats:{ fireDmgPct:22, coldDmgPct:22, lightDmgPct:22 } },
      { id:'elem_res_cap', desc:'+3% to Maximum Elemental Resistances & +10% All Res',                     stats:{ maxRes:3, res:10 } },
      { id:'elem_ail_dmg', desc:'+10% More Hit Damage per Active Elemental Ailment on Target',               stats:{ masteryFlag:'elem_per_ail' } },
      { id:'elem_aoe',     desc:'+15% Area of Effect & +15% Fire/Cold/Lightning Damage',                   stats:{ aoe:15, fireDmgPct:15, coldDmgPct:15, lightDmgPct:15 } }
    ]
  },
  physical: {
    id:'physical', name:'Physical Mastery', icon:'\uE101', color:'#cbd5e1',
    effects: [
      { id:'phys_ignore_arm', desc:'Hits ignore Enemy Armored Physical Damage Reduction',      stats:{ masteryFlag:'phys_ignore_arm' } },
      { id:'phys_max_more',   desc:'+15% More Physical Damage',                                stats:{ masteryFlag:'phys_more_15' } },
      { id:'phys_flat',       desc:'+18 Flat Damage & +20% Physical Damage',                   stats:{ dmg:18, physDmgPct:20 } },
      { id:'phys_dr',         desc:'+8% Additional Physical Damage Reduction & +100 Armor',    stats:{ physDr:8, armor:100 } },
      { id:'phys_bleed',      desc:'+28% DoT Multiplier & +15% Physical Damage',               stats:{ dotMulti:28, physDmgPct:15 } },
      { id:'phys_aoe',        desc:'+20% Area of Effect & +22% Physical Damage',               stats:{ aoe:20, physDmgPct:22 } }
    ]
  },
  chaos: {
    id:'chaos', name:'Chaos Mastery', icon:'\uE109', color:'#a855f7',
    effects: [
      { id:'chaos_conv',     desc:'35% of Elemental Damage Converted to Chaos Damage',         stats:{ convElemToChaos:35 } },
      { id:'chaos_lvl',      desc:'+1 to Level of all Active Skills, -8% Maximum Life',        stats:{ skillLvl:1, hpPct:-8 } },
      { id:'chaos_explode',  desc:'+12% Enemy Max Life Chaos Explode on Kill',                 stats:{ explodePct:12 } },
      { id:'chaos_dot',      desc:'+30% DoT Multiplier & +20% Chaos Damage',                   stats:{ dotMulti:30, chaosDmgPct:20 } },
      { id:'chaos_kill_rec', desc:'+25 Life on Kill & +18 Mana on Kill',                       stats:{ lifeOnKill:25, manaOnKill:18 } },
      { id:'chaos_more',     desc:'+14% More Chaos Damage & Hits always Poison',               stats:{ masteryFlag:'chaos_more_14' } }
    ]
  },
  life: {
    id:'life', name:'Life Mastery', icon:'\uE133', color:'#ef4444',
    effects: [
      { id:'life_flat',     desc:'+90 to Maximum Life',                                      stats:{ hp:90 } },
      { id:'life_pct',      desc:'+15% Increased Maximum Life',                              stats:{ hpPct:15 } },
      { id:'life_regen',    desc:'+28 Life Regenerated per Second',                          stats:{ hpRegen:28 } },
      { id:'life_on_kill',  desc:'+30 Life Gained on Kill & +40 Max Life',                   stats:{ lifeOnKill:30, hp:40 } },
      { id:'life_cost',     desc:'-4 Mana Cost of Skills & +6% Maximum Life',                stats:{ manaCost:-4, hpPct:6 } },
      { id:'life_low_life', desc:'Count as Low Life at 55% HP or below & +8% Max Life',        stats:{ hpPct:8, masteryFlag:'life_low55' } }
    ]
  },
  es: {
    id:'es', name:'Energy Shield Mastery', icon:'\uE113', color:'#22d3ee',
    effects: [
      { id:'es_flat',     desc:'+110 to Maximum Energy Shield',                               stats:{ es:110 } },
      { id:'es_pct',      desc:'+18% Increased Maximum Energy Shield',                        stats:{ esPct:18 } },
      { id:'es_regen',    desc:'Regenerate 3% of Maximum Energy Shield per Second',           stats:{ masteryFlag:'es_regen_3' } },
      { id:'es_on_kill',  desc:'+32 Energy Shield Gained on Kill',                            stats:{ esOnKill:32 } },
      { id:'es_phys_dr',  desc:'+10% Physical Damage Reduction while Energy Shield > 50%',    stats:{ masteryFlag:'es_full_dr' } },
      { id:'es_recharge', desc:'+45% Faster Energy Shield Recharge Rate & +50 ES',             stats:{ es:50, esRecharge:45 } }
    ]
  },
  mana: {
    id:'mana', name:'Mana Mastery', icon:'\uE106', color:'#3b82f6',
    effects: [
      { id:'mana_regen',   desc:'+12 Mana Regenerated per Second & +40 Max Mana',   stats:{ mpRegen:12, mp:40 } },
      { id:'mana_res_eff', desc:'+16% Increased Mana Reservation Efficiency',       stats:{ resEff:16 } },
      { id:'mana_cost',    desc:'-5 Mana Cost of Skills',                         stats:{ manaCost:-5 } },
      { id:'mana_on_kill', desc:'+24 Mana Gained on Kill & +50 Max Mana',           stats:{ manaOnKill:24, mp:50 } },
      { id:'mana_cdr',     desc:'+15% Cooldown Recovery Rate & +45 Max Mana',       stats:{ cdr:15, mp:45 } },
      { id:'mana_pool',    desc:'+90 Maximum Mana & +8 Mana/s Regen',               stats:{ mp:90, mpRegen:8 } }
    ]
  },
  armour: {
    id:'armour', name:'Armour Mastery', icon:'\uE105', color:'#fb923c',
    effects: [
      { id:'arm_flat',    desc:'+260 to Armor',                                           stats:{ armor:260 } },
      { id:'arm_pct',     desc:'+30% Increased Armor',                                    stats:{ armorPct:30 } },
      { id:'arm_max_res', desc:'+2% to Maximum Elemental Resistances & +100 Armor',       stats:{ maxRes:2, armor:100 } },
      { id:'arm_phys_dr', desc:'+7% Additional Physical Damage Reduction',                stats:{ physDr:7 } },
      { id:'arm_crit_dr', desc:'+5% Phys DR & +140 Armor',                                stats:{ armor:140, physDr:5 } },
      { id:'arm_life',    desc:'+65 Max Life & +180 Armor',                               stats:{ hp:65, armor:180 } }
    ]
  },
  evasion: {
    id:'evasion', name:'Evasion Mastery', icon:'\uE11C', color:'#4ade80',
    effects: [
      { id:'eva_flat',   desc:'+260 to Evasion Rating',                              stats:{ eva:260 } },
      { id:'eva_pct',    desc:'+30% Increased Evasion Rating',                       stats:{ evaPct:30 } },
      { id:'eva_dodge',  desc:'+10% Dodge Chance',                                   stats:{ dodge:10 } },
      { id:'eva_speed',  desc:'+24 Increased Movement Speed & +80 Evasion',          stats:{ speed:24, eva:80 } },
      { id:'eva_atkspd', desc:'+14% Attack & Cast Speed & +100 Evasion',             stats:{ atkSpd:14, eva:100 } },
      { id:'eva_res',    desc:'+15% All Elemental Resistances & +5% Dodge',          stats:{ res:15, dodge:5 } }
    ]
  },
  critical: {
    id:'critical', name:'Critical Mastery', icon:'\uE119', color:'#fde047',
    effects: [
      { id:'crit_multi',   desc:'+40% to Critical Strike Multiplier',                     stats:{ critMulti:40 } },
      { id:'crit_chance',  desc:'+5% to Critical Strike Chance',                          stats:{ crit:5 } },
      { id:'crit_boss',    desc:'+45% Crit Multiplier against Bosses & Rares',            stats:{ masteryFlag:'crit_vs_boss' } },
      { id:'crit_full_hp', desc:'+12% Flat Crit Chance against Enemies above 80% Life',   stats:{ masteryFlag:'crit_full_hp' } },
      { id:'crit_power',   desc:'+35% Power Charge on Crit Chance & +20% Crit Multi',     stats:{ powerOnCrit:35, critMulti:20 } },
      { id:'crit_cdr',     desc:'+14% Cooldown Recovery Rate & +2% Crit Chance',          stats:{ cdr:14, crit:2 } }
    ]
  },
  dot: {
    id:'dot', name:'Damage Over Time Mastery', icon:'\uE129', color:'#86efac',
    effects: [
      { id:'dot_multi',      desc:'+30% to Damage Over Time Multiplier',              stats:{ dotMulti:30 } },
      { id:'dot_aoe',        desc:'+18% Area of Effect & +18% DoT Multiplier',        stats:{ aoe:18, dotMulti:18 } },
      { id:'dot_speed',      desc:'+12% Attack/Cast Speed & +18% DoT Multiplier',     stats:{ atkSpd:12, dotMulti:18 } },
      { id:'dot_life',       desc:'+18 Life on Kill & +20% DoT Multiplier',           stats:{ lifeOnKill:18, dotMulti:20 } },
      { id:'dot_chaos_fire', desc:'+22% Fire & Chaos Damage',                         stats:{ fireDmgPct:22, chaosDmgPct:22 } },
      { id:'dot_def',        desc:'+12% All Res & +15 Life/s Regen',                  stats:{ res:12, hpRegen:15 } }
    ]
  },
  projectile: {
    id:'projectile', name:'Projectile Mastery', icon:'\uE116', color:'#34d399',
    effects: [
      { id:'proj_extra', desc:'+1 Additional Projectile',                          stats:{ extraProj:1 } },
      { id:'proj_chain', desc:'+1 Additional Projectile Chain',                    stats:{ projChain:1 } },
      { id:'proj_fork',  desc:'+1 Projectile Fork',                                stats:{ projFork:1 } },
      { id:'proj_dmg',   desc:'+22% Global Damage & +10% Attack/Cast Speed',       stats:{ dmgPct:22, atkSpd:10 } },
      { id:'proj_speed', desc:'+20 Move Speed & +14% Attack/Cast Speed',           stats:{ speed:20, atkSpd:14 } },
      { id:'proj_crit',  desc:'+4% Crit Chance & +25% Crit Multiplier',            stats:{ crit:4, critMulti:25 } }
    ]
  },
  reservation: {
    id:'reservation', name:'Reservation Mastery', icon:'\uE100', color:'#c084fc',
    effects: [
      { id:'res_eff',      desc:'+20% Increased Mana Reservation Efficiency',              stats:{ resEff:20 } },
      { id:'res_per_aura', desc:'+10% Increased Global Damage per Active Aura/Herald',     stats:{ masteryFlag:'res_dmg_per_aura' } },
      { id:'res_aura_eff', desc:'+15% Increased Effect of your Auras',                     stats:{ masteryFlag:'res_aura_eff_15' } },
      { id:'res_max_res',  desc:'+2% Max Elemental Resistances & +10% Reservation Eff',    stats:{ maxRes:2, resEff:10 } },
      { id:'res_cdr',      desc:'+16% Cooldown Recovery Rate & +8% Reservation Eff',       stats:{ cdr:16, resEff:8 } },
      { id:'res_regen',    desc:'+10 Mana/s Regen & +15 Life/s Regen',                     stats:{ mpRegen:10, hpRegen:15 } }
    ]
  },
  leech: {
    id:'leech', name:'Leech Mastery', icon:'\uE106', color:'#f43f5e',
    effects: [
      { id:'leech_pct',     desc:'+4% of Damage Leeched as Life',                    stats:{ leech:4 } },
      { id:'leech_instant', desc:'+2% Life Leech & +18 Life on Kill',                stats:{ leech:2, lifeOnKill:18 } },
      { id:'leech_dmg',     desc:'+22% Global Damage & +2% Life Leech',              stats:{ dmgPct:22, leech:2 } },
      { id:'leech_def',     desc:'+160 Armor, +160 Evasion & +2% Life Leech',        stats:{ armor:160, eva:160, leech:2 } },
      { id:'leech_mana',    desc:'+18 Mana on Kill & +18 Life on Kill',              stats:{ manaOnKill:18, lifeOnKill:18 } },
      { id:'leech_hp',      desc:'+8% Max Life & +2% Life Leech',                    stats:{ hpPct:8, leech:2 } }
    ]
  },
  charge: {
    id:'charge', name:'Charge Mastery', icon:'\uE102', color:'#f59e0b',
    effects: [
      { id:'chg_end',    desc:'+1 Maximum Endurance Charge & +20% End on Hit',                stats:{ maxEnd:1, endOnHit:20 } },
      { id:'chg_frenzy', desc:'+1 Maximum Frenzy Charge & +20% Frenzy on Kill',              stats:{ maxFrenzy:1, frenzyOnKill:20 } },
      { id:'chg_power',  desc:'+1 Maximum Power Charge & +20% Power on Crit',                stats:{ maxPower:1, powerOnCrit:20 } },
      { id:'chg_dur',    desc:'+80% Increased Charge Duration',                               stats:{ chargeDurPct:80 } },
      { id:'chg_dmg',    desc:'+6% Increased Global Damage per Active Charge',                stats:{ masteryFlag:'chg_dmg_per_charge' } },
      { id:'chg_gen',    desc:'+20% End on Kill, +15% Frenzy on Hit & +20% Power on Kill',  stats:{ endOnKill:20, frenzyOnHit:15, powerOnKill:20 } }
    ]
  },
  protection: {
    id:'protection', name:'Protection Mastery', icon:'\uE113', color:'#06b6d4',
    effects: [
      { id:'prot_res',     desc:'+20% to All Elemental Resistances',                      stats:{ res:20 } },
      { id:'prot_max_res', desc:'+3% to Maximum Elemental Resistances',                   stats:{ maxRes:3 } },
      { id:'prot_hinder',  desc:'Immune to Chill & Hinder + +15 Move Speed',              stats:{ speed:15, masteryFlag:'prot_immune_slow' } },
      { id:'prot_phys',    desc:'+6% Phys DR & +12% All Resistances',                     stats:{ physDr:6, res:12 } },
      { id:'prot_iiq',     desc:'+12% Item Quantity & +25% Item Rarity',                  stats:{ iiq:12, iir:25 } },
      { id:'prot_hybrid',  desc:'+50 Max Life, +50 Max ES & +10% All Res',                stats:{ hp:50, es:50, res:10 } }
    ]
  }
};

export function getMasteryEffect(catId, effId) {
  const pool = MASTERY_POOLS[catId];
  return pool ? (pool.effects.find(e => e.id === effId) || null) : null;
}

export function getAllocatedMasteryEffectIds(excludeNodeId = null, save = state) {
  const used = new Set();
  if (!save || !save.allocatedMasteries) return used;
  const allocSet = new Set((save.allocatedNodes || []).map(Number));
  Object.entries(save.allocatedMasteries).forEach(([nidStr, effId]) => {
    const nid = Number(nidStr);
    if (excludeNodeId !== null && nid === excludeNodeId) return;
    if (allocSet.has(nid) && effId) used.add(effId);
  });
  return used;
}

export const PASSIVE_NODES = [];

export const PASSIVE_WHEELS = [];

export const PASSIVE_RINGS = [];

export const PASSIVE_WHEEL_EDGES = new Set();

(function buildPoETree() {
  let id = 0;
  const deg = d => (d * Math.PI) / 180;
  const add = (x, y, type, name, desc, stats, links=[], color=null, extra={}) => {
    const n = { id: id++, x: Math.round(x), y: Math.round(y), type, name, desc, stats, links: [...links], color, ...extra };
    PASSIVE_NODES.push(n);
    return n;
  };
  const link = (a, b) => {
    if (a === b) return;
    if (!PASSIVE_NODES[a].links.includes(b)) PASSIVE_NODES[a].links.push(b);
    if (!PASSIVE_NODES[b].links.includes(a)) PASSIVE_NODES[b].links.push(a);
  };
  const edgeKey = (a, b) => Math.min(a, b) + '_' + Math.max(a, b);
  const recordRingArc = (r, a, b) => {
    PASSIVE_WHEEL_EDGES.add(edgeKey(a, b));
    PASSIVE_RINGS.push({ r, a, b });
  };
  const closestNodeIn = (x, y, list) => {
    let best = list[0], bestD = Infinity;
    for (const o of list) {
      const d = Math.hypot(o.x - x, o.y - y);
      if (d < bestD) { bestD = d; best = o; }
    }
    return best;
  };

  // 1) 6 Class Start Origins (IDs 0..5, R = 315) — Atlas Heart removed, hollow PoE Scion-style ring inside
  const startSpecs = [
    { idCheck:0, ang:150,  name:'Berserker Origin',    desc:'Class Start: +28 Life, +12% Phys Dmg, +25 Armor',       stats:{ hp:28, physDmgPct:12, armor:25 },          color:'#ef4444' },
    { idCheck:1, ang:30,   name:'Ranger Origin',       desc:'Class Start: +12 Move Spd, +2% Crit, +25 Evasion',      stats:{ speed:12, crit:2, eva:25 },              color:'#22c55e' },
    { idCheck:2, ang:-90,  name:'Elementalist Origin', desc:'Class Start: +28 Mana, +20 ES, +2 Mana/s',              stats:{ mp:28, es:20, mpRegen:2 },               color:'#38bdf8' },
    { idCheck:3, ang:-30,  name:'Assassin Origin',     desc:'Class Start: +2% Crit, +12% Crit Multi, +6% Speed',     stats:{ crit:2, critMulti:12, atkSpd:6 },        color:'#c084fc' },
    { idCheck:4, ang:-150, name:'Druid Origin',      desc:'Class Start: +24 Life, +25 Armor, +6% All Res, +4/s',   stats:{ hp:24, armor:25, res:6, hpRegen:4 },     color:'#f59e0b' },
    { idCheck:5, ang:90,   name:'Witch Origin',  desc:'Class Start: +26 ES, +22 Mana, +10% DoT Multi, +3 MP/s',stats:{ es:26, mp:22, dotMulti:10, mpRegen:3 },  color:'#a855f7' }
  ];
  const starts = startSpecs.map(sp => {
    const a = deg(sp.ang);
    return add(Math.cos(a)*315, Math.sin(a)*315, 'start', sp.name, sp.desc, sp.stats, [], sp.color);
  });

  // 2) Central Hollow Ring (12 nodes, R = 150 every 30° from -150° to 180°)
  const centralRingSpecs = [
    { ang:-150, isNot:true,  name:'Sentinel',            stats:{ armor:45, es:35, res:12, physDr:3 } },
    { ang:-120, isNot:false, name:'Templar Path',        stats:{ armor:20, mp:16, res:3 } },
    { ang:-90,  isNot:true,  name:'Path of the Savant',  stats:{ es:45, mp:40, fireDmgPct:10, coldDmgPct:10, lightDmgPct:10 } },
    { ang:-60,  isNot:false, name:'Arcane Path',         stats:{ es:18, crit:1, chaosDmgPct:5 } },
    { ang:-30,  isNot:true,  name:'Harrier',             stats:{ atkSpd:10, speed:12, crit:2, critMulti:16 } },
    { ang:0,    isNot:false, name:'Hunter Path',         stats:{ eva:24, atkSpd:4, speed:5 } },
    { ang:30,   isNot:true,  name:'Path of the Hunter',  stats:{ eva:55, speed:14, atkSpd:10, dodge:3 } },
    { ang:60,   isNot:false, name:'Occult Path',         stats:{ dotMulti:6, chaosDmgPct:5, es:16 } },
    { ang:90,   isNot:true,  name:'Shaper',              stats:{ mpRegen:6, es:40, dotMulti:14, hpRegen:8 } },
    { ang:120,  isNot:false, name:'Juggernaut Path',     stats:{ hp:18, physDmgPct:6, armor:22 } },
    { ang:150,  isNot:true,  name:'Path of the Warrior', stats:{ hp:55, physDmgPct:18, armor:55, dmg:8 } },
    { ang:180,  isNot:false, name:'Vanguard Path',       stats:{ hp:16, armor:24, res:4 } }
  ];
  const centralRing = centralRingSpecs.map(cs => {
    const a = deg(cs.ang);
    return add(Math.cos(a)*150, Math.sin(a)*150, cs.isNot ? 'notable' : 'minor', cs.name, fmtStats(cs.stats), cs.stats);
  });
  for (let i = 0; i < centralRing.length; i++) {
    const a = centralRing[i].id, b = centralRing[(i + 1) % centralRing.length].id;
    link(a, b);
    recordRingArc(150, a, b);
  }
  const centralByAng = {};
  centralRingSpecs.forEach((cs, idx) => { centralByAng[cs.ang] = centralRing[idx]; });

  // 3) 6 Inner Starting Bridge Notables (R = 232) + 6 Mid-Angle Central Spokes (R = 255)
  const innerBridgeSpecs = [
    { startIdx:0, ang:150,  name:'Born to Fight',  stats:{ hp:38, physDmgPct:16, atkSpd:8, armor:40 } },
    { startIdx:1, ang:30,   name:'Finesse',        stats:{ atkSpd:10, eva:50, speed:12, crit:2 } },
    { startIdx:2, ang:-90,  name:'Arcane Focus',   stats:{ es:45, mp:35, fireDmgPct:12, coldDmgPct:12, lightDmgPct:12 } },
    { startIdx:3, ang:-30,  name:'Sleight of Hand',stats:{ crit:3, critMulti:22, chaosDmgPct:14, atkSpd:8 } },
    { startIdx:4, ang:-150, name:'Sanctity',       stats:{ armor:55, hp:32, res:10, hpRegen:8 } },
    { startIdx:5, ang:90,   name:'Arcane Will',    stats:{ mp:48, es:42, dotMulti:16, mpRegen:4 } }
  ];
  innerBridgeSpecs.forEach(ib => {
    const a = deg(ib.ang);
    const n = add(Math.cos(a)*232, Math.sin(a)*232, 'notable', ib.name, fmtStats(ib.stats), ib.stats, [], startSpecs[ib.startIdx].color);
    link(starts[ib.startIdx].id, n.id);
    link(n.id, centralByAng[ib.ang].id);
  });

  const centralSpokeSpecs = [
    { ang:-120, name:'Mystic Spoke',   stats:{ es:22, res:4, mp:18 } },
    { ang:-60,  name:'Shadow Spoke',   stats:{ crit:1, critMulti:10, es:18 } },
    { ang:0,    name:'Wind Spoke',     stats:{ eva:28, speed:6, atkSpd:5 } },
    { ang:60,   name:'Blight Spoke',   stats:{ dotMulti:7, chaosDmgPct:6, mp:16 } },
    { ang:120,  name:'Iron Spoke',     stats:{ hp:20, armor:26, physDmgPct:6 } },
    { ang:180,  name:'Bastion Spoke',  stats:{ hp:18, armor:28, res:4 } }
  ];
  const centralSpokeByAng = {};
  centralSpokeSpecs.forEach(sp => {
    const a = deg(sp.ang);
    const n = add(Math.cos(a)*255, Math.sin(a)*255, 'minor', sp.name, fmtStats(sp.stats), sp.stats);
    link(centralByAng[sp.ang].id, n.id);
    centralSpokeByAng[sp.ang] = n;
  });

  // 4) 6 Class Starting Diamond Arcs (30 nodes = 6 x 5, low-travel twin-notable start)
  const diamondSpecs = [
    {
      startIdx:2, ang:-90, color:'#38bdf8',
      mL:{ name:'Arcane Cold Path', stats:{ coldDmgPct:8, es:18 } },
      mR:{ name:'Arcane Fire Path', stats:{ fireDmgPct:8, mp:18 } },
      nL:{ name:'Frost Walker',     stats:{ coldDmgPct:22, res:8, es:35 } },
      nR:{ name:'Fire Walker',      stats:{ fireDmgPct:22, res:8, mp:35 } },
      gw:{ name:'Elemental Focus', stats:{nonDamagingAilmentEffect:25, ailmentDuration:15} }
    },
    {
      startIdx:3, ang:-30, color:'#c084fc',
      mL:{ name:'Shadow Trick Path', stats:{ crit:1, critMulti:8, eva:20 } },
      mR:{ name:'Shadow Speed Path', stats:{ atkSpd:5, chaosDmgPct:7, es:16 } },
      nL:{ name:'Trickery',          stats:{ crit:3, critMulti:22, chaosDmgPct:14 } },
      nR:{ name:'Coordination',      stats:{ atkSpd:12, speed:12, eva:45 } },
      gw:{ name:'Coldhearted Calculation', stats:{ crit:2, critMulti:24, mpRegen:4, dmgPct:14 } }
    },
    {
      startIdx:1, ang:30, color:'#22c55e',
      mL:{ name:'Ranger Agility Path', stats:{ speed:6, eva:26 } },
      mR:{ name:'Ranger Volley Path',  stats:{ atkSpd:5, lightDmgPct:7 } },
      nL:{ name:'Quickstep',           stats:{ speed:16, dodge:5, eva:55 } },
      nR:{ name:'Ballistics',          stats:{ dmgPct:18, atkSpd:10, speed:8 } },
      gw:{ name:'Heart of Oak',        stats:{ hp:55, hpPct:6, hpRegen:8, dodge:3 } }
    },
    {
      startIdx:5, ang:90, color:'#a855f7',
      mL:{ name:'Bone Blood Path',   stats:{ hp:18, dotMulti:6 } },
      mR:{ name:'Bone Soul Path',    stats:{ mp:20, manaOnKill:4 } },
      nL:{ name:'Blood Siphon',      stats:{ hp:50, lifeOnKill:16, chaosDmgPct:16 } },
      nR:{ name:'Soul Siphon',       stats:{ mp:50, manaOnKill:16, es:45 } },
      gw:{ name:'Entropy',           stats:{ dotMulti:24, chaosDmgPct:22, mpRegen:4 } }
    },
    {
      startIdx:0, ang:150, color:'#ef4444',
      mL:{ name:'Slaughter Path',    stats:{ physDmgPct:8, hp:16 } },
      mR:{ name:'Force Path',        stats:{ dmg:4, armor:26 } },
      nL:{ name:'Butchery',          stats:{ physDmgPct:24, atkSpd:10, hp:30 } },
      nR:{ name:'Strong Arm',        stats:{ physDmgPct:22, dmg:10, armor:55 } },
      gw:{ name:'Heart of the Warrior', stats:{ hp:65, hpPct:8, armor:65 } }
    },
    {
      startIdx:4, ang:-150, color:'#f59e0b',
      mL:{ name:'Devout Light Path', stats:{ armor:26, fireDmgPct:6, coldDmgPct:6 } },
      mR:{ name:'Devout Steel Path', stats:{ res:4, hp:16 } },
      nL:{ name:'Light of Divinity', stats:{ fireDmgPct:16, coldDmgPct:16, lightDmgPct:16, aoe:12 } },
      nR:{ name:'Retribution',       stats:{ dmgPct:16, atkSpd:10, armor:55 } },
      gw:{ name:'Holy Dominion',     stats:{ fireDmgPct:18, coldDmgPct:18, lightDmgPct:18, res:10 } }
    }
  ];
  const diamondByIdx = {};
  const classGateways = [];
  diamondSpecs.forEach(dm => {
    const aL = deg(dm.ang - 9), aR = deg(dm.ang + 9);
    const anL = deg(dm.ang - 7), anR = deg(dm.ang + 7), aG = deg(dm.ang);
    const mL = add(Math.cos(aL)*375, Math.sin(aL)*375, 'minor', dm.mL.name, fmtStats(dm.mL.stats), dm.mL.stats, [], dm.color);
    const mR = add(Math.cos(aR)*375, Math.sin(aR)*375, 'minor', dm.mR.name, fmtStats(dm.mR.stats), dm.mR.stats, [], dm.color);
    const nL = add(Math.cos(anL)*445, Math.sin(anL)*445, 'notable', dm.nL.name, fmtStats(dm.nL.stats), dm.nL.stats, [], dm.color);
    const nR = add(Math.cos(anR)*445, Math.sin(anR)*445, 'notable', dm.nR.name, fmtStats(dm.nR.stats), dm.nR.stats, [], dm.color);
    const gw = add(Math.cos(aG)*505, Math.sin(aG)*505, 'notable', dm.gw.name, fmtStats(dm.gw.stats), dm.gw.stats, [], dm.color);
    const sId = starts[dm.startIdx].id;
    link(sId, mL.id); link(sId, mR.id);
    link(mL.id, nL.id); link(mR.id, nR.id);
    link(nL.id, gw.id); link(nR.id, gw.id);
    diamondByIdx[dm.startIdx] = { mL, mR, nL, nR, gw };
    classGateways.push(gw);
  });

  // 5) Inner Highway Ring (18 nodes, R = 385 — 3 per 60° sector between Class Starting Diamonds)
  const sectorSpecs = [
    { baseDeg:-150, leftIdx:4, rightIdx:2, midAng:-120, notName:'Amplify',                notStats:{ aoe:18, dmgPct:16, mp:30 },              m1:{ hp:16, armor:22 },        m2:{ es:20, res:3 } },
    { baseDeg:-90,  leftIdx:2, rightIdx:3, midAng:-60,  notName:'Assassination',          notStats:{ crit:3, critMulti:28, chaosDmgPct:14 },m1:{ es:20, crit:1 },          m2:{ critMulti:10, eva:20 } },
    { baseDeg:-30,  leftIdx:3, rightIdx:1, midAng:0,    notName:'Aspect of the Eagle',    notStats:{ dmgPct:16, speed:14, atkSpd:10 },       m1:{ eva:24, speed:5 },        m2:{ atkSpd:5, coldDmgPct:6 } },
    { baseDeg:30,   leftIdx:1, rightIdx:5, midAng:60,   notName:'Art of the Gladiator',   notStats:{ atkSpd:12, eva:60, armor:60, speed:10 },m1:{ hp:16, leech:1 },         m2:{ dotMulti:6, mp:18 } },
    { baseDeg:90,   leftIdx:5, rightIdx:0, midAng:120,  notName:"Warrior's Blood",        notStats:{ hp:65, hpRegen:10, physDmgPct:18 },     m1:{ hp:18, lifeOnKill:5 },    m2:{ physDmgPct:7, armor:24 } },
    { baseDeg:150,  leftIdx:0, rightIdx:4, midAng:180,  notName:'Discipline and Training',notStats:{ hp:60, hpPct:8, res:8, armor:50 },      m1:{ armor:26, hp:16 },        m2:{ res:4, hpRegen:4 } }
  ];
  const innerRing = [];
  sectorSpecs.forEach(sec => {
    const a1 = deg(sec.baseDeg + 18), a2 = deg(sec.baseDeg + 30), a3 = deg(sec.baseDeg + 42);
    const n1 = add(Math.cos(a1)*385, Math.sin(a1)*385, 'minor', 'Inner Highway', fmtStats(sec.m1), sec.m1);
    const n2 = add(Math.cos(a2)*385, Math.sin(a2)*385, 'notable', sec.notName, fmtStats(sec.notStats), sec.notStats);
    const n3 = add(Math.cos(a3)*385, Math.sin(a3)*385, 'minor', 'Inner Highway', fmtStats(sec.m2), sec.m2);
    innerRing.push(n1, n2, n3);
    link(n1.id, n2.id); link(n2.id, n3.id);
    recordRingArc(385, n1.id, n2.id);
    recordRingArc(385, n2.id, n3.id);
    link(diamondByIdx[sec.leftIdx].mR.id, n1.id);
    link(n3.id, diamondByIdx[sec.rightIdx].mL.id);
    link(centralSpokeByAng[sec.midAng].id, n2.id);
  });

  // 6) Mid Highway Ring (36 nodes, R = 735 every 10° from -165°, 12 Highway Notables every 30°)
  const midNotables = {
    '-165': { name:'Righteous Decree',    stats:{ mp:45, resEff:12, dmgPct:14 } },
    '-135': { name:'Diamond Skin',        stats:{ res:18, maxRes:2, armor:55 } },
    '-105': { name:'Divine Fervour',      stats:{ fireDmgPct:18, coldDmgPct:18, lightDmgPct:18, crit:2 } },
    '-75':  { name:'Precision',           stats:{ atkSpd:10, crit:2, speed:12 } },
    '-45':  { name:'Alacrity',            stats:{ atkSpd:12, speed:14, eva:50 } },
    '-15':  { name:'Beef',                stats:{ hp:65, physDmgPct:16, armor:60 } },
    '15':   { name:'Physique',            stats:{ hp:60, eva:60, speed:12 } },
    '45':   { name:'Prowess',             stats:{ dmgPct:18, crit:2, critMulti:18 } },
    '75':   { name:'Agility',             stats:{ speed:14, eva:65, dodge:4 } },
    '105':  { name:'Might',               stats:{ physDmgPct:24, hp:45, dmg:10 } },
    '135':  { name:'Expertise',           stats:{ atkSpd:12, critMulti:20, physDmgPct:14 } },
    '165':  { name:'Ancestral Knowledge', stats:{ mp:50, es:45, res:10 } }
  };
  const midMinorStats = [
    { armor:28, res:3 }, { es:22, mp:18 }, { crit:1, critMulti:10 },
    { eva:28, speed:6 }, { dotMulti:7, chaosDmgPct:6 }, { hp:20, physDmgPct:6 }
  ];
  const midRing = [];
  for (let i = 0; i < 36; i++) {
    const angDeg = -165 + i * 10;
    const key = String(angDeg);
    const a = deg(angDeg);
    const mn = midNotables[key];
    if (mn) {
      midRing.push(add(Math.cos(a)*735, Math.sin(a)*735, 'notable', mn.name, fmtStats(mn.stats), mn.stats));
    } else {
      const st = midMinorStats[i % midMinorStats.length];
      midRing.push(add(Math.cos(a)*735, Math.sin(a)*735, 'minor', 'Mid Highway', fmtStats(st), st));
    }
  }
  for (let i = 0; i < midRing.length; i++) {
    const a = midRing[i].id, b = midRing[(i + 1) % midRing.length].id;
    link(a, b);
    recordRingArc(735, a, b);
  }

  // 7) Outer Highway Ring (48 nodes, R = 1045 every 7.5° from -172.5°, 12 Highway Notables every 30°)
  const outerNotablesMap = {
    '-172.5': { name:'Master of the Arena', stats:{ hp:65, armor:75, physDmgPct:18, hpRegen:8 } },
    '-142.5': { name:'Bravery',             stats:{ armor:85, eva:85, hpPct:8, hp:40 } },
    '-112.5': { name:'Vigour',              stats:{ maxEnd:1, armor:70, endOnHit:15 } },
    '-82.5':  { name:'Savagery',            stats:{ maxFrenzy:1, atkSpd:12, frenzyOnKill:15 } },
    '-52.5':  { name:'Dervish',             stats:{ atkSpd:14, critMulti:22, eva:60 } },
    '-22.5':  { name:'Endurance',           stats:{ maxEnd:1, hp:55, physDr:3 } },
    '7.5':    { name:'Stamina',             stats:{ maxEnd:1, armor:65, hpRegen:10 } },
    '37.5':   { name:'Overcharge',          stats:{ maxPower:1, powerOnCrit:18, crit:2 } },
    '67.5':   { name:'Fervour',             stats:{ maxFrenzy:1, speed:14, frenzyOnHit:12 } },
    '97.5':   { name:'Intuition',           stats:{ hp:50, eva:70, dodge:5 } },
    '127.5':  { name:'Resourcefulness',     stats:{ es:60, hp:45, res:10 } },
    '157.5':  { name:'Fangs of the Viper',  stats:{ chaosDmgPct:22, speed:14, dotMulti:18 } }
  };
  const outerMinorStats = [
    { hp:20, res:4 }, { armor:32, hp:16 }, { es:24, mp:18 },
    { atkSpd:5, speed:6 }, { crit:1, critMulti:12 }, { dotMulti:8, chaosDmgPct:6 }
  ];
  const outerRing = [];
  for (let i = 0; i < 48; i++) {
    const angDeg = -172.5 + i * 7.5;
    const key = String(angDeg);
    const a = deg(angDeg);
    const on = outerNotablesMap[key];
    if (on) {
      outerRing.push(add(Math.cos(a)*1045, Math.sin(a)*1045, 'notable', on.name, fmtStats(on.stats), on.stats));
    } else {
      const st = outerMinorStats[i % outerMinorStats.length];
      outerRing.push(add(Math.cos(a)*1045, Math.sin(a)*1045, 'minor', 'Outer Highway', fmtStats(st), st));
    }
  }
  for (let i = 0; i < outerRing.length; i++) {
    const a = outerRing[i].id, b = outerRing[(i + 1) % outerRing.length].id;
    link(a, b);
    recordRingArc(1045, a, b);
  }

  // 8) 66 PoE Cluster Wheels across 3 Rings (18 Inner-Mid R=605, 24 Mid-Outer R=900, 24 Outer Rim R=1215)
  // Category distribution: 12 categories x 4 wheels + 6 categories x 3 wheels = 66 Masteries
  const clusterSpecs = [
    // === LAYER A: 18 Inner-Mid Pass-Through Wheels (R = 605, 1 per Mastery category) ===
    { layer:'inner', ang:-110, cat:'es',          t1:{es:24, esPct:4},          t2:{es:18, mpRegen:2},      notA:{name:'Unnatural Calm',     stats:{es:65, esPct:14, res:10}},                                  notB:{name:'Foresight',          stats:{es:55, esPct:12, esOnKill:18}} },
    { layer:'inner', ang:-90,  cat:'elemental',   t1:{fireDmgPct:5, coldDmgPct:5, lightDmgPct:5}, t2:{res:3, critMulti:6}, notA:{name:'Storm Weaver', stats:{fireDmgPct:18, coldDmgPct:18, lightDmgPct:18, critMulti:15}}, notB:{name:'Ash, Frost and Storm', stats:{fireDmgPct:16, coldDmgPct:16, lightDmgPct:16, convColdToFire:40, convLightToFire:25}} },
    { layer:'inner', ang:-70,  cat:'mana',        t1:{mp:20, mpRegen:2},        t2:{manaOnKill:3, cdr:4},   notA:{name:'Deep Thoughts',      stats:{mp:60, mpRegen:6, coldDmgPct:18}},                        notB:{name:'Arcane Capacitor',   stats:{mp:50, manaCost:-3, resEff:10}} },
    { layer:'inner', ang:-50,  cat:'critical',    t1:{crit:2, critMulti:10},    t2:{critMulti:14, dmgPct:4},notA:{name:'Heartseeker',        stats:{crit:4, critMulti:32}},                                     notB:{name:'Throatseeker',       stats:{crit:3, critMulti:36}} },
    { layer:'inner', ang:-30,  cat:'chaos',       t1:{chaosDmgPct:8, dotMulti:5},t2:{chaosDmgPct:7, hp:12}, notA:{name:'Atrophy',            stats:{chaosDmgPct:24, dotMulti:22, convElemToChaos:35}},         notB:{name:'Heart of Darkness',  stats:{chaosDmgPct:28, dotMulti:18, manaOnKill:12}} },
    { layer:'inner', ang:-10,  cat:'evasion',     t1:{eva:30, speed:5},         t2:{eva:28, dodge:2},       notA:{name:'Reflexes',           stats:{eva:110, dodge:6, speed:14}},                               notB:{name:'Revenge of the Hunted',stats:{eva:95, hpPct:8, dodge:5}} },
    { layer:'inner', ang:10,   cat:'projectile',  t1:{atkSpd:5, speed:5},       t2:{dmgPct:5, critMulti:8}, notA:{name:'Piercing Shots',     stats:{dmgPct:18, atkSpd:12, projChain:1}},                        notB:{name:'Split Shot',         stats:{extraProj:1, atkSpd:10, projFork:1}} },
    { layer:'inner', ang:30,   cat:'cold',        t1:{coldDmgPct:8, frenzyOnShatter:14}, t2:{coldDmgPct:7, eva:24}, notA:{name:'Fangs of Frost', stats:{coldDmgPct:24, convPhysToCold:40, convLightToCold:30}},    notB:{name:'Flash Freeze',       stats:{coldDmgPct:24, frenzyOnShatter:35, crit:2}} },
    { layer:'inner', ang:50,   cat:'charge',      t1:{chargeDurPct:16, powerOnCrit:14}, t2:{powerOnKill:14, crit:1}, notA:{name:'Disciple of the Forbidden', stats:{maxPower:1, crit:3, critMulti:22}},     notB:{name:'Overcharged',        stats:{maxPower:1, powerOnCrit:28, lightDmgPct:20}} },
    { layer:'inner', ang:70,   cat:'dot',         t1:{dotMulti:8, chaosDmgPct:5},t2:{dotMulti:7, atkSpd:4}, notA:{name:'Dirty Techniques', stats:{bleedChance:25, poisonChance:25, physDotMulti:20, chaosDotMulti:20, fasterAilments:15}},                           notB:{name:'Dire Torment',       stats:{dotMulti:30, fireDmgPct:16, chaosDmgPct:16}} },
    { layer:'inner', ang:90,   cat:'leech',       t1:{leech:1, lifeOnKill:5},   t2:{manaOnKill:4, dmgPct:5},notA:{name:'Vitality Void',      stats:{leech:3, lifeOnKill:20, hp:45}},                            notB:{name:'Spirit Void',        stats:{leech:2, manaOnKill:18, mp:45}} },
    { layer:'inner', ang:110,  cat:'reservation', t1:{resEff:5, mp:14},        t2:{resEff:4, es:20},       notA:{name:'Charisma',           stats:{resEff:18, atkSpd:10, speed:12}},                         notB:{name:'Leader of the Pack', stats:{resEff:16, res:10, aoe:14}} },
    { layer:'inner', ang:130,  cat:'physical',    t1:{physDmgPct:8, dmg:3},     t2:{physDmgPct:7, aoe:5},   notA:{name:'Vanquisher',         stats:{physDmgPct:28, dmg:14, aoe:14}},                          notB:{name:'Bastion Breaker',    stats:{physDmgPct:26, critMulti:22, armor:80}} },
    { layer:'inner', ang:150,  cat:'life',        t1:{hp:28, hpPct:4},          t2:{hp:24, hpRegen:3},      notA:{name:'Constitution',       stats:{hp:95, hpPct:12, armor:60}},                                notB:{name:'Barbarism',          stats:{hp:80, hpPct:10, res:10, maxRes:2}} },
    { layer:'inner', ang:170,  cat:'armour',      t1:{armor:38, hp:18},         t2:{armor:34, physDr:2},    notA:{name:'Juggernaut',         stats:{armor:150, hpPct:8, physDr:5}},                           notB:{name:'Soul of Steel',      stats:{armor:165, res:10, maxRes:2, physDr:4}} },
    { layer:'inner', ang:-170, cat:'fire',        t1:{fireDmgPct:8, dotMulti:5},t2:{fireDmgPct:7, aoe:5},   notA:{name:'Holy Fire',          stats:{fireDmgPct:26, dotMulti:20, res:10}},                       notB:{name:'Explosive Impact',   stats:{fireDmgPct:28, aoe:22}} },
    { layer:'inner', ang:-150, cat:'protection',  t1:{res:5, hp:16},            t2:{res:4, armor:28},       notA:{name:'Prismatic Skin',     stats:{res:16, maxRes:3}},                                       notB:{name:'Anointed Flesh',     stats:{res:14, maxRes:2, hpRegen:10}} },
    { layer:'inner', ang:-130, cat:'lightning',   t1:{lightDmgPct:8, atkSpd:4}, t2:{lightDmgPct:7, crit:1}, notA:{name:'Arcing Blows',       stats:{lightDmgPct:24, projChain:1, convPhysToLight:40}},       notB:{name:'Static Blows', stats:{shockChance:20, shockEffectMod:30, sapEffectMod:30}} },

    // === LAYER B: 24 Mid-Outer Pass-Through Wheels (R = 900, every 15°) ===
    { layer:'mid', ang:-172.5, cat:'elemental',   t1:{fireDmgPct:5, coldDmgPct:5, lightDmgPct:5}, t2:{res:4, hp:16}, notA:{name:'Divine Judgement', stats:{fireDmgPct:20, coldDmgPct:20, lightDmgPct:20, res:10}}, notB:{name:'Divine Fury', stats:{fireDmgPct:18, coldDmgPct:18, lightDmgPct:18, aoe:16}} },
    { layer:'mid', ang:-157.5, cat:'protection',  t1:{res:5, es:20},            t2:{physDr:2, hpRegen:3},   notA:{name:'Nomadic Teachings',  stats:{res:18, maxRes:2, es:45}},                                notB:{name:'Crystal Skin',       stats:{res:16, maxRes:2, physDr:4}} },
    { layer:'mid', ang:-142.5, cat:'cold',        t1:{coldDmgPct:8, aoe:4},     t2:{coldDmgPct:7, res:3},   notA:{name:'Breath of Rime', stats:{chillEffectMod:30, brittleEffectMod:30, freezeDuration:30}},                       notB:{name:'Heart of Ice',       stats:{coldDmgPct:28, crit:2, critMulti:18}} },
    { layer:'mid', ang:-127.5, cat:'reservation', t1:{resEff:5, hp:16},        t2:{resEff:5, hpRegen:3},   notA:{name:'Sovereignty',        stats:{resEff:18, res:10, hp:40}},                               notB:{name:'Champion of the Cause',stats:{resEff:16, aoe:16, mpRegen:6}} },
    { layer:'mid', ang:-112.5, cat:'es',          t1:{es:26, esOnKill:6},       t2:{esPct:5, atkSpd:4},     notA:{name:'Essence Surge',      stats:{es:75, esPct:14, cdr:10}},                                  notB:{name:'Written in Blood',   stats:{es:65, hp:45, esOnKill:20}} },
    { layer:'mid', ang:-97.5,  cat:'cold',        t1:{coldDmgPct:8, crit:1},    t2:{coldDmgPct:7, aoe:5},   notA:{name:'Fingers of Frost',   stats:{coldDmgPct:28, aoe:16, es:40}},                             notB:{name:'Winter Spirit',      stats:{coldDmgPct:24, convPhysToCold:40, res:8}} },
    { layer:'mid', ang:-82.5,  cat:'lightning',   t1:{lightDmgPct:8, atkSpd:4}, t2:{lightDmgPct:7, crit:1}, notA:{name:'Crackling Speed',    stats:{lightDmgPct:26, atkSpd:14, critMulti:18}},                notB:{name:'Heart of Thunder',   stats:{lightDmgPct:28, crit:3, mpRegen:4}} },
    { layer:'mid', ang:-67.5,  cat:'fire',        t1:{fireDmgPct:8, armor:28},  t2:{fireDmgPct:7, res:3},   notA:{name:'Magmatic Strikes',   stats:{fireDmgPct:24, convPhysToFire:40, armor:75}},             notB:{name:'Solar Flare',        stats:{fireDmgPct:24, extraProj:1, convLightToFire:40}} },
    { layer:'mid', ang:-52.5,  cat:'mana',        t1:{mp:22, manaOnKill:4},     t2:{mpRegen:2, es:18},      notA:{name:'Dreamer',            stats:{mp:65, manaCost:-3, mpRegen:6}},                          notB:{name:'Forethought',        stats:{mp:75, resEff:10, dmgPct:14}} },
    { layer:'mid', ang:-37.5,  cat:'critical',    t1:{crit:2, speed:4},         t2:{critMulti:12, atkSpd:4},notA:{name:'Lethality',          stats:{crit:4, critMulti:30, atkSpd:10}},                          notB:{name:'True Strike',        stats:{crit:3, critMulti:28, speed:14}} },
    { layer:'mid', ang:-22.5,  cat:'evasion',     t1:{eva:30, speed:6},         t2:{dodge:2, atkSpd:4},     notA:{name:'Fleetfoot',          stats:{speed:24, eva:80, dodge:5}},                                notB:{name:'Freedom of Movement',stats:{speed:20, eva:90, res:8}} },
    { layer:'mid', ang:-7.5,   cat:'critical',    t1:{crit:2, critMulti:10},    t2:{critMulti:14, atkSpd:4},notA:{name:'Arcane Potency',     stats:{crit:4, critMulti:34, mp:35}},                              notB:{name:'Doom Cast',          stats:{crit:3, critMulti:38, cdr:6}} },
    { layer:'mid', ang:7.5,    cat:'evasion',     t1:{eva:32, dodge:2},         t2:{speed:6, atkSpd:4},     notA:{name:'Survivalist',        stats:{eva:105, res:12, dodge:5}},                               notB:{name:'Entrench',           stats:{eva:95, dodge:8, physDr:3}} },
    { layer:'mid', ang:22.5,   cat:'projectile',  t1:{dmgPct:6, speed:5},       t2:{atkSpd:5, critMulti:8}, notA:{name:'Longshot',           stats:{dmgPct:20, speed:16, atkSpd:10}},                         notB:{name:'Trick Shot',         stats:{dmgPct:18, extraProj:1, critMulti:20}} },
    { layer:'mid', ang:37.5,   cat:'lightning',   t1:{lightDmgPct:8, mp:16},    t2:{lightDmgPct:7, critMulti:10}, notA:{name:'Breath of Lightning', stats:{shockChance:20, shockEffectMod:30, sapEffectMod:30}},                   notB:{name:'High Voltage',       stats:{lightDmgPct:28, crit:4, critMulti:20}} },
    { layer:'mid', ang:52.5,   cat:'charge',      t1:{frenzyOnKill:14, atkSpd:4},t2:{chargeDurPct:16, speed:6},notA:{name:'Disciple of the Slaughter',stats:{maxFrenzy:1, atkSpd:14, speed:14}},           notB:{name:'Frenetic',           stats:{maxFrenzy:1, eva:75, frenzyOnKill:24}} },
    { layer:'mid', ang:67.5,   cat:'mana',        t1:{mp:22, resEff:4},         t2:{mpRegen:3, dmgPct:4},   notA:{name:'Battle Rouse',       stats:{mp:65, mpRegen:6, armor:55}},                               notB:{name:'Prodigal Perfection',stats:{mp:80, dmgPct:18, cdr:8}} },
    { layer:'mid', ang:82.5,   cat:'chaos',       t1:{chaosDmgPct:8, dotMulti:5},t2:{chaosDmgPct:7, es:18}, notA:{name:'Corruption',         stats:{chaosDmgPct:28, dotMulti:22, explodePct:8}},                notB:{name:'Wasting',            stats:{chaosDmgPct:26, dotMulti:24, manaOnKill:12}} },
    { layer:'mid', ang:97.5,   cat:'leech',       t1:{leech:2, physDmgPct:6},   t2:{lifeOnKill:6, hp:18},   notA:{name:'Lust for Carnage',   stats:{leech:4, atkSpd:12, physDmgPct:18}},                      notB:{name:'Hematophagy',        stats:{leech:3, lifeOnKill:24, hp:55}} },
    { layer:'mid', ang:112.5,  cat:'life',        t1:{hp:26, res:3},            t2:{hpPct:4, chaosDmgPct:5},notA:{name:'Purity of Flesh',    stats:{hp:75, hpPct:10, res:10}},                                  notB:{name:'Quick Recovery',     stats:{hp:65, hpRegen:12, mpRegen:5}} },
    { layer:'mid', ang:127.5,  cat:'physical',    t1:{physDmgPct:8, atkSpd:4},  t2:{physDmgPct:7, dotMulti:6},notA:{name:'Relentless',       stats:{physDmgPct:28, atkSpd:12, hpRegen:10}},                     notB:{name:'Master of Blades',   stats:{physDmgPct:26, crit:3, critMulti:24}} },
    { layer:'mid', ang:142.5,  cat:'life',        t1:{hp:28, lifeOnKill:5},     t2:{hpPct:4, hpRegen:4},    notA:{name:"Golem's Blood",      stats:{hp:90, hpPct:10, hpRegen:14}},                              notB:{name:'Hired Killer',       stats:{hp:75, lifeOnKill:26, atkSpd:8}} },
    { layer:'mid', ang:157.5,  cat:'armour',      t1:{armor:38, physDr:1},      t2:{armor:32, res:3},       notA:{name:'Inexorable',         stats:{armor:140, physDr:5, endOnHit:18}},                       notB:{name:'Adamant',            stats:{armor:145, physDr:5, hp:55}} },
    { layer:'mid', ang:172.5,  cat:'fire',        t1:{fireDmgPct:8, hp:16},     t2:{fireDmgPct:7, dotMulti:6},notA:{name:'Arsonist',         stats:{fireDmgPct:26, hpRegen:12, dotMulti:18}},                 notB:{name:'Heart of Flame',     stats:{fireDmgPct:30, res:10, aoe:16}} },

    // === LAYER C: 24 Outer Rim Cluster Wheels (R = 1215, aligned with adjacent Keystones) ===
    { layer:'outer', ang:-172.5, cat:'elemental',   t1:{fireDmgPct:6, coldDmgPct:6, lightDmgPct:6}, t2:{res:4, aoe:5}, notA:{name:'Snowforged', stats:{fireDmgPct:20, coldDmgPct:22, res:10, crit:2}},          notB:{name:'Forces of Nature',   stats:{fireDmgPct:18, coldDmgPct:18, lightDmgPct:18, atkSpd:10}} },
    { layer:'outer', ang:-157.5, cat:'protection',  t1:{res:5, armor:28},         t2:{res:4, hp:18},         notA:{name:'Asylum',             stats:{res:18, maxRes:2, chaosDmgPct:14}},                       notB:{name:'Tolerance',          stats:{res:18, hp:55, hpRegen:10}} },
    { layer:'outer', ang:-142.5, cat:'armour',      t1:{armor:40, hp:18},         t2:{armor:36, physDr:2},    notA:{name:'Combat Stamina',     stats:{armor:145, hpPct:8, hpRegen:12}},                         notB:{name:'Spiked Bulwark',     stats:{armor:160, physDr:5, dmg:10}} },
    { layer:'outer', ang:-127.5, cat:'reservation', t1:{resEff:5, es:18},         t2:{resEff:4, mp:18},       notA:{name:'Leadership',         stats:{resEff:18, aoe:18, speed:10}},                            notB:{name:'Influence',          stats:{resEff:20, res:12, es:45}} },
    { layer:'outer', ang:-112.5, cat:'es',          t1:{es:26, esPct:4},          t2:{es:22, mpRegen:2},      notA:{name:'Insightfulness',     stats:{es:70, esPct:14, mp:55}},                                 notB:{name:'Essence Infusion',   stats:{es:75, esPct:16, esOnKill:18}} },
    { layer:'outer', ang:-97.5,  cat:'mana',        t1:{mp:24, mpRegen:2},        t2:{manaOnKill:4, resEff:4},notA:{name:'Dynamo',             stats:{mp:75, armor:65, mpRegen:6}},                             notB:{name:'Mind Drinker',       stats:{mp:70, manaOnKill:24, es:40}} },
    { layer:'outer', ang:-82.5,  cat:'elemental',   t1:{fireDmgPct:5, coldDmgPct:5, lightDmgPct:5}, t2:{dmgPct:5, res:3}, notA:{name:'Primeval Force', stats:{fireDmgPct:20, coldDmgPct:20, lightDmgPct:20, speed:10}}, notB:{name:'Divine Wrath',  stats:{fireDmgPct:18, coldDmgPct:18, lightDmgPct:18, dmg:12}} },
    { layer:'outer', ang:-67.5,  cat:'lightning',   t1:{lightDmgPct:8, atkSpd:5}, t2:{lightDmgPct:8, critMulti:10}, notA:{name:'Tempest Blast',  stats:{lightDmgPct:28, convPhysToLight:35, critMulti:20}},       notB:{name:'Thunderstruck',      stats:{lightDmgPct:28, crit:3, aoe:16}} },
    { layer:'outer', ang:-52.5,  cat:'es',          t1:{es:26, hp:14},            t2:{esPct:5, res:3},        notA:{name:'Melding',            stats:{es:65, esPct:12, hp:55, hpPct:8}},                        notB:{name:'Arcane Sanctuary',   stats:{es:75, res:12, physDr:3}} },
    { layer:'outer', ang:-37.5,  cat:'chaos',       t1:{chaosDmgPct:8, atkSpd:4}, t2:{chaosDmgPct:8, dotMulti:6}, notA:{name:'Toxic Strikes',  stats:{chaosDmgPct:26, dotMulti:24, atkSpd:10}},                 notB:{name:'Fatal Toxins',       stats:{chaosDmgPct:28, dotMulti:26, crit:2}} },
    { layer:'outer', ang:-22.5,  cat:'critical',    t1:{crit:2, critMulti:12},    t2:{critMulti:14, physDmgPct:6}, notA:{name:'Dismembering',  stats:{crit:4, critMulti:34, aoe:12}},                           notB:{name:'Disemboweling',      stats:{crit:4, critMulti:36, physDmgPct:16}} },
    { layer:'outer', ang:-7.5,   cat:'dot',         t1:{dotMulti:8, atkSpd:4},    t2:{dotMulti:8, speed:5},   notA:{name:'Hasty Demise',       stats:{dotMulti:28, atkSpd:12, speed:12}},                       notB:{name:'Harsh Lessons',      stats:{dotMulti:32, dmgPct:16, physDmgPct:14}} },
    { layer:'outer', ang:7.5,    cat:'evasion',     t1:{eva:32, atkSpd:5},        t2:{eva:30, dodge:2},       notA:{name:'Instinct',           stats:{eva:110, dodge:7, speed:14}},                             notB:{name:'Inveterate',         stats:{eva:105, dodge:8, res:10}} },
    { layer:'outer', ang:22.5,   cat:'projectile',  t1:{dmgPct:6, atkSpd:5},      t2:{speed:5, critMulti:10},notA:{name:'Deadly Draw',        stats:{dmgPct:22, atkSpd:12, dotMulti:16}},                      notB:{name:'Master Fletcher',    stats:{dmgPct:20, extraProj:1, projChain:1}} },
    { layer:'outer', ang:37.5,   cat:'cold',        t1:{coldDmgPct:8, armor:24},  t2:{coldDmgPct:8, res:3},   notA:{name:'Glacial Cage',       stats:{coldDmgPct:28, aoe:16, armor:65}},                        notB:{name:'Season of Ice',      stats:{coldDmgPct:30, crit:3, critMulti:20}} },
    { layer:'outer', ang:52.5,   cat:'charge',      t1:{endOnKill:16, chargeDurPct:16}, t2:{powerOnKill:14, atkSpd:4}, notA:{name:'Disciple of the Unyielding', stats:{maxEnd:1, armor:70, physDr:4}},     notB:{name:'Instability',        stats:{maxPower:1, critMulti:26, es:45}} },
    { layer:'outer', ang:67.5,   cat:'chaos',       t1:{chaosDmgPct:8, es:18},    t2:{chaosDmgPct:8, speed:5},notA:{name:'Swift Venoms',       stats:{chaosDmgPct:26, atkSpd:12, speed:12}},                    notB:{name:'Serpentine Spellslinger', stats:{chaosDmgPct:28, dotMulti:22, es:45}} },
    { layer:'outer', ang:82.5,   cat:'dot',         t1:{dotMulti:8, es:18},       t2:{dotMulti:8, hpRegen:3}, notA:{name:'Growth and Decay',   stats:{dotMulti:28, hpRegen:12, lifeOnKill:16}},                   notB:{name:'Acrimony',           stats:{dotMulti:30, chaosDmgPct:20, aoe:12}} },
    { layer:'outer', ang:97.5,   cat:'leech',       t1:{leech:2, dmgPct:5},       t2:{lifeOnKill:6, manaOnKill:5}, notA:{name:'Taste for Blood', stats:{leech:4, physDmgPct:20, lifeOnKill:20}},                notB:{name:'Clever Thief',       stats:{leech:3, lifeOnKill:22, manaOnKill:22}} },
    { layer:'outer', ang:112.5,  cat:'life',        t1:{hp:28, eva:24},           t2:{hpPct:4, speed:5},      notA:{name:'Thick Skin',         stats:{hp:85, hpPct:10, physDr:3}},                              notB:{name:'Herbalism',          stats:{hp:80, hpPct:10, lifeOnKill:24}} },
    { layer:'outer', ang:127.5,  cat:'physical',    t1:{physDmgPct:8, dmg:4},     t2:{physDmgPct:8, atkSpd:4},notA:{name:'Veteran Soldier',    stats:{physDmgPct:28, dmg:14, hp:45}},                           notB:{name:'Force Shaper',       stats:{physDmgPct:26, convPhysToLight:30, critMulti:20}} },
    { layer:'outer', ang:142.5,  cat:'physical',    t1:{physDmgPct:9, crit:1},    t2:{physDmgPct:8, aoe:5},   notA:{name:'Cleaving',           stats:{physDmgPct:30, aoe:18, hp:40}},                           notB:{name:'Slaughter',          stats:{physDmgPct:28, atkSpd:14, lifeOnKill:18}} },
    { layer:'outer', ang:157.5,  cat:'armour',      t1:{armor:42, dmg:3},         t2:{armor:38, physDr:2},    notA:{name:'Command of Steel',   stats:{armor:165, dmgPct:16, physDr:4}},                         notB:{name:'Aggressive Bastion', stats:{armor:150, physDmgPct:22, endOnKill:20}} },
    { layer:'outer', ang:172.5,  cat:'fire',        t1:{fireDmgPct:8, dotMulti:6},t2:{fireDmgPct:8, atkSpd:4},notA:{name:'Breath of Flames', stats:{fireDotMulti:20, igniteChance:25, fasterIgnite:15}},                     notB:{name:'Burning Brutality',  stats:{fireDmgPct:30, physDmgPct:18, dotMulti:18}} }
  ];

  const midWheelsByIdx = {};
  const outerWheelsByIdx = {};

  clusterSpecs.forEach((cs, wIdx) => {
    const pool = MASTERY_POOLS[cs.cat];
    const col = pool.color;
    const baseA = deg(cs.ang);
    const ringR = cs.layer === 'inner' ? 605 : cs.layer === 'mid' ? 900 : 1215;
    const wheelR = cs.layer === 'inner' ? 52 : cs.layer === 'mid' ? 58 : 62;
    const cx = Math.cos(baseA) * ringR;
    const cy = Math.sin(baseA) * ringR;
    const px = a => cx + Math.cos(a) * wheelR;
    const py = a => cy + Math.sin(a) * wheelR;

    const wEntry = add(px(baseA + Math.PI), py(baseA + Math.PI), 'minor', `${pool.name.replace(' Mastery','')} Entry`, fmtStats(cs.t1), cs.t1, [], col);
    const wLeft  = add(px(baseA + 1.85),    py(baseA + 1.85),    'minor', `${cs.notA.name} Path`,                       fmtStats(cs.t2), cs.t2, [], col);
    const wRight = add(px(baseA - 1.85),    py(baseA - 1.85),    'minor', `${cs.notB.name} Path`,                       fmtStats(cs.t2), cs.t2, [], col);
    const wNotA  = add(px(baseA + 0.68),    py(baseA + 0.68),    'notable', cs.notA.name, fmtStats(cs.notA.stats), cs.notA.stats, [], col);
    const wNotB  = add(px(baseA - 0.68),    py(baseA - 0.68),    'notable', cs.notB.name, fmtStats(cs.notB.stats), cs.notB.stats, [], col);
    const wMast  = add(cx, cy, 'mastery', pool.name, `Allocate any Notable in this cluster first to unlock ${pool.name}`, {}, [], col, {
      masteryCat: cs.cat,
      clusterNotables: [wNotA.id, wNotB.id],
      wheelId: wIdx
    });

    for (const node of [wEntry, wLeft, wRight, wNotA, wNotB]) Object.assign(node, { wheelId:wIdx });
    link(wEntry.id, wLeft.id);
    link(wEntry.id, wRight.id);
    link(wLeft.id, wNotA.id);
    link(wRight.id, wNotB.id);
    link(wNotA.id, wNotB.id);

    const arcs = [
      [wEntry.id, wLeft.id],
      [wLeft.id,  wNotA.id],
      [wNotA.id,  wNotB.id],
      [wNotB.id,  wRight.id],
      [wRight.id, wEntry.id]
    ];
    arcs.forEach(([a, b]) => PASSIVE_WHEEL_EDGES.add(edgeKey(a, b)));
    PASSIVE_WHEELS.push({
      id: wIdx, cx: Math.round(cx), cy: Math.round(cy), r: wheelR, color: col,
      masteryNodeId: wMast.id, cat: cs.cat, arcs
    });

    if (cs.layer === 'inner') {
      const inAnchor = closestNodeIn(wEntry.x, wEntry.y, [...innerRing, ...classGateways]);
      link(inAnchor.id, wEntry.id);
      // Pass-through: BOTH notables link straight outward onto Mid Highway
      link(wNotA.id, closestNodeIn(wNotA.x, wNotA.y, midRing).id);
      link(wNotB.id, closestNodeIn(wNotB.x, wNotB.y, midRing).id);
    } else if (cs.layer === 'mid') {
      link(closestNodeIn(wEntry.x, wEntry.y, midRing).id, wEntry.id);
      // Pass-through: BOTH notables link straight outward onto Outer Highway
      link(wNotA.id, closestNodeIn(wNotA.x, wNotA.y, outerRing).id);
      link(wNotB.id, closestNodeIn(wNotB.x, wNotB.y, outerRing).id);
      midWheelsByIdx[wIdx - 18] = { wEntry, wLeft, wRight, wNotA, wNotB, wMast, rim: [wEntry, wLeft, wRight, wNotA, wNotB] };
    } else {
      link(closestNodeIn(wEntry.x, wEntry.y, outerRing).id, wEntry.id);
      outerWheelsByIdx[wIdx - 42] = { wEntry, wLeft, wRight, wNotA, wNotB, wMast, rim: [wEntry, wLeft, wRight, wNotA, wNotB] };
    }
  });

  // 9) 12 Mid-Outer Lateral Bridge Notables (R = 900) linking adjacent Mid-Outer wheels laterally
  const midBridgeSpecs = [
    { ang:-165, wL:0,  wR:1,  name:'Mental Rapidity',    stats:{ atkSpd:10, cdr:8, mp:40 } },
    { ang:-135, wL:2,  wR:3,  name:'Nimbleness',         stats:{ atkSpd:12, speed:12, coldDmgPct:18 } },
    { ang:-105, wL:4,  wR:5,  name:'Arcane Expanse',     stats:{ aoe:22, es:50, coldDmgPct:16 } },
    { ang:-75,  wL:6,  wR:7,  name:'Nightstalker',       stats:{ crit:3, critMulti:26, fireDmgPct:16, lightDmgPct:16 } },
    { ang:-45,  wL:8,  wR:9,  name:'From the Shadows',   stats:{ crit:3, critMulti:28, eva:60 } },
    { ang:-15,  wL:10, wR:11, name:'Aspect of the Lynx', stats:{ crit:2, critMulti:24, dodge:5, speed:10 } },
    { ang:15,   wL:12, wR:13, name:'One With Nature',    stats:{ eva:85, speed:14, fireDmgPct:14, coldDmgPct:14, lightDmgPct:14 } },
    { ang:45,   wL:14, wR:15, name:'Primal Spirit',      stats:{ mp:45, lifeOnKill:18, manaOnKill:18, atkSpd:10 } },
    { ang:75,   wL:16, wR:17, name:'Fury Bolts',         stats:{ dmgPct:20, chaosDmgPct:16, mp:40 } },
    { ang:105,  wL:18, wR:19, name:'Berserking',         stats:{ atkSpd:16, leech:2, hp:45 } },
    { ang:135,  wL:20, wR:21, name:'Brinkmanship',       stats:{ aoe:22, physDmgPct:22, hp:50 } },
    { ang:165,  wL:22, wR:23, name:'Tribal Fury',        stats:{ physDmgPct:20, fireDmgPct:18, armor:75 } }
  ];
  midBridgeSpecs.forEach(mb => {
    const a = deg(mb.ang);
    const n = add(Math.cos(a)*900, Math.sin(a)*900, 'notable', mb.name, fmtStats(mb.stats), mb.stats);
    link(n.id, closestNodeIn(n.x, n.y, midWheelsByIdx[mb.wL].rim).id);
    link(n.id, closestNodeIn(n.x, n.y, midWheelsByIdx[mb.wR].rim).id);
  });

  // 10) 24 Outer Corridor Travel Nodes (R = 1215): 12 Outer Rim Bridge Notables + 12 Keystone Travel Spurs
  // Directly connected from Outer Highway (R = 1045) so EVERY Keystone is reachable on travel nodes without claiming any cluster!
  const outerCorridorByAng = {};
  const outerBridgeSpecs = [
    { ang:-180, wL:23, wR:0,  name:'Searing Heat',     stats:{ fireDmgPct:26, dotMulti:20, res:10 } },
    { ang:-150, wL:1,  wR:2,  name:"Winter's Embrace", stats:{ coldDmgPct:20, armor:80, res:12 } },
    { ang:-120, wL:3,  wR:4,  name:'Mysticism',        stats:{ es:70, resEff:14, mp:45 } },
    { ang:-90,  wL:5,  wR:6,  name:'Will of Blades',   stats:{ fireDmgPct:18, coldDmgPct:18, lightDmgPct:18, crit:3 } },
    { ang:-60,  wL:7,  wR:8,  name:'Farsight',         stats:{ lightDmgPct:22, es:60, atkSpd:10 } },
    { ang:-30,  wL:9,  wR:10, name:'Avatar of the Hunt',stats:{ crit:3, critMulti:28, chaosDmgPct:20, speed:10 } },
    { ang:0,    wL:11, wR:12, name:'Cruel Preparation', stats:{ dotMulti:24, eva:85, hp:55 } },
    { ang:30,   wL:13, wR:14, name:'Tireless',         stats:{ dmgPct:20, coldDmgPct:20, manaCost:-4 } },
    { ang:60,   wL:15, wR:16, name:'Bloodless',        stats:{ hp:85, chaosDmgPct:22, physDr:3 } },
    { ang:90,   wL:17, wR:18, name:'Destroyer',        stats:{ dotMulti:24, leech:3, chaosDmgPct:18 } },
    { ang:120,  wL:19, wR:20, name:'Robust',           stats:{ hp:80, hpRegen:14, physDmgPct:20 } },
    { ang:150,  wL:21, wR:22, name:'Devotion',         stats:{ armor:110, physDmgPct:22, hpPct:8 } }
  ];
  outerBridgeSpecs.forEach(ob => {
    const a = deg(ob.ang);
    const n = add(Math.cos(a)*1215, Math.sin(a)*1215, 'notable', ob.name, fmtStats(ob.stats), ob.stats);
    link(closestNodeIn(n.x, n.y, outerRing).id, n.id);
    link(n.id, closestNodeIn(n.x, n.y, outerWheelsByIdx[ob.wL].rim).id);
    link(n.id, closestNodeIn(n.x, n.y, outerWheelsByIdx[ob.wR].rim).id);
    outerCorridorByAng[String(ob.ang)] = n;
  });

  const keystoneSpurSpecs = [
    { ang:-165, name:'Sanctuary Path',  stats:{ armor:32, res:5, hp:18 } },
    { ang:-135, name:'Sovereign Path',  stats:{ resEff:6, armor:34, res:4 } },
    { ang:-105, name:'Arcane Path',     stats:{ es:28, mp:26, mpRegen:2 } },
    { ang:-75,  name:'Trinity Path',    stats:{ fireDmgPct:6, coldDmgPct:6, lightDmgPct:6, res:3 } },
    { ang:-45,  name:'Occult Path',     stats:{ es:26, chaosDmgPct:8, crit:1 } },
    { ang:-15,  name:'Shadow Path',     stats:{ crit:2, critMulti:12, dotMulti:7 } },
    { ang:15,   name:'Acrobat Path',    stats:{ eva:36, speed:7, dodge:2 } },
    { ang:45,   name:'Reflex Path',     stats:{ eva:32, coldDmgPct:7, chargeDurPct:16 } },
    { ang:75,   name:'Profane Path',    stats:{ chaosDmgPct:9, dotMulti:8, es:20 } },
    { ang:105,  name:'Blood Path',      stats:{ hp:30, leech:2, lifeOnKill:6 } },
    { ang:135,  name:'Crimson Path',    stats:{ physDmgPct:9, dotMulti:7, hp:20 } },
    { ang:165,  name:'Juggernaut Path', stats:{ armor:40, hp:22, res:4 } }
  ];
  keystoneSpurSpecs.forEach(ks => {
    const a = deg(ks.ang);
    const n = add(Math.cos(a)*1215, Math.sin(a)*1215, 'minor', ks.name, fmtStats(ks.stats), ks.stats);
    link(closestNodeIn(n.x, n.y, outerRing).id, n.id);
    outerCorridorByAng[String(ks.ang)] = n;
  });

  // 11) 25 Authentic Outer Keystones — Thematically aligned with adjacent clusters & linked directly via travel corridors
  const keystoneSpecs = [
    { ang:-180, corr:'-180', r:1375, name:'Avatar of Fire',     desc:'Convert all dmg to Fire, +30% Fire Dmg',                                            stats:{ keystone:'avatar_fire', fireDmgPct:30 }, color:'#f59e0b' },
    { ang:-165, corr:'-165', r:1375, name:'Divine Sanctuary',   desc:'+12% All Res, +14 Life/s Regen & +6% Phys DR',                                      stats:{ keystone:'sanctuary' }, color:'#f59e0b' },
    { ang:-150, corr:'-150', r:1375, name:'Iron Will',          desc:'Gain +1% Global Damage per 18 Armor (+100 Armor)',                                  stats:{ keystone:'iron_will' }, color:'#f97316' },
    { ang:-135, corr:'-135', r:1375, name:'Sovereign of Auras', desc:'+28% Mana Reservation Efficiency & +15% Aura Effect',                               stats:{ keystone:'sovereign' }, color:'#a78bfa' },
    { ang:-120, corr:'-120', r:1375, name:"Zealot's Oath",      desc:'Life Regen and Life on Kill apply to Energy Shield instead (+100 ES)',              stats:{ keystone:'zealots_oath' }, color:'#67e8f9' },
    { ang:-109, corr:'-105', r:1380, name:'Wicked Ward',        desc:'ES recharge delay halved (1.5s) and +35% faster recharge (+80 ES)',                 stats:{ keystone:'wicked_ward' }, color:'#06b6d4' },
    { ang:-101, corr:'-105', r:1380, name:'Mind Over Matter',   desc:'30% of damage taken from Mana before Life (+50 Mana)',                            stats:{ keystone:'mom', mp:50 }, color:'#38bdf8' },
    { ang:-90,  corr:'-90',  r:1375, name:'Elemental Overload', desc:'Skills deal 40% more elemental hit and ailment damage for 8s after they crit. Crits deal no extra damage.', stats:{ keystone:'eo' }, color:'#fde047' },
    { ang:-75,  corr:'-75',  r:1375, name:'Trinity',            desc:'Alternating skill elements grants +32% More Damage for 4s',                         stats:{ keystone:'trinity' }, color:'#fbbf24' },
    { ang:-60,  corr:'-60',  r:1375, name:'Eldritch Battery',   desc:'Energy Shield protects Mana; skills spend ES before Mana (+60 ES)',                 stats:{ keystone:'eldritch_battery' }, color:'#0ea5e9' },
    { ang:-45,  corr:'-45',  r:1375, name:'Chaos Inoculation',  desc:'Max Life = 1, Immune to Chaos/Poison, +60% Max Energy Shield',                      stats:{ keystone:'ci', esPct:60 }, color:'#22d3ee' },
    { ang:-30,  corr:'-30',  r:1375, name:'Twin Cast',          desc:'Active skills have 35% chance to repeat at 65% damage (+15% Mana Cost)',           stats:{ keystone:'twin_cast' }, color:'#c084fc' },
    { ang:-15,  corr:'-15',  r:1375, name:'Perfect Agony',      desc:'Critical multiplier applies to ailments from crits. 30% less hit damage.', stats:{ keystone:'perfect_agony' }, color:'#facc15' },
    { ang:0,    corr:'0',    r:1375, name:'Glass Cannon',       desc:'+38% More Global Damage, +25% Crit Multi, -20% Max Life',                           stats:{ keystone:'glass_cannon' }, color:'#e11d48' },
    { ang:15,   corr:'15',   r:1375, name:'Acrobatics',         desc:'35% Dodge Chance, -30% Armor/ES',                                                   stats:{ keystone:'acrobatics', dodge:35 }, color:'#4ade80' },
    { ang:30,   corr:'30',   r:1375, name:'Point Blank',        desc:'+40% Projectile Dmg up close, -20% far away',                                       stats:{ keystone:'point_blank' }, color:'#86efac' },
    { ang:45,   corr:'45',   r:1375, name:'Iron Reflexes',      desc:'Convert all Evasion into Armor (+120 Armor)',                                       stats:{ keystone:'iron_reflexes', armor:120 }, color:'#eab308' },
    { ang:60,   corr:'60',   r:1375, name:'Pain Attunement',    desc:'+40% More Spell Damage while on Low Life',                                          stats:{ keystone:'pain_attunement' }, color:'#22c55e' },
    { ang:75,   corr:'75',   r:1375, name:'Profane Bloom',      desc:'40% chance for slain enemies to explode for 18% HP Chaos damage (+16% Chaos Dmg)',  stats:{ keystone:'obliterate_key', chaosDmgPct:16 }, color:'#a855f7' },
    { ang:90,   corr:'90',   r:1375, name:'Soul Harvester',     desc:'Kills grant Soul Surge (up to 10 stacks: +5% Dmg & +3% Speed per stack)',           stats:{ keystone:'soul_harvest' }, color:'#a855f7' },
    { ang:105,  corr:'105',  r:1375, name:'Vaal Pact',          desc:'Life Leech is Instant, Cannot Regenerate Life',                                     stats:{ keystone:'vaal_pact', leech:5 }, color:'#fb7185' },
    { ang:120,  corr:'120',  r:1375, name:'Blood Magic',        desc:'Skills spend Life instead of Mana (50% reduced cost), +25% Max Life, +15/kill',     stats:{ keystone:'blood_magic' }, color:'#f43f5e' },
    { ang:135,  corr:'135',  r:1375, name:'Crimson Dance',      desc:'Up to 8 Bleeds. 50% less Bleed damage and no moving bonus.', stats:{ keystone:'crimson_dance' }, color:'#dc2626' },
    { ang:150,  corr:'150',  r:1375, name:'Resolute Technique', desc:'Never miss, +25% More Attack Dmg, Cannot Crit',                                     stats:{ keystone:'rt' }, color:'#ef4444' },
    { ang:165,  corr:'165',  r:1375, name:'Unwavering Stance',  desc:'Cannot be Stunned or Chilled/Slowed (+60 Life)',                                    stats:{ keystone:'unwavering', hp:60 }, color:'#fb923c' }
  ];

  keystoneSpecs.forEach(ks => {
    const a = deg(ks.ang);
    const kn = add(Math.cos(a)*ks.r, Math.sin(a)*ks.r, 'keystone', ks.name, ks.desc, ks.stats, [], ks.color);
    const corridorNode = outerCorridorByAng[ks.corr];
    if (corridorNode) link(corridorNode.id, kn.id);
  });
  // Append after the original wheel to preserve saved node IDs.
  for (const brand of [true,false]) {
    const angle = brand ? -97.5 : -142.5;
    const color = brand ? '#fbbf24' : '#c084fc';
    let prev = outerCorridorByAng[brand ? '-90' : '-150'];
    function branch(r, type, name, desc, stats) {
      const n = add(Math.cos(deg(angle))*r, Math.sin(deg(angle))*r, type, name, desc, stats, [], color);
      link(prev.id,n.id);
      prev = n;
    }
    if (brand) {
      branch(1280,'minor','Brand Damage','+12% Brand Damage',{brandDmgPct:12});
      branch(1375,'notable','Brand Equity','+2 maximum Brands, +20% Brand Duration and Recall Cooldown Recovery',{maxBrands:2,brandDurationPct:20,brandRecallCdrPct:20});
      branch(1470,'keystone','Runebinder','Attach one additional Brand per enemy. −1 maximum Totems.',{keystone:'runebinder'});
    } else {
      branch(1280,'minor','Totem Life','+10% Totem Life',{totemLifePct:10});
      branch(1375,'notable','Shamanistic Fury','+25% Totem Damage and Placement Speed, +20% Totem Life',{totemDmgPct:25,totemPlacementSpeedPct:25,totemLifePct:20});
      branch(1470,'keystone','Ancestral Bond','+1 maximum Totems. Your own skills deal no damage.',{keystone:'ancestral_bond'});
    }
  }
  // Keep the new branch after all saved node IDs.
  const curseAngle = deg(-112.5);
  const mastery = add(Math.cos(curseAngle)*1280,Math.sin(curseAngle)*1280,'minor','Curse Effect',
    '+10% Curse Effect and +15% Curse Duration',{curseEffectPct:10,curseDurationPct:15},[],'#d8b4fe');
  const whispers = add(Math.cos(curseAngle)*1375,Math.sin(curseAngle)*1375,'notable','Whispers of Doom',
    'You can apply one additional Curse.',{extraCurses:1},[],'#d8b4fe');
  link(outerCorridorByAng['-120'].id,mastery.id);
  link(mastery.id,whispers.id);

  // Preserve all existing save IDs and travel links.
  for (const [ring, stride] of [['Inner Highway', 2], ['Mid Highway', 4]] as const) {
    PASSIVE_NODES.filter(n => n.name === ring).forEach((n, i) => {
      if (i % stride === 0) Object.assign(n, { type:'socket', socket:0, name:'Jewel Socket',
        desc:'Fits a Crimson, Cobalt or Viridian Jewel.', stats:{}, color:'#38bdf8' });
    });
  }
  for (const angle of [-165,-105,-45,15,75,135]) {
    // The Arcane Path forks to two keystones. Keep its socket in the gap.
    const a = deg(angle===-105 ? angle : angle+7.5);
    const socket = add(Math.cos(a)*1390, Math.sin(a)*1390, 'socket', 'Cluster Jewel Socket',
      'Fits a Small, Medium or Large Cluster Jewel.', {}, [], '#c4b5fd', {socket:3});
    link(outerCorridorByAng[String(angle)].id, socket.id);
  }
})();

export function fmtStats(s) {
  const p = [];
  if (s.hp) p.push(`+${s.hp} Life`);
  if (s.hpPct) p.push(`+${s.hpPct}% Max Life`);
  if (s.mp) p.push(`+${s.mp} Mana`);
  if (s.es) p.push(`+${s.es} ES`);
  if (s.esRecharge) p.push(`+${s.esRecharge}% ES Recharge`);
  if (s.esPct) p.push(`+${s.esPct}% Max ES`);
  if (s.dmg) p.push(`+${s.dmg} Dmg`);
  if (s.dmgPct) p.push(`+${s.dmgPct}% Global Dmg`);
  if (s.physDmgPct) p.push(`+${s.physDmgPct}% Phys Dmg`);
  if (s.fireDmgPct) p.push(`+${s.fireDmgPct}% Fire Dmg`);
  if (s.coldDmgPct) p.push(`+${s.coldDmgPct}% Cold Dmg`);
  if (s.lightDmgPct) p.push(`+${s.lightDmgPct}% Lightning Dmg`);
  if (s.chaosDmgPct) p.push(`+${s.chaosDmgPct}% Chaos Dmg`);
  if (s.convPhysToFire) p.push(`+${s.convPhysToFire}% Phys → Fire`);
  if (s.convPhysToCold) p.push(`+${s.convPhysToCold}% Phys → Cold`);
  if (s.convPhysToLight) p.push(`+${s.convPhysToLight}% Phys → Light`);
  if (s.convLightToCold) p.push(`+${s.convLightToCold}% Light → Cold`);
  if (s.convLightToFire) p.push(`+${s.convLightToFire}% Light → Fire`);
  if (s.convColdToFire) p.push(`+${s.convColdToFire}% Cold → Fire`);
  if (s.convElemToChaos) p.push(`+${s.convElemToChaos}% Elem → Chaos`);
  if (s.crit) p.push(`+${s.crit}% Crit`);
  if (s.critMulti) p.push(`+${s.critMulti}% Crit Multi`);
  if (s.atkSpd) p.push(`+${s.atkSpd}% Speed`);
  if (s.speed) p.push(`+${s.speed} Move Spd`);
  if (s.cdr) p.push(`+${s.cdr}% Cooldown Rec`);
  if (s.leech) p.push(`+${s.leech}% Leech`);
  if (s.aoe) p.push(`+${s.aoe}% AoE`);
  if (s.res) p.push(`+${s.res}% All Res`);
  if (s.maxRes) p.push(`+${s.maxRes}% Max Res`);
  if (s.armor) p.push(`+${s.armor} Armor`);
  if (s.armorPct) p.push(`+${s.armorPct}% Armor`);
  if (s.evaPct) p.push(`+${s.evaPct}% Evasion`);
  if (s.eva) p.push(`+${s.eva} Evasion`);
  if (s.dodge) p.push(`+${s.dodge}% Dodge`);
  if (s.physDr) p.push(`+${s.physDr}% Phys DR`);
  if (s.lifeOnKill) p.push(`+${s.lifeOnKill} Life on Kill`);
  if (s.manaOnKill) p.push(`+${s.manaOnKill} Mana on Kill`);
  if (s.esOnKill) p.push(`+${s.esOnKill} ES on Kill`);
  if (s.hpRegen) p.push(`+${s.hpRegen} Life/s`);
  if (s.mpRegen) p.push(`+${s.mpRegen} Mana/s`);
  for (const key of Object.keys(s)) {
    const meta = STAT_META[key];
    if (meta?.role==='Passive') p.push('+'+s[key]+'% '+meta.label);
  }
  if (s.dotMulti) p.push(`+${s.dotMulti}% DoT Multi`);
  if (s.extraProj) p.push(`+${s.extraProj} Extra Proj`);
  if (s.projChain) p.push(`+${s.projChain} Proj Chain`);
  if (s.projFork) p.push(`+${s.projFork} Proj Fork`);
  if (s.explodePct) p.push(`+${s.explodePct}% Explode on Kill`);
  if (s.resEff) p.push(`+${s.resEff}% Reservation Eff`);
  if (s.skillLvl) p.push(`+${s.skillLvl} All Skill Levels`);
  if (s.manaCost) p.push(`${s.manaCost > 0 ? '+' : ''}${s.manaCost} Mana Cost`);
  if (s.iiq) p.push(`+${s.iiq}% IIQ`);
  if (s.iir) p.push(`+${s.iir}% IIR`);
  if (s.maxEnd) p.push(`+${s.maxEnd} Max Endurance Charge`);
  if (s.maxFrenzy) p.push(`+${s.maxFrenzy} Max Frenzy Charge`);
  if (s.maxPower) p.push(`+${s.maxPower} Max Power Charge`);
  if (s.chargeDurPct) p.push(`+${s.chargeDurPct}% Charge Duration`);
  if (s.endOnHit) p.push(`+${s.endOnHit}% Endurance on Hit`);
  if (s.endOnKill) p.push(`+${s.endOnKill}% Endurance on Kill`);
  if (s.frenzyOnKill) p.push(`+${s.frenzyOnKill}% Frenzy on Kill`);
  if (s.frenzyOnHit) p.push(`+${s.frenzyOnHit}% Frenzy on Hit`);
  if (s.frenzyOnShatter) p.push(`+${s.frenzyOnShatter}% Frenzy on Shatter`);
  if (s.powerOnCrit) p.push(`+${s.powerOnCrit}% Power on Crit`);
  if (s.powerOnKill) p.push(`+${s.powerOnKill}% Power on Kill`);
  return p.join(', ');
}
