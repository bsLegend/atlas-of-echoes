import { skillAtLevel } from './skillLevels';
import { CURSE_SKILLS } from './curses';
import type { SkillDef } from '../types';

export const DEFAULT_SKILL_KEYS = ['RMB', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'Space'];
const extraKeys = { Space:'SPC', BracketLeft:'[', BracketRight:']', Backslash:'\\', Semicolon:';', Quote:"'", Comma:',', Period:'.', Slash:'/', Backquote:'~' };
export function skillKeyLabel(code: string) {
  return extraKeys[code] ?? code.replace(/^(Key|Digit)/, '').replace('Numpad', 'N');
}

// W and E retain their existing movement and interaction behavior.
export function validSkillKey(code: string) {
  return /^(Key[EHJQRWYZ]|Digit[3-9]|Numpad[1-9])$/.test(code) || Object.hasOwn(extraKeys, code);
}

export function validSkillKeys(keys: unknown): keys is string[] {
  return Array.isArray(keys) && keys.length === DEFAULT_SKILL_KEYS.length && new Set(keys).size === keys.length &&
    keys.every((code, i) => typeof code === 'string' && ((!i && code === 'RMB') || validSkillKey(code)));
}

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
  herald_ice:     { id:'herald_ice',     name:'Herald of Ice',     icon:'\uE113', color:'#38bdf8', res:25, desc:'+18% Cold Dmg; Chilled enemies shatter in a Cold AoE on kill',  stats:{ coldDmgPct:18, herald:'ice' } },
  herald_thunder: { id:'herald_thunder', name:'Herald of Thunder', icon:'\uE102', color:'#fef08a', res:25, desc:'+18% Lightning Dmg; Shocked enemies call lightning bolts on kill',stats:{ lightDmgPct:18, herald:'thunder' } },
  herald_ash:     { id:'herald_ash',     name:'Herald of Ash',     icon:'\uE107', color:'#ea580c', res:25, desc:'+15% Phys as Extra Fire (cap 50%); Direct overkill burns nearby foes for 4s (does not chain)', stats:{ physAsExtraFire:15, herald:'ash' } },
  vitality:       { id:'vitality',       name:'Vitality',          icon:'\uE133', color:'#22c55e', res:15, desc:'+12 Flat Life Regen/s & +1.5% Max Life Regen/s (cap 6%)', stats:{ hpRegen:12, lifeRegenPct:1.5 } },
  malevolence:    { id:'malevolence',    name:'Malevolence',       icon:'\uE137', color:'#84cc16', res:50, desc:'+15% More DoT Damage (cap 45%) & +12% Skill Effect Duration (cap 40%)', stats:{ moreDot:15, skillDurationPct:12 } },
  zealotry:       { id:'zealotry',       name:'Zealotry',          icon:'\uE100', color:'#facc15', res:50, desc:'+15% More Spell Dmg (cap 40%), +20% Inc Spell Crit (cap 80%) & Consecrated Ground vs Rares/Bosses', stats:{ moreSpellDmg:15, spellCritPct:20, zealotryGround:true } }
};

