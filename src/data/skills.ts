import { skillAtLevel } from './skillLevels';
import { CURSE_SKILLS } from './curses';
import { UNIQUE_EFFECTS } from './uniqueEffects';
import type { SkillDef } from '../types';

export { DEFAULT_SKILL_KEYS, skillKeyLabel, validSkillKey, validSkillKeys } from './controls';

// Heralds use the reservation inventory, never the active skill shop.
export const HERALD_SKILLS: Record<string, SkillDef> = {
  // Granted by Lost Unity only. It has no gem and never enters a random pool.
  herald_of_the_hive: {
    id: 'herald_of_the_hive',
    name: 'Herald of the Hive',
    icon: '\uE137',
    cls: 'witch',
    kind: 'spell',
    type: 'herald', mana:0, isInstant:true,
    elem: 'chaos',
    color: '#a78bfa',
    tags: ['Spell', 'AoE', 'Physical', 'Fire', 'Cold', 'Lightning', 'Chaos', 'Herald'],
    res: 25,
    cd: 1.0,
    castTimeSec: 0,
    isSpell: false,
    isSecondary: true,
    baseCrit: 0,
    addedDmgEff: 0, cannotReflect:true, cannotInflictAilments:true,
    itemOnly: true, grantedBy: 'Lost Unity',
    aoeRadius: 130,
    pulseInterval: 2,
    moreDmgPerHerald: 3,
    maxPressure: 50, pulseFrequencyPerPressure: 10, pressureDecay: { base:0.5, perStack:0.12 },
    desc: 'Tears reality around you every 2s, dealing damage of all types. Grants 3% more Damage per Herald affecting you. Inflicting an Ailment grants Otherworldly Pressure (max 50), each giving 10% increased pulse frequency. Pressure fades faster the more you have. Pulses cannot inflict Ailments and are not affected by spell damage.'
  },
  herald_ice: {
    id: 'herald_ice',
    name: 'Herald of Ice',
    icon: '\uE113',
    cls: 'duelist',
    kind: 'spell',
    type: 'herald', mana:0, isInstant:true,
    elem: 'cold',
    color: '#38bdf8',
    tags: ['Spell', 'AoE', 'Cold', 'Herald'],
    res: 25,
    cd: 1.0,
    castTimeSec: 0,
    isSpell: false,
    isSecondary: true,
    baseCrit: 0,
    addedDmgEff: 0.80, cannotReflect:true,
    aoeRadius: 60,
    desc: 'Grants a buff adding cold damage to spells and attacks. Shattering a frozen enemy causes an AoE cold explosion not affected by modifiers to spell damage.'
  },
  herald_thunder: {
    id: 'herald_thunder',
    name: 'Herald of Thunder',
    icon: '\uE102',
    cls: 'duelist',
    kind: 'spell',
    type: 'herald', mana:0, isInstant:true,
    elem: 'light',
    color: '#fef08a',
    tags: ['Spell', 'AoE', 'Duration', 'Lightning', 'Herald'],
    res: 25,
    cd: 1.0,
    castTimeSec: 0,
    isSpell: false,
    isSecondary: true,
    baseCrit: 0,
    cannotShock: true, addedDmgEff:0,
    baseDuration: 6.0,
    hitInterval: 0.25,
    range: 400,
    desc: 'Grants a buff adding lightning damage to spells and attacks. Killing a shocked enemy creates a 6s storm that strikes nearby enemies every 0.25s. Not affected by spell damage and cannot inflict Shock.'
  },
  herald_ash: {
    id: 'herald_ash',
    name: 'Herald of Ash',
    icon: '\uE107',
    cls: 'marauder',
    kind: 'spell',
    type: 'herald', mana:0, isInstant:true,
    elem: 'fire',
    color: '#ea580c',
    tags: ['Spell', 'AoE', 'Fire', 'Herald', 'Duration'],
    res: 25,
    cd: 1.0,
    castTimeSec: 0,
    isSpell: false,
    isSecondary: true,
    baseCrit: 0,
    baseDuration: 4.0,
    overkillBurnPct: 25,
    aoeRadius: 50,
    desc: 'Grants Physical Damage as Extra Fire Damage. Killing an enemy burns nearby foes for 4s based on overkill damage. Only affected by Damage over Time modifiers.'
  },
  herald_agony: {
    id: 'herald_agony',
    name: 'Herald of Agony',
    icon: '\uE116',
    cls: 'ranger',
    kind: 'spell',
    type: 'herald', mana:0, isInstant:true,
    elem: 'chaos',
    color: '#4ade80',
    tags: ['Spell', 'Herald', 'Minion', 'Chaos', 'Physical'],
    res: 25,
    cd: 1.0,
    castTimeSec: 0,
    isSpell: false,
    baseCrit:0, maxVirulence: 40,
    poisonChance: 20,
    morePoisonDmg: 10,
    desc: 'Grants 20% chance to Poison and 10% more Poison damage. Poisoning grants Virulence and summons an invulnerable Agony Crawler that scales with your Virulence.'
  }
};

export const AURAS: Record<string, any> = {
  determination:  { id:'determination',  name:'Determination',     icon:'\uE105', color:'#fb923c', res:50, desc:'+Armor & Physical Damage Reduction',              stats:{ armor:140, physDr:16 } },
  grace:          { id:'grace',          name:'Grace',             icon:'\uE11C', color:'#4ade80', res:50, desc:'+Evasion, Dodge & Movement Speed',               stats:{ eva:140, dodge:12, speed:18 } },
  discipline:     { id:'discipline',     name:'Discipline',        icon:'\uE10B', color:'#22d3ee', res:25, desc:'+Energy Shield & Faster ES Recharge',            stats:{ es:110, esRecharge:40 } },
  pride:          { id:'pride',          name:'Pride',            icon:'\uE104', color:'#dc2626', res:50, range:220, desc:'Nearby enemies take 15% more Physical Damage, rising to 30% over 4s. Levels raise these bonuses up to 25% and 50%.', stats:{ pride:15 } },
  hatred:         { id:'hatred',         name:'Hatred',            icon:'\uE10C', color:'#7dd3fc', res:50, desc:'+28% Cold Damage & +3% Crit Chance',             stats:{ coldDmgPct:28, crit:3 } },
  wrath:          { id:'wrath',          name:'Wrath',             icon:'\uE102', color:'#fde047', res:50, desc:'+28% Lightning Damage & +14% Cast/Atk Speed',    stats:{ lightDmgPct:28, atkSpd:14 } },
  anger:          { id:'anger',          name:'Anger',             icon:'\uE107', color:'#f97316', res:50, desc:'+14 Flat Damage & +24% Fire Damage',             stats:{ dmg:14, fireDmgPct:24 } },
  precision:      { id:'precision',      name:'Precision',         icon:'\uE119', color:'#facc15', res:15, desc:'+5% Crit Chance & +20% Crit Multiplier',         stats:{ crit:5, critMulti:20 } },
  purity:         { id:'purity',         name:'Purity of Elements',icon:'\uE100', color:'#e2e8f0', res:50, desc:'+30% All Res & Immune to Chill/Bleed',           stats:{ res:30, immuneAil:true } },
  ...HERALD_SKILLS,
  vitality:       { id:'vitality',       name:'Vitality',          icon:'\uE133', color:'#22c55e', res:15, desc:'+12 Flat Life Regen/s & +1.5% Max Life Regen/s (cap 6%)', stats:{ hpRegen:12, lifeRegenPct:1.5 } },
  malevolence:    { id:'malevolence',    name:'Malevolence',       icon:'\uE137', color:'#84cc16', res:50, desc:'+15% More DoT Damage (cap 45%) & +12% Skill Effect Duration (cap 40%)', stats:{ moreDot:15, skillDurationPct:12 } },
  zealotry:       { id:'zealotry',       name:'Zealotry',          icon:'\uE100', color:'#facc15', res:50, desc:'+15% More Spell Dmg (cap 40%), +20% Inc Spell Crit (cap 80%) & Consecrated Ground vs Rares/Bosses', stats:{ moreSpellDmg:15, spellCritPct:20, zealotryGround:true } }
};

