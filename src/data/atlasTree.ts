export const ATLAS_BASE_SPAWN_CHANCE = 10;

export const ATLAS_BASE_POINTS = 0;

export const ATLAS_MAX_POINTS = 80;

export const ATLAS_QUEST_PASSIVE_POINTS = 30;

export interface AtlasQuestDef {
  id: string;
  section: 'tiers' | 'clears' | 'endgame';
  title: string;
  desc: string;
  minTier?: number;
  minRarity?: 'normal' | 'magic' | 'rare';
  corrupted?: boolean;
  kind?: 'clear' | 'total_maps';
  target: number;
  pts: number;
  passivePts?: number;
}

export const MAX_ATLAS_POINTS = ATLAS_MAX_POINTS;

export const ATLAS_LEAGUE_META = {
  arcana: { id:'arcana', name:'Arcana', icon:'✧', color:'#cb92ff', chanceKey:'arcanaChance' },
  exile: { id:'exile', name:'Rogue Exiles', icon:'\uE109', color:'#ff647c', chanceKey:'exileChance' },
  overrealm:  { id:'overrealm',  name:'Overrealm',  icon:'\uE11E', color:'#a5b4fc', chanceKey:'overrealmChance' },
  breach:     { id:'breach',     name:'Breach',     icon:'\uE13B', color:'#c084fc', chanceKey:'breachChance' },
  abyss:      { id:'abyss',      name:'Abyss',      icon:'\uE139', color:'#4ade80', chanceKey:'abyssChance' },
  ritual:     { id:'ritual',     name:'Ritual',     icon:'\uE106', color:'#fb7185', chanceKey:'ritualChance' },
  legion:     { id:'legion',     name:'Legion',     icon:'\uE101', color:'#f59e0b', chanceKey:'legionChance' },
  expedition: { id:'expedition', name:'Expedition', icon:'\uE124', color:'#38bdf8', chanceKey:'expeditionChance' },
  afterlight: { id:'afterlight', name:'Afterlight', icon:'\uE117', color:'#2dd4bf', chanceKey:'afterlightChance' },
  shrine:     { id:'shrine',     name:'Shrines',    icon:'\uE110', color:'#38bdf8', chanceKey:'shrineAlways', alwaysSpawn:true },
  strongbox:  { id:'strongbox',  name:'Strongboxes',icon:'\uE112', color:'#f59e0b', chanceKey:'strongboxAlways', alwaysSpawn:true },
  delirium:   { id:'delirium', name:'Delirium', icon:'\uE10E', color:'#94a3b8', chanceKey:'deliriumChance' },
  outlaw:     { id:'outlaw',     name:'Outlaw',     icon:'\uE108', color:'#fbbf24', chanceKey:'outlawChance' }
};

const exileChance = { type:'minor', name:'Rogue Exile Chance', desc:'+25% Surpassing Chance for a Rogue Exile. Each full 100% guarantees one.', mod:{ exileChance:25 } };
const exilePair = { type:'minor', name:'Rogue Exile Pair Chance', desc:'+6% chance for Wild Rogue Exiles to appear in pairs.', mod:{ exilePairChance:6 } };
const exileGuard = { type:'minor', name:'Rogue Exile Bodyguard Chance', desc:'+8% chance for two Rogue Exile Bodyguards at the Map Boss.', mod:{ exileBodyguardChance:8 } };
const exileRarity = { type:'minor', name:'Rogue Exile Item Rarity', desc:'+15% Item Rarity from Wild Rogue Exiles.', mod:{ exileIir:15 } };

// Bearings start at twelve o'clock. Opposite signs mirror the two halves.
function polar(degrees: number, radius: number) {
  const angle = degrees * Math.PI / 180;
  return { x: Math.sin(angle) * radius, y: -Math.cos(angle) * radius };
}

function wheelAt(degrees: number, radius: number) {
  const { x, y } = polar(degrees, radius);
  return { cx: x, cy: y };
}

