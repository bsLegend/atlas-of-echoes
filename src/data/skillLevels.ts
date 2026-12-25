import type { SkillDef } from '../types';

export interface LevelRange { lv1:number; lv20:number; post20Step?:number }

export function evalSpellFlat({lv1,lv20,post20Step:r=0.115}:LevelRange, level:number) {
  const l = Math.max(1, Math.floor(level));
  if (l < 20) return lv1 * (lv20/lv1) ** ((l-1)/19);
  return lv20 * (1+r) ** Math.min(10,l-20) * (1+r/2) ** Math.max(0,l-30);
}

export function evalLinear(lv1:number, lv20:number, level:number) {
  return lv1 + (lv20-lv1) * (Math.max(1,level)-1)/19;
}

// V2 §2. Character level is deliberately absent. Rows are [cost, minimum, maximum].
type Row = [number,number,number];
const exact:Record<string,Record<number,Row>> = {
  arc: {
    1:[10,6,32], 2:[11,7,41], 3:[13,10,56], 4:[14,13,75], 5:[15,17,98],
    6:[16,22,127], 7:[18,29,162], 8:[19,34,194], 9:[20,41,232], 10:[20,49,276],
    11:[21,58,327], 12:[23,68,387], 13:[24,81,457], 14:[24,95,538], 15:[25,111,631],
    16:[26,131,740], 17:[26,145,822], 18:[28,161,912], 19:[28,179,1012], 20:[29,198,1122],
    21:[30,219,1242], 22:[30,243,1375], 23:[31,269,1522], 24:[31,297,1683], 25:[33,328,1859],
    26:[33,362,2054], 27:[34,400,2268], 28:[34,442,2503], 29:[35,487,2761], 30:[35,537,3044],
    31:[35,564,3196], 32:[36,592,3356], 33:[36,622,3522], 34:[36,652,3697]
  },
  blade_vortex: {
    1:[6,3,5], 2:[6,4,6], 3:[7,6,9], 4:[8,8,12], 5:[9,11,16],
    6:[9,14,21], 7:[10,18,27], 8:[11,22,33], 9:[11,26,40], 10:[12,32,48],
    11:[12,38,57], 12:[13,45,68], 13:[13,54,81], 14:[14,64,96], 15:[14,76,114],
    16:[15,90,135], 17:[15,101,151], 18:[16,113,169], 19:[16,126,189], 20:[16,140,211],
    21:[17,157,235], 22:[17,174,262], 23:[18,194,291], 24:[18,216,324], 25:[18,241,361],
    26:[19,267,401], 27:[19,297,446], 28:[19,330,495], 29:[20,367,550], 30:[20,407,610],
    31:[20,429,643], 32:[20,451,677]
  },
  frost_orb: {
    1:[14,16,25], 2:[15,20,31], 3:[16,25,38], 4:[17,31,46], 5:[18,38,57],
    6:[18,43,65], 7:[19,49,74], 8:[19,56,84], 9:[20,64,95], 10:[20,72,108],
    11:[21,82,123], 12:[22,93,139], 13:[22,105,158], 14:[23,119,178], 15:[23,134,202],
    16:[24,152,228], 17:[25,171,257], 18:[25,193,290], 19:[26,218,326], 20:[26,245,367],
    21:[27,276,413], 22:[27,310,465], 23:[28,348,523], 24:[29,391,587], 25:[29,439,659],
    26:[30,493,739], 27:[30,553,829], 28:[31,620,930], 29:[32,695,1042], 30:[32,778,1167],
    35:[34,1031,1547], 40:[35,1364,2046]
  },
  winter_orb: {
    1:[2,40,59], 2:[2,47,70], 3:[2,55,83], 4:[3,65,97], 5:[3,76,113],
    6:[3,84,125], 7:[3,92,139], 8:[3,102,153], 9:[3,112,169], 10:[3,124,185],
    11:[3,136,204], 12:[3,149,224], 13:[3,164,246], 14:[4,180,270], 15:[4,197,295],
    16:[4,215,323], 17:[4,236,353], 18:[4,257,386], 19:[4,281,422], 20:[4,307,460],
    21:[4,335,502], 22:[4,365,547], 23:[4,397,596], 24:[4,433,649], 25:[5,471,706],
    26:[5,512,768], 27:[5,557,835], 28:[5,605,908], 29:[5,657,986], 30:[5,714,1070],
    35:[5,875,1313], 40:[5,1071,1606]
  },
  fireball: {
    21:[21,2126,3190], 22:[21,2399,3599]
  },
  spark: {
    21:[27,114,2170], 22:[28,125,2373]
  },
  ball_lightning: {
    21:[30,36,690], 22:[30,41,771], 23:[31,45,861], 24:[31,51,961]
  },
  armageddon_brand: {
    21:[28,1034,1551], 22:[29,1156,1735], 23:[29,1293,1939], 24:[30,1444,2166]
  },
  meteor: {
    40:[26,11592,17387]
  }
};