// Level-dependent values are populated by skillAtLevel below.
const definitions = {
  kinetic_blast: { id:'kinetic_blast', name:'Kinetic Blast', icon:'\uE113', cls:'witch', kind:'attack', type:'proj', elem:'phys',
    cd:1/1.15, range:560, proj:1, speed:1630, color:'#67e8f9', tags:['Attack','Projectile','AoE'],
    arcaneMightPct:150, explosions:4, aoeRadius:70, spreadRadius:100, areaDamageMult:.6,
    desc:'Wand hits and terrain collisions create surrounding explosions that deal 40% less damage.' },
  kinetic_blast_of_clustering: { id:'kinetic_blast_of_clustering', name:'Kinetic Blast of Clustering', icon:'\uE113', cls:'witch', kind:'attack', type:'proj', elem:'phys',
    cd:1/1.15, range:560, proj:1, speed:1630, color:'#a78bfa', tags:['Attack','Projectile','AoE','Physical'],
    arcaneMightPct:150, explosions:3, aoeRadius:95, spreadRadius:140, areaDamageMult:1, cannotSplit:true,
    desc:'Fires one wand projectile. Extra projectiles add explosions around each collision. Cannot split.' },
  power_siphon_of_the_archmage: { id:'power_siphon_of_the_archmage', name:'Power Siphon of the Archmage', icon:'\uE102', cls:'duelist', kind:'attack', type:'proj', elem:'light',
    tags:['Attack','Projectile','Lightning'], cd:1/1.50, attackSpeedMult:150, range:580, proj:4, projSpeedMps:28, speed:1400, color:'#60a5fa',
    arcaneMightPct:150, cullingStrike:true, powerChargeOnHitRareUnique:20, powerChargeOnKillWindow:.5, modsProjToTargets:true, reqLvlStart:12,
    desc:'Fires once per nearby target. Adds 15-24% of maximum Mana as Lightning damage and culls at 10% life. Gain a Power Charge on death within 0.5s or on 20% of hits against rare and unique enemies.' },
  power_siphon: { id:'power_siphon', name:'Power Siphon', icon:'\uE102', cls:'witch', kind:'attack', type:'proj', elem:'phys',
    cd:1/1.50, range:560, proj:1, speed:1630, color:'#818cf8', tags:['Critical','Attack','Projectile'], arcaneMightPct:150,
    cullingStrike:true, powerChargeOnHitRareUnique:20, powerChargeOnKillWindow:.5, modsProjToTargets:true,
    desc:'Fires once per nearby target and culls at 10% life. Gain a Power Charge on death within 0.5s or on 20% of hits against rare and unique enemies.' },
  double_strike: { id:'double_strike', name:'Double Strike', icon:'\uE111', cls:'shadow', kind:'attack', type:'slam', elem:'phys', range:105, color:'#e2e8f0',
    tags:['Attack','Melee','Strike','Physical'], cd:1.25, attackSpeedMult:80, ailmentStats:{bleedChance:25},
    desc:"Performs 2 rapid strikes per attack. Each hit deals bonus flat Physical damage against Bleeding enemies (25% base Bleed chance on hit)." },
  reave: { id:'reave', name:'Reave', icon:'\uE10F', cls:'shadow', kind:'attack', type:'slam', elem:'phys', range:145, color:'#e2e8f0',
    tags:['Attack','Melee','AoE'], cd:1, attackSpeedMult:100,
    desc:"Wide forward arc strike. Each hit grants 1 Reave Stage (max 4, +50% more AoE per stage, resets after 3s without hitting)." },
  lightning_strike: { id:'lightning_strike', name:'Lightning Strike', icon:'\uE102', cls:'shadow', kind:'attack', type:'proj', elem:'light', range:580, color:'#60a5fa',
    tags:['Attack','Melee','Strike','Projectile','Lightning'], cd:1, attackSpeedMult:100, proj:3, projSpeedMps:22, speed:1100, ailmentStats:{shockChance:25}, pierces:99,
    desc:"Strikes with your weapon and fires a lightning fan (25% Shock chance). Melee and projectiles can both hit. Each extra strike fires its own fan. Projectile speed scales range. Chain and Fork supports replace innate pierce." },
  molten_strike: { id:'molten_strike', name:'Molten Strike', icon:'\uE107', cls:'marauder', kind:'attack', type:'slam', elem:'fire', range:105, color:'#fb923c',
    tags:['Attack','Melee','Strike','Projectile','AoE','Fire'], cd:1, attackSpeedMult:100, proj:4, projSpeedMps:16, speed:800, ailmentStats:{igniteChance:25},
    desc:"Heavy melee strike that ejects 4 bouncing magma balls landing around the target and exploding in small Fire AoEs (25% Ignite chance)." },
  frost_blades: { id:'frost_blades', name:'Frost Blades', icon:'\uE10C', cls:'shadow', kind:'attack', type:'proj', elem:'cold', range:600, color:'#7dd3fc',
    tags:['Attack','Melee','Strike','Projectile','Cold'], cd:1, attackSpeedMult:100, proj:4, projSpeedMps:28, speed:1400, ailmentStats:{freezeChance:25}, meleeRange:175,
    desc:"Long-range icy melee strike (+1.4m melee range). On hitting an enemy, launches 4+ high-speed ice blades from behind the target (25% Freeze/Chill chance)." },
  earthquake: { id:'earthquake', name:'Earthquake', icon:'\uE10F', cls:'marauder', kind:'attack', type:'slam', elem:'phys', range:125, color:'#e2e8f0',
    tags:['Attack','Melee','Slam','AoE','Duration'], cd:1/.75, attackSpeedMult:75,
    desc:"Slams the ground causing an initial hit and a fissure. After 1.0s, the fissure erupts in a massive Aftershock (+150% more dmg, larger radius). Max 1 active fissure." },
  tectonic_slam: { id:'tectonic_slam', name:'Tectonic Slam', icon:'\uE107', cls:'marauder', kind:'attack', type:'slam', elem:'fire', range:280, color:'#fb923c',
    tags:['Attack','Melee','Slam','AoE','Fire'], cd:1.25, attackSpeedMult:80,
    desc:"Branches into fiery fissures every third slam or by spending Endurance or Trauma, gaining 20% more area and damage." },
  blade_flurry: { id:'blade_flurry', name:'Blade Flurry', icon:'\uE11D', cls:'shadow', kind:'attack', type:'slam', elem:'phys', range:160, color:'#e2e8f0',
    tags:['Attack','Melee','AoE','Channelling'], cd:0.625, attackSpeedMult:160, stages:6,
    desc:"Channel rapidly slashing enemies ahead. Each stage grants +20% more damage (+120% at 6). Releasing at 6 stages triggers a final flurry burst hitting all targets twice." },
  barrage: { id:'barrage', name:'Barrage', icon:'\uE10E', cls:'ranger', kind:'attack', type:'proj', elem:'phys', range:650, color:'#e2e8f0',
    tags:['Attack','Bow','Projectile'], cd:1, attackSpeedMult:100, proj:4, projSpeedMps:32.6, speed:1630,
    desc:"Fires 4+ arrows in a tight rapid sequence along the aim line. All arrows can hit the same single target." },
  scourge_arrow: { id:'scourge_arrow', name:'Scourge Arrow', icon:'\uE116', cls:'ranger', kind:'attack', type:'proj', elem:'chaos', range:600, color:'#c084fc',
    tags:['Attack','Bow','Projectile','AoE','Channelling','Duration','Chaos'], cd:1/.95, attackSpeedMult:95, proj:1, projSpeedMps:16, speed:800, stages:5, ailmentStats:{poisonChance:40},
    desc:"Release a piercing arrow with 150% more damage and one spore pod per stage, up to 5 stages. Pods burst into radial Chaos thorn arrows (40% Poison chance)." },
  caustic_arrow: { id:'caustic_arrow', name:'Caustic Arrow', icon:'\uE116', cls:'ranger', kind:'attack', type:'proj', elem:'chaos', range:600, color:'#c084fc',
    tags:['Attack','Bow','Projectile','AoE','Duration','Chaos'], cd:1, attackSpeedMult:100, proj:1, projSpeedMps:30, speed:1500, ailmentStats:{},
    desc:"Fires an arrow that bursts on impact/cursor, leaving 2.5s Caustic Ground dealing heavy Chaos DoT scaling with Projectile Damage and Gem Level." },
  explosive_arrow: { id:'explosive_arrow', name:'Explosive Arrow', icon:'\uE107', cls:'ranger', kind:'attack', type:'proj', elem:'fire', range:620, color:'#fb923c',
    tags:['Attack','Bow','Projectile','AoE','Duration','Fire'], cd:1, attackSpeedMult:100, proj:1, projSpeedMps:16, speed:800,
    desc:"Arrows stick in enemies (max 20 per enemy). Each arrow explodes 1.0s after it sticks, dealing its own hit & Ignite damage." },
  elemental_hit: { id:'elemental_hit', name:'Elemental Hit', icon:'\uE116', cls:'ranger', kind:'attack', type:'proj', elem:'fire', range:600, color:'#fb923c',
    tags:['Attack','Bow','Projectile','AoE','Fire','Cold','Lightning'], cd:1, attackSpeedMult:100, proj:1, projSpeedMps:16, speed:800, ailmentStats:{igniteChance:25,freezeChance:25,shockChance:25}, damageTypes:['fire','cold','light'],
    desc:"Chooses a random element (never the same twice in a row) and deals only that element's damage. +10% more dmg per elemental ailment (Ignite/Chill/Shock) on target." },
  galvanic_arrow: { id:'galvanic_arrow', name:'Galvanic Arrow', icon:'\uE102', cls:'ranger', kind:'attack', type:'proj', elem:'light', range:580, color:'#60a5fa',
    tags:['Attack','Bow','Projectile','AoE','Lightning'], cd:1, attackSpeedMult:100, proj:1, projSpeedMps:28, speed:1400,
    desc:"Fires an arrow accompanied by a short-range lightning cone in front of the player (100% Phys→Light in cone). Projectile Speed scales cone length." },
  ice_spear: { id:'ice_spear', name:'Ice Spear', icon:'\uE113', cls:'duelist', kind:'spell', type:'proj', elem:'cold', range:600, color:'#7dd3fc',
    tags:['Spell','Projectile','Cold'], cd:0.7, isSpell:true, castTimeSec:0.7, baseCrit:7, proj:1, projSpeedMps:18, speed:900, pierces:1,
    desc:"Fires a fast icy spear. Second Form (after traveling 30% range): gains +300% inc Crit Chance, +50% Crit Multi, and pierces less." },
  incinerate: { id:'incinerate', name:'Incinerate', icon:'\uE107', cls:'duelist', kind:'spell', type:'aoe', elem:'fire', range:200, color:'#fb923c',
    tags:['Spell','AoE','Channelling','Fire'], cd:0.25, isSpell:true, castTimeSec:0.25, baseCrit:5, stages:8,
    desc:"Channel a widening cone of fire (+25% more dmg per stage). Releasing fires a massive wave dealing 500% more Hit & Ignite damage at max stages." },
  rolling_magma: { id:'rolling_magma', name:'Rolling Magma', icon:'\uE107', cls:'duelist', kind:'spell', type:'proj', elem:'fire', range:540, color:'#fb923c',
    tags:['Spell','Projectile','AoE','Chaining','Fire'], cd:0.7, isSpell:true, castTimeSec:0.7, baseCrit:6, proj:1, projSpeedMps:9.5, speed:475, ailmentStats:{igniteChance:35},
    desc:"Lobbing fireball that bounces/chains 2 times on the ground, exploding on each bounce (35% Ignite chance). Chain modifiers add extra bounces." },
  blazing_salvo: { id:'blazing_salvo', name:'Blazing Salvo', icon:'\uE107', cls:'duelist', kind:'spell', type:'proj', elem:'fire', range:540, color:'#fb923c',
    tags:['Spell','Projectile','AoE','Fire'], cd:0.75, isSpell:true, castTimeSec:0.75, baseCrit:6, proj:6, projSpeedMps:16, speed:800,
    desc:"Fires an arc of 6+ arcing fire projectiles that explode on impact at cursor. Spread tightens when targeting closer." },
  creeping_frost: { id:'creeping_frost', name:'Creeping Frost', icon:'\uE10C', cls:'duelist', kind:'spell', type:'proj', elem:'cold', range:560, color:'#7dd3fc',
    tags:['Spell','Projectile','AoE','Duration','Cold'], cd:0.7, isSpell:true, castTimeSec:0.7, baseCrit:6, proj:1, projSpeedMps:16, speed:800, ailmentStats:{},
    desc:"Explodes on impact into a 4s creeping Chilling Area that deals Cold DoT scaled by Spell Damage. Enemies inside are Chilled (-30% Action Speed)." },
  forbidden_rite: { id:'forbidden_rite', name:'Forbidden Rite', icon:'\uE111', cls:'witch', kind:'spell', type:'proj', elem:'chaos', range:550, color:'#c084fc',
    tags:['Spell','Projectile','AoE','Chaos'], cd:0.75, isSpell:true, castTimeSec:0.75, baseCrit:6, proj:1, projSpeedMps:16, speed:800, ailmentStats:{},
    desc:"Lobs chaos orbs at the cursor and nearby enemies. Adds 12% of maximum life and 5% of maximum ES as chaos. Take 40% of maximum life as chaos damage." },
  contagion: { id:'contagion', name:'Contagion', icon:'\uE116', cls:'witch', kind:'spell', isSpell:true, type:'aoe', elem:'chaos',
    tags:['Spell','AoE','Duration','Chaos'], baseCrit:0, cd:.6, castTimeSec:.6, range:105, baseDuration:5, reqLvlStart:4,
    dealsAreaDamage:false, spellDmgAppliesToDot:true, doesNotHit:true, spreadsOnDeath:true, spreadsEssenceDrain:true, ailmentStats:{}, color:'#a855f7',
    desc:'Applies Chaos damage over 5s without hitting. Spell damage applies to this debuff. On death, Contagion and Essence Drain spread to nearby enemies for their remaining durations, or at least 2s.' },
  essence_drain: { id:'essence_drain', name:'Essence Drain', icon:'\uE111', cls:'witch', kind:'spell', type:'proj', elem:'chaos', range:600, color:'#c084fc',
    tags:['Spell','Projectile','Duration','Chaos'], cd:0.7, isSpell:true, castTimeSec:0.7, baseCrit:5, proj:1, projSpeedMps:16, speed:800, ailmentStats:{},
    desc:"Fires a chaos bolt applying a 3.8s draining debuff that deals high Chaos DoT and regenerates 0.8% of debuff DPS as Life." },
  detonate_dead: { id:'detonate_dead', name:'Detonate Dead', icon:'\uE107', cls:'witch', kind:'spell', type:'aoe', elem:'fire', range:145, color:'#fb923c',
    tags:['Spell','AoE','Fire'], cd:0.6, isSpell:true, castTimeSec:0.6, baseCrit:6,
    desc:"Explodes a nearby remnant for 6% of its maximum life as extra fire damage. Falls back to a nearby enemy, capped against bosses." },
  volatile_dead: { id:'volatile_dead', name:'Volatile Dead', icon:'\uE107', cls:'duelist', kind:'spell', type:'orb', elem:'fire', range:450, color:'#fb923c',
    tags:['Spell','AoE','Orb','Fire'], cd:0.7, isSpell:true, castTimeSec:0.7, baseCrit:5, proj:3, projSpeedMps:16, speed:800, ailmentStats:{igniteChance:30},
    desc:"Spawns 3 homing fiery orbs that chase nearby enemies and explode on contact in Fire AoEs (30% Ignite chance)." },
  cold_snap: { id:'cold_snap', name:'Cold Snap', icon:'\uE10C', cls:'duelist', kind:'spell', type:'aoe', elem:'cold', range:140, color:'#7dd3fc',
    tags:['Spell','AoE','Duration','Cold'], cd:3, isSpell:true, castTimeSec:0.6, baseCrit:6, cooldownSec:3, ailmentStats:{},
    desc:"Instant cold burst at cursor leaving 4s Chilling Area (Cold DoT). 25% chance to gain Frenzy Charge on kill inside; spend Frenzy Charge to bypass cooldown." },
  vortex: { id:'vortex', name:'Vortex', icon:'\uE113', cls:'duelist', kind:'spell', type:'nova', elem:'cold', range:155, color:'#7dd3fc',
    tags:['Spell','AoE','Duration','Cold'], cd:1.8, isSpell:true, castTimeSec:0, baseCrit:6, cooldownSec:1.8, ailmentStats:{},
    desc:"Instant cast cold explosion centered on the player (or active Frostbolt). Leaves a 3s swirling Frost Vortex dealing Cold DoT scaled by Spell Damage." },
  shock_nova: { id:'shock_nova', name:'Shock Nova', icon:'\uE102', cls:'duelist', kind:'spell', type:'nova', elem:'light', range:190, color:'#60a5fa',
    tags:['Spell','AoE','Nova','Lightning'], cd:0.6, isSpell:true, castTimeSec:0.6, baseCrit:6, ailmentStats:{},
    desc:"Casts an outer Shock Ring (always Shocks, +10% Max Shock Effect) followed immediately by an expanding inner Nova (enemies can be hit by both)." },
  bladefall: { id:'bladefall', name:'Bladefall', icon:'\uE11D', cls:'shadow', kind:'spell', type:'aoe', elem:'phys', range:360, color:'#e2e8f0',
    tags:['Spell','AoE','Physical'], cd:0.7, isSpell:true, castTimeSec:0.7, baseCrit:6,
    desc:"Five falling volleys leave lingering blades that Blade Vortex can collect." },
  hexblast: { id:'hexblast', name:'Hexblast', icon:'\uE111', cls:'witch', kind:'spell', type:'aoe', elem:'chaos', range:130, color:'#c084fc',
    tags:['Spell','AoE','Chaos'], cd:0.75, isSpell:true, castTimeSec:0.75, baseCrit:5.5, ailmentStats:{},
    desc:"Detonates chaos energy against cursed/hexed enemies (+100% more dmg if enemy is Hexed, hits against lowest elemental resistance, and all dmg can Ignite/Freeze/Shock)." },
  wintertide_brand: { id:'wintertide_brand', name:'Wintertide Brand', icon:'\uE10C', cls:'duelist', kind:'spell', type:'brand', elem:'cold', range:130, color:'#7dd3fc',
    tags:['Spell','AoE','Duration','Brand','Cold'], cd:0.75, isSpell:true, castTimeSec:0.75, baseCrit:0, stages:20, areaDotPct:35, ailmentStats:{}, interval:.25, attached:6, detached:6,
    desc:"Attaches a freezing brand that ramps +20% more DoT per Stage (max 20). Nearby enemies take 35% of this damage. On expiry or enemy death, leaves a brief cold DoT pulse around the target. Keeps half its Stages when the enemy dies." },
  frostblink: { id:'frostblink', name:'Frostblink', icon:'\uE113', cls:'duelist', kind:'spell', type:'dash_frost', elem:'cold', range:280, color:'#7dd3fc',
    tags:['Spell','Movement','Travel','Blink','AoE','Cold'], cd:0, isSpell:true, castTimeSec:0.85, baseCrit:5, ailmentStats:{},
    desc:"Instantly blink toward the cursor, dealing Cold damage and chilling the ground at both ends. When triggered, cast time is added to cooldown." },
  storm_brand: { id:'storm_brand', name:'Storm Brand', icon:'ϟ', cls:'duelist', kind:'spell', isSpell:true, type:'brand', elem:'light', tags:['Spell','AoE','Chaining','Duration','Brand'], baseCrit:6, cd:0.75, range:240, aoeRadius:45, interval:0.5, detached:6, attached:5, color:'#fde047', desc:'Lightning beams burst around three enemies. 80% more hit damage against the branded enemy.' },
  armageddon_brand: { id:'armageddon_brand', name:'Armageddon Brand', icon:'\uE124', cls:'duelist', kind:'spell', isSpell:true, type:'brand', elem:'fire', tags:['Spell','AoE','Duration','Brand'], cd:0.4, range:110, interval:1.1, impactDelay:.35, groundDuration:2, groundDmgPct:25, detached:6, attached:5, color:'#f97316', desc:'Drops an igniting meteor after 0.35 seconds. The impact leaves burning ground for 2 seconds, dealing 25% of the meteor\'s hit damage per second. Burning ground does not stack.' },
  penance_brand_of_dissipation: { id:'penance_brand_of_dissipation', name:'Penance Brand of Dissipation', icon:'\uE11F', cls:'duelist', kind:'spell', isSpell:true, type:'brand', elem:'phys',
    tags:['Spell','AoE','Physical','Lightning','Duration','Brand'], baseCrit:6, cd:.75, castTimeSec:.75, range:140, interval:1, detached:6, attached:5,
    maxEnergy:20, moreDmgPerEnergy:20, radiusPerEnergy:5, color:'#fbbf24',
    desc:'Pulses repeatedly, gaining radius and Energy up to 20 without exploding. Each Energy after the first grants 20% more Hit and Ailment damage. Brand activation frequency applies at half value. Keeps half its Energy when the enemy dies. Converts half of Physical damage to Lightning.' },
  penance_brand: { id:'penance_brand', name:'Penance Brand', icon:'\uE11F', cls:'duelist', kind:'spell', isSpell:true, type:'brand', elem:'phys', tags:['Spell','AoE','Duration','Brand'], baseCrit:6, cd:0.75, range:140, interval:0.1, detached:6, attached:Infinity, color:'#fbbf24', desc:'Explodes at 20 Energy. Converts half of physical damage to lightning.' },
  arcanist_brand: { id:'arcanist_brand', name:'Arcanist Brand', icon:'✧', cls:'duelist', kind:'spell', isSpell:true, type:'brand', elem:'phys', tags:['Spell','Duration','Brand','Trigger'], cd:0.8, range:320, interval:1, detached:5, attached:3, color:'#a855f7', desc:'Triggers linked spells in sequence with reduced damage, area and range.' },
  brand_recall: { id:'brand_recall', name:'Brand Recall', icon:'◎', cls:'duelist', kind:'spell', isSpell:true, type:'brand_recall', elem:'light', tags:['Spell','Brand'], cd:4, range:180, color:'#fde047', desc:'Instantly recall brands and spend 20% of each cost to activate them.' },
  cleave:          { id:'cleave',          name:'Cleave',          icon:'\uE101', cls:'marauder',    kind:'attack', type:'slam',  elem:'phys',    cd:1.25, range:100, color:'#e2e8f0', tags:['Attack','Melee','AoE'], desc:'Sweeps both weapons in a wide arc and gains Rage on hit.' },
  ground_slam:     { id:'ground_slam',     name:'Ground Slam',     icon:'\uE10F', cls:'marauder',    kind:'attack', type:'slam',  elem:'phys',   cd:1/.9, range:185, color:'#f97316', tags:['Attack','Melee','Slam','AoE'], desc:'Earth-shattering slam. Shatters Frozen.' },
  whirlwind:       { id:'whirlwind',       name:'Cyclone',         icon:'\uE10E', cls:'marauder',    kind:'attack', type:'aoe',   elem:'phys',    cd:0, range:80, color:'#ef4444', tags:['Attack','Melee','AoE','Channelling','Movement'], desc:'Rapid spinning blades. Take 10% less damage from hits while channelling. Top CoC trigger!' },
  sunder:          { id:'sunder',          name:'Sunder',          icon:'\uE12F', cls:'marauder',    kind:'attack', type:'wave',  elem:'phys',   aoeRadius:60, cd:1/.75, range:460, color:'#fb923c', tags:['Attack','Melee','Slam','AoE'], desc:'A sequence of ground impacts travels forward.' },
  split_arrow:     { id:'split_arrow',     name:'Split Arrow',     icon:'\uE116', cls:'ranger',       kind:'attack', type:'proj',  elem:'phys',    cd:1/1.1, range:560, proj:5, speed:1630, color:'#e2e8f0', tags:['Attack','Bow','Projectile'], desc:'Fires a fan of 5–9 arrows.' },
  lightning_arrow: { id:'lightning_arrow', name:'Lightning Arrow', icon:'\uE102', cls:'ranger',       kind:'attack', type:'proj',  elem:'light',  cd:1, range:580, proj:1, speed:1630, color:'#facc15', tags:['Attack','Bow','AoE','Projectile','Chaining'], desc:'Shocks & arcs lightning on hit.' },
  frost_shot:      { id:'frost_shot',      name:'Frost Shot',      icon:'\uE10C', cls:'ranger',       kind:'attack', type:'proj',  elem:'cold',   cd:1, range:560, proj:1, speed:1630, color:'#38bdf8', tags:['Attack','Bow','Projectile','AoE'], desc:'Chills & Freezes foes in cold burst.' },
  rain_of_arrows:  { id:'rain_of_arrows',  name:'Rain of Arrows',  icon:'\uE13D', cls:'ranger',       kind:'attack', type:'nova',  elem:'phys',   cd:1, range:120, color:'#93c5fd', tags:['Attack','Bow','Projectile','AoE','Nova'], desc:'Volley of arrows at target cursor.' },
  fireball:        { id:'fireball',        name:'Fireball',        icon:'\uE107', cls:'duelist', kind:'spell',  isSpell:true, type:'proj',  elem:'fire',   baseCrit:5, cd:0.75, range:600, proj:1, speed:720, color:'#f97316', tags:['Spell','Projectile','AoE'], desc:'Explosive fireball that Ignites.' },
  flame_wall:      { id:'flame_wall',      name:'Flame Wall',      icon:'\uE140', cls:'duelist', kind:'spell',  isSpell:true, type:'wall',  elem:'fire',   cd:2.5,  range:340, color:'#fb923c', tags:['Spell','AoE','Duration'], desc:'Burns enemies and adds fire damage to passing projectiles.' },
  ice_nova:        { id:'ice_nova',        name:'Ice Nova',        icon:'\uE113', cls:'duelist', kind:'spell',  isSpell:true, type:'nova',  elem:'cold',   baseCrit:7.5, cd:0.7, range:190, color:'#7dd3fc', tags:['Spell','AoE','Nova'], desc:'Expanding frost ring. Iconic CoC spell!' },
  arc:             { id:'arc',             name:'Arc',             icon:'\uE102', cls:'duelist', kind:'spell',  isSpell:true, type:'chain', elem:'light',  baseCrit:6, cd:0.6, range:440, color:'#fde047', tags:['Spell','Arcane','Chaining'], desc:'Chaining lightning bolt. Deals 20% more damage per remaining chain. Hits on Shocked enemies Overload onto 5 other enemies.' },
  glacial_cascade: { id:'glacial_cascade', name:'Glacial Cascade', icon:'\uE10C', cls:'duelist', kind:'spell',  isSpell:true, type:'wave',  elem:'cold',   baseCrit:6, aoeRadius:55, cd:0.6, range:500, color:'#bae6fd', tags:['Spell','Physical','AoE'], desc:'Four icy bursts convert physical damage to cold. The last has triple damage and double radius.' },
  blade_vortex:    { id:'blade_vortex',    name:'Blade Vortex',    icon:'\uE11D', cls:'shadow',     kind:'spell',  isSpell:true, type:'aoe',   elem:'phys',   baseCrit:10, cd:0.5, range:110, color:'#c084fc',
    tags:['Spell','AoE','Duration','Physical'],
    bv:{ maxBlades:10, baseDuration:4, baseHitInterval:0.60, hitRatePerBlade:0.30, moreDmgPerBlade:0.30 },
    desc:'Each cast adds a spectral blade for 4s, up to 10. Each blade grants 30% increased hit rate, 30% more hit and ailment damage and 2% larger radius (up to 20%).' },
  soulrend:        { id:'soulrend',        name:'Soulrend',        icon:'\uE132', cls:'shadow',     kind:'spell',  isSpell:true, type:'proj',  elem:'chaos',  baseCrit:5, cd:0.7, range:560, proj:1, pierces:9999, speed:400, color:'#a855f7', tags:['Spell','Projectile','Duration','Arcane'], desc:'Pierces, leeches 4% as Energy Shield and inflicts a short chaos debuff.' },
  meteor:          { id:'meteor',          name:'Meteor',          icon:'\uE124', cls:'duelist', kind:'spell',  isSpell:true, type:'nova',  elem:'fire',   baseCrit:6, cd:0.75, range:130, color:'#ef4444', tags:['Spell','AoE','Nova'], desc:'Massive fiery impact at target!' },
  flicker_leap:    { id:'flicker_leap',    name:'Flicker Leap',    icon:'\uE102', cls:'shadow',     kind:'attack', type:'flicker', elem:'phys',   cd:0, range:440, color:'#c084fc', tags:['Attack','Melee','Strike','AoE','Movement','Travel'], desc:'Instantly leaps to the closest enemy for swift damage. Top CoC / Flicker skill!' },
  mana_siphon:     { id:'mana_siphon',     name:'Mana Siphon',     icon:'\uE10A', cls:'duelist', kind:'spell',  isSpell:true, type:'siphon', elem:'light', baseCrit:6,  cd:0.6, range:230, color:'#38bdf8', tags:['Spell','Arcane','AoE','Nova','Duration'], desc:'Expanding arcane ring that Shocks foes and siphons +12 + 5% Max Mana per enemy hit (+regen burst).' },
  righteous_fire:  { id:'righteous_fire',  name:'Righteous Fire',  icon:'\uE11F', cls:'marauder',    kind:'spell',  isSpell:true, type:'rf',     elem:'fire',  cd:0.3,  range:195, color:'#fb923c', tags:['Spell','AoE','Aura','Duration'], desc:'Burn for 75% of maximum Life and 70% of maximum ES per second. Deal 80% of both as Fire DPS and gain more Spell Damage.' },
  bone_shatter:    { id:'bone_shatter',    name:'Boneshatter',     icon:'\uE111', cls:'marauder',    kind:'attack', type:'trauma', elem:'phys',   cd:1/.85, range:165, color:'#f59e0b', tags:['Attack','Melee','Strike','Slam','AoE','Duration'], desc:'Gain Trauma for 6s, taking physical damage per stack. Stuns trigger a pulse.' },
  toxic_rain:      { id:'toxic_rain',      name:'Toxic Rain',      icon:'\uE109', cls:'ranger',       kind:'attack', type:'toxic',  elem:'chaos', cd:1, range:90, color:'#4ade80', tags:['Attack','Bow','Projectile','AoE','Duration'], desc:'Fires Chaos spore pods at cursor that can Poison and deal Chaos damage over time scaling with DoT Multi & Extra Proj.' },
  spark:           { id:'spark',           name:'Spark',           icon:'\uE102', cls:'duelist', kind:'spell', isSpell:true, type:'spark', elem:'light', baseCrit:6, cd:0.6, range:640, proj:4, speed:210, color:'#fde047', tags:['Spell','Projectile','Duration'], desc:'Erratic lightning sparks that bounce off dungeon walls up to 3 times.' },
  frost_orb:       { id:'frost_orb',       name:'Frost Orb',       icon:'\uE10C', cls:'duelist', kind:'spell', isSpell:true, type:'orb',   elem:'cold',  baseCrit:7.5, cd:0.8, range:520, proj:1, speed:150, color:'#7dd3fc', tags:['Spell','Projectile','Orb','AoE','Nova'], desc:'Spirals out 31 shards and releases 8 more on expiry. Shards gain damage as they travel.' },
  hammer_of_gods:  { id:'hammer_of_gods',  name:'Hammer of the Gods', icon:'\uE10F', cls:'templar',   kind:'attack', type:'god_hammer', elem:'fire', cd:1/.75, range:220, color:'#fbbf24', tags:['Attack','Melee','Slam','AoE','Duration'], desc:'Drops after 0.55s, converting 60% to fire. An aftershock follows 1s later.' },
  consecrated_nova:{ id:'consecrated_nova',name:'Consecrated Slam',icon:'\uE11F', cls:'templar',      kind:'attack', type:'consecrate', elem:'fire', cd:1, range:185, color:'#fcd34d', tags:['Attack','Melee','Slam','AoE','Duration'], desc:'Holy slam creating 4s Consecrated Ground (+6% Max Life/s regen & +20% Damage while inside).' },
  soul_vortex:     { id:'soul_vortex',     name:'Soul Scythe',     icon:'\uE109', cls:'witch',  kind:'spell', isSpell:true, type:'soul_scythe', elem:'chaos', baseCrit:6, cd:0.8, range:185, color:'#a855f7', tags:['Spell','Arcane','AoE','Duration'], desc:'Reap enemies for hit and chaos damage over time. Each of 5 Soul Charges grants 15% more damage and 20% more mana cost.' },
  skeletal_volley: { id:'skeletal_volley', name:'Bone Storm',      icon:'\uE111', cls:'witch',  kind:'spell', isSpell:true, type:'proj', elem:'phys', baseCrit:7.5, cd:0.65, range:560, proj:4, speed:900, pierces:2, color:'#e2e8f0', tags:['Spell','Projectile','Physical'], desc:'Spiral barrage of piercing bone spears that shred armored packs.' },
  ethereal_knives: { id:'ethereal_knives', name:'Ethereal Knives', icon:'\uE11D', cls:'shadow',     kind:'spell', isSpell:true, type:'ethereal_knives', elem:'phys', tags:['Spell','Projectile','Physical'], baseCrit:10, cd:0.6, range:420, proj:10, speed:680, color:'#cbd5e1', desc:'Fires 10–15 physical blades. Each enemy can be hit once per cast.' },
  winter_orb:      { id:'winter_orb',      name:'Winter Orb',      icon:'\uE10C', cls:'duelist', kind:'spell', isSpell:true, type:'winter_orb', elem:'cold', tags:['Spell','Projectile','Orb','AoE','Channelling','Duration'], baseCrit:7.5, cd:0.25, range:574.6, proj:2, speed:640, color:'#38bdf8', desc:'Channel up to 8 stages. Fires two bolts with 20% increased frequency per stage and 80% more while channelling.' },
  tornado_shot:    { id:'tornado_shot',    name:'Tornado Shot',    icon:'\uE10E', cls:'ranger',       kind:'attack', type:'tornado_shot', elem:'phys', tags:['Attack','Bow','Projectile'], cd:1.25, range:520, proj:1, speed:1086.5, color:'#e2e8f0', desc:'Piercing arrows burst into 3 secondary arrows whose reach scales with projectile speed.' },
  echo_twister:    { id:'echo_twister',    name:'Echo Twister',    icon:'\uE10E', cls:'ranger',       kind:'attack', type:'echo_twister', elem:'phys', tags:['Attack','Bow','Projectile','AoE','Duration'], cd:1.25, range:375, proj:2, speed:300, aoeRadius:50, color:'#93b4ff',
    desc:'Looses twisters that weave forward, dragging enemies along, then rewind along their path 40% larger. Each cast hits an enemy at most once every 0.25s.' },
  ball_lightning:  { id:'ball_lightning',  name:'Ball Lightning',  icon:'\uE102', cls:'duelist', kind:'spell', isSpell:true, type:'ball_lightning', elem:'light', tags:['Spell','Projectile','Orb','AoE'], baseCrit:5, aoeRadius:100, cd:0.6, range:560, proj:1, speed:240, color:'#60a5fa', desc:'Slow infinitely-piercing lightning orb that zaps all enemies within radius every 0.15s. Hits on Shocked enemies Overload onto 5 other enemies.' },
  freezing_pulse:  { id:'freezing_pulse',  name:'Freezing Pulse',  icon:'\uE10C', cls:'duelist', kind:'spell', isSpell:true, type:'freezing_pulse', elem:'cold', tags:['Spell','Projectile'], baseCrit:7.5, cd:0.65, range:480, proj:1, speed:540, color:'#7dd3fc', desc:'Wide piercing wave of freezing cold. Deals 100% damage up close, falling off to 50% at max range.' },
  frostbolt:       { id:'frostbolt',       name:'Frostbolt',       icon:'\uE113', cls:'duelist', kind:'spell', isSpell:true, type:'frostbolt', elem:'cold', tags:['Spell','Projectile','Orb'], baseCrit:7.5, cd:0.75, range:620, proj:1, speed:187.5, color:'#0ea5e9', desc:'Slow infinitely-piercing frost orb that can Chill. Casting Ice Nova near Frostbolts casts it from up to 2 orbs!' },
  flame_dash:      { id:'flame_dash',      name:'Flame Dash',      icon:'\uE107', cls:'duelist', kind:'spell', isSpell:true, type:'dash_flame', elem:'fire', baseCrit:5, cd:0.5, castTimeSec:0.05, range:275, color:'#f97316', tags:['Spell','Movement','Travel','Blink','Duration','AoE'], desc:'Teleports toward cursor, leaving a burning Flame Wall trail behind you.' },
  whirling_blades: { id:'whirling_blades', name:'Whirling Blades', icon:'\uE11D', cls:'shadow', kind:'attack', type:'dash_whirl', elem:'phys',
    tags:['Attack','Melee','Movement','Travel'], reqLvlStart:10, cd:0, castTimeSec:2.6, range:260, color:'#7fd4ff',
    desc:'Dive through enemies, dealing weapon damage along the path. Requires a Dagger, Claw, or One-Handed Sword.' },
  leap_slam:       { id:'leap_slam',       name:'Leap Slam',       icon:'\uE10F', cls:'marauder',    kind:'attack', type:'dash_leap', elem:'phys', aoeRadius:75, cd:0, range:285, color:'#ef4444', tags:['Attack','Melee','Slam','AoE','Movement','Travel'], desc:'Leaps toward cursor and slams down for Physical AoE damage.' },
  blink_arrow:     { id:'blink_arrow',     name:'Blink Arrow',     icon:'\uE116', cls:'ranger',       kind:'attack', type:'dash_blink_arrow', elem:'phys', cd:0, range:300, proj:6, speed:700, pierces:2, color:'#38bdf8', tags:['Attack','Bow','Projectile','Movement','Travel','Blink'], desc:'Blinks toward cursor and fires 6 piercing arrows in a ring on arrival.' },
  flicker:         { id:'flicker',         name:'Flicker Strike',  icon:'\uE102', cls:'shadow',     kind:'attack', type:'dash_flicker', elem:'phys', cd:0, range:330, color:'#c084fc', tags:['Attack','Melee','Strike','AoE','Movement','Travel','Blink'], desc:'Teleports to the nearest enemy and strikes in a Physical shockwave.' },
  phase_dash:      { id:'phase_dash',      name:'Phase Dash',      icon:'\uE10E', cls:'witch',  kind:'spell', isSpell:true, type:'dash_phase', elem:'phys', cd:0.5, range:280, color:'#34d399', tags:['Spell','Movement','Travel','Blink','Duration','Guard'], desc:'Phase-dash toward cursor, gaining brief Phasing and +25% Movement Speed.' },
  phase_run:       { id:'phase_run',       name:'Phase Run',       icon:'\uE10E', cls:'shadow', kind:'spell', isSpell:true, type:'phase_run', elem:'phys', cd:0.5, range:0, color:'#10b981', tags:['Spell','Movement','Duration','Guard'], desc:'Consume Frenzy Charges for longer phasing, movement speed and stealth. Using a skill grants a brief melee physical damage bonus.' }
};