// Level-dependent values are populated by skillAtLevel below.
const definitions = {
  storm_brand: { id:'storm_brand', name:'Storm Brand', icon:'ϟ', cls:'elementalist', kind:'spell', isSpell:true, type:'brand', elem:'light', tags:['Spell','AoE','Chaining','Duration','Brand'], baseCrit:6, cd:0.75, range:240, aoeRadius:45, interval:0.5, detached:6, attached:5, color:'#fde047', desc:'Lightning beams burst around three enemies. 80% more hit damage against the branded enemy.' },
  armageddon_brand: { id:'armageddon_brand', name:'Armageddon Brand', icon:'\uE124', cls:'elementalist', kind:'spell', isSpell:true, type:'brand', elem:'fire', tags:['Spell','AoE','Duration','Brand'], cd:0.4, range:110, interval:1.5, detached:6, attached:5, color:'#f97316', desc:'Drops an igniting meteor after 0.55 seconds.' },
  penance_brand: { id:'penance_brand', name:'Penance Brand', icon:'\uE11F', cls:'elementalist', kind:'spell', isSpell:true, type:'brand', elem:'phys', tags:['Spell','AoE','Duration','Brand'], baseCrit:6, cd:0.75, range:140, interval:0.1, detached:6, attached:Infinity, color:'#fbbf24', desc:'Explodes at 20 Energy. Converts half of physical damage to lightning.' },
  arcanist_brand: { id:'arcanist_brand', name:'Arcanist Brand', icon:'✧', cls:'elementalist', kind:'spell', isSpell:true, type:'brand', elem:'phys', tags:['Spell','Duration','Brand','Trigger'], cd:0.8, range:320, interval:1, detached:5, attached:3, color:'#a855f7', desc:'Triggers linked spells in sequence with reduced damage, area and range.' },
  brand_recall: { id:'brand_recall', name:'Brand Recall', icon:'◎', cls:'elementalist', kind:'spell', isSpell:true, type:'brand_recall', elem:'light', tags:['Spell','Brand'], cd:4, range:180, color:'#fde047', desc:'Instantly recall brands and spend 20% of each cost to activate them.' },
  cleave:          { id:'cleave',          name:'Cleave',          icon:'\uE101', cls:'berserker',    kind:'attack', type:'slam',  elem:'phys',    cd:1.25, range:100, color:'#e2e8f0', tags:['Attack','Melee','AoE'], desc:'Sweeps both weapons in a wide arc and gains Rage on hit.' },
  ground_slam:     { id:'ground_slam',     name:'Ground Slam',     icon:'\uE10F', cls:'berserker',    kind:'attack', type:'slam',  elem:'phys',   cd:1/.9, range:185, color:'#f97316', tags:['Attack','Melee','Slam','AoE'], desc:'Earth-shattering slam. Shatters Frozen.' },
  whirlwind:       { id:'whirlwind',       name:'Cyclone',         icon:'\uE10E', cls:'berserker',    kind:'attack', type:'aoe',   elem:'phys',    cd:1/3, range:80, color:'#ef4444', tags:['Attack','Melee','AoE','Channelling','Movement'], desc:'Rapid spinning blades. Top CoC trigger!' },
  sunder:          { id:'sunder',          name:'Sunder',          icon:'\uE12F', cls:'berserker',    kind:'attack', type:'wave',  elem:'phys',   aoeRadius:60, cd:1/.75, range:460, color:'#fb923c', tags:['Attack','Melee','Slam','AoE'], desc:'A sequence of ground impacts travels forward.' },
  split_arrow:     { id:'split_arrow',     name:'Split Arrow',     icon:'\uE116', cls:'ranger',       kind:'attack', type:'proj',  elem:'phys',    cd:1/1.1, range:560, proj:5, speed:1630, color:'#e2e8f0', tags:['Attack','Bow','Projectile'], desc:'Fires a fan of 5–9 arrows.' },
  lightning_arrow: { id:'lightning_arrow', name:'Lightning Arrow', icon:'\uE102', cls:'ranger',       kind:'attack', type:'proj',  elem:'light',  cd:1, range:580, proj:1, speed:1630, color:'#facc15', tags:['Attack','Bow','AoE','Projectile','Chaining'], desc:'Shocks & arcs lightning on hit.' },
  frost_shot:      { id:'frost_shot',      name:'Frost Shot',      icon:'\uE10C', cls:'ranger',       kind:'attack', type:'proj',  elem:'cold',   cd:1, range:560, proj:1, speed:1630, color:'#38bdf8', tags:['Attack','Bow','Projectile','AoE'], desc:'Chills & Freezes foes in cold burst.' },
  rain_of_arrows:  { id:'rain_of_arrows',  name:'Rain of Arrows',  icon:'\uE13D', cls:'ranger',       kind:'attack', type:'nova',  elem:'phys',   cd:1, range:120, color:'#93c5fd', tags:['Attack','Bow','Projectile','AoE','Nova'], desc:'Volley of arrows at target cursor.' },
  fireball:        { id:'fireball',        name:'Fireball',        icon:'\uE107', cls:'elementalist', kind:'spell',  isSpell:true, type:'proj',  elem:'fire',   baseCrit:5, cd:0.75, range:600, proj:1, speed:720, color:'#f97316', tags:['Spell','Projectile','AoE'], desc:'Explosive fireball that Ignites.' },
  flame_wall:      { id:'flame_wall',      name:'Flame Wall',      icon:'\uE140', cls:'elementalist', kind:'spell',  isSpell:true, type:'wall',  elem:'fire',   cd:2.5,  range:340, color:'#fb923c', tags:['Spell','AoE','Duration'], desc:'Burns enemies and adds fire damage to passing projectiles.' },
  ice_nova:        { id:'ice_nova',        name:'Ice Nova',        icon:'\uE113', cls:'elementalist', kind:'spell',  isSpell:true, type:'nova',  elem:'cold',   baseCrit:7.5, cd:0.7, range:190, color:'#7dd3fc', tags:['Spell','AoE','Nova'], desc:'Expanding frost ring. Iconic CoC spell!' },
  arc:             { id:'arc',             name:'Arc',             icon:'\uE102', cls:'elementalist', kind:'spell',  isSpell:true, type:'chain', elem:'light',  baseCrit:6, cd:0.6, range:440, color:'#fde047', tags:['Spell','Arcane','Chaining'], desc:'Chaining lightning bolt. Overloads Shocked.' },
  glacial_cascade: { id:'glacial_cascade', name:'Glacial Cascade', icon:'\uE10C', cls:'elementalist', kind:'spell',  isSpell:true, type:'wave',  elem:'cold',   baseCrit:6, aoeRadius:55, cd:0.6, range:500, color:'#bae6fd', tags:['Spell','Physical','AoE'], desc:'Four icy bursts convert physical damage to cold. The last has triple damage and double radius.' },
  blade_vortex:    { id:'blade_vortex',    name:'Blade Vortex',    icon:'\uE11D', cls:'assassin',     kind:'spell',  isSpell:true, type:'aoe',   elem:'phys',   baseCrit:10, cd:0.5, range:110, color:'#c084fc',
    tags:['Spell','AoE','Duration','Physical'],
    bv:{ maxBlades:10, baseDuration:4, baseHitInterval:0.60, hitRatePerBlade:0.30, moreDmgPerBlade:0.30 },
    desc:'Each cast adds a spectral blade for 4s, up to 10. Each blade grants 30% increased hit rate and 30% more hit and ailment damage.' },
  soulrend:        { id:'soulrend',        name:'Soulrend',        icon:'\uE132', cls:'assassin',     kind:'spell',  isSpell:true, type:'proj',  elem:'chaos',  baseCrit:5, cd:0.7, range:560, proj:1, pierces:9999, speed:400, color:'#a855f7', tags:['Spell','Projectile','Duration','Arcane'], desc:'Pierces, leeches 4% as Energy Shield and inflicts a short chaos debuff.' },
  meteor:          { id:'meteor',          name:'Meteor',          icon:'\uE124', cls:'elementalist', kind:'spell',  isSpell:true, type:'nova',  elem:'fire',   baseCrit:6, cd:0.75, range:130, color:'#ef4444', tags:['Spell','AoE','Nova'], desc:'Massive fiery impact at target!' },
  flicker_leap:    { id:'flicker_leap',    name:'Flicker Leap',    icon:'\uE102', cls:'assassin',     kind:'attack', type:'flicker', elem:'phys',   cd:1/1.2, range:440, color:'#c084fc', tags:['Attack','Melee','Strike','AoE','Movement','Travel'], desc:'Instantly leaps to the closest enemy for swift damage. Top CoC / Flicker skill!' },
  mana_siphon:     { id:'mana_siphon',     name:'Mana Siphon',     icon:'\uE10A', cls:'elementalist', kind:'spell',  isSpell:true, type:'siphon', elem:'light', baseCrit:6,  cd:0.6, range:230, color:'#38bdf8', tags:['Spell','Arcane','AoE','Nova','Duration'], desc:'Expanding arcane ring that Shocks foes and siphons +12 + 5% Max Mana per enemy hit (+regen burst).' },
  righteous_fire:  { id:'righteous_fire',  name:'Righteous Fire',  icon:'\uE11F', cls:'berserker',    kind:'spell',  isSpell:true, type:'rf',     elem:'fire',  cd:0.3,  range:195, color:'#fb923c', tags:['Spell','AoE','Aura','Duration'], desc:'Burn for 90% of maximum Life and 70% of maximum ES per second. Deal 70% of both as Fire DPS and gain more Spell Damage.' },
  bone_shatter:    { id:'bone_shatter',    name:'Boneshatter',     icon:'\uE111', cls:'berserker',    kind:'attack', type:'trauma', elem:'phys',   cd:1/.85, range:165, color:'#f59e0b', tags:['Attack','Melee','Strike','Slam','AoE','Duration'], desc:'Gain Trauma for 6s, taking physical damage per stack. Stuns trigger a pulse.' },
  toxic_rain:      { id:'toxic_rain',      name:'Toxic Rain',      icon:'\uE109', cls:'ranger',       kind:'attack', type:'toxic',  elem:'chaos', cd:1, range:90, color:'#4ade80', tags:['Attack','Bow','Projectile','AoE','Duration'], desc:'Fires Chaos spore pods at cursor that can Poison and deal Chaos damage over time scaling with DoT Multi & Extra Proj.' },
  spark:           { id:'spark',           name:'Spark',           icon:'\uE102', cls:'elementalist', kind:'spell', isSpell:true, type:'spark', elem:'light', baseCrit:6, cd:0.6, range:640, proj:4, speed:210, color:'#fde047', tags:['Spell','Projectile','Duration'], desc:'Erratic lightning sparks that bounce off dungeon walls up to 3 times.' },
  frost_orb:       { id:'frost_orb',       name:'Frost Orb',       icon:'\uE10C', cls:'elementalist', kind:'spell', isSpell:true, type:'orb',   elem:'cold',  baseCrit:7.5, cd:0.8, range:520, proj:1, speed:150, color:'#7dd3fc', tags:['Spell','Projectile','Orb','AoE','Nova'], desc:'Spirals out 31 shards and releases 8 more on expiry. Shards gain damage as they travel.' },
  hammer_of_gods:  { id:'hammer_of_gods',  name:'Hammer of the Gods', icon:'\uE10F', cls:'druid',   kind:'attack', type:'god_hammer', elem:'fire', cd:1/.75, range:220, color:'#fbbf24', tags:['Attack','Melee','Slam','AoE','Duration'], desc:'Drops after 0.55s, converting 60% to fire. An aftershock follows 1s later.' },
  consecrated_nova:{ id:'consecrated_nova',name:'Consecrated Slam',icon:'\uE11F', cls:'druid',      kind:'attack', type:'consecrate', elem:'fire', cd:1, range:185, color:'#fcd34d', tags:['Attack','Melee','Slam','AoE','Duration'], desc:'Holy slam creating 4s Consecrated Ground (+6% Max Life/s regen & +20% Damage while inside).' },
  soul_vortex:     { id:'soul_vortex',     name:'Soul Scythe',     icon:'\uE109', cls:'witch',  kind:'spell', isSpell:true, type:'soul_scythe', elem:'chaos', baseCrit:6, cd:0.8, range:185, color:'#a855f7', tags:['Spell','Arcane','AoE','Duration'], desc:'Reap enemies for hit and chaos damage over time. Each of 5 Soul Charges grants 15% more damage and 20% more mana cost.' },
  skeletal_volley: { id:'skeletal_volley', name:'Bone Storm',      icon:'\uE111', cls:'witch',  kind:'spell', isSpell:true, type:'proj', elem:'phys', baseCrit:7.5, cd:0.65, range:560, proj:4, speed:900, pierces:2, color:'#e2e8f0', tags:['Spell','Projectile','Physical'], desc:'Spiral barrage of piercing bone spears that shred armored packs.' },
  ethereal_knives: { id:'ethereal_knives', name:'Ethereal Knives', icon:'\uE11D', cls:'assassin',     kind:'spell', isSpell:true, type:'ethereal_knives', elem:'phys', tags:['Spell','Projectile'], baseCrit:10, cd:0.6, range:420, proj:10, speed:680, color:'#cbd5e1', desc:'Fires 10–15 physical blades. Each enemy can be hit once per cast.' },
  winter_orb:      { id:'winter_orb',      name:'Winter Orb',      icon:'\uE10C', cls:'elementalist', kind:'spell', isSpell:true, type:'winter_orb', elem:'cold', tags:['Spell','Projectile','Orb','AoE','Channelling','Duration'], baseCrit:7.5, cd:0.25, range:520, proj:2, speed:640, color:'#38bdf8', desc:'Channel up to 8 stages. Fires two bolts with 20% increased frequency per stage and 80% more while channelling.' },
  tornado_shot:    { id:'tornado_shot',    name:'Tornado Shot',    icon:'\uE10E', cls:'ranger',       kind:'attack', type:'tornado_shot', elem:'phys', tags:['Attack','Bow','Projectile'], cd:1.25, range:520, proj:1, speed:1086.5, color:'#e2e8f0', desc:'Piercing arrows burst into 3 secondary arrows whose reach scales with projectile speed.' },
  ball_lightning:  { id:'ball_lightning',  name:'Ball Lightning',  icon:'\uE102', cls:'elementalist', kind:'spell', isSpell:true, type:'ball_lightning', elem:'light', tags:['Spell','Projectile','Orb','AoE'], baseCrit:5, aoeRadius:100, cd:0.6, range:560, proj:1, speed:240, color:'#60a5fa', desc:'Slow infinitely-piercing lightning orb that zaps all enemies within radius every 0.15s.' },
  freezing_pulse:  { id:'freezing_pulse',  name:'Freezing Pulse',  icon:'\uE10C', cls:'elementalist', kind:'spell', isSpell:true, type:'freezing_pulse', elem:'cold', tags:['Spell','Projectile'], baseCrit:7.5, cd:0.65, range:480, proj:1, speed:540, color:'#7dd3fc', desc:'Wide piercing wave of freezing cold. Deals 100% damage up close, falling off to 50% at max range.' },
  frostbolt:       { id:'frostbolt',       name:'Frostbolt',       icon:'\uE113', cls:'elementalist', kind:'spell', isSpell:true, type:'frostbolt', elem:'cold', tags:['Spell','Projectile','Orb'], baseCrit:7.5, cd:0.75, range:620, proj:1, speed:187.5, color:'#0ea5e9', desc:'Slow infinitely-piercing frost orb that can Chill. Casting Ice Nova near Frostbolts casts it from up to 2 orbs!' },
  flame_dash:      { id:'flame_dash',      name:'Flame Dash',      icon:'\uE107', cls:'elementalist', kind:'spell', isSpell:true, type:'dash_flame', elem:'fire', baseCrit:5, cd:3.5, range:275, color:'#f97316', tags:['Spell','Movement','Travel','Blink','Duration','AoE'], desc:'Teleports toward cursor, leaving a burning Flame Wall trail behind you.' },
  leap_slam:       { id:'leap_slam',       name:'Leap Slam',       icon:'\uE10F', cls:'berserker',    kind:'attack', type:'dash_leap', elem:'phys', aoeRadius:75, cd:1.55, range:285, color:'#ef4444', tags:['Attack','Melee','Slam','AoE','Movement','Travel'], desc:'Leaps toward cursor and slams down for Physical AoE damage.' },
  blink_arrow:     { id:'blink_arrow',     name:'Blink Arrow',     icon:'\uE116', cls:'ranger',       kind:'attack', type:'dash_blink_arrow', elem:'phys', cd:3, range:300, proj:6, speed:700, pierces:2, color:'#38bdf8', tags:['Attack','Bow','Projectile','Movement','Travel','Blink'], desc:'Blinks toward cursor and fires 6 piercing arrows in a ring on arrival.' },
  flicker:         { id:'flicker',         name:'Flicker Strike',  icon:'\uE102', cls:'assassin',     kind:'attack', type:'dash_flicker', elem:'phys', cd:2, range:330, color:'#c084fc', tags:['Attack','Melee','Strike','AoE','Movement','Travel','Blink'], desc:'Teleports to the nearest enemy and strikes in a Physical shockwave.' },
  phase_dash:      { id:'phase_dash',      name:'Phase Dash',      icon:'\uE10E', cls:'witch',  kind:'spell', isSpell:true, type:'dash_phase', elem:'phys', cd:4, range:280, color:'#34d399', tags:['Spell','Movement','Travel','Blink','Duration','Guard'], desc:'Consume Frenzy Charges for longer phasing and stealth. Using a skill grants a brief melee physical damage bonus.' }
};