type Pair = [number,number];
interface Curve {
  cost:Pair;
  effect?:Pair;
  min?:Pair;
  max?:Pair;
  step?:number;
  convert?:[string,number];
  count?:Pair;
  dot?:Pair;
  radius?:Pair;
}

// Pairs give levels 1 and 20. Effect is in percent, radii in metres (50 world units).
const curves:Record<string,Curve> = {
  double_strike: {cost:[5,8],effect:[110,220],step:0.115},
  reave: {cost:[6,10],effect:[150,340],step:0.115},
  lightning_strike: {cost:[6,10],effect:[160,360],convert:['light',50],step:0.115},
  molten_strike: {cost:[6,10],effect:[130,255],convert:['fire',60],step:0.115},
  frost_blades: {cost:[6,10],effect:[155,355],convert:['cold',60],step:0.115},
  earthquake: {cost:[10,13],effect:[144,229],step:0.115},
  tectonic_slam: {cost:[10,13],effect:[180,390],convert:['fire',60],step:0.115},
  blade_flurry: {cost:[4,6],effect:[65,125],step:0.115},
  barrage: {cost:[8,12],effect:[42,62],step:0.115},
  scourge_arrow: {cost:[6,10],effect:[40,65],convert:['chaos',60],step:0.115},
  caustic_arrow: {cost:[6,10],effect:[50,75],dot:[12,2400],convert:['chaos',60],step:0.115},
  explosive_arrow: {cost:[7,11],effect:[90,130],min:[10,420],max:[15,630],convert:['fire',100],step:0.115},
  elemental_hit: {cost:[6,10],effect:[110,145],min:[20,580],max:[36,1060],step:0.115},
  galvanic_arrow: {cost:[6,10],effect:[110,150],convert:['light',50],step:0.115},
  ice_spear: {cost:[8,22],effect:[160,200],min:[18,720],max:[27,1080],step:0.118},
  incinerate: {cost:[3,5],effect:[40,55],min:[8,220],max:[12,330],step:0.115},
  rolling_magma: {cost:[6,21],effect:[240,310],min:[11,1520],max:[17,2280],step:0.12},
  blazing_salvo: {cost:[8,23],effect:[65,85],min:[14,380],max:[21,570],step:0.115},
  creeping_frost: {cost:[8,22],effect:[180,240],min:[18,880],max:[27,1320],dot:[45,1950],step:0.115},
  forbidden_rite: {cost:[14,26],effect:[150,200],min:[45,760],max:[68,1140],step:0.115},
  contagion: {cost:[5,20],dot:[3.4,336.5],radius:[2.1,2.7],step:.115},
  power_siphon_of_the_archmage: {cost:[5,9],effect:[60,60]},
  essence_drain: {cost:[8,23],effect:[130,160],min:[14,620],max:[21,930],dot:[35,2850],step:0.115},
  detonate_dead: {cost:[10,22],effect:[160,210],min:[32,1180],max:[48,1770],step:0.115},
  volatile_dead: {cost:[12,25],effect:[120,160],min:[24,860],max:[36,1290],step:0.115},
  cold_snap: {cost:[10,24],effect:[210,280],min:[22,1040],max:[33,1560],dot:[40,1650],step:0.115},
  vortex: {cost:[11,24],effect:[200,260],min:[26,1120],max:[39,1680],dot:[52,2150],step:0.115},
  shock_nova: {cost:[15,29],effect:[160,220],min:[15,242],max:[137,2176],step:0.115},
  bladefall: {cost:[12,25],effect:[130,170],min:[34,690],max:[51,1035],step:0.115},
  hexblast: {cost:[12,26],effect:[280,380],min:[38,1480],max:[57,2220],step:0.118},
  wintertide_brand: {cost:[10,22],dot:[18,720],step:0.115},
  frostblink: {cost:[8,18],effect:[140,190],min:[12,840],max:[18,1260],step:0.115},
  storm_brand: {cost:[8,21],effect:[45,55],min:[3,150],max:[10,449],step:.11},
  armageddon_brand: {cost:[15,27],effect:[180,210],min:[69,924],max:[104,1386],step:.118},
  penance_brand_of_dissipation: {cost:[15,27],effect:[90,90],min:[16,231],max:[24,347],step:.115,convert:['light',50]},
  penance_brand: {cost:[15,27],effect:[520,630],min:[194,2795],max:[292,4192],step:.118,convert:['light',50]},
  arcanist_brand: {cost:[18,32]},
  brand_recall: {cost:[7,16]},
  cleave: {cost:[7,13],effect:[179,511]},
  ground_slam: {cost:[6,11],effect:[132,357],radius:[3.5,4.5]},
  whirlwind: {cost:[2,3],effect:[82,150]},
  sunder: {cost:[8,13],effect:[274,629]},
  bone_shatter: {cost:[9,12],effect:[231,338],min:[11,158],max:[17,238]},
  hammer_of_gods: {cost:[10,13],effect:[220,360],convert:['fire',60]},
  consecrated_nova: {cost:[9,13],effect:[274,469],convert:['fire',50]},
  split_arrow: {cost:[5,9],effect:[120,143],count:[5,9]},
  lightning_arrow: {cost:[6,10],effect:[150,177],convert:['light',50]},
  frost_shot: {cost:[6,10],effect:[150,200],convert:['cold',60]},
  rain_of_arrows: {cost:[6,10],effect:[48,60]},
  toxic_rain: {cost:[6,10],effect:[50,73],convert:['chaos',60],dot:[20,360],step:.10},
  tornado_shot: {cost:[9,13],effect:[100,120]},
  echo_twister: {cost:[6,10],effect:[32,44],count:[2,3]},
  fireball: {cost:[5,20],effect:[300,480],min:[9,1883],max:[14,2825],step:.129},
  glacial_cascade: {cost:[10,20],effect:[65,75],min:[24,342],max:[36,513],step:.115,convert:['cold',100]},
  soulrend: {cost:[12,22],effect:[170,170],min:[21,885],max:[31,1327],step:.11,dot:[179.4,3840.8]},
  spark: {cost:[6,26],effect:[190,190],min:[1,104],max:[28,1983],step:.094,count:[4,8]},
  frost_orb: {cost:[14,26],effect:[55,55],step:.123},
  skeletal_volley: {cost:[8,20],effect:[110,140],min:[19,1088],max:[29,1632],step:.11,count:[4,6]},
  ethereal_knives: {cost:[5,20],effect:[210,250],min:[7,1104],max:[11,1656],step:.115,count:[10,15]},
  winter_orb: {cost:[2,4],effect:[70,70],step:.091},
  ball_lightning: {cost:[15,29],effect:[60,60],min:[2,32],max:[47,617],step:.118},
  freezing_pulse: {cost:[5,21],effect:[290,370],min:[9,1659],max:[14,2488],step:.115},
  frostbolt: {cost:[6,25],effect:[250,360],min:[9,1594],max:[13,2392],step:.115},
  flame_wall: {cost:[14,14],dot:[2.4,778.7],step:.11},
  ice_nova: {cost:[8,23],effect:[230,250],min:[25,1122],max:[38,1683],step:.11,radius:[2.6,3]},
  arc: {cost:[10,29],effect:[120,120],step:.10},
  blade_vortex: {cost:[6,16],effect:[30,30],step:.108},
  meteor: {cost:[10,20],effect:[380,520],min:[121,1960],max:[181,2940],step:.125},
  mana_siphon: {cost:[4,10],effect:[160,220],min:[15,242],max:[137,2176],step:.115},
  righteous_fire: {cost:[0,0],radius:[1.8,2.3]},
  soul_vortex: {cost:[25,46],effect:[150,210],min:[57,943],max:[86,1414],step:.115,convert:['chaos',50],dot:[147.2,2422.5]},
  flicker_leap: {cost:[5,8],effect:[120,240]},
  flame_dash: {cost:[8,23],effect:[90,170],min:[7,659],max:[11,988],dot:[22.6,1999.4]},
  whirling_blades: {cost:[8,12],effect:[140,220]},
  leap_slam: {cost:[6,10],effect:[136,315]},
  blink_arrow: {cost:[14,20],effect:[100,135]},
  flicker: {cost:[5,8],effect:[177,409]},
  phase_dash: {cost:[8,13]},
  phase_run: {cost:[8,13]}
};

