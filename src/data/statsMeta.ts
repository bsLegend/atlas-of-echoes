import { localDamageTypes } from './affixes';
import { biomeTheme } from './biomes';
import { runtime } from '../state/store';



export const STAT_META = {
  maxBrands: { label:'Max Brands', short:'Max Brands', unit:'' },
  maxBrandsPerEnemy: { label:'Max Brands Per Enemy', short:'Max Brands Per Enemy', unit:'' },
  brandDmgPct: { label:'Brand Dmg', short:'Brand Dmg', unit:'%' },
  brandCritPct: { label:'Brand Crit', short:'Brand Crit', unit:'%' },
  brandCritMulti: { label:'Brand Crit Multi', short:'Brand Crit Multi', unit:'%' },
  brandDurationPct: { label:'Brand Duration', short:'Brand Duration', unit:'%' },
  brandActivationFreqPct: { label:'Brand Activation Freq', short:'Brand Activation Freq', unit:'%' },
  brandAttachmentRangePct: { label:'Brand Attachment Range', short:'Brand Attachment Range', unit:'%' },
  brandRecallCdrPct: { label:'Brand Recall Cdr', short:'Brand Recall Cdr', unit:'%' },
  maxTotems: { label:'Max Totems', short:'Max Totems', unit:'' },
  maxBallistaTotems: { label:'Max Ballista Totems', short:'Max Ballista Totems', unit:'' },
  totemDmgPct: { label:'Totem Dmg', short:'Totem Dmg', unit:'%' },
  totemLifePct: { label:'Totem Life', short:'Totem Life', unit:'%' },
  totemElemRes: { label:'Totem Elem Res', short:'Totem Elem Res', unit:'%' },
  totemPlacementSpeedPct: { label:'Totem Placement Speed', short:'Totem Placement Speed', unit:'%' },
  totemDurationPct: { label:'Totem Duration', short:'Totem Duration', unit:'%' },
  totemCastSpeedPct: { label:'Totem Cast Speed', short:'Totem Cast Speed', unit:'%' },
  totemAttackSpeedPct: { label:'Totem Attack Speed', short:'Totem Attack Speed', unit:'%' },
  dmg:       { label:'Added Physical & Spell Damage', short:'Damage',           unit:'',  role:'Prefix', base:12 },
  hp:        { label:'to Maximum Life',               short:'Max Life',         unit:'',  role:'Prefix', base:24 },
  hpPct:     { label:'Increased Maximum Life',        short:'Max Life %',       unit:'%', role:'Prefix', base:15 },
  es:        { label:'to Maximum Energy Shield',      short:'Energy Shield',    unit:'',  role:'Prefix', base:25 },
  mp:        { label:'to Maximum Mana',               short:'Max Mana',         unit:'',  role:'Prefix', base:25 },
  armor:     { label:'to Armor',                      short:'Armor',            unit:'',  role:'Prefix', base:40 },
  eva:       { label:'to Evasion Rating',             short:'Evasion',          unit:'',  role:'Prefix', base:40 },
  dmgPct:      { label:'Increased Global Damage',       short:'Global Dmg %',    unit:'%', role:'Prefix', base:18 },
  physDmgPct:  { label:'Increased Physical Damage',     short:'Phys Dmg %',      unit:'%', role:'Prefix', base:20 },
  fireDmgPct:  { label:'Increased Fire Damage',         short:'Fire Dmg %',      unit:'%', role:'Prefix', base:20 },
  coldDmgPct:  { label:'Increased Cold Damage',         short:'Cold Dmg %',      unit:'%', role:'Prefix', base:20 },
  lightDmgPct: { label:'Increased Lightning Damage',    short:'Lightning Dmg %', unit:'%', role:'Prefix', base:20 },
  chaosDmgPct:     { label:'Increased Chaos Damage',                   short:'Chaos Dmg %',  unit:'%', role:'Prefix', base:20 },
  convPhysToFire:  { label:'of Physical Damage Converted to Fire',      short:'Phys → Fire',  unit:'%', role:'Prefix', base:25 },
  convPhysToCold:  { label:'of Physical Damage Converted to Cold',      short:'Phys → Cold',  unit:'%', role:'Prefix', base:25 },
  convPhysToLight: { label:'of Physical Damage Converted to Lightning', short:'Phys → Light', unit:'%', role:'Prefix', base:25 },
  convLightToCold: { label:'of Lightning Damage Converted to Cold',     short:'Light → Cold', unit:'%', role:'Prefix', base:25 },
  convLightToFire: { label:'of Lightning Damage Converted to Fire',     short:'Light → Fire', unit:'%', role:'Prefix', base:25 },
  convColdToFire:  { label:'of Cold Damage Converted to Fire',          short:'Cold → Fire',  unit:'%', role:'Prefix', base:25 },
  convElemToChaos: { label:'of Elemental Damage Converted to Chaos',    short:'Elem → Chaos', unit:'%', role:'Prefix', base:25 },
  aoe:       { label:'Increased Area of Effect',      short:'Area of Effect',   unit:'%', role:'Prefix', base:18 },
  crit:      { label:'to Critical Strike Chance',     short:'Crit Chance',      unit:'%', role:'Suffix', base:6  },
  critMulti: { label:'to Critical Strike Multiplier', short:'Crit Multiplier',  unit:'%', role:'Suffix', base:30 },
  atkSpd:    { label:'Increased Attack & Cast Speed', short:'Atk/Cast Speed',   unit:'%', role:'Suffix', base:12 },
  speed:     { label:'Increased Movement Speed',      short:'Move Speed',       unit:'',  role:'Suffix', base:12 },
  res:       { label:'to All Elemental Resistances',  short:'All Resistances',  unit:'%', role:'Suffix', base:10 },
  cdr:       { label:'Increased Cooldown Recovery',   short:'Cooldown Rec.',    unit:'%', role:'Suffix', base:8  },
  leech:     { label:'of Damage Leeched as Life',     short:'Life Leech',       unit:'%', role:'Suffix', base:3  },
  iiq:       { label:'Increased Item Quantity',       short:'Item Quantity',    unit:'%', role:'Suffix', base:18 },
  iir:       { label:'Increased Item Rarity',         short:'Item Rarity',      unit:'%', role:'Suffix', base:25 },
  skillLvl:   { label:'to Level of all Active Skills',       short:'All Skill Levels', unit:'',   role:'Prefix', base:1  },
  skillCost:  { label:'Increased Cost of Skills',            short:'Skill Cost',       unit:'%',  invertBetter:true },
  manaCost:   { label:'Mana Cost of Skills',                 short:'Mana Cost',        unit:'',   role:'Suffix', base:5, invertBetter:true },
  lifeOnKill: { label:'Life gained on Kill',                 short:'Life on Kill',     unit:'',   role:'Suffix', base:12 },
  manaOnKill: { label:'Mana gained on Kill',                 short:'Mana on Kill',     unit:'',   role:'Suffix', base:8  },
  esOnKill:   { label:'Energy Shield gained on Kill',        short:'ES on Kill',       unit:'',   role:'Suffix', base:12 },
  hpRegen:    { label:'Life Regenerated per Second',         short:'Life Regen',       unit:'/s', role:'Suffix', base:8  },
  mpRegen:    { label:'Mana Regenerated per Second',         short:'Mana Regen',       unit:'/s', role:'Suffix', base:6  },
  shockChance: { label:'Shock Chance', short:'Shock Chance', unit:'%', role:'Passive' },
  igniteChance: { label:'Ignite Chance', short:'Ignite Chance', unit:'%', role:'Passive' },
  bleedChance: { label:'Bleed Chance', short:'Bleed Chance', unit:'%', role:'Passive' },
  poisonChance: { label:'Poison Chance', short:'Poison Chance', unit:'%', role:'Passive' },
  shockEffectMod: { label:'Shock Effect', short:'Shock Effect', unit:'%', role:'Passive' },
  sapEffectMod: { label:'Sap Effect', short:'Sap Effect', unit:'%', role:'Passive' },
  chillEffectMod: { label:'Chill Effect', short:'Chill Effect', unit:'%', role:'Passive' },
  brittleEffectMod: { label:'Brittle Effect', short:'Brittle Effect', unit:'%', role:'Passive' },
  freezeDuration: { label:'Freeze Duration', short:'Freeze Duration', unit:'%', role:'Passive' },
  ailmentDuration: { label:'Ailment Duration', short:'Ailment Duration', unit:'%', role:'Passive' },
  fasterIgnite: { label:'Faster Ignite', short:'Faster Ignite', unit:'%', role:'Passive' },
  fasterAilments: { label:'Faster Ailments', short:'Faster Ailments', unit:'%', role:'Passive' },
  nonDamagingAilmentEffect: { label:'Non Damaging Ailment Effect', short:'Non Damaging Ailment Effect', unit:'%', role:'Passive' },
  physDotMulti: { label:'Physical DoT Multiplier', short:'Physical DoT Multiplier', unit:'%', role:'Passive' },
  chaosDotMulti: { label:'Chaos DoT Multiplier', short:'Chaos DoT Multiplier', unit:'%', role:'Passive' },
  fireDotMulti: { label:'Fire DoT Multiplier', short:'Fire DoT Multiplier', unit:'%', role:'Passive' },
  dotMulti:   { label:'to Damage Over Time Multiplier',      short:'DoT Multi',        unit:'%',  role:'Prefix', base:18 },
  extraProj:  { label:'Additional Projectiles',              short:'Extra Proj',       unit:'',   role:'Suffix', base:1  },
  projChain:  { label:'Additional Projectile Chains',        short:'Proj Chain',       unit:'',   role:'Suffix', base:1  },
  projFork:   { label:'Projectile Fork',                     short:'Proj Fork',        unit:'',   role:'Suffix', base:1  },
  explodePct: { label:'Enemy Max Life Explode on Kill',      short:'Explode %',        unit:'%',  role:'Prefix', base:8  },
  resEff:         { label:'Increased Mana Reservation Efficiency', short:'Reservation Eff.',  unit:'%',  role:'Suffix', base:12 },
  physDr:         { label:'Additional Physical Damage Reduction',short:'Phys DR',           unit:'%',  role:'Suffix', base:4  },
  chargeDurPct:   { label:'Increased Charge Duration',           short:'Charge Duration',   unit:'%',  role:'Suffix', base:20 },
  endOnHit:       { label:'Endurance Charge on Hit Chance',      short:'End on Hit',        unit:'%',  role:'Suffix', base:14 },
  endOnKill:      { label:'Endurance Charge on Kill Chance',     short:'End on Kill',       unit:'%',  role:'Suffix', base:16 },
  frenzyOnKill:   { label:'Frenzy Charge on Kill Chance',        short:'Frenzy on Kill',    unit:'%',  role:'Suffix', base:16 },
  frenzyOnHit:    { label:'Frenzy Charge on Hit Chance',         short:'Frenzy on Hit',     unit:'%',  role:'Suffix', base:10 },
  frenzyOnShatter:{ label:'Frenzy Charge on Shatter Chance',     short:'Frenzy on Shatter', unit:'%',  role:'Suffix', base:30 },
  powerOnCrit:    { label:'Power Charge on Crit Chance',         short:'Power on Crit',     unit:'%',  role:'Suffix', base:18 },
  powerOnKill:    { label:'Power Charge on Kill Chance',         short:'Power on Kill',     unit:'%',  role:'Suffix', base:16 },
  maxEnd:         { label:'to Maximum Endurance Charges',        short:'Max Endurance',     unit:'',   role:'Suffix', base:1  },
  maxFrenzy:      { label:'to Maximum Frenzy Charges',           short:'Max Frenzy',        unit:'',   role:'Suffix', base:1  },
  maxPower:       { label:'to Maximum Power Charges',            short:'Max Power',         unit:'',   role:'Suffix', base:1  },
  auraEffAt4Auras:{ label:'Increased Aura Effect while affected by 4+ Auras', short:'Aura Eff (4+ Auras)', unit:'%', role:'Prefix', base:20 }
};