export const SKILLS: Record<string, SkillDef> = {};
for (const def of Object.values(definitions)) {
  const skill:SkillDef = {...def,tags:def.tags as SkillDef['tags'],mana:0} as SkillDef;
  SKILLS[skill.id] = skillAtLevel(skill,1);
}

Object.assign(SKILLS, CURSE_SKILLS);

const BASE_SKILL_RATE = 1.25;
for (const sk of Object.values(SKILLS)) {
  sk.isAttack = sk.kind === 'attack';
  // Apply once to each gem's own base timing, before levels, supports and gear.
  // cd stores the action interval except on skills with a separate cooldown or toggle.
  if (!sk.tags.includes('Movement') && sk.type !== 'brand_recall' && sk.type !== 'rf') {
    if (sk.isAttack) {
      sk.cd /= BASE_SKILL_RATE;
      sk.attackSpeedMult = 100 / sk.cd;
    } else if (sk.kind === 'spell') {
      sk.castTimeSec = (sk.castTimeSec ?? sk.cd) / BASE_SKILL_RATE;
      if (!sk.cooldownSec) sk.cd = sk.castTimeSec;
    }
  }
  if (sk.ailmentStats || !sk.dmg || sk.type==='rf') continue;
  switch (sk.elem) {
    case 'phys': if (sk.isAttack) sk.ailmentStats = { bleedChance:25 }; break;
    case 'fire': sk.ailmentStats = { igniteChance:sk.id==='fireball' ? 25 : sk.id==='meteor' ? 50 : sk.id==='armageddon_brand' ? 40 : 35 }; break;
    case 'cold': sk.ailmentStats = { freezeChance:25 }; break;
    case 'light': sk.ailmentStats = { shockChance:sk.id==='mana_siphon' ? 100 : 25, shockEffectMod:30 }; break;
    case 'chaos': sk.ailmentStats = { poisonChance:50, poisonDuration:25 }; break;
  }
}

