import { tagged, tagsForStats } from './modTags';
import type { Item, JewelBase, StatsMap } from '../types';

export const bases = ['Crimson','Viridian','Cobalt'] as const;
export const sizes = ['Small','Medium','Large'] as const;
export const jewelColors = { Crimson:'#f43f5e', Viridian:'#34d399', Cobalt:'#38bdf8', Prismatic:'#d8a4ff',
  Small:'#d8b4fe', Medium:'#c084fc', Large:'#a78bfa' };
export const clusterSize = (it:Item) => sizes.findIndex(s=>s===it.jewel)+1;
export const socketCount = (it:Item) => it.fx==='voices' ? 3 : Math.max(0,clusterSize(it)-1);
export const voicesRoll = (r = Math.random()) => r < .001 ? 1 : r < .02 ? 3 : r < .20 ? 5 : 7;

type Unique = { name:string; base:JewelBase; weight:number; text:string; stats?:StatsMap; radius?:number; charge?:string; ranges?:Record<string,[number,number]>; corrupted?:boolean; bossOnly?:boolean };
export const uniqueJewels:Record<string,Unique> = {
  ringOfBlades:{ name:'Ring of Blades', base:'Viridian', weight:15, ranges:{physDmgPct:[10,15]},
    text:'Ethereal Knives fires Projectiles in a circle.' },
  instinct:{ name:'Unnatural Instinct', base:'Viridian', weight:1, radius:960,
    text:'Gain the bonuses of unallocated small passives and Notables in range. Allocated small passives and Notables in range grant nothing.' },
  meek:{ name:'Might of the Meek', base:'Crimson', weight:5, radius:662,
    text:'Nearby small passives are 50% stronger. Nearby notables grant nothing.' },
  within:{ name:'Energy From Within', base:'Cobalt', weight:6, radius:662, corrupted:true,
    ranges:{esPct:[3,6]}, text:'Nearby flat and percentage bonuses to maximum Life apply to Energy Shield instead.' },
  healthy:{ name:'Healthy Mind', base:'Cobalt', weight:6, radius:662, corrupted:true,
    ranges:{mpPct:[15,20]}, text:'Nearby increases to maximum life apply to mana instead at double value.' },
  hidden:{ name:'Hidden Potential', base:'Viridian', weight:15, text:'+22% global damage per magic gear item equipped.' },
  clear:{ name:'Clear Mind', base:'Cobalt', weight:15, text:'+45% spell damage while no mana is reserved.', stats:{mpRegen:4} },
  redDream:{ name:'The Red Dream', base:'Crimson', weight:9, radius:846, charge:'endOnKill', ranges:{fireAsChaos:[6,10]},
    text:'Nearby passives granting all resistances also grant that chance to gain an Endurance Charge on kill.' },
  greenDream:{ name:'The Green Dream', base:'Viridian', weight:9, radius:846, charge:'frenzyOnKill', ranges:{coldAsChaos:[6,10]},
    text:'Nearby passives granting all resistances also grant that chance to gain a Frenzy Charge on kill.' },
  blueDream:{ name:'The Blue Dream', base:'Cobalt', weight:9, radius:846, charge:'powerOnKill', ranges:{lightAsChaos:[6,10]},
    text:'Nearby passives granting all resistances also grant that chance to gain a Power Charge on kill.' },
  spectrumRes:{ name:'Grand Spectrum of Shelter', base:'Crimson', weight:12, stats:{res:7}, text:'Per Grand Spectrum.' },
  spectrumLife:{ name:'Grand Spectrum of Life', base:'Crimson', weight:4, stats:{hpPct:5}, text:'Per Grand Spectrum.' },
  spectrumCrit:{ name:'Grand Spectrum of Precision', base:'Cobalt', weight:12, stats:{crit:2}, text:'Per Grand Spectrum.' },
  spectrumElement:{ name:'Grand Spectrum of Elements', base:'Viridian', weight:12,
    stats:{fireDmgPct:15,coldDmgPct:15,lightDmgPct:15}, text:'Per Grand Spectrum.' },
  // Never rolled as an ordinary jewel, so the weight only sets its rarity tier.
  impossibleEscape:{ name:'Impossible Escape', base:'Viridian', weight:1, bossOnly:true, corrupted:true, radius:846,
    text:'Passive Skills in Radius of a random Keystone can be allocated without being connected to your tree.' },
  watchersEye:{ name:"Watcher's Eye", base:'Prismatic', weight:1, bossOnly:true, ranges:{esPct:[4,6],hpPct:[4,6],mpPct:[4,6]},
    text:'Four random modifiers, each active only while affected by its aura.' },
};