function damageRow(id:string, c:Curve, l:number):Row {
  const rows = exact[id];
  if (rows?.[l]) return rows[l];
  const flat = (pair?:Pair) => pair ? evalSpellFlat({lv1:pair[0],lv20:pair[1],post20Step:c.step},l) : 0;
  const cost = Math.round(evalLinear(...c.cost,l));
  if (!rows || l<=20) return [cost,Math.round(flat(c.min)),Math.round(flat(c.max))];
  // Interpolate gaps in sparse tables, then extend from the last known row.
  const levels = Object.keys(rows).map(Number);
  const a = Math.max(20,...levels.filter(n=>n<l));
  const b = levels.find(n=>n>l);
  const start = rows[a] ?? damageRow(id,c,20);
  if (b) {
    const t = (l-a)/(b-a);
    const interpolate = (i:number) => Math.round(start[i]*(rows[b][i]/start[i])**t);
    return [Math.round(start[0]+t*(rows[b][0]-start[0])),interpolate(1),interpolate(2)];
  }
  const growth = (n:number) => evalSpellFlat({lv1:1,lv20:1,post20Step:c.step},n);
  const factor = growth(l)/growth(a);
  return [start[0]+Math.round((l-a)*(c.cost[1]-c.cost[0])/19),Math.round(start[1]*factor),Math.round(start[2]*factor)];
}