export const ATLAS_CLUSTERS = [
  // Three pairs on the outer highway. Keep the two original wheel IDs for saved allocations.
  ...[
    ['deal','Sleight of Hand',-156,'hw_-1260_-100','arcanaCard',2,9,'chance for a consumable from a map trial'],
    ['rarity','Gilded Chalice',156,'hw_1260_-100','arcanaRarity',10,35,'increased rarity from Chests of Destiny'],
    ['sp2','Loaded Dice',-131,'hw_-1260_-290','arcanaDice',2,9,'chance for a bonus dice card from a map trial'],
    ['reward','Fortune’s Favour',131,'hw_1260_-290','arcanaLoot',10,30,'additional Chest of Destiny loot rolls'],
    ['sp','Written in the Stars',-104,'hw_-1260_-1050','arcanaUpgrade',2,9,'chance for a bonus upgrade card from a map trial'],
    ['crown','Crown of the Sun',104,'hw_1260_-1050','arcanaAscend',4,13,'chance for a path chest to appear one tier higher']
  ].map(([id,name,angle,anchor,key,minor,major,effect]:[string,string,number,string,string,number,number,string],i)=>{
    const isSpawn=angle<0;
    const node=(suffix:string,notable=false)=>{
      const chance=notable?6:8, value=notable?major:minor;
      return {suffix,type:notable?'notable':'minor',name:notable?name:name+' • Arcana',
        desc:(isSpawn?'+'+chance+'% Arcana chance. ':'')+'+'+value+'% '+effect+'.',
        mod:{...(isSpawn?{arcanaChance:chance}:{}),[key]:value/100}};
    };
    return {id:'c_arcana_'+id,league:'arcana',isSpawn,name,zone:i+1,...wheelAt(angle,1190),anchor,
      nodes:[node('s0'),node('s1'),node('s2'),node('not',true)]};
  }),

  {
    id:'c_exile_anarchy', league:'exile', isSpawn:true, name:'Anarchy', zone:6, ...wheelAt(-45, 1190), anchor:'hw_-600_-1240',
    nodes:[
      { ...exileChance, suffix:'s0' }, { ...exilePair, suffix:'s1' },
      { suffix:'not1', type:'notable', name:'Seeing Double', desc:'+20% chance for Wild Rogue Exiles to appear in pairs.', mod:{ exilePairChance:20 } },
      { ...exilePair, suffix:'s2' },
      { suffix:'not2', type:'notable', name:'Unexpected Stranger', desc:'+60% Surpassing Chance for a Rogue Exile.', mod:{ exileChance:60 } }
    ]
  },
  {
    id:'c_exile_guard', league:'exile', isSpawn:false, name:'Royal Guard', zone:6, ...wheelAt(-29, 1190), anchor:'hw_-400_-1240',
    nodes:[
      { ...exileChance, suffix:'s0' }, { ...exileGuard, suffix:'s1' },
      { suffix:'not1', type:'notable', name:'Ruckus', desc:'8% chance for 20 additional Rogue Exiles.', mod:{ exileRuckusChance:8 } },
      { ...exileGuard, suffix:'s2' },
      { suffix:'not2', type:'notable', name:'Royal Guard', desc:'+20% chance for two Rogue Exile Bodyguards at the Map Boss. Bodyguards take 35% less damage and drop Additional Rewards.', mod:{ exileBodyguardChance:20 } }
    ]
  },
  {
    id:'c_exile_trade', league:'exile', isSpawn:false, name:'Rogue Trader', zone:6, ...wheelAt(29, 1190), anchor:'hw_400_-1240',
    nodes:[
      { ...exileChance, suffix:'s0' }, { ...exileRarity, suffix:'s1' },
      { suffix:'not1', type:'notable', name:'Exiled Will', desc:'Wild Rogue Exiles are Possessed (+25% speed, +30% damage, +50% quantity and rarity).', mod:{ exilePossessed:true } },
      { ...exileRarity, suffix:'s2' },
      { suffix:'not2', type:'notable', name:'Rogue Trader', desc:'Rogue Exiles have 100% more Life. Wild Rogue Exiles have a 50% chance for Additional Rewards.', mod:{ exileTrader:true } }
    ]
  },
  {
    id:'c_exile_giants', league:'exile', isSpawn:false, name:'Titanic Lineage', zone:6, ...wheelAt(45, 1190), anchor:'hw_600_-1240',
    nodes:[
      { ...exileChance, suffix:'s0' }, { ...exileChance, suffix:'s1' },
      { suffix:'not1', type:'notable', name:'Arch Enemy', desc:'10% chance for Exceptional Rogue Exiles in Tier 12+ Maps with a Shrine, two Rare modifiers, Possession and hidden loot conversion.', mod:{ exileExceptionalChance:10 } },
      { ...exileChance, suffix:'s2' },
      { suffix:'not2', type:'notable', name:'Titanic Lineage', desc:'12% chance for Wild Rogue Exiles to be Giants, splitting twice on death.', mod:{ exileGiantChance:12 } }
    ]
  },
  // Overrealm • doors on the left, Containment specializations on the right.
  {
    id:'c_or_sp1', league:'overrealm', isSpawn:true, name:'First Threshold', zone:1, ...wheelAt(-147, 820), anchor:'hw_-800_-100',
    nodes:[
      { suffix:'s0', type:'minor', name:'Pale Arch', desc:'+10% chance for an Overrealm Door.', mod:{ overrealmChance:10 } },
      { suffix:'s1', type:'minor', name:'Lost Seconds', desc:'+10% Door chance and +1 second per floor.', mod:{ overrealmChance:10, overrealmTime:1 } },
      { suffix:'s2', type:'minor', name:'Opalescence', desc:'+10% Door chance and +10% Overrealm IIR.', mod:{ overrealmChance:10, overrealmIir:10 } },
      { suffix:'not', type:'notable', name:'First Threshold', desc:'+12% Door chance and +10% Overrealm IIQ.', mod:{ overrealmChance:12, overrealmIiq:10 } }
    ]
  },
  {
    id:'c_or_sp2', league:'overrealm', isSpawn:true, name:'Borrowed Time', zone:3, ...wheelAt(-122, 835), anchor:'hw_-800_-480',
    nodes:[
      { suffix:'s0', type:'minor', name:'Unseen Paths', desc:'+10% chance for an Overrealm Door.', mod:{ overrealmChance:10 } },
      { suffix:'s1', type:'minor', name:'Fading Hours', desc:'+10% Door chance and +10% Overrealm IIR.', mod:{ overrealmChance:10, overrealmIir:10 } },
      { suffix:'s2', type:'minor', name:'Afterimages', desc:'+10% Door chance and +5% Overrealm IIQ.', mod:{ overrealmChance:10, overrealmIiq:5 } },
      { suffix:'not', type:'notable', name:'Borrowed Time', desc:'+12% Door chance and +3 seconds per floor.', mod:{ overrealmChance:12, overrealmTime:3 } }
    ]
  },
  {
    id:'c_or_sp3', league:'overrealm', isSpawn:true, name:'Open Secret', zone:5, ...wheelAt(-85, 815), anchor:'hw_-800_-860',
    nodes:[
      { suffix:'s0', type:'minor', name:'Hidden Lock', desc:'+10% chance for an Overrealm Door.', mod:{ overrealmChance:10 } },
      { suffix:'s1', type:'minor', name:'Broken Seal', desc:'+10% Door chance and +10% Overrealm IIR.', mod:{ overrealmChance:10, overrealmIir:10 } },
      { suffix:'s2', type:'minor', name:'Wax Impression', desc:'+10% Door chance and +5% Overrealm IIQ.', mod:{ overrealmChance:10, overrealmIiq:5 } },
      { suffix:'not', type:'notable', name:'Open Secret', desc:'+12% Door chance. +25% chance for a second Bottled Shadow per floor.', mod:{ overrealmChance:12, overrealmSecondShadow:25 } }
    ]
  },
  {
    id:'c_or_ek1', league:'overrealm', isSpawn:false, name:'Containment Dossier', zone:2, ...wheelAt(147, 820), anchor:'hw_800_-100',
    nodes:[
      { suffix:'s0', type:'minor', name:'Index', desc:'+10% Overrealm IIR.', mod:{ overrealmIir:10 } },
      { suffix:'s1', type:'minor', name:'Case Files', desc:'+10% Overrealm IIQ.', mod:{ overrealmIiq:10 } },
      { suffix:'s2', type:'minor', name:'Anomaly Log', desc:'+15% chance of a Disturbance per floor and +10% Overrealm IIR.', mod:{ overrealmDisturbance:15, overrealmIir:10 } },
      { suffix:'not', type:'notable', name:'Containment Dossier', desc:'+1 reward roll per contained floor.', mod:{ overrealmRolls:1 } }
    ]
  },
  {
    id:'c_or_ek2', league:'overrealm', isSpawn:false, name:'Dark Glass', zone:4, ...wheelAt(122, 835), anchor:'hw_800_-480',
    nodes:[
      { suffix:'s0', type:'minor', name:'Stopper', desc:'+5% chance to upgrade Bottled Shadows one tier.', mod:{ overrealmEmpower:5 } },
      { suffix:'s1', type:'minor', name:'Crystal Lens', desc:'+15% Overrealm IIR.', mod:{ overrealmIir:15 } },
      { suffix:'s2', type:'minor', name:'Silver Flask', desc:'+10% Overrealm IIQ.', mod:{ overrealmIiq:10 } },
      { suffix:'not', type:'notable', name:'Dark Glass', desc:'+15% chance for Bottled Shadows to upgrade one tier.', mod:{ overrealmEmpower:15 } }
    ]
  },
  {
    id:'c_or_ek3', league:'overrealm', isSpawn:false, name:'Master Key', zone:6, ...wheelAt(85, 815), anchor:'hw_800_-860',
    nodes:[
      { suffix:'s0', type:'minor', name:'Lockpick', desc:'+3% chance to advance after Containment. +1% Doorkeeper chance.', mod:{ overrealmAdvance:3, overrealmKeeperChance:1 } },
      { suffix:'s1', type:'minor', name:'Keyhole', desc:'+10% Overrealm IIQ.', mod:{ overrealmIiq:10 } },
      { suffix:'s2', type:'minor', name:'Latch', desc:'+15% Overrealm IIR.', mod:{ overrealmIir:15 } },
      { suffix:'not', type:'notable', name:'Master Key', desc:'+7% chance to advance. +3% Doorkeeper chance.', mod:{ overrealmAdvance:7, overrealmKeeperChance:3 } }
    ]
  },
  // === BREACH (3 Spawn + 3 Spec across Zones 1-6) ===
  {
    id:'c_br_sp1', league:'breach', isSpawn:true, name:'Waking the Rift', zone:1, ...wheelAt(-168, 630), anchor:'hw_-800_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Rift Sense',     desc:'+8% chance for a Breach in Maps & +5% Breach Pack Density.',     mod:{ breachChance:8, breachDensity:0.05 } },
      { suffix:'s1', type:'minor',   name:'Thinning Veil',  desc:'+8% chance for a Breach in Maps & +5% Breach Blast Radius.',    mod:{ breachChance:8, breachRadius:0.05 } },
      { suffix:'s2', type:'minor',   name:'Wider Fracture', desc:'+8% chance for a Breach in Maps & +5% Breach Pack Density.',     mod:{ breachChance:8, breachDensity:0.05 } },
      { suffix:'not',type:'notable', name:'Waking the Rift',desc:'+6% Breach chance, +10% Breach Density & +10% Breach Radius.',   mod:{ breachChance:6, breachDensity:0.10, breachRadius:0.10 } }
    ]
  },
  {
    id:'c_br_sp2', league:'breach', isSpawn:true, name:'Lingering Tear', zone:4, ...wheelAt(84, 476), anchor:'hw_600_-480',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Slow Collapse',  desc:'+8% chance for a Breach in Maps & +1s Breach Duration.',        mod:{ breachChance:8, breachDur:1 } },
      { suffix:'s1', type:'minor',   name:'Rift Persistence',desc:'+8% chance for a Breach in Maps & +1s Breach Duration.',       mod:{ breachChance:8, breachDur:1 } },
      { suffix:'s2', type:'minor',   name:'Unstable Tear',  desc:'+8% chance for a Breach in Maps & +0.15s Kill Extension.',      mod:{ breachChance:8, breachKillExt:0.15 } },
      { suffix:'not',type:'notable', name:'Lingering Tear', desc:'+6% Breach chance, +4s Breach Duration & +0.35s Kill Extension.',mod:{ breachChance:6, breachDur:4, breachKillExt:0.35 } }
    ]
  },
  {
    id:'c_br_sp3', league:'breach', isSpawn:true, name:'Flash Breach', zone:6, ...wheelAt(10, 835), anchor:'hw_200_-860',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Surge of Flesh', desc:'+8% chance for a Breach in Maps & +5% Breach Spawn Rate.',      mod:{ breachChance:8, breachRate:0.05 } },
      { suffix:'s1', type:'minor',   name:'Crawling Swarm', desc:'+8% chance for a Breach in Maps & +5% Breach Spawn Rate.',      mod:{ breachChance:8, breachRate:0.05 } },
      { suffix:'s2', type:'minor',   name:'Breach Herald',  desc:'+8% chance for a Breach in Maps & +6% Breach Pack Density.',    mod:{ breachChance:8, breachDensity:0.06 } },
      { suffix:'not',type:'notable', name:'Flash Breach',   desc:'+6% Breach chance & +1 additional Breach (if map contains Breach).',mod:{ breachChance:6, extraBreaches:1 } }
    ]
  },
  {
    id:'c_br_ek1', league:'breach', isSpawn:false, name:"Chayula's Echoes", zone:2, ...wheelAt(145, 180), anchor:'hw_200_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Fractured Dust', desc:'+12% Breach Splinter drops & +5% Breach Monster IIR.',          mod:{ breachSplinter:0.12, breachIir:0.05 } },
      { suffix:'s1', type:'minor',   name:'Dreamer Shards', desc:'+12% Breach Splinter drops & +8% Breach Monster IIQ.',          mod:{ breachSplinter:0.12, breachIiq:0.08 } },
      { suffix:'s2', type:'minor',   name:'Esh Sparks',     desc:'+10% Breach Monster IIR & +8% Breach Monster IIQ.',             mod:{ breachIir:0.10, breachIiq:0.08 } },
      { suffix:'not',type:'notable', name:"Chayula's Echoes",desc:'+25% Breach Splinters, +15% Breach IIR & +12% Breach IIQ.',    mod:{ breachSplinter:0.25, breachIir:0.15, breachIiq:0.12 } }
    ]
  },
  {
    id:'c_br_ek2', league:'breach', isSpawn:false, name:'Riftbound Hands', zone:3, ...wheelAt(-20, 470), anchor:'hw_-200_-480',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Grasping Earth', desc:'+15% Breach Energy Core bonus & +6% Breach Monster IIQ.',      mod:{ breachGemBonus:0.15, breachIiq:0.06 } },
      { suffix:'s1', type:'minor',   name:'Rift Hoarder',   desc:'+10% Breach Monster IIQ & +15% Breach Energy Core bonus.',     mod:{ breachIiq:0.10, breachGemBonus:0.15 } },
      { suffix:'s2', type:'minor',   name:'Clasped Cache',  desc:'+1 additional Clasped Hand in each Breach.',                    mod:{ breachHands:1 } },
      { suffix:'s3', type:'minor',   name:'Wombgift Touch', desc:'+20% Breach Energy Core bonus & +8% Breach Monster IIQ.',      mod:{ breachGemBonus:0.20, breachIiq:0.08 } },
      { suffix:'not',type:'notable', name:'Riftbound Hands',desc:'+2 Clasped Breach Hands & +30% Energy Core weight inside Breaches.',mod:{ breachHands:2, breachGemBonus:0.30 } }
    ]
  },
  {
    id:'c_br_ek3', league:'breach', isSpawn:false, name:"Breachlord's Call", zone:5, ...wheelAt(-10, 835), anchor:'hw_-200_-860',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Hive Frenzy',    desc:'+10% Breach Monster Spawn Rate & +6% Breach Monster IIQ.',      mod:{ breachRate:0.10, breachIiq:0.06 } },
      { suffix:'s1', type:'minor',   name:'Protracted Siege',desc:'+10% Breach Monster Spawn Rate & +6% Breach Monster IIQ.',     mod:{ breachRate:0.10, breachIiq:0.06 } },
      { suffix:'s2', type:'minor',   name:'Domain Herald',  desc:'+12% Breach Monster IIQ & +10% Breach Monster Spawn Rate.',     mod:{ breachIiq:0.12, breachRate:0.10 } },
      { suffix:'s3', type:'minor',   name:'Riftlord Omen',  desc:'+10% Breach Monster IIQ.',                                      mod:{ breachIiq:0.10 } },
      { suffix:'not',type:'notable', name:"Breachlord's Call",desc:'Breaches summon Esh, Breachlord Echo with guaranteed Energy Core & boosted T0/T1 odds.',mod:{ breachBoss:true, breachApex:true } }
    ]
  },

  // === ABYSS (3 Spawn + 3 Spec across Zones 1-6) ===
  {
    id:'c_ab_sp1', league:'abyss', isSpawn:true, name:'Cracks in Reality', zone:2, ...wheelAt(113, 431), anchor:'hw_400_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Seismic Fissure',desc:'+8% chance for an Abyss in Maps & +5% Abyss Pack Size.',       mod:{ abyssChance:8, abyssDensity:0.05 } },
      { suffix:'s1', type:'minor',   name:'Creeping Cracks',desc:'+8% chance for an Abyss in Maps & +5% Abyss Pack Size.',       mod:{ abyssChance:8, abyssDensity:0.05 } },
      { suffix:'s2', type:'minor',   name:'Lightless Hunger',desc:'+8% chance for an Abyss in Maps & +10% Abyss Monster XP.',    mod:{ abyssChance:8, abyssXp:0.10 } },
      { suffix:'not',type:'notable', name:'Cracks in Reality',desc:'+6% Abyss chance, +15% Abyss Pack Size & +15% Abyss Monster XP.',mod:{ abyssChance:6, abyssDensity:0.15, abyssXp:0.15 } }
    ]
  },
  {
    id:'c_ab_sp2', league:'abyss', isSpawn:true, name:'Deepening Chasm', zone:3, ...wheelAt(-64, 495), anchor:'hw_-800_-860',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Pale Eyes',      desc:'+8% chance for an Abyss in Maps & +10% Abyssal Eye drops.',    mod:{ abyssChance:8, abyssEyeBonus:0.10 } },
      { suffix:'s1', type:'minor',   name:'Subterranean Trail',desc:'+8% chance for an Abyss in Maps & +10% Abyssal Eye drops.', mod:{ abyssChance:8, abyssEyeBonus:0.10 } },
      { suffix:'s2', type:'minor',   name:'Chasm Echo',     desc:'+8% chance for an Abyss in Maps & +8% Abyss Pack Size.',       mod:{ abyssChance:8, abyssDensity:0.08 } },
      { suffix:'not',type:'notable', name:'Deepening Chasm',desc:'+6% Abyss chance, +1 extra Abyss Pit & +15% Abyssal Eyes.',     mod:{ abyssChance:6, abyssPits:1, abyssEyeBonus:0.15 } }
    ]
  },
  {
    id:'c_ab_sp3', league:'abyss', isSpawn:true, name:'Underground Sea', zone:5, ...wheelAt(-67, 1190), anchor:'hw_-800_-1240',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Sunken Path',    desc:'+8% chance for an Abyss in Maps & +10% Abyss Monster XP.',      mod:{ abyssChance:8, abyssXp:0.10 } },
      { suffix:'s1', type:'minor',   name:'Abyssal Army',   desc:'+8% chance for an Abyss in Maps & +10% Abyss Monster XP.',      mod:{ abyssChance:8, abyssXp:0.10 } },
      { suffix:'s2', type:'minor',   name:'Darkness Well',  desc:'+8% chance for an Abyss in Maps & +15% Abyss Monster XP.',      mod:{ abyssChance:8, abyssXp:0.15 } },
      { suffix:'not',type:'notable', name:'Underground Sea',desc:'+6% Abyss chance & +1 additional Abyss (if map contains Abyss).',mod:{ abyssChance:6, extraAbysses:1 } }
    ]
  },
  {
    id:'c_ab_ek1', league:'abyss', isSpawn:false, name:'Stygian Hoard', zone:1, ...wheelAt(-113, 431), anchor:'hw_-400_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Gilded Fissure', desc:'+15% Abyssal Eye drops & +10% Preserved/Ancient Bone drops.',   mod:{ abyssEyeBonus:0.15, abyssBoneBonus:0.10 } },
      { suffix:'s1', type:'minor',   name:'Ancient Ossuary',desc:'+15% Preserved/Ancient Bone drops.',                            mod:{ abyssBoneBonus:0.15 } },
      { suffix:'s2', type:'minor',   name:'Trove Tracker',  desc:'+15% Abyssal Eye drops & +10% Bone drops.',                     mod:{ abyssEyeBonus:0.15, abyssBoneBonus:0.10 } },
      { suffix:'not',type:'notable', name:'Stygian Hoard',  desc:'Abyssal Troves drop +1 extra loot roll & +25% Abyssal Eyes.',   mod:{ abyssTroveRolls:1, abyssEyeBonus:0.25 } }
    ]
  },
  {
    id:'c_ab_ek2', league:'abyss', isSpawn:false, name:'Corrupted Depths', zone:4, ...wheelAt(20, 470), anchor:'hw_200_-480',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Sunken Jewels',  desc:'+15% Energy Cores weight in Troves & +10% Abyss XP.',mod:{ abyssJewelBonus:0.15, abyssXp:0.10 } },
      { suffix:'s1', type:'minor',   name:'Hollowed Orbs',  desc:'+20% Energy Cores weight in Troves.',               mod:{ abyssJewelBonus:0.20 } },
      { suffix:'s2', type:'minor',   name:'Awakened Depths',desc:'+15% Abyss Monster XP & +15% Energy Cores weight in Troves.',       mod:{ abyssXp:0.15, abyssJewelBonus:0.15 } },
      { suffix:'s3', type:'minor',   name:'Wellborn Relics',desc:'+15% Abyss Monster XP.',                                        mod:{ abyssXp:0.15 } },
      { suffix:'not',type:'notable', name:'Corrupted Depths',desc:'Abyssal Troves guarantee a Rare+ item & boosted Energy Core odds.',  mod:{ abyssGemTrove:true, abyssJewelBonus:0.20 } }
    ]
  },
  {
    id:'c_ab_ek3', league:'abyss', isSpawn:false, name:'Abyssal Sovereign', zone:6, ...wheelAt(43, 820), anchor:'hw_600_-860',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Darkness Rising',desc:'+10% Abyss Pack Size & +10% Abyssal Eye drops.',                mod:{ abyssDensity:0.10, abyssEyeBonus:0.10 } },
      { suffix:'s1', type:'minor',   name:'Servants of Well',desc:'+10% Abyss Pack Size & +10% Abyssal Eye drops.',               mod:{ abyssDensity:0.10, abyssEyeBonus:0.10 } },
      { suffix:'s2', type:'minor',   name:'Reactive Swarm', desc:'+12% Abyss Pack Size.',                                         mod:{ abyssDensity:0.12 } },
      { suffix:'s3', type:'minor',   name:'Chasm Throne',   desc:'+10% Abyssal Eye drops.',                                       mod:{ abyssEyeBonus:0.10 } },
      { suffix:'not',type:'notable', name:'Abyssal Sovereign',desc:'Final Pit erupts Stygian Spire Boss (+100% Unique IIR & +150% XP).',mod:{ abyssSpire:true, abyssApex:true } }
    ]
  },

  // === RITUAL (3 Spawn + 3 Spec across Zones 1-6) ===
  {
    id:'c_ri_sp1', league:'ritual', isSpawn:true, name:'Blood Sacrifice', zone:1, ...wheelAt(-173, 835), anchor:'hw_-800_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Altar Scent',    desc:'+8% chance for Ritual Altars in Maps & +8% Tribute gained.',    mod:{ ritualChance:8, ritualTribute:0.08 } },
      { suffix:'s1', type:'minor',   name:'Crimson Chalice',desc:'+8% chance for Ritual Altars in Maps & +8% Ritual Pack Size.',  mod:{ ritualChance:8, ritualPack:0.08 } },
      { suffix:'s2', type:'minor',   name:'Sacred Vein',    desc:'+8% chance for Ritual Altars in Maps & +8% Tribute gained.',    mod:{ ritualChance:8, ritualTribute:0.08 } },
      { suffix:'not',type:'notable', name:'Blood Sacrifice',desc:'+6% Ritual chance, +20% Tribute & +12% Ritual monsters.',       mod:{ ritualChance:6, ritualTribute:0.20, ritualPack:0.12 } }
    ]
  },
  {
    id:'c_ri_sp2', league:'ritual', isSpawn:true, name:'Frugal Offerings', zone:4, ...wheelAt(64, 495), anchor:'hw_800_-860',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Tithe of Ash',   desc:'+8% chance for Ritual Altars in Maps & -5% Favor cost.',        mod:{ ritualChance:8, ritualDiscount:0.05 } },
      { suffix:'s1', type:'minor',   name:'Dark Haggling',  desc:'+8% chance for Ritual Altars in Maps & -5% Favor cost.',        mod:{ ritualChance:8, ritualDiscount:0.05 } },
      { suffix:'s2', type:'minor',   name:'Exacting Tribute',desc:'+8% chance for Ritual Altars in Maps & -4% Favor cost.',       mod:{ ritualChance:8, ritualDiscount:0.04 } },
      { suffix:'not',type:'notable', name:'Frugal Offerings',desc:'+6% Ritual chance & Ritual Favor Tribute costs reduced by 10%.',mod:{ ritualChance:6, ritualDiscount:0.10 } }
    ]
  },
  {
    id:'c_ri_sp3', league:'ritual', isSpawn:true, name:'Bloodied Ground', zone:5, ...wheelAt(-43, 820), anchor:'hw_-600_-860',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Swelling Vessels',desc:'+8% chance for Ritual Altars in Maps & +8% Ritual monsters.',  mod:{ ritualChance:8, ritualPack:0.08 } },
      { suffix:'s1', type:'minor',   name:'Dogmatic Fervour',desc:'+8% chance for Ritual Altars in Maps & +8% Ritual monsters.',  mod:{ ritualChance:8, ritualPack:0.08 } },
      { suffix:'s2', type:'minor',   name:'Occult Devotion',desc:'+8% chance for Ritual Altars in Maps & +10% Tribute gained.',   mod:{ ritualChance:8, ritualTribute:0.10 } },
      { suffix:'not',type:'notable', name:'Bloodied Ground',desc:'+6% Ritual chance & +1 additional Ritual Altar (if map has Ritual).',mod:{ ritualChance:6, extraRituals:1 } }
    ]
  },
  {
    id:'c_ri_ek1', league:'ritual', isSpawn:false, name:'Shifting Omens', zone:2, ...wheelAt(168, 630), anchor:'hw_800_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Exsanguination', desc:'+12% Tribute gained from Ritual monsters.',                     mod:{ ritualTribute:0.12 } },
      { suffix:'s1', type:'minor',   name:'Sanguine Pact',  desc:'+12% Tribute gained from Ritual monsters.',                     mod:{ ritualTribute:0.12 } },
      { suffix:'s2', type:'minor',   name:'Blood Pact',     desc:'+15% Tribute gained from Ritual Altars.',                       mod:{ ritualTribute:0.15 } },
      { suffix:'not',type:'notable', name:'Shifting Omens', desc:'+1 Free Ritual Favor Reroll per map & +15% Tribute gained.',    mod:{ ritualFreeRerolls:1, ritualTribute:0.15 } }
    ]
  },
  {
    id:'c_ri_ek2', league:'ritual', isSpawn:false, name:'Nameless Seer', zone:3, ...wheelAt(-74, 858), anchor:'hw_-800_-1050',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Curated Relics', desc:'+1 extra Ritual Favor offering in the Favor window.',           mod:{ ritualSlots:1 } },
      { suffix:'s1', type:'minor',   name:'Bountiful Altars',desc:'+1 extra Ritual Favor offering in the Favor window.',          mod:{ ritualSlots:1 } },
      { suffix:'s2', type:'minor',   name:'Wildwood Wisps', desc:'+12% Ritual monster pack & -5% Favor cost.',                    mod:{ ritualPack:0.12, ritualDiscount:0.05 } },
      { suffix:'s3', type:'minor',   name:'Burial Rites',   desc:'-5% Favor cost & +10% Tribute gained.',                         mod:{ ritualDiscount:0.05, ritualTribute:0.10 } },
      { suffix:'not',type:'notable', name:'Nameless Seer',  desc:'Higher chance for Divine, Energy Cores & Uniques in Ritual Favors.',mod:{ ritualHighTier:true } }
    ]
  },
  {
    id:'c_ri_ek3', league:'ritual', isSpawn:false, name:'King in the Mists', zone:6, ...wheelAt(13, 1190), anchor:'hw_200_-1240',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Crimson Tide',   desc:'+15% Tribute gained from Ritual Altars.',                       mod:{ ritualTribute:0.15 } },
      { suffix:'s1', type:'minor',   name:'Mist Offering',  desc:'+15% Tribute gained from Ritual Altars.',                       mod:{ ritualTribute:0.15 } },
      { suffix:'s2', type:'minor',   name:'Altar Champion', desc:'+15% Tribute gained & +1 Free Ritual Reroll.',                  mod:{ ritualTribute:0.15, ritualFreeRerolls:1 } },
      { suffix:'s3', type:'minor',   name:'Throne of Blood',desc:'+15% Tribute gained.',                                          mod:{ ritualTribute:0.15 } },
      { suffix:'not',type:'notable', name:'King in the Mists',desc:'Spawns Blood Champions (+25% Tribute & T0/T1 Unique Favor chance).',mod:{ ritualBoss:true, ritualApex:true, ritualTribute:0.25 } }
    ]
  },

  // === LEGION (3 Spawn + 3 Spec across Zones 1-6) ===
  {
    id:'c_lg_sp1', league:'legion', isSpawn:true, name:'Timeless Conflict', zone:2, ...wheelAt(173, 835), anchor:'hw_800_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Monolith Echo',  desc:'+8% chance for a Legion in Maps & +6% Legion army density.',    mod:{ legionChance:8, legionDensity:0.06 } },
      { suffix:'s1', type:'minor',   name:'Phalanx Ranks',  desc:'+8% chance for a Legion in Maps & +6% Legion army density.',    mod:{ legionChance:8, legionDensity:0.06 } },
      { suffix:'s2', type:'minor',   name:'Legion Vanguard',desc:'+8% chance for a Legion in Maps & +1s Stasis Breakout time.',   mod:{ legionChance:8, legionDur:1 } },
      { suffix:'not',type:'notable', name:'Timeless Conflict',desc:'+6% Legion chance, +15% Legion density & +1s Stasis duration.',mod:{ legionChance:6, legionDensity:0.15, legionDur:1 } }
    ]
  },
  {
    id:'c_lg_sp2', league:'legion', isSpawn:true, name:'Eternal Stasis', zone:3, ...wheelAt(-111, 795), anchor:'hw_-800_-480',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Fractured Amber',desc:'+8% chance for a Legion in Maps & +1s Stasis Breakout time.',   mod:{ legionChance:8, legionDur:1 } },
      { suffix:'s1', type:'minor',   name:'Prolonged Struggle',desc:'+8% chance for a Legion in Maps & +15% Stasis Breakout dmg.', mod:{ legionChance:8, legionBreakMult:0.15 } },
      { suffix:'s2', type:'minor',   name:'Timeless Shell', desc:'+8% chance for a Legion in Maps & +1s Stasis Breakout time.',   mod:{ legionChance:8, legionDur:1 } },
      { suffix:'not',type:'notable', name:'Eternal Stasis', desc:'+6% Legion chance, +4s Stasis time & +20% Stasis Breakout dmg.',mod:{ legionChance:6, legionDur:4, legionBreakMult:0.20 } }
    ]
  },
  {
    id:'c_lg_sp3', league:'legion', isSpawn:true, name:'Monumental Clash', zone:6, ...wheelAt(67, 1190), anchor:'hw_800_-1240',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Brass Tokens',   desc:'+8% chance for a Legion in Maps & +10% Timeless Splinters.',    mod:{ legionChance:8, legionSplinter:0.10 } },
      { suffix:'s1', type:'minor',   name:'Maraketh Drums', desc:'+8% chance for a Legion in Maps & +8% Legion army density.',    mod:{ legionChance:8, legionDensity:0.08 } },
      { suffix:'s2', type:'minor',   name:'Era Banner',     desc:'+8% chance for a Legion in Maps & +10% Timeless Splinters.',    mod:{ legionChance:8, legionSplinter:0.10 } },
      { suffix:'not',type:'notable', name:'Monumental Clash',desc:'+6% Legion chance & +1 additional Monolith (if map has Legion).',mod:{ legionChance:6, extraLegions:1 } }
    ]
  },
  {
    id:'c_lg_ek1', league:'legion', isSpawn:false, name:'Emblem Forging', zone:1, ...wheelAt(-134, 810), anchor:'hw_-800_-290',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Karui Shards',   desc:'+15% Timeless Splinter drops & +10% Legion IIR.',               mod:{ legionSplinter:0.15, legionIir:0.10 } },
      { suffix:'s1', type:'minor',   name:'Vaal Signets',   desc:'+10% Legion T0/T1 Unique odds & +10% Legion IIR.',              mod:{ legionTierBoost:0.10, legionIir:0.10 } },
      { suffix:'s2', type:'minor',   name:'Templar Spoils', desc:'+10% Legion T0/T1 Unique odds & +10% Timeless Splinters.',      mod:{ legionTierBoost:0.10, legionSplinter:0.10 } },
      { suffix:'not',type:'notable', name:'Emblem Forging', desc:'+25% Timeless Splinters, +10% Legion IIR & +15% T0/T1 Unique odds.',mod:{ legionSplinter:0.25, legionIir:0.10, legionTierBoost:0.15 } }
    ]
  },
  {
    id:'c_lg_ek2', league:'legion', isSpawn:false, name:'Warband & Vaults', zone:4, ...wheelAt(74, 858), anchor:'hw_800_-1050',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Extra Provisions',desc:'+1 extra Legion War Hoard & +6% Legion IIQ.',                  mod:{ legionHoards:1, legionIiq:0.06 } },
      { suffix:'s1', type:'minor',   name:'Chain of Command',desc:'+1 extra Reward Sergeant & +6% Legion IIQ.',                   mod:{ legionSergeants:1, legionIiq:0.06 } },
      { suffix:'s2', type:'minor',   name:'Maraketh Vaults',desc:'+1 extra War Hoard & +1 extra Reward Sergeant.',                mod:{ legionHoards:1, legionSergeants:1 } },
      { suffix:'s3', type:'minor',   name:'Spoils of War',  desc:'+10% Legion T0/T1 Unique odds.',                                mod:{ legionTierBoost:0.10 } },
      { suffix:'not',type:'notable', name:'Warband & Vaults',desc:'War Hoards & Sergeants grant +1 Bonus Reward & +15% T0/T1 odds.',mod:{ legionExtraReward:2, legionTierBoost:0.15 } }
    ]
  },
  {
    id:'c_lg_ek3', league:'legion', isSpawn:false, name:'Domain of Unending', zone:5, ...wheelAt(-55, 830), anchor:'hw_-800_-1240',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Conqueror Bounty',desc:'+12% Legion Monster IIQ & +10% Legion Density.',               mod:{ legionIiq:0.12, legionDensity:0.10 } },
      { suffix:'s1', type:'minor',   name:'Leader of Men',  desc:'+12% Legion Monster IIQ & +10% Legion Density.',                mod:{ legionIiq:0.12, legionDensity:0.10 } },
      { suffix:'s2', type:'minor',   name:'Stained Relics', desc:'+15% Legion T0/T1 Unique odds & +10% Legion Density.',          mod:{ legionTierBoost:0.15, legionDensity:0.10 } },
      { suffix:'s3', type:'minor',   name:'Generals of Gold',desc:'Every Legion guarantees a Timeless General Boss.',             mod:{ legionGeneral:true } },
      { suffix:'not',type:'notable', name:'Domain of Unending',desc:'+25% Legion Density, +18% Legion IIQ & General Exalt/Divine bonus.',mod:{ legionDensity:0.25, legionIiq:0.18, legionApex:true } }
    ]
  },

  // === EXPEDITION (3 Spawn + 3 Spec across Zones 1-6) ===
  {
    id:'c_ex_sp1', league:'expedition', isSpawn:true, name:'Kalguuran Survey', zone:1, ...wheelAt(-130, 505), anchor:'hw_-600_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Blackpowder Kegs',desc:'+8% chance for an Expedition in Maps & +8% Blast Radius.',     mod:{ expeditionChance:8, expeditionRadius:0.08 } },
      { suffix:'s1', type:'minor',   name:'Buried Runes',   desc:'+8% chance for an Expedition in Maps & +10% Artifacts.',        mod:{ expeditionChance:8, expeditionArtifacts:0.10 } },
      { suffix:'s2', type:'minor',   name:'Survey Flags',   desc:'+8% chance for an Expedition in Maps & +8% Blast Radius.',      mod:{ expeditionChance:8, expeditionRadius:0.08 } },
      { suffix:'not',type:'notable', name:'Kalguuran Survey',desc:'+6% Expedition chance, +15% Blast Radius & +15% Artifacts.',   mod:{ expeditionChance:6, expeditionRadius:0.15, expeditionArtifacts:0.15 } }
    ]
  },
  {
    id:'c_ex_sp2', league:'expedition', isSpawn:true, name:'Seismic Charge', zone:4, ...wheelAt(111, 795), anchor:'hw_800_-480',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Heavy Powder',   desc:'+8% chance for an Expedition in Maps & +10% Expedition Pack.',  mod:{ expeditionChance:8, expeditionPack:0.10 } },
      { suffix:'s1', type:'minor',   name:'Runic Awakening',desc:'+8% chance for an Expedition in Maps & +15% Expedition Pack.',  mod:{ expeditionChance:8, expeditionPack:0.15 } },
      { suffix:'s2', type:'minor',   name:'Skull Markers',  desc:'+8% chance for an Expedition in Maps & +1 Runic Skull Marker.', mod:{ expeditionChance:8, expeditionRunicMarkers:1 } },
      { suffix:'not',type:'notable', name:'Seismic Charge', desc:'+6% Expedition chance, +2 Runic Markers & +20% Expedition Pack.',mod:{ expeditionChance:6, expeditionRunicMarkers:2, expeditionPack:0.20 } }
    ]
  },
  {
    id:'c_ex_sp3', league:'expedition', isSpawn:true, name:'Second Dig Site', zone:6, ...wheelAt(25, 830), anchor:'hw_400_-1240',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Ancient Relics', desc:'+8% chance for an Expedition in Maps & +15% Artifacts.',        mod:{ expeditionChance:8, expeditionArtifacts:0.15 } },
      { suffix:'s1', type:'minor',   name:'Deep Trench',    desc:'+8% chance for an Expedition in Maps & +15% Expedition Pack.',  mod:{ expeditionChance:8, expeditionPack:0.15 } },
      { suffix:'s2', type:'minor',   name:'Kalguur Charts', desc:'+8% chance for an Expedition in Maps & +15% Artifacts.',        mod:{ expeditionChance:8, expeditionArtifacts:0.15 } },
      { suffix:'not',type:'notable', name:'Second Dig Site',desc:'+6% Expedition chance & +1 Extra Dig Site (if map has Expedition).',mod:{ expeditionChance:6, extraExpeditions:1 } }
    ]
  },
  {
    id:'c_ex_ek1', league:'expedition', isSpawn:false, name:'Shrewd Barter', zone:2, ...wheelAt(134, 810), anchor:'hw_800_-290',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Sunken Coinage', desc:'+15% Exotic Coinage chance & +10% Artifacts.',                 mod:{ expeditionCoinage:0.15, expeditionArtifacts:0.10 } },
      { suffix:'s1', type:'minor',   name:"Tujen's Ledger", desc:'+15% Exotic Coinage chance & +10% Expedition IIQ.',            mod:{ expeditionCoinage:0.15, expeditionIiq:0.10 } },
      { suffix:'s2', type:'minor',   name:'Relic Appraisal',desc:'+15% Exotic Coinage chance & +10% Expedition IIR.',            mod:{ expeditionCoinage:0.15, expeditionIir:0.10 } },
      { suffix:'not',type:'notable', name:'Shrewd Barter',  desc:'-15% Kalguuran Exchange Artifact costs & +2 Shop Slots.',       mod:{ expeditionDiscount:0.15, expeditionShopSlots:2 } }
    ]
  },
  {
    id:'c_ex_ek2', league:'expedition', isSpawn:false, name:'Runic Overcharge', zone:3, ...wheelAt(-97, 786), anchor:'hw_-800_-670',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Runic Pillars',  desc:'+1 extra Remnant Pillar per Expedition site.',                  mod:{ expeditionRemnants:1 } },
      { suffix:'s1', type:'minor',   name:'Marked Coffers', desc:'+1 Excavated Chest & +1 Runic Skull Marker per site.',          mod:{ expeditionChests:1, expeditionRunicMarkers:1 } },
      { suffix:'s2', type:'minor',   name:"Tujen's Hoards", desc:'+35% Chest upgrade chance & +1 Chest loot roll.',               mod:{ expeditionChestTier:0.35, expeditionChestRolls:1 } },
      { suffix:'s3', type:'minor',   name:'Nothing Ventured',desc:'+15% Expedition IIQ & +15% Expedition IIR.',                   mod:{ expeditionIiq:0.15, expeditionIir:0.15 } },
      { suffix:'not',type:'notable', name:'Runic Overcharge',desc:'Remnant rewards are 50% stronger & +1 extra Runic Skull Marker.',mod:{ expeditionRemnantEffect:0.50, expeditionRunicMarkers:1 } }
    ]
  },
  {
    id:'c_ex_ek3', league:'expedition', isSpawn:false, name:"Olroth's Heir", zone:5, ...wheelAt(-13, 1190), anchor:'hw_-200_-1240',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Vorana Vanguard',desc:'+15% Expedition Pack Size & +15% Artifacts.',                   mod:{ expeditionPack:0.15, expeditionArtifacts:0.15 } },
      { suffix:'s1', type:'minor',   name:'Uhtred Runes',   desc:'+15% Expedition IIR & +15% Artifacts.',                         mod:{ expeditionIir:0.15, expeditionArtifacts:0.15 } },
      { suffix:'s2', type:'minor',   name:"Olroth's Awakening",desc:'Final blast summons Olroth, Origin of the Fall.',           mod:{ expeditionBoss:true } },
      { suffix:'s3', type:'minor',   name:'Kalguur Hoard',  desc:'+20% Exotic Coinage chance & +15% Artifacts.',                  mod:{ expeditionCoinage:0.20, expeditionArtifacts:0.15 } },
      { suffix:'not',type:'notable', name:"Olroth's Heir",  desc:'Runic markers spawn double Rares, +35% T0/T1 odds & +30% Artifacts.',mod:{ expeditionDoubleRunic:true, expeditionTierBoost:0.35, expeditionArtifacts:0.30 } }
    ]
  },

  // === AFTERLIGHT (3 Spawn + 3 Spec across Zones 1-6) ===
  {
    id:'c_al_sp1', league:'afterlight', isSpawn:true, name:'Guiding Flame', zone:2, ...wheelAt(130, 505), anchor:'hw_600_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Vigil Lantern',  desc:'+8% chance for Afterlight in Maps & +10% Wraith Density.',      mod:{ afterlightChance:8, afterlightDensity:0.10 } },
      { suffix:'s1', type:'minor',   name:'Wraith Harvest', desc:'+8% chance for Afterlight in Maps & +10% Wraith Density.',      mod:{ afterlightChance:8, afterlightDensity:0.10 } },
      { suffix:'s2', type:'minor',   name:'Silent Escort',  desc:'+8% chance for Afterlight in Maps & +10% Afterlight IIQ.',      mod:{ afterlightChance:8, afterlightIiq:0.10 } },
      { suffix:'not',type:'notable', name:'Guiding Flame',  desc:'+6% Afterlight chance, +15% Wraith Density & +15% Afterlight IIQ.',mod:{ afterlightChance:6, afterlightDensity:0.15, afterlightIiq:0.15 } }
    ]
  },
  {
    id:'c_al_sp2', league:'afterlight', isSpawn:true, name:'Relentless Dirge', zone:3, ...wheelAt(-84, 476), anchor:'hw_-600_-480',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Lantern Oil',    desc:'+8% chance for Afterlight in Maps & +3s Vigil Timer.',          mod:{ afterlightChance:8, afterlightDur:3 } },
      { suffix:'s1', type:'minor',   name:"Mourner's Pace", desc:'+8% chance for Afterlight in Maps & +15% Coffin Speed.',        mod:{ afterlightChance:8, afterlightSpeed:0.15 } },
      { suffix:'s2', type:'minor',   name:'Vigil Cadence',  desc:'+8% chance for Afterlight in Maps & +2s Vigil Timer.',          mod:{ afterlightChance:8, afterlightDur:2 } },
      { suffix:'not',type:'notable', name:'Relentless Dirge',desc:'+6% Afterlight chance, +25% Faster Wraith Surge & +15% IIQ.',   mod:{ afterlightChance:6, afterlightSurge:0.25, afterlightIiq:0.15 } }
    ]
  },
  {
    id:'c_al_sp3', league:'afterlight', isSpawn:true, name:'Twin Processions', zone:5, ...wheelAt(-25, 830), anchor:'hw_-400_-1240',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Spectral Chime', desc:'+8% chance for Afterlight in Maps & +15% Wraith Density.',      mod:{ afterlightChance:8, afterlightDensity:0.15 } },
      { suffix:'s1', type:'minor',   name:'Spectral Bounty',desc:'+8% chance for Afterlight in Maps & +20% Afterlight IIR.',      mod:{ afterlightChance:8, afterlightIir:0.20 } },
      { suffix:'s2', type:'minor',   name:'Dusk Funeral',   desc:'+8% chance for Afterlight in Maps & +15% Afterlight IIR.',      mod:{ afterlightChance:8, afterlightIir:0.15 } },
      { suffix:'not',type:'notable', name:'Twin Processions',desc:'+6% Afterlight chance & +1 Extra Procession (if map has Afterlight).',mod:{ afterlightChance:6, extraAfterlights:1 } }
    ]
  },
  {
    id:'c_al_ek1', league:'afterlight', isSpawn:false, name:'Noble Processions', zone:1, ...wheelAt(-145, 180), anchor:'hw_-200_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Gilded Hearse',  desc:'+20% Noble Coffin chance & +15% Afterlight IIR.',               mod:{ afterlightNobleChance:0.20, afterlightIir:0.15 } },
      { suffix:'s1', type:'minor',   name:'Vigil Anomalies',desc:'+1 Vigil Anomaly Rare & +25% Vigil Purge Bonus.',               mod:{ afterlightAnomalyBonus:1, afterlightPurgeBonus:0.25 } },
      { suffix:'s2', type:'minor',   name:'Ghost Bride Veil',desc:'+20% Noble Coffin chance & +15% Afterlight IIR.',              mod:{ afterlightNobleChance:0.20, afterlightIir:0.15 } },
      { suffix:'not',type:'notable', name:'Noble Processions',desc:'+35% Noble Coffin Chance (Ghost Bride, Veteran & Gilded Hearse).',mod:{ afterlightNobleChance:0.35, afterlightIir:0.20 } }
    ]
  },
  {
    id:'c_al_ek2', league:'afterlight', isSpawn:false, name:'Reliquary of Echoes', zone:4, ...wheelAt(97, 786), anchor:'hw_800_-670',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Gilded Shroud',  desc:'+1 Afterlight Reliquary Roll & +15% Afterlight IIQ.',           mod:{ afterlightRolls:1, afterlightIiq:0.15 } },
      { suffix:'s1', type:'minor',   name:'Deep Reliquary', desc:'+1 Afterlight Reliquary Roll & +15% Afterlight IIQ.',           mod:{ afterlightRolls:1, afterlightIiq:0.15 } },
      { suffix:'s2', type:'minor',   name:'Golden Wraiths', desc:'+60% Golden Wraith Spawn Chance & +1 Golden Wraith Burst Roll.',mod:{ afterlightGoldenChance:0.60, afterlightGoldenRolls:1 } },
      { suffix:'s3', type:'minor',   name:'Sunken Casket',  desc:'+15% Afterlight IIQ & +20% Afterlight IIR.',                    mod:{ afterlightIiq:0.15, afterlightIir:0.20 } },
      { suffix:'not',type:'notable', name:'Reliquary of Echoes',desc:'+2 Afterlight Reliquary Rolls & upgrades Reliquary to high-tier gear.',mod:{ afterlightRolls:2, afterlightReliquaryUpgrade:true } }
    ]
  },
  {
    id:'c_al_ek3', league:'afterlight', isSpawn:false, name:'Call of the Old One', zone:6, ...wheelAt(55, 830), anchor:'hw_800_-1240',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Ancient Dirge',  desc:'+15% Afterlight T0/T1 Unique odds & +15% Afterlight IIR.',      mod:{ afterlightTierBoost:0.15, afterlightIir:0.15 } },
      { suffix:'s1', type:'minor',   name:'Underworld Pact',desc:'+15% Afterlight T0/T1 Unique odds & +15% Afterlight IIQ.',      mod:{ afterlightTierBoost:0.15, afterlightIiq:0.15 } },
      { suffix:'s2', type:'minor',   name:'True Vigil',     desc:'+25% True Form Boss chance & +15% Afterlight IIQ.',             mod:{ afterlightTrueForm:0.25, afterlightIiq:0.15 } },
      { suffix:'s3', type:'minor',   name:'Old One Awakening',desc:'Finales summon Old One of the Underworld (+10% True Form).',   mod:{ afterlightBoss:true, afterlightTrueForm:0.10 } },
      { suffix:'not',type:'notable', name:'Call of the Old One',desc:'Doubles Golden Wraith odds, +30% T0/T1 Odds & +25% IIQ/IIR.', mod:{ afterlightTierBoost:0.30, afterlightIiq:0.25, afterlightIir:0.25, afterlightDoubleGolden:true } }
    ]
  },

  // === SHRINES & STRONGBOXES (Gateway Clusters) ===
  {
    id:'c_shrine_1', league:'shrine', isSpawn:false, name:'Echoes of Power', zone:1, ...wheelAt(-48, 214), anchor:'hw_-200_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Sacred Resonance', desc:'+15% Shrine Duration & +10% Shrine Effect.',                 mod:{ shrineDurationPct:15, shrineEffectPct:10 } },
      { suffix:'s1', type:'minor',   name:'Enduring Blessing',desc:'+15% Shrine Duration.',                                      mod:{ shrineDurationPct:15 } },
      { suffix:'s2', type:'minor',   name:'Magnified Grace',  desc:'+10% Shrine Effect.',                                        mod:{ shrineEffectPct:10 } },
      { suffix:'not',type:'notable', name:'Echoes of Power',  desc:'Maps contain +1 Additional Shrine; claiming a Shrine has a 30% chance to grant a random second Shrine buff.', mod:{ extraShrines:1, shrineBonusChance:0.30 } }
    ]
  },
  {
    id:'c_strongbox_1', league:'strongbox', isSpawn:false, name:'Tamper-Proof', zone:1, ...wheelAt(48, 214), anchor:'hw_200_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Gilded Coffers',   desc:'+20% Strongbox Quantity & +15% chance for Strongboxes to be Rare.', mod:{ strongboxIiq:20, strongboxRareChance:15 } },
      { suffix:'s1', type:'minor',   name:'Hoarder’s Locks',  desc:'+20% Strongbox Quantity.',                                   mod:{ strongboxIiq:20 } },
      { suffix:'s2', type:'minor',   name:'Masterwork Chests',desc:'+15% chance for Strongboxes to be Rare.',                    mod:{ strongboxRareChance:15 } },
      { suffix:'not',type:'notable', name:'Tamper-Proof',     desc:'Maps contain +1 Additional Strongbox; all Strongboxes are at least Rare and have a 15% chance to be openable a second time.', mod:{ extraStrongboxes:1, strongboxRareFloor:true, strongboxReopenChance:0.15 } }
    ]
  },

  // Delirium uses the outer highway extensions.
  {
    id:'c_dl_sp1', league:'delirium', isSpawn:true, name:'Creeping Mist', zone:1,
    ...wheelAt(-144, 1190), anchor:'hw_-1260_-290',
    nodes:[
      ...['s0','s1','s2'].map(suffix => ({ suffix, type:'minor', name:'Creeping Mist • Delirium', desc:'+8% Mirror chance and +10% reward progress.', mod:{ deliriumChance:8, deliriumProgress:0.1 } })),
      { suffix:'not', type:'notable', name:'Creeping Mist', desc:'+6% Mirror chance, +25% reward progress and 5s more fog delay.', mod:{ deliriumChance:6, deliriumProgress:0.25, deliriumDelay:5 } }
    ]
  },
  {
    id:'c_dl_sp2', league:'delirium', isSpawn:true, name:'Lingering Fog', zone:3,
    ...wheelAt(-118, 1190), anchor:'hw_-1260_-670',
    nodes:[
      ...['s0','s1','s2'].map(suffix => ({ suffix, type:'minor', name:'Lingering Fog • Delirium', desc:'+8% Mirror chance and 10% slower dissipation.', mod:{ deliriumChance:8, deliriumPersist:0.1 } })),
      { suffix:'not', type:'notable', name:'Lingering Fog', desc:'+6% Mirror chance, 30% slower dissipation and 20% chance for another starting tile.', mod:{ deliriumChance:6, deliriumPersist:0.3, deliriumExtraReward:0.2 } }
    ]
  },
  {
    id:'c_dl_sp3', league:'delirium', isSpawn:true, name:'Unending Nightmare', zone:5,
    ...wheelAt(-91, 1190), anchor:'hw_-1260_-1050',
    nodes:[
      ...['s0','s1','s2'].map(suffix => ({ suffix, type:'minor', name:'Unending Nightmare • Delirium', desc:'+8% Mirror chance and +12% Splinters.', mod:{ deliriumChance:8, deliriumSplinterMult:0.12 } })),
      { suffix:'not', type:'notable', name:'Unending Nightmare', desc:'+6% Mirror chance. Fog never dissipates. +30% Splinters.', mod:{ deliriumChance:6, deliriumEndless:true, deliriumSplinterMult:0.3 } }
    ]
  },
  {
    id:'c_dl_ek1', league:'delirium', isSpawn:false, name:'Delusions of Persecution', zone:2,
    ...wheelAt(144, 1190), anchor:'hw_1260_-290',
    nodes:[
      ...['s0','s1','s2'].map(suffix => ({ suffix, type:'minor', name:'Delusions of Persecution • Delirium', desc:'+30% boss chance and +15% Splinters.', mod:{ deliriumBossChance:0.3, deliriumSplinterMult:0.15 } })),
      { suffix:'not', type:'notable', name:'Delusions of Persecution', desc:'+100% boss chance, guaranteed at 40% Delirious. Bosses drop 50% more Splinters.', mod:{ deliriumBossChance:1, deliriumGuarantee:true, deliriumBossSplinters:0.5 } }
    ]
  },
  {
    id:'c_dl_ek2', league:'delirium', isSpawn:false, name:'Compulsive Hoarder', zone:4,
    ...wheelAt(118, 1190), anchor:'hw_1260_-670',
    nodes:[
      ...['s0','s1','s2'].map(suffix => ({ suffix, type:'minor', name:'Compulsive Hoarder • Delirium', desc:'+15% Orb chance and +15% reward progress.', mod:{ deliriumOrbChance:0.15, deliriumProgress:0.15 } })),
      { suffix:'not', type:'notable', name:'Compulsive Hoarder', desc:'35% chance for a bonus reward type per tile and +50% Orb chance.', mod:{ deliriumHoarder:0.35, deliriumOrbChance:0.5 } }
    ]
  },
  {
    id:'c_dl_ek3', league:'delirium', isSpawn:false, name:'Pathological', zone:6,
    ...wheelAt(91, 1190), anchor:'hw_1260_-1050',
    nodes:[
      ...['s0','s1','s2'].map(suffix => ({ suffix, type:'minor', name:'Pathological • Delirium', desc:'10% faster difficulty scaling and +15% Delirium IIQ.', mod:{ deliriumDifficulty:0.1, deliriumIiq:0.15 } })),
      { suffix:'not', type:'notable', name:'Pathological', desc:'25% faster difficulty scaling, +35% Delirium IIQ and +20% T0/T1 odds for bosses and rewards.', mod:{ deliriumDifficulty:0.25, deliriumIiq:0.35, deliriumTierBoost:0.2 } }
    ]
  },
  // Outlaw
  {
    id:'c_ol_sp1', league:'outlaw', isSpawn:true, name:'Carjack Ambush', zone:1, ...wheelAt(-165, 427), anchor:'hw_-600_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Convoy Trackers',   desc:'+10% chance for an Outlaw Carjack in Maps & +12% TOWER Coin Drops.', mod:{ outlawChance:10, outlawCoinBonus:0.12 } },
      { suffix:'s1', type:'minor',   name:'Smuggler Stashes',  desc:'+10% chance for an Outlaw Carjack & +20% Outlaw IIQ.',             mod:{ outlawChance:10, outlawIiq:0.20 } },
      { suffix:'s2', type:'minor',   name:'Black Market Tips', desc:'+10% chance for an Outlaw Carjack & +15% TOWER Token Drops.',       mod:{ outlawChance:10, outlawTokenBonus:0.15 } },
      { suffix:'not',type:'notable', name:'Carjack Ambush',    desc:'+12% Outlaw chance, +20% TOWER Coin Drops & +1 Bonus Bounty Chest on Bounties.', mod:{ outlawChance:12, outlawCoinBonus:0.20, outlawExtraChests:1 } }
    ]
  },
  {
    id:'c_ol_sp2', league:'outlaw', isSpawn:true, name:'Heavy Escort', zone:3, ...wheelAt(-168, 1180), anchor:'hw_-800_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Warrant Alert',     desc:'+10% Outlaw Carjack chance & +20% Ambush Pack Size.',               mod:{ outlawChance:10, outlawPack:0.20 } },
      { suffix:'s1', type:'minor',   name:'Syndicate Targets', desc:'+10% Outlaw Carjack chance & +15% Experimental Mod Weight.',        mod:{ outlawChance:10, outlawExpModBoost:0.15 } },
      { suffix:'s2', type:'minor',   name:'Rigged Tires',      desc:'+10% Outlaw Carjack chance & +15% Outlaw Ambush Timer.',            mod:{ outlawChance:10, outlawTimerBonus:0.15 } },
      { suffix:'not',type:'notable', name:'Heavy Escort',      desc:'+12% Outlaw chance, +2 Guaranteed Rare Enforcers & +25% Outlaw IIQ.', mod:{ outlawChance:12, outlawExtraEnforcers:2, outlawIiq:0.25 } }
    ]
  },
  {
    id:'c_ol_sp3', league:'outlaw', isSpawn:true, name:'High-Value Convoy', zone:5, ...wheelAt(-56, 1210), anchor:'hw_-800_-1240',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Vault Manifest',    desc:'+10% Outlaw Carjack chance & +20% Vault Keycard Drop Odds.',       mod:{ outlawChance:10, outlawKeycardBoost:0.20 } },
      { suffix:'s1', type:'minor',   name:'Double Manifest',   desc:'+10% Outlaw Carjack chance & +15% Experimental Mod Weight.',        mod:{ outlawChance:10, outlawExpModBoost:0.15 } },
      { suffix:'s2', type:'minor',   name:'Gold Reserve',      desc:'+10% Outlaw Carjack chance & +20% TOWER Coin Drops.',              mod:{ outlawChance:10, outlawCoinBonus:0.20 } },
      { suffix:'not',type:'notable', name:'High-Value Convoy', desc:'+14% Outlaw chance & +25% chance for a second Carjack Convoy.',     mod:{ outlawChance:14, extraOutlawConvoyChance:0.25 } }
    ]
  },
  {
    id:'c_ol_ek1', league:'outlaw', isSpawn:false, name:'Sequence R&D', zone:2, ...wheelAt(165, 427), anchor:'hw_600_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Mod Calibration',   desc:'+20% Base & Experimental Mod Drop Weight.',                         mod:{ outlawExpModBoost:0.20 } },
      { suffix:'s1', type:'minor',   name:'Scrip Exchange',    desc:'+20% TOWER Token Drops & +15% Outlaw IIQ.',                         mod:{ outlawTokenBonus:0.20, outlawIiq:0.15 } },
      { suffix:'s2', type:'minor',   name:'Precision Schematics',desc:'+25% Experimental Mod Drop Weight.',                              mod:{ outlawExpModBoost:0.25 } },
      { suffix:'s3', type:'minor',   name:'Black Lab Access',  desc:'+20% Outlaw IIQ & +20% Outlaw IIR.',                                mod:{ outlawIiq:0.20, outlawIir:0.20 } },
      { suffix:'not',type:'notable', name:'Sequence R&D',      desc:'Enforcers have +50% Experimental Mod drop chance & +25% High-Roll odds on Sequence R&D.', mod:{ outlawExpModBoost:0.50, outlawSeqHighRoll:0.25 } }
    ]
  },
  {
    id:'c_ol_ek2', league:'outlaw', isSpawn:false, name:'Bounty Contracts', zone:4, ...wheelAt(168, 1180), anchor:'hw_800_-100',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Wanted Posters',      desc:'+2% Outlaw Bounty Chance & +15% TOWER Coin Drops.',                                    mod:{ outlawBountyChance:0.02, outlawCoinBonus:0.15 } },
      { suffix:'s1', type:'minor',   name:'Syndicate Intel',     desc:'+2% Outlaw Bounty Chance & +20% Ambush Pack Size.',                                    mod:{ outlawBountyChance:0.02, outlawPack:0.20 } },
      { suffix:'s2', type:'minor',   name:'Contraband Leads',    desc:'+2% Outlaw Bounty Chance & +15% chance for an extra Bounty Chest.',                    mod:{ outlawBountyChance:0.02, outlawExtraBountyChestChance:0.15 } },
      { suffix:'s3', type:'minor',   name:'Black Market Ledger', desc:'+2% Outlaw Bounty Chance & +15% chance for an extra Bounty Chest.',                    mod:{ outlawBountyChance:0.02, outlawExtraBountyChestChance:0.15 } },
      { suffix:'not',type:'notable', name:'High-Priority Bounty',desc:'+4% Outlaw Bounty Chance, +40% chance for an extra Bounty Chest & +25% TOWER Coin Drops.', mod:{ outlawBountyChance:0.04, outlawExtraBountyChestChance:0.40, outlawCoinBonus:0.25 } }
    ]
  },
  {
    id:'c_ol_ek3', league:'outlaw', isSpawn:false, name:'TOWER Syndicate Most Wanted', zone:6, ...wheelAt(56, 1210), anchor:'hw_800_-1240',
    nodes:[
      { suffix:'s0', type:'minor',   name:'Vault Clearance',   desc:'+30% Vault Keycard Drop Odds.',                                     mod:{ outlawKeycardBoost:0.30 } },
      { suffix:'s1', type:'minor',   name:'Apex Enforcers',    desc:'+25% Outlaw T0/T1 Unique Weight & +20% Outlaw IIQ.',                mod:{ outlawTierBoost:0.25, outlawIiq:0.20 } },
      { suffix:'s2', type:'minor',   name:'Armored Coffers',   desc:'+1 Bounty Chest on Bounties & +25% Outlaw IIR.',                    mod:{ outlawExtraChests:1, outlawIir:0.25 } },
      { suffix:'s3', type:'minor',   name:'Central Vault Loot',desc:'+30% Central Vault Chest Rolls & IIQ.',                             mod:{ outlawVaultLoot:0.30 } },
      { suffix:'not',type:'notable', name:'TOWER Most Wanted', desc:'+100% Outlaw T0/T1 Unique Odds, +40% Keycard Odds & +30% Vault Loot.', mod:{ outlawTierBoost:1.00, outlawKeycardBoost:0.40, outlawVaultLoot:0.30 } }
    ]
  }
];