const gearLabels = {
  globalDefenses:'%increased Global Defences',
  physAsExtraFire:'%of Physical Damage as Extra Fire Damage', physAsExtraCold:'%of Physical Damage as Extra Cold Damage',
  physAsExtraLight:'%of Physical Damage as Extra Lightning Damage',
  maxSacredWispsBonus:'to Maximum Number of Sacred Wisps', summonedSacredWispsBonus:'to Number of Sacred Wisps Summoned',
  strPct:'%Increased Strength', dexPct:'%Increased Dexterity', intPct:'%Increased Intelligence',
  attackDamage:'%Increased Attack Damage', firePen:'%Fire Penetration',
  coldPen:'%Cold Penetration', lightPen:'%Lightning Penetration',
  str:'Strength', dex:'Dexterity', int:'Intelligence', allAttributes:'All Attributes', accuracy:'Accuracy Rating',
  fireRes:'%Fire Resistance', coldRes:'%Cold Resistance', lightRes:'%Lightning Resistance', chaosRes:'%Chaos Resistance',
  maxFireRes:'%Maximum Fire Resistance', maxColdRes:'%Maximum Cold Resistance', maxLightRes:'%Maximum Lightning Resistance',
  elemRes:'%All Elemental Resistances', maxRes:'%Maximum Elemental Resistances',
  esRecharge:'%Faster Start of Energy Shield Recharge',
  chaosAttackMinPer100Mp:'Minimum Added Attack Chaos Damage per 100 Maximum Mana',
  chaosAttackMaxPer100Mp:'Maximum Added Attack Chaos Damage per 100 Maximum Mana',
  mpPct:'%Increased Maximum Mana', armorPct:'%Increased Armor', evaPct:'%Increased Evasion', esPct:'%Increased Energy Shield',
  localArmorFlat:'to Armor', localArmorPct:'%Increased Armor',
  localEvasionFlat:'to Evasion', localEvasionPct:'%Increased Evasion',
  localEsFlat:'to Energy Shield', localEsPct:'%Increased Energy Shield', localBlockPct:'%Increased Chance to Block (Local)',
  hybridLife:'Life and twice as much Armor', hybridPhys:'%Physical Damage and Accuracy',
  burstStep:'%Cast Speed per Burst Step', burstHit:'%More Burst Hit Damage per Step',
  burstAuto:'%Cast Speed for Automatic Burst',
  moveSpeed:'%Increased Movement Speed', avoidSlow:'%Chance to Avoid Chill, Freeze and Slow',
  spellBlock:'%Chance to Block Spell Damage',
  lightSpellPer10IntMin:'Minimum Added Spell Lightning Damage per 10 Intelligence',
  lightSpellPer10IntMax:'Maximum Added Spell Lightning Damage per 10 Intelligence',
  ailmentReduction:'%Reduced Ailment Duration', block:'%Block Chance', lifeOnHit:'Life on Attack Hit',
  physLeech:'%Physical Damage Leeched as Life', physManaLeech:'%Physical Damage Leeched as Mana',
  manaLeech:'%Damage Leeched as Mana', manaRegenRate:'%Mana Regeneration Rate',
  attackSpeed:'%Increased Attack Speed', castSpeed:'%Increased Cast Speed',
  localPhys:'%Increased Physical Damage', elementalAttack:'%Elemental Damage with Attacks',
  attackCrit:'%Attack Critical Chance', spellCrit:'%Spell Critical Chance', bowCrit:'%Bow Critical Chance',
  bowMulti:'%Bow Critical Multiplier', spellDamage:'%Increased Spell Damage', bowDamage:'%Bow Damage',
  hybridSpell:'%Increased Spell Damage', elemDmgPct:'%Increased Elemental Damage',
  projectileSpeed:'%Projectile Speed', projectileDamage:'%Projectile Damage', slamDamage:'%Slam Damage',
  extraElemental:'%Damage as Extra Elemental Damage', extraChaos:'%Damage as Extra Chaos Damage',
  flaskRecovery:'%Life and Mana Flask Recovery', flaskDuration:'%Flask Effect Duration',
  flaskSaving:'%Chance to Save a Flask Charge', flaskGain:'%Increased Flask Charges Gained',
  stunChance:'%Chance to Stun', scorchChance:'%Chance to Scorch', brittleChance:'%Chance to inflict Brittle', sapChance:'%Chance to Sap',
  poisonChance:'%Chance to Poison', bleedChance:'%Chance to Bleed', pierce:'Pierce'
};
for (const k of ['spell','projectile','melee','minion','elemental','chaos'])
  gearLabels[k+'Level'] = 'Level of all '+k[0].toUpperCase()+k.slice(1)+' Skills';