for (const sk of Object.values(SKILLS)) {
  if (sk.tags.includes('Hex') || sk.tags.includes('Mark') || ['brand_recall','phase_dash','phase_run','flame_dash','frostblink'].includes(sk.id)) continue;
  sk.requiredWeaponTypes = sk.arcaneMightPct ? ['wand_1h'] : sk.kind === 'spell' ? ['wand_1h','staff_2h','sceptre_1h','dagger']
    : sk.cls === 'ranger' ? ['bow']
    : sk.cls === 'shadow' ? ['dagger','claw','sword_1h']
    : ['sword_1h','axe_1h','mace_1h','sword_2h','axe_2h','mace_2h','staff_2h'];
}

export const ARC_DAMAGE_PER_CHAIN = 0.2;
/** Echo Twister tuning. Times are in seconds, distances in pixels. */
export const ECHO_TWISTER = {
  outTime:1.25, minLife:0.75,
  echoScale:1.4, growTime:0.15,
  hitInterval:0.25, checkInterval:0.05,
  weave:45, weaveStart:0.3, weaveEase:0.2, periods:[0.9,0.8,1,0.85,0.95],
  pull:14, rarePull:0.5,
  cap:40,
  /** Measured average on a stationary boss 50 to 350 px away. The damage estimate uses it. */
  hitsPerCast:4.4
};
const OVERLOAD_TARGETS:Record<string,number> = { arc:5, ball_lightning:5 };
export const overloadTargets = (skillId?:string) => OVERLOAD_TARGETS[skillId] ?? 2;
export const ESSENCE_DRAIN_RECOVERY = 0.008;
export const CONTAGION_MIN_SPREAD_SECONDS = 2;