export function buildAtlasTree() {
  const nodes = [];
  const nodeMap = {};
  const wheels = [];
  const wheelEdges = new Set();
  const cols = [-800, -400, 0, 400, 800];
  const rows = [-100, -480, -860, -1240];
  let travelIdx = 0;

  const addNode = (spec) => {
    const n = { links: [], ...spec };
    nodes.push(n);
    nodeMap[n.id] = n;
    return n;
  };
  const linkNodes = (idA, idB, isWheelEdge = false) => {
    const a = nodeMap[idA], b = nodeMap[idB];
    if (!a || !b || a.id === b.id) return;
    if (!a.links.includes(b.id)) a.links.push(b.id);
    if (!b.links.includes(a.id)) b.links.push(a.id);
    if (isWheelEdge) {
      wheelEdges.add(a.id + '|' + b.id);
      wheelEdges.add(b.id + '|' + a.id);
    }
  };
  const makeTravelMod = (idx) => idx % 2 === 0
    ? { name:'Item Quantity', desc:'+2% Increased Quantity of Items found in Maps.', mod:{ atlasIiq: 2 } }
    : { name:'Item Rarity',   desc:'+2% Increased Rarity of Items found in Maps.',   mod:{ atlasIir: 2 } };

  addNode({ id:'atlas_origin', x:0, y:0, type:'origin', name:'Atlas Gateway', desc:'Starting point of the Atlas Passive Tree.', color:'#facc15', mod:{} });
  const travel = (id: string, degrees: number, radius: number) =>
    addNode({ id, ...polar(degrees, radius), type:'travel', color:'#94a3b8', ...makeTravelMod(travelIdx++) });
  travel('atlas_entry', 0, 65);
  linkNodes('atlas_origin', 'atlas_entry');


  // The old coordinates are save keys. Keep the original creation order for travel bonuses.
  const routes = new Map<string, [number, number]>();
  const ring = (radius: number, stops: [number, number, number][]) => {
    for (const [x, y, angle] of stops) {
      for (const side of [-1, 1]) routes.set('hw_' + (side * x) + '_' + y, [side * angle, radius]);
    }
  };
  ring(315, [
    [0,-480,0], [200,-480,32], [400,-480,64], [400,-290,90],
    [400,-100,124]
  ]);
  ring(650, [
    [0,-860,0], [200,-860,18], [400,-860,36], [600,-860,54], [800,-860,72],
    [800,-670,90], [800,-480,108], [800,-290,129], [800,-100,155]
  ]);
  ring(1030, [
    [0,-1240,0], [200,-1240,15], [400,-1240,30], [600,-1240,45], [800,-1240,60],
    [1260,-1240,78], [1260,-1050,98], [1260,-670,118], [1260,-290,140], [1260,-100,158]
  ]);
  // Spokes between the rings.
  ring(130, [[0,-100,0], [200,-100,90]]);
  ring(220, [[0,-290,0]]);
  ring(470, [[0,-670,0], [400,-670,50], [600,-480,98], [600,-100,145]]);
  ring(835, [[0,-1050,0], [400,-1050,33], [800,-1050,66]]);

  const highway = (x: number, y: number) => {
    const id = 'hw_' + x + '_' + y;
    travel(id, ...routes.get(id)!);
    return id;
  };
  rows.forEach(y => cols.forEach(x => highway(x, y)));
  linkNodes('atlas_entry', 'hw_0_-100');
  const connect = (x: number, y: number, dx: number, dy: number) => {
    const mid = highway(x + dx, y + dy);
    linkNodes('hw_' + x + '_' + y, mid);
    linkNodes(mid, 'hw_' + (x + 2 * dx) + '_' + (y + 2 * dy));
  };
  rows.forEach(y => cols.slice(0, -1).forEach(x => connect(x, y, 200, 0)));
  cols.forEach(x => rows.slice(0, -1).forEach(y => connect(x, y, 0, -190)));
  for (const side of [-1, 1]) {
    let previous = 'hw_' + (800 * side) + '_-100';
    for (const y of [-100, -290, -670, -1050, -1240]) {
      const id = highway(1260 * side, y);
      linkNodes(previous, id);
      previous = id;
    }
    linkNodes(previous, 'hw_' + (800 * side) + '_-1240');
  }

  // 4) League clusters (4-5 nodes each, symmetric circular wheels)
  ATLAS_CLUSTERS.forEach(cl => {
    const meta = ATLAS_LEAGUE_META[cl.league];
    const anc = nodeMap[cl.anchor];
    const angToAnchor = Math.atan2(anc.y - cl.cy, anc.x - cl.cx);
    const wheelR = 52;
    const isFive = cl.nodes.length === 5;
    const specs = isFive
      ? [
          { off: 0,       rad: 52 },
          { off: -1.10,   rad: 52 },
          { off: -2.15,   rad: 52 },
          { off: 1.57,    rad: 52 },
          { off: Math.PI, rad: 52 }
        ]
      : [
          { off: 0,          rad: 52 },
          { off: -Math.PI/2, rad: 52 },
          { off: Math.PI/2,  rad: 52 },
          { off: Math.PI,    rad: 52 }
        ];

    const createdIds = cl.nodes.map((nd, idx) => {
      const sp = specs[idx];
      const ang = angToAnchor + sp.off;
      const nid = `${cl.id}_${nd.suffix}`;
      addNode({
        id: nid,
        x: Math.round(cl.cx + Math.cos(ang) * sp.rad),
        y: Math.round(cl.cy + Math.sin(ang) * sp.rad),
        type: nd.type === 'notable' ? 'notable' : 'minor',
        clusterId: cl.id,
        league: cl.league,
        isSpawn: cl.isSpawn,
        name: nd.name,
        desc: nd.desc,
        color: meta.color,
        mod: nd.mod
      });
      return nid;
    });

    linkNodes(cl.anchor, createdIds[0]);
    const arcs = isFive
      ? [[createdIds[0], createdIds[1]], [createdIds[1], createdIds[2]], [createdIds[2], createdIds[4]], [createdIds[0], createdIds[3]], [createdIds[3], createdIds[4]]]
      : [[createdIds[0], createdIds[1]], [createdIds[1], createdIds[3]], [createdIds[0], createdIds[2]], [createdIds[2], createdIds[3]]];
    arcs.forEach(([aId, bId]) => linkNodes(aId, bId, true));
    wheels.push({ id: cl.id, cx: cl.cx, cy: cl.cy, r: wheelR, league: cl.league, color: meta.color, icon: meta.icon, name: cl.name, isSpawn: cl.isSpawn, arcs });
  });

  let previous = 'c_ex_ek2_not';
  ['Ancient Mechanisms', 'Excavated Relics', 'Kalguuran Resonance'].forEach((name, i) => {
    const pct = i === 2 ? 14 : 8;
    const id = 'c_ex_ek2_medium_' + i;
    addNode({
      id, name, ...polar(-101 - i * 2.6, 878 + i * 33), clusterId:'c_ex_ek2', league:'expedition',
      type: i === 2 ? 'notable' : 'minor', color: ATLAS_LEAGUE_META.expedition.color,
      desc: 'Expedition encounters in your Maps have +' + pct + '% increased chance to drop Activation Mediums.',
      mod: { activationMediumDropMod: pct / 100 }
    });
    linkNodes(previous, id);
    previous = id;
  });

  previous = 'c_or_ek3_not';
  ['Key of Ash', 'Key of Glass', 'Every Threshold'].forEach((name, i) => {
    const id = 'c_or_ek3_keeper_' + i;
    addNode({
      id, name, ...polar(85 + i * 2.6, 902 + i * 38), clusterId:'c_or_ek3', league:'overrealm',
      type:i === 2 ? 'notable' : 'minor', color:ATLAS_LEAGUE_META.overrealm.color,
      desc:'+8% Doorkeeper chance (' + (14 + i*8) + '% total). -20% final quantity from other Overrealm sources (' +
        (80 - i*20) + '% remaining).' + (i === 2 ? ' Check before advancing at every contained door. Defeating the Doorkeeper rolls your normal chance to advance on floors 1-3.' : ''),
      mod:{ overrealmKeeperChance:8, overrealmPenalty:20, overrealmEveryDoor:i === 2 }
    });
    linkNodes(previous, id);
    previous = id;
  });

  return { nodes, nodeMap, wheels, wheelEdges };
}