for (const [k,name] of Object.entries({phys:'Physical',fire:'Fire',cold:'Cold',light:'Lightning',chaos:'Chaos'})) {
  gearLabels[k+'Flat'] = 'Added '+name+' Damage';
  gearLabels[k+'Attack'] = 'Added '+name+' Damage to Attacks';
  gearLabels[k+'Spell'] = 'Added '+name+' Damage to Spells';
  gearLabels[k+'DotMulti'] = '%to '+name+' Damage over Time Multiplier';
  gearLabels[k+'SpellPct'] = '%Increased '+name+' Spell Damage';
  gearLabels[k+'SpellLevel'] = 'to Level of all '+name+' Spell Skill Gems';
}
for (const [k,text] of Object.entries(gearLabels)) {
  const label = text.replace(/^%/,'');
  STAT_META[k] ??= {label,short:label,unit:text.startsWith('%') ? '%' : ''};
}

export const PLAYER_DMG_TYPE_META = {
  phys:  { id:'phys',  label:'Physical',  icon:'\uE101', color:'#e2e8f0', bg:'rgba(148,163,184,0.16)', border:'rgba(148,163,184,0.45)' },
  fire:  { id:'fire',  label:'Fire',      icon:'\uE107', color:'#fb923c', bg:'rgba(249,115,22,0.18)',  border:'rgba(249,115,22,0.50)'  },
  cold:  { id:'cold',  label:'Cold',      icon:'\uE10C', color:'#7dd3fc', bg:'rgba(56,189,248,0.18)',  border:'rgba(56,189,248,0.50)'  },
  light: { id:'light', label:'Lightning', icon:'\uE102', color:'#fde047', bg:'rgba(250,204,21,0.18)',  border:'rgba(250,204,21,0.50)'  },
  chaos: { id:'chaos', label:'Chaos',     icon:'\uE109', color:'#c084fc', bg:'rgba(168,85,247,0.18)',  border:'rgba(168,85,247,0.50)'  }
};