type Theme = { label:string; size:JewelBase; small:StatsMap; notables:Record<string,StatsMap> };
const themeData:Record<string,Theme> = {
  life:{label:'Life',size:'Small',small:{hpPct:4},notables:{
    Fettle:{hp:20,hpPct:10}, 'Surging Vitality':{hpPct:8,hpRegen:12}, 'Feast of Flesh':{hpPct:8,lifeOnKill:10}}},
  shield:{label:'Energy Shield',size:'Small',small:{esPct:6},notables:{
    'Energy from Naught':{es:60}, 'Spring Back':{esPct:12,esRecharge:20}, 'Savour the Moment':{esPct:10,esOnKill:12}}},
  armour:{label:'Armour',size:'Small',small:{armorPct:15},notables:{
    'Enduring Composure':{armorPct:30,endOnHit:10}, 'Wall of Muscle':{armorPct:25,hpPct:6}, 'Prismatic Carapace':{armorPct:30,maxRes:1}}},
  critical:{label:'Critical Strike Chance',size:'Medium',small:{crit:1},notables:{
    'Pressure Points':{crit:2,dmgPct:8}, 'Quick Getaway':{crit:2,atkSpd:5,speed:5}, 'Precise Retaliation':{critMulti:20}}},
  area:{label:'Area of Effect',size:'Medium',small:{aoe:6},notables:{
    'Vast Power':{aoe:16,crit:1}, 'Towering Threat':{aoe:10,hpPct:5}, 'Magnifier':{aoe:10,dmgPct:12}}},
  damageOverTime:{label:'Damage over Time',size:'Medium',small:{dotMulti:4},notables:{
    'Wasting Affliction':{dotMulti:12}, 'Flow of Life':{hpPct:4,dotMulti:8,hpRegen:3}, 'Brush with Death':{dotMulti:8,lifeOnKill:8,esOnKill:8}}},
  physical:{label:'Physical Damage',size:'Large',small:{physDmgPct:12},notables:{
    'Force Multiplier':{physDmgPct:25}, 'Iron Breaker':{physDmgPct:20,armorPct:10}, 'Battle-Hardened':{physDmgPct:20,evaPct:20,armorPct:20}, 'Master the Fundamentals':{physDmgPct:30,res:6}}},
  elemental:{label:'Elemental Damage',size:'Large',small:{fireDmgPct:10,coldDmgPct:10,lightDmgPct:10},notables:{
    'Prismatic Heart':{fireDmgPct:30,coldDmgPct:30,lightDmgPct:30,res:10}, "Doryani's Lesson":{dmgPct:18,leech:1}, 'Widespread Destruction':{dmgPct:16,aoe:10}, 'Sadist':{fireDmgPct:25,coldDmgPct:25,lightDmgPct:25}}},
  chaos:{label:'Chaos Damage',size:'Large',small:{chaosDmgPct:12},notables:{
    'Wicked Pall':{chaosDmgPct:30}, 'Unholy Grace':{chaosDmgPct:30,atkSpd:8}, 'Unwaveringly Evil':{chaosDmgPct:35}, 'Touch of Cruelty':{chaosDmgPct:24,dotMulti:6}}},
};

export const themes = Object.fromEntries(Object.entries(themeData).map(([id,theme])=>[id,{
  ...theme, notables:Object.fromEntries(Object.entries(theme.notables).map(([name,stats])=>
    [name,{stats,tags:tagsForStats(...Object.keys(stats))}]))
}]));

export const jewelTier = (fx:string) => fx==='voices' ? 1 :
  uniqueJewels[fx].weight===1 ? 0 : uniqueJewels[fx].weight<=5 ? 1 : 2;