export const _builtAtlas = buildAtlasTree();

export const ATLAS_NODES = _builtAtlas.nodes;

export const ATLAS_NODE_MAP = _builtAtlas.nodeMap;

export const ATLAS_WHEELS = _builtAtlas.wheels;

export const ATLAS_WHEEL_EDGES = _builtAtlas.wheelEdges;

export const ATLAS_QUESTS: AtlasQuestDef[] = [
  // White Maps (T1-T5): 10 Points
  { id:'aq_t1', section:'tiers', title:'Tier 1 Atlas',  desc:'Complete 1 Tier 1+ Map (Slay Boss)',              minTier:1,  minRarity:'normal', target:1,  pts:2, passivePts:1 },
  { id:'aq_t2', section:'tiers', title:'Tier 2 Atlas',  desc:'Complete 1 Tier 2+ Map (Slay Boss)',              minTier:2,  minRarity:'normal', target:1,  pts:2, passivePts:1 },
  { id:'aq_t3', section:'tiers', title:'Tier 3 Atlas',  desc:'Complete 2 Tier 3+ Maps',                         minTier:3,  minRarity:'normal', target:2,  pts:2, passivePts:1 },
  { id:'aq_t4', section:'tiers', title:'Tier 4 Atlas',  desc:'Complete 2 Tier 4+ Maps',                         minTier:4,  minRarity:'normal', target:2,  pts:2, passivePts:1 },
  { id:'aq_t5', section:'tiers', title:'Tier 5 Atlas',  desc:'Complete 3 Tier 5+ Magic+ Maps',                  minTier:5,  minRarity:'magic',  target:3,  pts:2, passivePts:1 },
  // Yellow Maps (T6-T9): 8 Points
  { id:'aq_t6', section:'tiers', title:'Tier 6 Atlas',  desc:'Complete 4 Tier 6+ Magic+ Maps',                  minTier:6,  minRarity:'magic',  target:4,  pts:2, passivePts:1 },
  { id:'aq_t7', section:'tiers', title:'Tier 7 Atlas',  desc:'Complete 5 Tier 7+ Magic+ Maps',                  minTier:7,  minRarity:'magic',  target:5,  pts:2, passivePts:1 },
  { id:'aq_t8', section:'tiers', title:'Tier 8 Atlas',  desc:'Complete 6 Tier 8+ Rare+ Maps',                   minTier:8,  minRarity:'rare',   target:6,  pts:2, passivePts:1 },
  { id:'aq_t9', section:'tiers', title:'Tier 9 Atlas',  desc:'Complete 8 Tier 9+ Rare+ Maps',                   minTier:9,  minRarity:'rare',   target:8,  pts:2, passivePts:1 },
  // Red Maps (T10-T16): 22 Points (10 maps per tier milestone)
  { id:'aq_t10', section:'tiers', title:'Tier 10 Atlas', desc:'Complete 10 Tier 10+ Rare+ Maps',                minTier:10, minRarity:'rare',   target:10, pts:3, passivePts:1 },
  { id:'aq_t11', section:'tiers', title:'Tier 11 Atlas', desc:'Complete 10 Tier 11+ Rare+ Maps',                minTier:11, minRarity:'rare',   target:10, pts:3, passivePts:1 },
  { id:'aq_t12', section:'tiers', title:'Tier 12 Atlas', desc:'Complete 10 Tier 12+ Rare+ Maps',                minTier:12, minRarity:'rare',   target:10, pts:3, passivePts:1 },
  { id:'aq_t13', section:'tiers', title:'Tier 13 Atlas', desc:'Complete 10 Tier 13+ Rare+ Maps',                minTier:13, minRarity:'rare',   target:10, pts:3, passivePts:1 },
  { id:'aq_t14', section:'tiers', title:'Tier 14 Atlas', desc:'Complete 10 Tier 14+ Rare+ Maps',                minTier:14, minRarity:'rare',   target:10, pts:3, passivePts:1 },
  { id:'aq_t15', section:'tiers', title:'Tier 15 Atlas', desc:'Complete 10 Tier 15+ Rare+ Maps',                minTier:15, minRarity:'rare',   target:10, pts:3, passivePts:1 },
  { id:'aq_t16', section:'tiers', title:'Tier 16 Atlas', desc:'Complete 10 Tier 16 Rare+ Maps',                 minTier:16, minRarity:'rare',   target:10, pts:4, passivePts:1 },
  // Five cumulative milestones per bracket, worth 25 points in total.
  ...[
    { id:'white', name:'White', minTier:1, minRarity:'normal' as const, corrupted:false, pts:1 },
    { id:'yellow', name:'Yellow', minTier:6, minRarity:'rare' as const, corrupted:false, pts:2 },
    { id:'red', name:'Red', minTier:11, minRarity:'rare' as const, corrupted:true, pts:2 }
  ].flatMap(b => [1, 2, 3, 4, 5].map(target => ({
    ...b, id:`aq_clear_${b.id}_${target}`, section:'clears' as const, kind:'clear' as const, target,
    title:`${b.name} Expedition ${target}`,
    desc:`Complete ${target} ${b.corrupted ? 'Corrupted Rare ' : b.minRarity === 'rare' ? 'Rare+ ' : ''}T${b.minTier}+ Map${target === 1 ? '' : 's'}`,
    ...([2,4,5].includes(target) ? { passivePts: 1 } : {})
  }))),
  // Endgame Atlas Mastery (15 Points)
  { id:'aq_corr11',  section:'endgame', title:'Vaal Cartographer I',   desc:'Complete 10 Corrupted Rare T11+ Maps',         minTier:11, minRarity:'rare', corrupted:true, target:10,  pts:2, passivePts:1 },
  { id:'aq_corr14',  section:'endgame', title:'Vaal Cartographer II',  desc:'Complete 10 Corrupted Rare T14+ Maps',         minTier:14, minRarity:'rare', corrupted:true, target:10,  pts:2, passivePts:1 },
  { id:'aq_corr16',  section:'endgame', title:'Vaal Cartographer III', desc:'Complete 10 Corrupted Rare T16 Maps',          minTier:16, minRarity:'rare', corrupted:true, target:10,  pts:2, passivePts:1 },
  { id:'aq_pin16',   section:'endgame', title:'Pinnacle Conqueror',    desc:'Complete 5 Tier 16 Maps', minTier:16, minRarity:'normal', target:5,   pts:3, passivePts:1 },
  { id:'aq_eth16',   section:'endgame', title:'Echoes Eternal',        desc:'Complete 25 Tier 16 Maps',                     minTier:16, minRarity:'normal',               target:25,  pts:2 },
  { id:'aq_eth50',   section:'endgame', title:'Echoes of Eternity',    desc:'Complete 50 Tier 16 Maps',                     minTier:16, minRarity:'normal',               target:50,  pts:2 },
  { id:'aq_atlas100',section:'endgame', title:'Atlas Sovereign',       desc:'Complete 100 Maps (Any Tier)',                 kind:'total_maps',                         target:100, pts:2, passivePts:1 }
];

export const LEAGUE_QUESTS = { breach: [], abyss: [], ritual: [], legion: [], expedition: [], afterlight: [], outlaw: [], overrealm: [] };