export function inferEnemyDmgType(e, kind = 'attack') {
  if (!e) return 'phys';
  const mods = e.mods || [];
  if (mods.some(m => m.id === 'flame' || m.id === 'volatile' || m.id === 'magma_barrier' || m.id === 'bombardier')) return 'fire';
  if (mods.some(m => m.id === 'frost')) return 'cold';
  if (mods.some(m => m.id === 'storm_strider' || m.id === 'mirage' || m.id === 'heralding' || m.id === 'overcharged')) return 'light';
  if (mods.some(m => m.id === 'toxic')) return 'chaos';
  if (e.isBoss) {
    const bid = biomeTheme(e.biomeId || runtime.biome?.id);
    if (bid === 'magma') return 'fire';
    if (bid === 'frost') return 'cold';
    if (bid === 'void') return 'light';
    if (bid === 'moss') return 'chaos';
    if (bid === 'runes') return kind === 'slam' ? 'chaos' : 'phys';
  }
  if (e.type === 'cultist' || e.type === 'weaver') {
    const ee = runtime.mapStats?.extraElem;
    if (ee && PLAYER_DMG_TYPE_META[ee]) return ee;
    const bid = biomeTheme(runtime.biome?.id);
    if (bid === 'magma') return 'fire';
    if (bid === 'frost') return 'cold';
    if (bid === 'void') return 'light';
    return 'chaos';
  }
  if ((e.isAbyss || e.isBreach || e.isAfterlight) && (kind === 'ranged' || e.isLeagueBoss)) return 'chaos';
  return 'phys';
}