export const SKILLS: Record<string, SkillDef> = {};
for (const def of Object.values(definitions)) {
  const skill:SkillDef = {...def,tags:def.tags as SkillDef['tags'],mana:0};
  SKILLS[skill.id] = skillAtLevel(skill,1);
}

Object.assign(SKILLS, CURSE_SKILLS);

for (const sk of Object.values(SKILLS)) {
  sk.isAttack = sk.kind === 'attack';
  if (!sk.dmg || sk.type==='rf') continue;
  switch (sk.elem) {
    case 'phys': if (sk.isAttack) sk.ailmentStats = { bleedChance:25 }; break;
    case 'fire': sk.ailmentStats = { igniteChance:sk.id==='fireball' ? 25 : sk.id==='meteor' ? 50 : sk.id==='armageddon_brand' ? 40 : 35 }; break;
    case 'cold': sk.ailmentStats = { freezeChance:25 }; break;
    case 'light': sk.ailmentStats = { shockChance:sk.id==='mana_siphon' ? 100 : 25, shockEffectMod:30 }; break;
    case 'chaos': sk.ailmentStats = { poisonChance:50, poisonDuration:25 }; break;
  }
}

for (const sk of Object.values(SKILLS)) {
  if (sk.tags.includes('Hex') || sk.tags.includes('Mark') || sk.id === 'brand_recall' || sk.id === 'phase_dash' || sk.id === 'flame_dash') continue;
  sk.requiredWeaponTypes = sk.kind === 'spell' ? ['wand_1h','staff_2h','sceptre_1h','dagger']
    : sk.cls === 'ranger' ? ['bow']
    : sk.cls === 'assassin' ? ['dagger','claw','sword_1h']
    : ['sword_1h','axe_1h','mace_1h','sword_2h','axe_2h','mace_2h','staff_2h'];
}