// Codex entries are separate from the gear loot pool, especially arena-only Voices.
export const jewelEntries = [...Object.keys(uniqueJewels),'voices'].map(fx=>({
  id:fx, fx, slot:'jewel', name:uniqueJewels[fx]?.name || 'Voices', utier:jewelTier(fx), affixNotes:[],
  affixLines:[uniqueJewels[fx]?.text || 'Simulacrum bosses only · Three sockets · 1, 3, 5 or 7 empty passives']
}));

type Range = [string,number,number];
const specific:Record<string,Range[]> = {
  Crimson:[['physDmgPct',14,16],['fireDmgPct',14,16],['armorPct',14,18],['leech',1,1]],
  Viridian:[['coldDmgPct',14,16],['evaPct',14,18],['atkSpd',4,6],['chaosDmgPct',13,17]],
  Cobalt:[['lightDmgPct',14,16],['esPct',6,8],['spellDamage',10,12],['mpRegen',2,4]]
};
type BoneStat = {stat:string; min:number; max:number};
type JewelBone = BoneStat & {label:string; bonus?:BoneStat};

// A paired desecration occupies one affix. Both values roll independently.
export const jewelBones = ([
  ...['armorPct','evaPct','esPct'].flatMap(stat =>
    ['totemDmgPct','spellDamage','attackDamage'].map(damage=>({
      stat,min:5,max:10,label:'Abyssal Bulwark',bonus:{stat:damage,min:4,max:8}
    }))),
  ...['fire','cold','light'].map(element=>({
    stat:element+'DmgPct',min:4,max:8,label:'Abyssal Breach',bonus:{stat:element+'Pen',min:4,max:7}
  })),
  ...['strPct','dexPct','intPct'].map(stat=>({stat,min:1,max:2,label:'Abyssal Potential'}))
] as JewelBone[]).map(tagged);

export const corruptions = [
  {stat:'resEff',min:2,max:2,weight:1}, {stat:'dmgPct',min:4,max:5,weight:4},
  {stat:'critMulti',min:5,max:7,weight:3}, {stat:'aoe',min:4,max:5,weight:4},
].map(tagged);

export function jewelPool(it:Pick<Item,'jewel'|'cluster'|'ilvl'>) {
  const prefix:Range[] = it.cluster ? [['hp',2,8],['es',3,10],['armor',12,32],['effect',10,it.ilvl>=84?35:25]]
    : [['hpPct',5,7],['dmgPct',8,10],['dotMulti',4,6],...specific[it.jewel]];
  const suffix:Range[] = it.cluster ? [['res',1,3],['atkSpd',1,it.ilvl>=84?3:2],['mp',3,8],['lifeOnKill',1,3]]
    : [['crit',1,2],['critMulti',9,12],['res',4,6],['aoe',6,8],['lifeOnKill',2,4],
      ['fireRes',12,15],['coldRes',12,15],['lightRes',12,15],['chaosRes',7,9],
      ['maxFireRes',1,2],['maxColdRes',1,2],['maxLightRes',1,2],
      ['str',12,16],['dex',12,16],['int',12,16],['chargeDurPct',12,18]];
  const notables = Object.keys(themes[it.cluster?.theme]?.notables || {});
  notables.forEach((key,i)=>(it.jewel==='Large' && i>=2 ? suffix : prefix).push([key,1,1]));
  return [prefix,suffix].flatMap((pool,i)=>pool.map(([stat,min,max])=>({
    tags:themes[it.cluster?.theme]?.notables[stat]?.tags ?? tagsForStats(stat),
    stat,min,max,kind:i?'suffix':'prefix',notable:notables.includes(stat)
  })));
}

export function clusterStats(it:Item) {
  const theme = themes[it.cluster.theme];
  const small = {...theme?.small};
  const notables:string[] = [];
  let effect = 100;
  for (const m of it.mods) {
    if (m.desecrated) continue;
    if (theme?.notables[m.stat]) notables.push(m.stat);
    else if (m.stat==='effect') effect+=m.val;
    else small[m.stat]=(small[m.stat]||0)+m.val;
  }
  for (const key in small) small[key]=Math.floor(small[key]*effect/100);
  return {small,notables};
}