export const HERALD_ICE_LEVELS: Record<number, [number, number, number, number, number]> = {
  1:  [16,  4,   5,   18,   26],
  2:  [20,  5,   7,   23,   35],
  3:  [24,  6,   8,   30,   45],
  4:  [28,  7,  10,   38,   57],
  5:  [31,  8,  12,   45,   67],
  6:  [34,  9,  14,   53,   80],
  7:  [37, 10,  16,   62,   94],
  8:  [40, 12,  18,   73,  110],
  9:  [43, 13,  20,   85,  128],
  10: [46, 15,  23,   99,  149],
  11: [49, 17,  26,  115,  173],
  12: [52, 19,  29,  134,  200],
  13: [55, 22,  33,  154,  232],
  14: [58, 24,  37,  178,  267],
  15: [60, 26,  39,  195,  293],
  16: [62, 28,  42,  214,  321],
  17: [64, 30,  46,  235,  352],
  18: [66, 33,  49,  257,  386],
  19: [68, 35,  53,  282,  422],
  20: [70, 38,  56,  308,  462],
  21: [72, 40,  61,  337,  505],
  22: [74, 43,  65,  368,  552],
  23: [76, 46,  70,  402,  603],
  24: [78, 50,  75,  438,  658],
  25: [80, 53,  80,  478,  717],
  26: [82, 57,  85,  521,  782],
  27: [84, 61,  91,  568,  852],
  28: [86, 65,  98,  619,  928],
  29: [88, 69, 104,  674, 1010],
  30: [90, 74, 111,  733, 1100],
};