export const COC_SPELLS = Object.values(SKILLS).filter(s => s.isSpell && s.tags.includes('Spell') && !s.tags.includes('Movement') && s.type !== 'rf' && !['brand_recall','arcanist_brand'].includes(s.id));
export const ARCANIST_BRAND_SPELLS = COC_SPELLS.filter(s => !s.tags.some(t => ['Brand','Aura','Herald','Travel','Blink','Channelling','Trigger'].includes(t)));

export function gearSkillLevel(sk:SkillDef, st) {
  const g = st.gear || {};
  const spell = sk.kind === 'spell';
  let level = (st.skillLvl || 0) + (spell ? (st.seqSpellLvl || 0)+(g.spellLevel || 0) : (st.seqAttackLvl || 0)+(g.attackLevel || 0));
  if (sk.elem === 'phys' || sk.tags.includes('Physical')) level += g.physicalLevel || 0;
  if (sk.tags.includes('Melee')) level += g.meleeLevel || 0;
  if (sk.tags.includes('Projectile')) level += g.projectileLevel || 0;
  if (sk.tags.includes('Minion')) level += g.minionLevel || 0;
  if (['fire','cold','light'].includes(sk.elem)) level += g.elementalLevel || 0;
  if (sk.elem === 'chaos') level += g.chaosLevel || 0;
  return level;
}