export const ELEM_LIST = ['phys', 'fire', 'cold', 'light', 'chaos'];

export function localDamageLabel(it, stat:string, min?:unknown, max = min) {
  if (it.weaponType==='wand_1h') {
    const elem = /^(fire|cold|light)Spell(Pct)?$/.exec(stat);
    if (elem) {
      const name = ELEM_META[elem[1]].name;
      if (elem[2]) return (min==null ? '' : min+'% ')+'Increased '+name+' Damage';
      return 'Added '+(min==null ? '' : min+' to '+max+' ')+name+' Damage to Spells';
    }
    if (stat==='attackCrit') return (min==null ? '' : min+'% ')+'Increased Local Critical Chance';
  }
  const e = it.slot === 'weapon' && localDamageTypes.get(stat);
  if (!e) return '';
  const range = min == null ? '' : `${min} to ${max} `;
  return `Added ${range}${ELEM_META[e].name} Damage`;
}

export const ELEM_META = {
  phys:  { name:'Physical',  icon:'\uE101', color:'#cbd5e1' },
  fire:  { name:'Fire',      icon:'\uE107', color:'#fb923c' },
  cold:  { name:'Cold',      icon:'\uE10C', color:'#38bdf8' },
  light: { name:'Lightning', icon:'\uE102', color:'#facc15' },
  chaos: { name:'Chaos',     icon:'\uE109', color:'#c084fc' }
};