// Only granted at level 30, so there is no curve below or above it.
export const HERALD_HIVE_DAMAGE: Record<import('../types').ElemType, [number, number]> = {
  phys:[645,1198], fire:[737,1106], cold:[664,995], light:[92,1751], chaos:[710,1134]
};

export const HERALD_THUNDER_LEVELS: Record<number, [number, number, number, number, number]> = {
  1:  [16,  2,   7,   1,   31],
  2:  [20,  2,   9,   1,   42],
  3:  [24,  3,  11,   1,   58],
  4:  [28,  3,  14,   2,   78],
  5:  [31,  4,  16,   2,   96],
  6:  [34,  5,  18,   3,  120],
  7:  [37,  5,  21,   3,  147],
  8:  [40,  6,  24,   4,  179],
  9:  [43,  7,  27,   4,  218],
  10: [46,  8,  31,   5,  264],
  11: [49,  9,  35,   7,  317],
  12: [52, 10,  39,   8,  380],
  13: [55, 11,  44,  10,  453],
  14: [58, 12,  49,  11,  539],
  15: [60, 13,  53,  13,  611],
  16: [62, 14,  57,  15,  691],
  17: [64, 15,  61,  16,  779],
  18: [66, 16,  66,  18,  878],
  19: [68, 18,  71,  20,  986],
  20: [70, 19,  76,  23, 1108],
  21: [72, 20,  81,  26, 1230],
  22: [74, 22,  87,  29, 1364],
  23: [76, 23,  94,  32, 1512],
  24: [78, 25, 100,  36, 1675],
  25: [80, 27, 107,  40, 1854],
  26: [82, 29, 115,  45, 2050],
  27: [84, 31, 123,  50, 2264],
  28: [86, 33, 131,  56, 2500],
  29: [88, 35, 140,  62, 2758],
  30: [90, 37, 150,  68, 3041],
};

export const HERALD_ASH_LEVELS: Record<number, [number, number, number]> = {
  1:  [16,  0, 15],
  2:  [20,  2, 15],
  3:  [24,  4, 15],
  4:  [28,  6, 15],
  5:  [31,  8, 15],
  6:  [34, 10, 16],
  7:  [37, 12, 16],
  8:  [40, 14, 16],
  9:  [43, 16, 17],
  10: [46, 18, 17],
  11: [49, 20, 17],
  12: [52, 22, 18],
  13: [55, 24, 18],
  14: [58, 26, 18],
  15: [60, 28, 19],
  16: [62, 30, 19],
  17: [64, 32, 19],
  18: [66, 34, 20],
  19: [68, 36, 20],
  20: [70, 38, 20],
  21: [72, 40, 21],
  22: [74, 42, 21],
  23: [76, 44, 21],
  24: [78, 46, 21],
  25: [80, 48, 22],
  26: [82, 50, 22],
  27: [84, 52, 22],
  28: [86, 54, 23],
  29: [88, 56, 23],
  30: [90, 58, 23],
};