export const COC_SPELLS = Object.values(SKILLS).filter(s => !s.tags.includes('Herald') && s.isSpell && s.tags.includes('Spell') && (!s.tags.includes('Movement') || s.id==='frostblink') && s.type !== 'rf' && !['brand_recall','arcanist_brand'].includes(s.id));
export const ARCANIST_BRAND_SPELLS = COC_SPELLS.filter(s => !s.tags.some(t => ['Brand','Aura','Herald','Travel','Blink','Channelling','Trigger'].includes(t)));

export function gearSkillLevel(sk:SkillDef, st) {
  const g = st.gear || {};
  const spell = sk.kind === 'spell';
  let level = (st.skillLvl || 0) + (spell ? (st.seqSpellLvl || 0)+(g.spellLevel || 0) : (st.seqAttackLvl || 0)+(g.attackLevel || 0));
  const types = sk.damageTypes ?? [sk.elem];
  if (spell) {
    if (types.includes('fire') || sk.tags.includes('Fire')) level += g.fireSpellLevel || 0;
    if (types.includes('cold') || sk.tags.includes('Cold')) level += g.coldSpellLevel || 0;
    if (types.includes('light') || sk.tags.includes('Lightning')) level += g.lightSpellLevel || 0;
    if (types.includes('chaos') || sk.tags.includes('Chaos')) level += g.chaosSpellLevel || 0;
    if (types.includes('phys') || sk.tags.includes('Physical')) level += g.physSpellLevel || 0;
  }
  if (types.includes('phys') || sk.tags.includes('Physical')) level += g.physicalLevel || 0;
  if (sk.tags.includes('Melee')) level += g.meleeLevel || 0;
  if (sk.tags.includes('Projectile')) level += g.projectileLevel || 0;
  if (sk.tags.includes('Minion')) level += g.minionLevel || 0;
  if (types.some(t=>['fire','cold','light'].includes(t))) level += g.elementalLevel || 0;
  if (sk.id==='power_siphon_of_the_archmage') level += g.lightLevel || 0;
  if (sk.type==='herald' && sk.elem!=='chaos') level += g[sk.elem+'Level'] || 0;
  if (types.includes('chaos')) level += g.chaosLevel || 0;
  if (sk.tags.includes('Movement') && st.uniques?.has('bronns_lithe')) level += UNIQUE_EFFECTS.bronnLevels;
  return level;
}