export const HERALD_AGONY_LEVELS: Record<number, [number, number, number, number, number]> = {
  1:  [16,  1,   3,  5, 2],
  2:  [20,  2,   4,  5, 2],
  3:  [24,  3,   5,  5, 2],
  4:  [28,  3,   6,  6, 2],
  5:  [31,  4,   8,  6, 3],
  6:  [34,  5,  10,  6, 3],
  7:  [37,  6,  12,  6, 3],
  8:  [40,  8,  14,  6, 3],
  9:  [43,  9,  17,  7, 3],
  10: [46, 11,  21,  7, 3],
  11: [49, 13,  25,  7, 3],
  12: [52, 16,  30,  7, 3],
  13: [55, 19,  35,  8, 4],
  14: [58, 23,  42,  8, 4],
  15: [60, 26,  47,  8, 4],
  16: [62, 29,  53,  8, 4],
  17: [64, 32,  60,  8, 4],
  18: [66, 36,  67,  9, 4],
  19: [68, 40,  75,  9, 4],
  20: [70, 45,  84,  9, 4],
  21: [72, 51,  94,  9, 5],
  22: [74, 57, 105,  9, 5],
  23: [76, 63, 117, 10, 5],
  24: [78, 71, 131, 10, 5],
  25: [80, 79, 146, 10, 5],
  26: [82, 88, 163, 10, 5],
  27: [84, 98, 182, 10, 5],
  28: [86, 109, 203, 11, 5],
  29: [88, 122, 226, 11, 6],
  30: [90, 136, 252, 11, 6],
};

function heraldAtLevel(sk:SkillDef, level:number):SkillDef {
  const row = Math.min(30,level);
  const common = {...sk,baseCritChance:0,reqLvlStart:16};
  if (sk.id==='herald_ash') {
    const [reqLvl,moreBurnPct,physAsExtraFire] = HERALD_ASH_LEVELS[row];
    return {...common,reqLvl,moreBurnPct,physAsExtraFire:level>=40 ? 25 : level>=35 ? 24 : physAsExtraFire};
  }
  if (sk.id==='herald_agony') {
    const [reqLvl,physMinPerVir,physMaxPerVir,incPhysPctPerVir,incAtkSpdPctPerVir] = HERALD_AGONY_LEVELS[row];
    return {...common,reqLvl,physMinPerVir,physMaxPerVir,incPhysPctPerVir,incAtkSpdPctPerVir};
  }
  if (sk.id==='herald_of_the_hive') return {...common,reqLvl:0,baseTypes:HERALD_HIVE_DAMAGE};
  const table = sk.id==='herald_ice' ? HERALD_ICE_LEVELS : HERALD_THUNDER_LEVELS;
  const [reqLvl,buffMin,buffMax,baseMin,baseMax] = table[row];
  return {...common,reqLvl,buffMin,buffMax,baseMin,baseMax,baseDmg:(baseMin+baseMax)/2};
}

// Clustering lists no attack effectiveness override. Keep the default tunable.
export const CLUSTERING_EFFECTIVENESS = 100;

function wandAtLevel(sk:SkillDef, level:number):SkillDef {
  const l = Math.min(40,Math.max(1,Math.floor(level)));
  const siphon = sk.id==='power_siphon', cluster = sk.id==='kinetic_blast_of_clustering';
  const mana = l>=27 ? 10 : l>=18 ? 9 : l>=(siphon?12:10) ? 8 : l>=(siphon?6:2) ? 7 : siphon && l===1 ? 5 : 6;
  // After level 30 each level grants half the normal damage increment.
  const start = siphon ? 90 : cluster ? CLUSTERING_EFFECTIVENESS : 140;
  const end = cluster ? start : start+15;
  const pct = evalLinear(start,end,l>30 ? 30+(l-30)/2 : l);
  const dmg = Math.round(pct*10)/1000;
  return {...sk, mana, manaCost:[siphon?5:6,9],
    attackDmgPct:[start,end], dmg, addedDmgEff:siphon ? dmg : Math.round(pct)/100, damageTypes:['phys'],
    ...(cluster && {manaAsPhysPct:evalLinear(10,15,l)}),
    ...(siphon && {targets:4+Math.floor((l-1)/5)})};
}

export function wandQuality(quality=0) {
  return Math.min(20,Math.max(0,quality));
}

export function wandCounts(sk:SkillDef, extra:number, nova:boolean, quality=0) {
  const count = nova ? Math.max(8,6+extra) : 1+extra;
  return {
    targets:sk.targets ? Math.max(1,sk.targets+count-1) : 0,
    explosions:sk.explosions ? Math.max(1,sk.explosions+wandQuality(quality)/20+(sk.cannotSplit ? count-1 : 0)) : 0,
    projectiles:sk.cannotSplit ? 1 : Math.max(1,count)
  };
}

export function skillAtLevel(sk:SkillDef, level:number, quality=0):SkillDef {
  if (sk.arcaneMightPct && !curves[sk.id]) return wandAtLevel(sk,level);
  const id = sk.id, c = curves[id];
  if (sk.type==='herald') return heraldAtLevel(sk,Math.max(1,Math.floor(level)));
  if (!c) return sk;
  const l = Math.max(1,Math.floor(level));
  const [mana,min,max] = damageRow(id,c,l);
  const effect = c.effect ? evalLinear(...c.effect,l)/100 : 0;
  const result:SkillDef = {...sk,mana,addedDmgEff:effect,convert:c.convert};
  if (!sk.manaCost) {
    const range = ([lv1,lv20]:Pair) => ({lv1,lv20,post20Step:c.step});
    result.manaCost = c.cost;
    if (sk.cooldownSec) result.cooldown = sk.cooldownSec;
    if (sk.kind==='attack') result.attackDmgPct = c.effect;
    if (c.min) result.baseDmgMin = range(c.min);
    if (c.max) result.baseDmgMax = range(c.max);
    if (c.dot) result.baseDotDps = range(c.dot);
    result.baseCritChance = sk.baseCrit;
    if (c.convert) result.conversion = [{from:'phys',to:c.convert[0] as import('../types').ElemType,pct:c.convert[1]}];
    result.damageTypes ??= result.conversion ? ['phys',result.conversion[0].to] : [sk.elem as import('../types').ElemType];
  }
  result.dmg = sk.kind==='attack' ? effect : max || c.dot || sk.type==='rf' ? 1 : 0;
  const bonus = Number(l>=10)+Number(l>=20);
  if (id==='lightning_strike') result.proj = 3+2*bonus;
  if (id==='frost_blades') result.proj = 4+2*bonus;
  if (id==='blazing_salvo') result.proj = 6+bonus;
  if (max) Object.assign(result,{baseMin:min,baseMax:max,baseDmg:(min+max)/2});
  if (c.count) result.proj = Math.round(evalLinear(...c.count,Math.min(l,20)));
  if (c.radius) result.range = 50*evalLinear(...c.radius,l);
  if (id==='power_siphon_of_the_archmage') {
    result.manaAsLightPct = evalLinear(15,24,l)+.15*wandQuality(quality);
    result.proj = result.targets = 4+Math.floor((l-1)/5);
    result.reqInt = Math.round(evalLinear(33,155,l));
  }
  if (id==='contagion') result.range += .5*wandQuality(quality);
  if (id==='contagion' || id==='power_siphon_of_the_archmage') result.reqLvl = Math.round(evalLinear(sk.reqLvlStart,70,l));
  if (c.dot) result.dot = evalSpellFlat({lv1:c.dot[0],lv20:c.dot[1],post20Step:c.step},l);
  if (id==='fireball') result.aoeRadius = l<=20 ? 50*evalLinear(1,1.8,l) : 100+5*(l-21);
  if (id==='arc') result.chains = 4+Math.floor((l-1)/5);
  if (id==='ethereal_knives') result.speed = 680*evalLinear(1,1.2,Math.min(20,l));
  if (id==='flame_wall') {
    result.secondaryDot = evalSpellFlat({lv1:8,lv20:2595.7,post20Step:.11},l);
    result.wallAdded = evalSpellFlat({lv1:1,lv20:20,post20Step:.11},l);
  }
  return result;
}
