import { state } from '../state/store';



export const UNIQUE_TIERS = {
  0: { id:0, label:'T0 CHASE UNIQUE', color:'#fde047', bg:'#991b1b', beam:'#fde047', beamH:340, weight:0.375 },
  1: { id:1, label:'T1 VERY RARE',    color:'#fb923c', bg:'#9a3412', beam:'#fb923c', beamH:260, weight:8.0  },
  2: { id:2, label:'T2 RARE UNIQUE',  color:'#f59e0b', bg:'#78350f', beam:'#f59e0b', beamH:190, weight:28.0 },
  3: { id:3, label:'T3 UNIQUE',       color:'#d6d3d1', bg:'#44403c', beam:'#d97706', beamH:125, weight:62.5 }
};

export const EQUIP_SLOTS = ['weapon','offhand','helm','chest','gloves','boots','belt','ring1','ring2','amulet'];

export const SOLID_RIVER_RANGES = {
  es:[146 + 250, 146 + 350], burstStep:[40,50], burstHit:[25,30], burstAuto:[130,150]
};

export const ASPHYXIA_COLD_CONVERSION = 40;
export const HRIMSORROW_COLD_CONVERSION = 100;

export const WHISPERS_RANGES: Record<string, [number, number]> = {
  chaosAttackMinPer100Mp:[5,10], chaosAttackMaxPer100Mp:[20,25], es:[50,100], mpPct:[-60,-40]
};
export const WHISPERS_BASE = {
  baseName:'Seaglass Amulet', reqLvl:0, reqStr:0, reqDex:0, reqInt:0
};
export const WHISPERS_IMPLICIT = { stat:'esRecharge', min:20, max:30, tier:1, source:'base' };

// Unlike other uniques, some of these rolls can be zero or negative.
export const JIQUANI_RANGES: Record<string, [number, number]> = {
  intPct:[1,7], hpPct:[-17,17], spellLevel:[-1,1], skillCost:[31,31], lightSpellPer10IntMin:[1,1], lightSpellPer10IntMax:[24,35]
};

// Exact rolls for uniques whose ranges differ from the usual spread around the listed value.
export const UNIQUE_RANGES: Record<string, Record<string, [number, number]>> = {
  poet:{ spellLevel:[2,2] },
  skin_loyal:{ globalDefenses:[100,100] },
  skin_lords:{ globalDefenses:[100,100] },
  svallin:{ spellBlock:[10,15] },
  lost_unity:{ elemRes:[10,20], chaosRes:[23,37] },
  grace_of_the_goddess:{ localPhys:[300,350], physAsExtraFire:[10,50], physAsExtraCold:[10,50], physAsExtraLight:[10,50],
    maxSacredWispsBonus:[1,1], summonedSacredWispsBonus:[1,1] }
};
export const UNIQUE_IMPLICITS: Record<string, { stat:string; min:number; max:number; tier:number; source:string }> = {
  lost_unity:{ stat:'globalDefenses', min:5, max:7, tier:1, source:'base' },
  grace_of_the_goddess:{ stat:'spellDamage', min:36, max:40, tier:1, source:'base' }
};

// The Cosmic Being drops one of these per kill, each equally likely. Nothing else drops them.
export const PINNACLE_UNIQUES = ['lone_walkers_boots','whispers_of_infinity','jiquanis_potential','watchersEye'] as const;
const pinnacleNote = 'Dropped only by the Cosmic Being in the Deep Echoes.';

export const UNIQUES = [
  { id:'solid_river', name:'Solid River', slot:'helm', utier:0, fx:'solid_river',
    es:446, moveSpeed:-30, burstStep:45, burstHit:28, burstAuto:140,
    affixLines:['Direct offensive spells build up to 3 charges. At full charges your next spell repeats for free.',
      'Each full cast speed step grants more Spell Burst hit damage, up to 120%.',
      'At the automatic threshold, burst at the nearest enemy on reaching 3 charges.',
      'Recover 10% of missing Life and Energy Shield on discharge.'],
    affixNotes:['Doorkeeper exclusive. Includes 146 base Energy Shield.'] },
  { id:'whispers_of_infinity', name:'Whispers of Infinity', slot:'amulet', utier:0, fx:'whispers_of_infinity',
    chaosAttackMinPer100Mp:10, chaosAttackMaxPer100Mp:25, es:100, mpPct:-40, skillsCostEs:true, bossOnly:true,
    affixLines:['Skills Cost Energy Shield instead of Mana or Life'],
    affixNotes:[pinnacleNote] },
  { id:'djinn_sash', name:"The Djinn’s Sash", slot:'belt', utier:0, hp:45, elemRes:10, fx:'djinn_sash', affixLines:["You have 1 permanent Shrine effect (25% chance for 2, excluding Divine Shrine)"], affixNotes:["Found only in Mirages"] },
  // Weapons
  { id:'jiquanis_potential', name:"Jiquani's Potential", slot:'weapon', utier:0, baseId:'jiquani_staff', fx:'jiquanis_potential', bossOnly:true,
    intPct:7, hpPct:17, spellLevel:1, skillCost:31, lightSpellPer10IntMin:1, lightSpellPer10IntMax:35,
    affixLines:['Blood Magic: Removes all Mana, 10% more maximum Life', 'Skills Cost and Reserve Life instead of Mana'],
    affixNotes:[pinnacleNote] },
  { id:'cospri',      name:"Cospri's Malice",        slot:'weapon',  utier:1, baseId:'jewelled_foil', localFlatCold:[45,95], localAps:12, localCrit:30, int:25, fx:'cospri', affixLines:["Added 45 to 95 Cold Damage", "12% Increased Attack Speed", "30% Increased Critical Strike Chance", "Trigger Ice Nova on Melee Critical Strike (0.25s CD)"] },
  { id:'quill_rain',  name:'Quill Rain',             slot:'weapon',  utier:3, baseId:'short_bow', localAps:100, projectileSpeed:50, accuracy:180, dex:20, manaOnKill:4, fx:'quill', affixLines:["100% Increased Attack Speed", "30% Less Damage"] },
  { id:'windripper',  name:'Windripper',             slot:'weapon',  utier:2, baseId:'spine_bow', localFlatCold:[55,105], localFlatLight:[20,130], localAps:14, localCrit:35, iiq:15, iir:30, fx:'windripper', affixLines:["Added 55 to 105 Cold Damage", "Added 20 to 130 Lightning Damage", "14% Increased Attack Speed", "35% Increased Critical Strike Chance"] },
  { id:'starforge',   name:'Starforge',              slot:'weapon',  utier:1, baseId:'vaal_greatsword', localPhys:240, localFlatPhys:[22,42], localAps:8, hp:95, aoe:20, fx:'starforge', affixLines:["240% Increased Physical Damage", "Added 22 to 42 Physical Damage", "8% Increased Attack Speed", "Your Physical Damage can Shock", "Deal no Elemental Damage"] },
  { id:'void_bat',    name:'Void Battery',           slot:'weapon',  utier:1, baseId:'prophecy_wand', spellDamage:-40, castSpeed:15, mp:45, maxPower:1, spellCrit:2, fx:'voidbat', affixLines:["+25% Increased Spell Damage per Power Charge"] },
  { id:'obliteration',name:'Obliteration',           slot:'weapon',  utier:2, baseId:'imbued_wand', extraChaos:18, spellCrit:2, chaosDmgPct:20, fx:'oblit', affixLines:["Enemies killed have a 20% chance to explode for 25% of Max Life as Chaos damage"] },
  { id:'ngamahu',     name:"Ngamahu's Flame",        slot:'weapon',  utier:2, baseId:'despot_axe', localPhys:190, localAps:10, convPhysToFire:50, fireDmgPct:25, fx:'ngamahu', affixLines:["190% Increased Physical Damage", "10% Increased Attack Speed", "20% chance on Melee Hit to trigger Molten Burst (3 Fireballs for 45% weapon hit damage, 0.15s CD)"] },
  { id:'grace_of_the_goddess', name:'Grace of the Goddess', slot:'weapon', utier:1, baseId:'prophecy_wand', localPhys:325,
    physAsExtraFire:30, physAsExtraCold:30, physAsExtraLight:30, maxSacredWispsBonus:1, summonedSacredWispsBonus:1, fx:'grace_of_the_goddess', affixLines:[] },
  { id:'poets_pen',   name:"The Poet's Pen",         slot:'weapon',  utier:2, baseId:'carved_wand', localAps:12, spellLevel:2, fx:'poet', affixLines:["12% Increased Attack Speed", "Attacks trigger Arc every 0.30s (scales with CDR)"] },
  { id:'voidforge',   name:'Voidforge',              slot:'weapon',  utier:0, baseId:'vaal_greatsword', localPhys:120, localFlatPhys:[20,35], localAps:8, hp:95, aoe:18, fx:'voidforge', affixLines:["120% Increased Physical Damage", "Added 20 to 35 Physical Damage", "8% Increased Attack Speed", "Gain +35% More Damage as a Random Element with Attacks", "Deal no Non-Elemental Damage"] },
  { id:'atziri_disf', name:"Atziri's Disfavour",     slot:'weapon',  utier:1, baseId:'vaal_axe', localPhys:210, localFlatPhys:[35,55], localAps:12, meleeLevel:2, aoe:16, bleedChance:25, physDotMulti:20, fx:'atziri_disf', affixLines:["210% Increased Physical Damage", "Added 35 to 55 Physical Damage", "12% Increased Attack Speed"] },
  { id:'arakaali_fang',name:"Arakaali's Fang",       slot:'weapon',  utier:1, baseId:'ambusher', localPhys:160, localFlatChaos:[40,76], localAps:12, poisonChance:100, chaosDotMulti:20, lifeOnKill:15, fx:'arakaali_fang', affixLines:["160% Increased Physical Damage", "Added 40 to 76 Chaos Damage", "12% Increased Attack Speed", "Slain poisoned foes erupt in a 6% Max Life Chaos spider burst"] },
  { id:'deaths_opus', name:"Death's Opus",           slot:'weapon',  utier:2, baseId:'harbinger_bow', localPhys:125, localFlatPhys:[15,30], localAps:6, localCrit:35, bowMulti:50, extraProj:2, fx:'deaths_opus', affixLines:["125% Increased Physical Damage", "Added 15 to 30 Physical Damage", "6% Increased Attack Speed", "35% Increased Critical Strike Chance"] },
  { id:'cold_iron',   name:'Cold Iron Point',        slot:'weapon',  utier:2, baseId:'platinum_kris', spellLevel:3, fx:'cold_iron', affixLines:["Deal no Elemental Damage"] },
  { id:'wasp_nest',   name:'Wasp Nest',              slot:'weapon',  utier:3, baseId:'imperial_claw', localPhys:130, localFlatChaos:[32,60], localAps:18, localCrit:15, accuracy:160, poisonChance:20, lifeOnHit:8, fx:'wasp_nest', affixLines:["130% Increased Physical Damage", "Added 32 to 60 Chaos Damage", "18% Increased Attack Speed", "15% Increased Critical Strike Chance"] },
  { id:'sire_shards', name:'Sire of Shards',         slot:'weapon',  utier:2, baseId:'maelstrom_staff', extraProj:4, projectileDamage:35, allAttributes:15, lightRes:15, fx:'sire_shards', affixLines:["Projectiles are fired in a nova spread"] },
  // Offhand
  { id:'aegis',       name:'Aegis Aurora',           slot:'offhand', utier:2, armor:320, es:110, block:12, coldRes:30, maxRes:2, elemRes:10, fx:'aegis', affixLines:["Recover ES equal to 2% of your Armor when Hit (max 10% Max ES per hit)"] },
  { id:'squire',      name:'The Squire',             slot:'offhand', utier:0, armor:180, block:10, allAttributes:15, fx:'squire', affixLines:["One-Handed Weapon Mastery: +25% More Damage with Skills while wielding a One-Handed Weapon"] },
  { id:'prism',       name:'Prism Guardian',         slot:'offhand', utier:2, es:75, dex:25, elemRes:18, resEff:25, fx:'prism', affixLines:[] },
  { id:'malig_lens',  name:"Maligaro's Lens",        slot:'offhand', utier:3, eva:140, es:60, aoe:25, elemRes:-25, fx:'lens', affixLines:[] },
  { id:'svallin',     name:'Svallin',                slot:'offhand', utier:0, armor:260, es:85, block:12, spellBlock:12, fx:'svallin',
    affixLines:["Block Chance is Lucky (rolled twice)", "-10% to maximum Chance to Block Attack Damage", "-10% to maximum Chance to Block Spell Damage"] },
  { id:'rathpith',    name:'Rathpith Globe',         slot:'offhand', utier:1, es:110, hpPct:10, block:8, lightRes:25, fx:'rathpith', affixLines:["Sacrifice 5% of Life when you Cast a Spell", "+2% Spell Damage per 100 Max Life (max +120% Spell Dmg)", "+0.1% Spell Crit per 100 Max Life (max +6% Crit)"] },
  // Quivers
  { id:'voidfletcher',    name:'Voidfletcher',        slot:'offhand', utier:0, es:75, coldAttack:26, extraProj:1, projectileSpeed:15, coldRes:25, manaOnKill:12, fx:'voidfletcher', affixLines:["Void Shot: 25% chance on Bow Hit to unleash a Void Burst for 45% Cold/Chaos AoE damage (0.25s CD)"] },
  { id:'drillneck',       name:'Drillneck',           slot:'offhand', utier:3, hp:55, eva:180, pierce:1, attackSpeed:10, physAttack:14, fx:'drillneck', affixLines:["Deal +15% More Damage with Piercing Bow Hits"] },
  // Body Armor
  { id:'inpulsa',     name:"Inpulsa's Broken Heart", slot:'chest',   utier:1, hp:75, eva:240, es:95, lightDmgPct:30, shockEffectMod:25, fx:'inpulsa', affixLines:["Shocked enemies explode on death for 6% of Max Life as Lightning damage"] },
  { id:'tabula',      name:'Tabula Rasa',            slot:'chest',   utier:3, skillLvl:1, fx:'tabula', affixLines:[], affixNotes:["Zero defenses — pure leveling/early-map offensive robe"] },
  { id:'kaoms',       name:"Kaom's Heart",           slot:'chest',   utier:1, hp:750, armor:420, fireDmgPct:35, resEff:-15, fx:'kaoms', affixLines:[], affixNotes:["No Sockets downside"] },
  { id:'shavs',       name:"Shavronne's Wrappings",  slot:'chest',   utier:1, es:320, spellDamage:30, lightRes:35, esPct:20, fx:'shavs', affixLines:["Chaos Damage does not interrupt Energy Shield Recharge"] },
  { id:'carcass',     name:'Carcass Jack',           slot:'chest',   utier:2, hp:65, eva:260, es:85, aoe:30, dmgPct:22, elemRes:12, fx:'carcass', affixLines:[] },
  { id:'belly',       name:'Belly of the Beast',     slot:'chest',   utier:2, armor:220, eva:220, hpPct:30, elemRes:12, flaskRecovery:25, fx:'belly', affixLines:[] },
  { id:'lightning_coil', name:'Lightning Coil',      slot:'chest',   utier:2, hp:70, armor:260, eva:260, lightRes:-45, fx:'lightning_coil', affixLines:["50% of Physical Damage from Hits taken as Lightning Damage"] },
  { id:'cloak_defiance', name:'Cloak of Defiance',   slot:'chest',   utier:2, eva:240, es:110, mp:140, manaRegenRate:40, fx:'cloak_defiance', affixLines:["Grants Mind Over Matter (50% of damage taken from Mana before Life)"] },
  { id:'loreweave',   name:'Loreweave',              slot:'chest',   utier:1, hp:55, es:55, allAttributes:15, physAttack:10, crit:2, fireDmgPct:20, coldDmgPct:20, lightDmgPct:20, elemRes:15, fx:'loreweave', affixLines:["Your Maximum Elemental Resistances are set to 78% (cannot be raised or lowered)"], affixNotes:["Balanced Elemental/Life/ES stats"] },
  { id:'diallas',     name:"Dialla's Malefaction",   slot:'chest',   utier:1, es:130, skillLvl:2, fx:'diallas', affixLines:[], affixNotes:["Minimal defenses, zero Life/Res"] },
  // Helmets
  { id:'goldrim',     name:'Goldrim',                slot:'helm',    utier:3, eva:55, elemRes:35, iir:10, fx:'goldrim', affixLines:[], affixNotes:["Does NOT grant Chaos Resistance"] },
  { id:'crown_eyes',  name:'Crown of Eyes',          slot:'helm',    utier:2, es:140, accuracy:240, physLeech:1, manaLeech:1, fx:'crown_eyes', affixLines:["Increases and Reductions to Spell Damage also apply to Attacks at 150% of their value"] },
  { id:'starkonja',   name:"Starkonja's Head",       slot:'helm',    utier:3, hp:85, eva:240, dex:40, attackSpeed:10, attackCrit:2, fx:'starkonja', affixLines:[] },
  { id:'devoto',      name:"Devoto's Devotion",      slot:'helm',    utier:3, armor:220, eva:220, dex:45, moveSpeed:20, attackSpeed:14, chaosRes:20, physDmgPct:-10, fx:'devoto', affixLines:[] },
  { id:'inward_eye',  name:'Crown of the Inward Eye',slot:'helm',    utier:1, armor:220, es:110, hpPct:12, mpPct:12, esPct:12, fx:'inward_eye', affixLines:["Transfiguration of Soul, Body & Mind: Increases to Max Life, Mana & ES also apply to Global Damage at 30% of their value"] },
  { id:'heatshiver',  name:'Heatshiver',             slot:'helm',    utier:1, armor:140, eva:140, manaRegenRate:35, fireRes:25, coldRes:25, fx:'heatshiver', affixLines:["Gain 15% of Cold Damage as Extra Fire vs Chilled enemies (30% vs Frozen enemies)"] },
  { id:'abyssus',     name:'Abyssus',                slot:'helm',    utier:2, armor:280, allAttributes:20, physAttack:30, critMulti:90, fx:'abyssus', affixLines:["You take 40% Increased Physical Hit Damage!"] },
  // Gloves
  { id:'acuity',      name:"Atziri's Acuity",        slot:'gloves',  utier:1, armor:220, hp:65, int:45, crit:3, fx:'acuity', affixLines:["Leech from Critical Strikes is Instant"] },
  { id:'malig_glv',   name:"Maligaro's Virtuosity",  slot:'gloves',  utier:2, eva:140, dex:25, attackSpeed:5, crit:2, fx:'maligaro', affixLines:["Your Critical Strike Multiplier is set to 300% (cannot be raised or lowered)"] },
  { id:'yoke', name:'Yoke of Suffering', slot:'amulet', utier:1, fireRes:15, coldRes:15, lightRes:15, ailmentDuration:15, fx:'yoke', affixLines:["Elemental Damage can Shock", "Enemies take 5% Increased Damage per Ailment type on them"] },
  { id:'legacy_fury', name:'Legacy of Fury', slot:'boots', utier:1, armor:220, es:75, moveSpeed:25, fx:'legacy_fury', affixLines:["Scorch nearby enemies", "+35% Increased Scorch Effect", "Scorched foes explode on death for 6% of Max Life as Fire damage"] },
  { id:'volkuur', name:"Volkuur's Guidance", slot:'gloves', utier:2, eva:160, es:55, hp:55, attackSpeed:12, poisonChance:20, ailmentDuration:-35, fx:'volkuur', affixLines:["Elemental Damage can Poison"] },
  { id:'haemo',       name:'Haemophilia',            slot:'gloves',  utier:2, armor:160, str:25, bleedChance:25, fx:'haemo', affixLines:["+25% Increased Bleed Damage", "Bleeding enemies explode on death for 5% of Max Life as Physical damage"] },
  { id:'asenaths',    name:"Asenath's Gentle Touch", slot:'gloves',  utier:1, es:65, int:25, hp:65, mp:65, explodePct:4, fx:'asenaths', affixLines:["All Hits Chill enemies", "Slain enemies explode for 4% of Max Life as Physical damage"] },
  { id:'facebreaker', name:'Facebreaker',            slot:'gloves',  utier:2, armor:140, critMulti:45, fx:'facebreaker', affixLines:["+35% More Physical Melee Damage (Melee skills only)"], affixNotes:["Zero Life/Res/Speed"] },
  { id:'thunderfist', name:'Thunderfist',            slot:'gloves',  utier:2, eva:160, es:75, lightAttack:32, lightSpell:32, shockEffectMod:20, shockChance:25, fx:'thunderfist', affixLines:[] },
  // Boots
  { id:'seven_league',name:'Seven-League Step',      slot:'boots',   utier:2, eva:45, moveSpeed:50, fx:'seven', affixLines:[], affixNotes:["Zero Life, zero Resistances"] },
  { id:'ralakesh',    name:"Ralakesh's Impatience",  slot:'boots',   utier:1, eva:110, es:45, moveSpeed:15, chaosRes:20, fx:'ralakesh', affixLines:["Count as having Maximum Endurance, Frenzy & Power Charges"], affixNotes:["Brutal, Absorption & Affliction Charges must still be generated"] },
  { id:'darkray',     name:'Darkray Vectors',        slot:'boots',   utier:2, eva:180, lightRes:30, maxFrenzy:1, moveSpeed:5, dodge:2, fx:'darkray', affixLines:["+5% extra Move Speed per Frenzy Charge", "+2% Dodge per Frenzy Charge"] },
  { id:'bubonic_trail',name:'Bubonic Trail',         slot:'boots',   utier:1, hp:70, armor:140, es:55, moveSpeed:28, hpPct:6, explodePct:5, fx:'bubonic_trail', affixLines:["Death Walk", "Slain enemies erupt for 5% Max Life as Fire/Chaos damage"] },
  { id:'lone_walkers_boots', name:"Lone Walker's Boots", slot:'boots', utier:0, eva:425, speed:122, auraEffAt4Auras:22, auraEffPer3PctRes:1, rollRandomAura:true, fx:'lone_walkers_boots', bossOnly:true, affixLines:["Grants a random Lv. 20 Aura (0% Mana Reservation)"], affixNotes:[pinnacleNote] },
  // Belts
  { id:'headhunter',  name:'Headhunter',             slot:'belt',    utier:0, str:45, dex:45, hp:55, fx:'headhunter', affixLines:["Killing a Rare steals its unique mods (1 copy per mod, 20s duration, refreshes on re-steal)"] },
  { id:'mageblood',   name:'Mageblood',              slot:'belt',    utier:0, dex:40, fireRes:20, coldRes:20, fx:'mageblood', affixLines:["Auto-Life Flask (<45% HP)", "4 permanent Mage's Legacies (duplicate effect bonus tuned to 15–25% per duplicate)"] },
  { id:'eternity',    name:'Eternity',               slot:'belt',    utier:0, hp:300, fx:'eternity',  affixLines:["Wayfarer of Eternity: Chance on kill for Eternal Morale, Nightmare, Shadow & Guard stacks (45s)", "Chance on Rare/Boss kill for Eternal Reign (+10% More Dmg & Size, max 10)"] },
  { id:'dyadian',     name:'Dyadian Dawn',           slot:'belt',    utier:2, hp:75, fireRes:30, coldRes:30, fasterIgnite:35, fx:'dyadian', affixLines:["Deal no Physical Damage with Attacks"] },
  { id:'ryslatha',    name:"Ryslatha's Coil",        slot:'belt',    utier:1, str:35, hp:90, stunChance:20, fx:'ryslatha', affixLines:["Wild Strikes: Attacks have 50% chance for +30% More Damage and 50% chance for -20% Less Damage"] },
  { id:'perseverance',name:'Perseverance',           slot:'belt',    utier:2, hp:55, armorPct:15, evaPct:15, coldRes:25, fx:'perseverance', affixLines:["Permanent Onslaught (+15% Attack/Cast/Move Speed)", "+1% Attack Damage per 200 of the lower of Armor or Evasion (max +80%)"] },
  { id:'arn_anguish', name:"Arn's Anguish",          slot:'belt',    utier:1, armor:220, fireRes:30, maxEnd:1, armorPct:15, fx:'arn_anguish', affixLines:["Brutal Charges: Each Endurance Charge grants +3% Chance to Deal Double Damage instead of Phys/Elem DR"] },
  { id:'graven_secret',name:"Graven's Secret",       slot:'belt',    utier:1, es:85, lightRes:30, maxPower:1, esPct:15, fx:'graven_secret', affixLines:["Absorption Charges: Each Power Charge grants +3% Elem DR & +4 ES/s Regen instead of Crit Chance"] },
  { id:'olesya_delight',name:"Olesya's Delight",     slot:'belt',    utier:1, eva:220, coldRes:30, maxFrenzy:1, evaPct:15, fx:'olesya_delight', affixLines:["Affliction Charges: Each Frenzy Charge grants +8% More Ailment & DoT Damage instead of More Hit Damage"] },
  // Amulets & Rings
  { id:'lost_unity', name:'Lost Unity', slot:'ring', utier:1, elemRes:15, chaosRes:30, fx:'lost_unity',
    affixLines:['Grants Level 30 Herald of the Hive (Reserves 25% Mana)'],
    affixNotes:['Tears reality around you every 2s and grants 3% more Damage per Herald affecting you.',
      'Inflicting Ailments builds Otherworldly Pressure, which speeds up the pulses.'] },
  { id:'badge',       name:'Badge of Brotherhood',   slot:'amulet',  utier:1, allAttributes:10, cdr:15, moveSpeed:10, fx:'badge', affixLines:["Your Maximum Frenzy Charges is equal to your Maximum Power Charges"] },
  { id:'astramentis', name:'Astramentis',            slot:'amulet',  utier:2, allAttributes:95, fx:'astramentis', affixLines:[], affixNotes:["Scales Life, Mana, ES%, Evasion% & Accuracy natively!"] },
  { id:'omni',        name:'Crystallised Omniscience',slot:'amulet', utier:0, allAttributes:20, fx:'omni', affixLines:["Modifiers to Attributes apply to Omniscience instead", "Attributes no longer grant Life/Mana/ES%/Eva%/Acc", "Gain +1% All Elem Res per 15 Omniscience", "Gain +0.8% More Elemental Damage per 15 Omniscience (max +35%)"] },
  { id:'defiance_dest',name:'Defiance of Destiny',   slot:'amulet',  utier:0, hp:75, elemRes:18, fx:'defiance_dest', affixLines:["Gain 15% of Missing Unreserved Life before being Hit by an Enemy"] },
  { id:'presence_chay',name:'Presence of Chayula',   slot:'amulet',  utier:1, chaosRes:60, iir:20, allAttributes:15, fx:'presence_chay', affixLines:["20% of Maximum Life is Converted to Energy Shield"] },
  { id:'impresence',  name:'Impresence',             slot:'amulet',  utier:2, hp:60, chaosRes:20, physDotMulti:18, chaosDotMulti:18, resEff:14, hpRegen:12, fx:'impresence', affixLines:["Maddening Presence: Nearby Enemies deal 10% Less Damage and act 10% slower"] },
  { id:'replica_df',  name:"Replica Dragonfang's Flight", slot:'amulet', utier:1, skillLvl:2, elemRes:8, resEff:8, manaCost:-4, fx:'replica_df', affixLines:[] },
  { id:'bereks',      name:"Berek's Respite",        slot:'ring1',   utier:2, fireFlat:14, lightFlat:14, fireDmgPct:22, lightDmgPct:22, fireRes:15, lightRes:15, fx:'bereks', affixLines:["Ignite & Shock spread 180px on Kill"] },
  { id:'ventors',     name:"Ventor's Gamble",        slot:'ring2',   utier:1, hp:45, fireRes:25, coldRes:25, lightRes:25, iiq:10, iir:30, resEff:8, fx:'ventors', affixLines:[], affixNotes:["High-Variance Gambler's Ring (wide roll ranges on Divine)"] },
  { id:'praxis',      name:'Praxis',                 slot:'ring1',   utier:3, mp:55, mpRegen:6, manaCost:-7, fx:'praxis', affixLines:[] },
  { id:'nimis',       name:'Nimis',                  slot:'ring1',   utier:0, dex:35, fx:'nimis', affixLines:["Projectiles return to you for +35% More Projectile Damage (Projectile skills only)", "Projectiles fire in random directions"] },
  { id:'original_sin',name:'Original Sin',           slot:'ring2',   utier:0, convElemToChaos:100, fx:'original_sin', affixLines:["Nearby Enemies' Chaos Resistance is 0", "+15% More Chaos Hit Damage"] },
  { id:'kalandra_touch',name:"Kalandra's Touch",     slot:'ring2',   utier:0, fx:'kalandra_touch', affixLines:["Reflects your other Ring: Duplicates all stats & implicits of your other equipped Ring!"] },
  { id:'call_brother',name:'Call of the Brotherhood',slot:'ring1',   utier:2, int:25, manaRegenRate:35, coldRes:15, lightRes:15, lightDmgPct:20, convLightToCold:40, fx:'call_brother', affixLines:["+25% Shock Chance on Frozen/Chilled foes"] },
  { id:'ming_heart',  name:"Ming's Heart",           slot:'ring1',   utier:2, chaosRes:45, extraChaos:22, hpPct:-20, esPct:-20, fx:'ming_heart', affixLines:[] },
  { id:'taming',      name:'The Taming',             slot:'ring2',   utier:1, elemRes:25, elementalAttack:25, igniteChance:10, shockChance:10, fx:'taming', affixLines:["+20% Increased Elemental Damage per Elemental Ailment type on the enemy"] },
  { id:'death_rush',  name:'Death Rush',             slot:'ring1',   utier:2, armor:160, accuracy:180, chaosRes:20, lifeOnKill:25, fx:'death_rush', affixLines:["Gain Adrenaline for 3s on Kill (+15% Attack/Cast/Move Speed, +25% Damage & +5% Phys DR)"] },
  // === NEW WEAPONS ===
  { id:'atziri_promise_axe', name:"Kitava's Feast", slot:'weapon', utier:2, baseId:'void_axe', localPhys:220, localFlatPhys:[25,45], localAps:10, physLeech:1, manaLeech:1, fx:'kitava_feast', affixLines:["220% Increased Physical Damage", "Added 25 to 45 Physical Damage", "Recover 5% of Life on Kill"] },
  { id:'brain_rattler', name:'Brain Rattler', slot:'weapon', utier:2, baseId:'meatgrinder', localPhys:200, localFlatLight:[15,90], lightDmgPct:25, shockChance:25, shockEffectMod:25, convPhysToLight:50, lightPen:20, fx:'brain_rattler', affixLines:["50% of Physical Damage Converted to Lightning Damage", "Damage Penetrates 20% Lightning Resistance"] },
  { id:'kongors_rage', name:"Kongor's Undying Rage", slot:'weapon', utier:2, baseId:'terror_maul', localPhys:230, localFlatPhys:[28,48], localCrit:15, accuracy:400, fx:'kongors_rage', affixLines:["Your Hits can't be Evaded", "Gain Onslaught for 4s on Critical Strike"] },
  { id:'oro_sacrifice', name:"Oro's Sacrifice", slot:'weapon', utier:2, baseId:'infernal_sword', localAps:14, fireDmgPct:35, igniteChance:25, localFlatFire:[180,300], fx:'oro_sacrifice', affixLines:["Deal no Physical Damage", "Gain a Frenzy Charge if an Attack Ignites an Enemy", "You take 10% Increased Physical & Fire Damage"] },
  { id:'terminus_est', name:'Terminus Est', slot:'weapon', utier:3, baseId:'tiger_sword', localPhys:180, localAps:16, localCrit:30, moveSpeed:10, manaOnKill:8, fx:'terminus_est', affixLines:["Gain a Frenzy Charge on Critical Strike"] },
  { id:'sin_trek_bow', name:'Voltaxic Rift', slot:'weapon', utier:1, baseId:'spine_bow', localFlatLight:[15,160], localAps:14, chaosDmgPct:25, shockChance:25, shockEffectMod:30, fx:'voltaxic_rift', affixLines:["100% of Lightning Damage Converted to Chaos Damage", "Your Chaos Damage can Shock"] },
  { id:'wind_bow_reach', name:'Reach of the Council', slot:'weapon', utier:1, baseId:'spine_bow', localPhys:140, localFlatPhys:[18,32], localAps:10, fx:'reach_council', affixLines:["20% chance for Bow Skills to fire 4 additional Projectiles"] },
  { id:'chin_sol', name:'Chin Sol', slot:'weapon', utier:2, baseId:'maraketh_bow', localPhys:160, localFlatPhys:[14,28], localAps:10, fireAttack:28, dex:25, fx:'chin_sol', affixLines:["50% More Bow Damage with Arrow Hits at Close Range"] },
  { id:'arborix', name:'Arborix', slot:'weapon', utier:1, baseId:'assassin_bow', localPhys:155, localFlatPhys:[20,38], localAps:12, evaPct:20, moveSpeed:12, fx:'arborix', affixLines:["Alternates every 4s between Iron Reflexes (+30% More Close Dmg) and Acrobatics (+2 Extra Projectiles)"] },
  { id:'tulfall', name:'Tulfall', slot:'weapon', utier:2, baseId:'tornado_wand', spellDamage:30, castSpeed:12, coldDmgPct:25, maxPower:1, fx:'tulfall', affixLines:["Lose all Power Charges on reaching Maximum Power Charges to gain a Frenzy Charge"] },
  { id:'nebulis', name:'Nebulis', slot:'weapon', utier:0, baseId:'void_sceptre', spellDamage:25, castSpeed:12, coldDmgPct:20, lightDmgPct:20, fx:'nebulis', affixLines:["+15% Increased Cold Damage per 1% Cold Resistance above 75%", "+15% Increased Lightning Damage per 1% Lightning Resistance above 75%"] },
  { id:'doryani_cat', name:"Doryani's Catalyst", slot:'weapon', utier:2, baseId:'vaal_sceptre', localPhys:120, localAps:10, elementalAttack:35, spellDamage:35, castSpeed:10, fx:'doryani_cat', affixLines:["Elemental Damage Leeched as Life (0.5%)"] },
  { id:'brightbeak', name:'Brightbeak', slot:'weapon', utier:3, baseId:'war_hammer', localAps:50, fireRes:25, lightRes:25, fx:'brightbeak', affixLines:["50% Increased Attack Speed"] },
  { id:'bino_knife', name:"Bino's Kitchen Knife", slot:'weapon', utier:2, baseId:'slaughter_knife', localPhys:120, localCrit:20, poisonChance:25, chaosDotMulti:20, fx:'bino_knife', affixLines:["On killing a Poisoned Enemy, its strongest Poison spreads to nearby Enemies and you recover 3% of Life"] },
  { id:'divinarius', name:'Divinarius', slot:'weapon', utier:2, baseId:'imperial_skean', spellDamage:40, spellCrit:3, aoe:25, lifeOnKill:12, manaOnKill:8, fx:'divinarius', affixLines:["+25% Spell Damage if you've Killed Recently"] },
  { id:'touch_anguish', name:'Touch of Anguish', slot:'weapon', utier:2, baseId:'imperial_claw', localPhys:130, localAps:16, coldAttack:24, frenzyOnHit:15, fx:'touch_anguish', affixLines:["Skills Chain +1 times while at maximum Frenzy Charges"] },
  { id:'hand_wisdom', name:'Hand of Wisdom and Action', slot:'weapon', utier:1, baseId:'imperial_claw', localAps:14, int:40, dex:25, fx:'howa', affixLines:["Adds 1 to 10 Lightning Damage to Attacks per 10 Intelligence"] },
  { id:'beltimber', name:'Beltimber Blade', slot:'weapon', utier:2, baseId:'eternal_sword', localPhys:145, localFlatPhys:[18,32], localAps:12, evaPct:15, fx:'beltimber', affixLines:["Skills fire 2 additional Projectiles if you've used a Movement Skill Recently"] },
  { id:'dreamfeather', name:'Dreamfeather', slot:'weapon', utier:2, baseId:'eternal_sword', localPhys:120, localAps:15, accuracy:200, moveSpeed:8, fx:'dreamfeather', affixLines:["1% Increased Attack Damage per 450 Evasion Rating"] },
  { id:'replica_dream', name:'Replica Dreamfeather', slot:'weapon', utier:1, baseId:'eternal_sword', localPhys:120, localAps:15, armorPct:20, moveSpeed:8, fx:'replica_dream', affixLines:["1% Increased Attack Damage per 450 Armor"] },

  // === NEW OFFHANDS & QUIVERS ===
  { id:'saffell_frame', name:"Saffell's Frame", slot:'offhand', utier:2, es:65, armor:120, maxRes:4, elemRes:15, spellBlock:15, fx:'saffell', affixLines:["Cannot Block Attack Damage", "+4% to all Maximum Elemental Resistances"] },
  { id:'rise_phoenix', name:'Rise of the Phoenix', slot:'offhand', utier:2, armor:220, es:75, fireRes:40, maxFireRes:5, fx:'rise_phoenix', affixLines:["+5% to Maximum Fire Resistance", "Regenerate 150 Life per second while on Low Life"] },
  { id:'surrender', name:'The Surrender', slot:'offhand', utier:1, armor:480, hp:85, block:14, fx:'surrender', affixLines:["Recover 250 Life when you Block"] },
  { id:'tukohama_fort', name:"Tukohama's Fortress", slot:'offhand', utier:1, armor:320, hp:90, block:10, fx:'tukohama_fort', affixLines:["Blood Magic: Spend Life instead of Mana", "+1 to maximum number of Summoned Totems"] },
  { id:'victario_charity', name:"Victario's Charity", slot:'offhand', utier:3, es:65, eva:140, lightRes:25, chaosRes:20, frenzyOnHit:5, powerOnKill:10, fx:'victario_charity', affixLines:["5% chance to grant a Frenzy Charge on Hit", "10% chance to grant a Power Charge on Kill"] },
  { id:'esh_mirror', name:"Esh's Mirror", slot:'offhand', utier:2, es:110, int:30, lightRes:30, fx:'esh_mirror', affixLines:["Adds 1 to 10 Lightning Damage per Shocked Enemy you've Killed Recently, up to 10"] },
  { id:'mahuxotl', name:"Mahuxotl's Machination", slot:'offhand', utier:0, armor:280, es:95, hp:70, chaosRes:25, fx:'mahuxotl', affixLines:["Grants Eternal Youth and Vaal Pact",
      "Divine Flesh: Damage taken bypasses Energy Shield. 50% of Elemental Damage taken as Chaos Damage. +5% to Maximum Chaos Resistance",
      "Immortal Ambition: Energy Shield starts at zero, cannot Recharge or Regenerate and loses 5% per second. Life Leech on full Life restores Energy Shield",
      "Everlasting Sacrifice: +5% to all Maximum Resistances on full Energy Shield and for 4s after"] },
  { id:'dawnbreaker', name:'Dawnbreaker', slot:'offhand', utier:2, armor:240, eva:240, block:14, fireRes:30, fx:'dawnbreaker', affixLines:["20% of Cold & Lightning Damage from Hits taken as Fire Damage"] },
  { id:'titucius', name:"Titucius' Span", slot:'offhand', utier:3, armor:320, block:12, fx:'titucius', affixLines:["+2500 Armor against Projectile Attacks"] },
  { id:'skirmish', name:'Skirmish', slot:'offhand', utier:3, manaOnKill:8, int:20, fireRes:20, fx:'skirmish', affixLines:["+1 to maximum number of Summoned Totems", "Can also be equipped with a One-Handed Weapon"] },
  { id:'asphyxia_wrath', name:"Asphyxia's Wrath", slot:'offhand', utier:3, coldAttack:18, coldRes:30, fx:'asphyxia_wrath', affixLines:[`${ASPHYXIA_COLD_CONVERSION}% of Physical Damage Converted to Cold Damage`, "Curses spread on Shatter"] },
  { id:'blackgleam', name:'Blackgleam', slot:'offhand', utier:3, fireAttack:14, convPhysToFire:50, eva:90, fx:'blackgleam', affixLines:["50% of Physical Damage Converted to Fire Damage"] },
  { id:'saemus_gift', name:"Saemus' Gift", slot:'offhand', utier:2, dex:35, int:25, lightRes:30, castSpeed:10, fx:'saemus_gift', affixLines:["+1% Lightning Damage per 10 Intelligence"] },

  // === NEW BODY ARMORS ===
  { id:'hyrri_ire', name:"Hyrri's Ire", slot:'chest', utier:1, eva:580, dex:45, coldAttack:65, dodge:10, fx:'hyrri_ire', affixLines:["Massive flat Cold Damage to Bow Attacks & Spell Suppression"] },
  { id:'queen_forest', name:'Queen of the Forest', slot:'chest', utier:2, eva:720, hp:65, fireRes:25, coldRes:25, lightRes:25, fx:'qotf', affixLines:["+1% Movement Speed per 450 Evasion Rating (max +75%)"] },
  { id:'cospri_will', name:"Cospri's Will", slot:'chest', utier:2, eva:320, chaosRes:40, poisonChance:30, fx:'cospri_will', affixLines:["Enemies can have 1 additional Curse", "Always Poison Cursed Enemies on Hit"] },
  { id:'covenant', name:'The Covenant', slot:'chest', utier:1, es:240, hpPct:10, int:30, chaosAttack:45, fx:'the_covenant', affixLines:["Skills deal 170 Added Chaos Damage, equal to Level 29 Added Flat Chaos"] },
  { id:'fourth_vow', name:'The Fourth Vow', slot:'chest', utier:1, armor:720, chaosRes:30, hpRegen:25, fx:'fourth_vow', affixLines:["Armor also applies to Chaos Damage taken from Hits"] },
  { id:'utula_hunger', name:"Utula's Hunger", slot:'chest', utier:1, armor:320, fx:'utula_hunger', affixLines:["+900 Maximum Life if there are no Life modifiers on other equipped Gear"] },
  { id:'cloak_flame', name:'Cloak of Flame', slot:'chest', utier:2, es:120, fireRes:50, igniteChance:25, fx:'cloak_flame', affixLines:["40% of Physical Damage from Hits taken as Fire Damage"] },
  { id:'incandescent', name:'Incandescent Heart', slot:'chest', utier:2, armor:220, es:220, extraChaos:18, fx:'incandescent_heart', affixLines:["25% of Elemental Damage from Hits taken as Chaos Damage"] },
  { id:'ivory_tower', name:'The Ivory Tower', slot:'chest', utier:1, es:260, int:35, mp:120, chaosRes:20, fx:'ivory_tower', affixLines:["Chaos Damage is taken from Mana before Life (including Damage over Time)", "+30 Maximum ES per 100 Reserved Life"] },
  { id:'daresso_def', name:"Daresso's Defiance", slot:'chest', utier:2, armor:280, eva:280, hp:60, physLeech:1, dodge:5, fx:'daresso_def', affixLines:["Gain Onslaught for 5s when Hit, consuming Endurance Charges"] },
  { id:'cherrubim', name:"Cherrubim's Maleficence", slot:'chest', utier:2, eva:320, hp:85, chaosDmgPct:60, physLeech:1, fx:'cherrubim', affixLines:["60% Increased Chaos Damage"] },
  { id:'gruthkul_pelt', name:"Gruthkul's Pelt", slot:'chest', utier:2, armor:420, hp:220, physDmgPct:65, hpRegen:60, fx:'gruthkul_pelt', affixLines:["Cannot cast Spells, including triggered and Totem Spells", "Auras still work"] },
  { id:'skin_loyal', name:'Skin of the Loyal', slot:'chest', utier:2, skillLvl:1, globalDefenses:100, fx:'skin_loyal', affixLines:["+1 to Level of Socketed Gems"] },
  { id:'skin_lords', name:'Skin of the Lords', slot:'chest', utier:1, skillLvl:2, globalDefenses:100, fx:'skin_lords', affixLines:["+2 to Level of Socketed Gems", "Grants a random Keystone Passive"] },
  { id:'bronns_lithe', name:"Bronn's Lithe", slot:'chest', utier:2, eva:420, moveSpeed:15, attackSpeed:15, dmgPct:40, fx:'bronns_lithe', affixLines:["+5 to Level of Movement Gems"] },
  { id:'death_oath', name:"Death's Oath", slot:'chest', utier:2, armor:380, allAttributes:45, chaosRes:25, fx:'death_oath', affixLines:["Grants Level 20 Death Aura: Deals Chaos DoT to nearby enemies"] },
  { id:'restless_ward', name:'The Restless Ward', slot:'chest', utier:2, eva:260, es:120, hp:65, fx:'restless_ward', affixLines:["+20 Life Regen per Endurance Charge", "+6% Move Speed per Frenzy Charge"] },
  { id:'thousand_ribbons', name:'Thousand Ribbons', slot:'chest', utier:3, hp:30, mp:30, elemRes:15, fireAttack:10, coldAttack:10, lightAttack:10, fx:'thousand_ribbons', affixLines:["Iconic leveling body armor"] },

  // === NEW HELMETS ===
  { id:'rat_nest', name:"Rat's Nest", slot:'helm', utier:3, eva:220, attackSpeed:15, attackCrit:3, moveSpeed:10, iir:20, fx:'rats_nest', affixLines:[] },
  { id:'fractal_thoughts', name:'Fractal Thoughts', slot:'helm', utier:1, eva:240, es:110, allAttributes:20, critMulti:30, fx:'fractal_thoughts', affixLines:["1% Increased Elemental Damage per 10 Strength", "2% Increased Crit Multi per 10 Dexterity"] },
  { id:'mind_spiral', name:'Mindspiral', slot:'helm', utier:3, es:140, mp:100, coldRes:25, lightRes:25, fx:'mindspiral', affixLines:["10% of Damage taken from Hits Recouped as Mana"] },
  { id:'geofri_crest', name:"Geofri's Crest", slot:'helm', utier:3, armor:160, es:85, fireRes:25, coldRes:25, lightRes:25, chaosRes:20, fx:'geofri_crest', affixLines:["+1 to Level of Socketed Gems"] },
  { id:'black_sun', name:'Black Sun Crest', slot:'helm', utier:2, armor:180, allAttributes:20, strPct:15, dexPct:15, intPct:15, fx:'black_sun_crest', affixLines:["+15% Increased Strength, Dexterity and Intelligence"] },
  { id:'doedre_scorn', name:"Doedre's Scorn", slot:'helm', utier:2, es:110, int:25, chaosDmgPct:25, fx:'doedre_scorn', affixLines:["+20% Increased Damage with Hits per Curse on the Enemy"] },
  { id:'wilma_requital', name:"Wilma's Requital", slot:'helm', utier:2, eva:220, es:95, castSpeed:15, fx:'wilma_requital', affixLines:["Increases and Reductions to Cast Speed on Equipment and Passives also apply to Attack Speed"] },
  { id:'diadem', name:"The Devouring Diadem", slot:'helm', utier:1, eva:240, es:140, resEff:20, fx:'devouring_diadem', affixLines:["Grants Eldritch Battery", "Feast of Flesh every 5s: Recover 8% of Life and Mana if you have Killed Recently"] },
  { id:'eternal_dam', name:"Eternal Damnation", slot:'amulet', utier:1, chaosRes:25, elemRes:15, fx:'eternal_damnation', affixLines:["Gain Additional Elemental Damage Reduction equal to half your Chaos Resistance"] },
  { id:'eye_malice', name:'Eye of Malice', slot:'helm', utier:2, eva:180, es:95, fireRes:30, coldRes:30, fx:'eye_malice', affixLines:["Your Hits treat Fire and Cold Resistances of nearby Enemies as 50% higher, including negative values"] },
  { id:'sandstorm_visage', name:'Sandstorm Visage', slot:'helm', utier:0, es:180, int:35, spellCrit:3, fx:'sandstorm_visage', affixLines:["Base Spell Critical Strike Chance equals your Main Hand Weapon's Crit Chance"] },
  { id:'heatshiver_rep', name:"Replica Heatshiver", slot:'helm', utier:2, armor:140, eva:140, fireRes:25, coldRes:25, fx:'replica_heatshiver', affixLines:["Gain 15% of Fire Damage as Extra Cold against Ignited enemies"] },

  // === NEW GLOVES ===
  { id:'hrym_sorrow', name:'Hrimsorrow', slot:'gloves', utier:3, eva:110, coldRes:25, coldAttack:15, fx:'hrimsorrow', affixLines:[`${HRIMSORROW_COLD_CONVERSION}% of Physical Damage Converted to Cold Damage`] },
  { id:'null_gloves', name:'Shaper\'s Touch', slot:'gloves', utier:1, armor:180, es:95, fx:'shapers_touch', affixLines:["+4 Accuracy Rating per Intelligence", "+1 Maximum Life per Dexterity", "+1 Maximum Mana per Strength", "+1 Maximum Energy Shield per 2 Strength"] },
  { id:'tanu_ahi', name:'Tanu Ahi', slot:'gloves', utier:2, eva:180, attackSpeed:12, hp:55, fx:'tanu_ahi', affixLines:["10% chance to gain Adrenaline or Onslaught for 4s when Hit or Leeching"] },
  { id:'southbound', name:'Southbound', slot:'gloves', utier:2, armor:160, hpPct:14, coldRes:35, coldAttack:24, fx:'southbound', affixLines:["Your Hits can only Kill Frozen Enemies (DoTs bypass this)"] },
  { id:'facebreaker_rep', name:'Admiral\'s Arrogance', slot:'gloves', utier:1, armor:240, meleeLevel:2, attackSpeed:10, fx:'admirals_arrogance', affixLines:["+2 to Level of Melee Gems", "Gain Rage on Melee Hit"] },
  { id:'painseeker', name:'Painseeker', slot:'gloves', utier:2, eva:160, es:65, fireAttack:18, coldAttack:18, lightAttack:18, fx:'painseeker', affixLines:["Inflict non-Damaging Ailments as though dealing +150% More Damage"] },
  { id:'veruso', name:"Veruso's Battering Rams", slot:'gloves', utier:2, armor:180, attackSpeed:12, stunChance:20, fx:'veruso', affixLines:["+4% Increased Melee Damage per Endurance Charge"] },
  { id:'null_void', name:'Voidbringer', slot:'gloves', utier:2, es:180, spellCrit:3, manaCost:15, elementalLevel:1, fx:'voidbringer', affixLines:["+1 to Level of Elemental Gems", "Massive Spell Crit at higher Mana Cost"] },
  { id:'sadima', name:"Sadima's Touch", slot:'gloves', utier:3, eva:65, fireAttack:12, lightAttack:12, iiq:10, fx:'sadima', affixLines:["+10% Increased Item Quantity"] },
  { id:'aurseize', name:'Aurseize', slot:'gloves', utier:3, armor:120, elemRes:15, iir:45, fx:'aurseize', affixLines:["+45% Increased Item Rarity"] },
  { id:'gloves_triad', name:'Triad Grip', slot:'gloves', utier:2, es:75, armor:120, fx:'triad_grip', affixLines:[] },
  { id:'ondar_clasp', name:"Ondar's Clasp", slot:'gloves', utier:3, eva:110, accuracy:180, fx:'ondar_clasp', affixLines:["20% Increased Attack Speed while on Full Life"] },

  // === NEW BOOTS ===
  { id:'death_door', name:"Death's Door", slot:'boots', utier:1, armor:220, moveSpeed:25, maxEnd:1, elemRes:15, fx:'deaths_door', affixLines:["+1 to Maximum Endurance Charges", "Unaffected by Bleeding"] },
  { id:'goldwyrm', name:'Goldwyrm', slot:'boots', utier:2, eva:95, moveSpeed:15, fireRes:40, iiq:18, fx:'goldwyrm', affixLines:["+18% Increased Item Quantity"] },
  { id:'windscream', name:'Windscream', slot:'boots', utier:2, armor:180, es:75, elemRes:15, aoe:12, moveSpeed:20, fx:'windscream', affixLines:["You can apply an additional Curse"] },
  { id:'stampede', name:'The Stampede', slot:'boots', utier:1, armor:220, es:95, cdr:15, moveSpeed:50, fx:'the_stampede', affixLines:["Your Movement Speed is 150% of its base value (immune to slows)"] },
  { id:'brittle_boots', name:'Beacon of Madness', slot:'boots', utier:1, armor:220, es:95, moveSpeed:25, elemRes:20, fx:'beacon_madness', affixLines:["Your Hits build Glorious Madness, up to 10 stacks. Stacks last 10s.", "Per stack: 8% Increased Damage, 2% Increased Attack, Cast and Movement Speed", "Per stack: take 3% Increased Damage and 0.4% of Maximum Life as Chaos Damage per second"] },
  { id:'gang_momentum', name:"Gang's Momentum", slot:'boots', utier:3, armor:140, fireRes:30, igniteChance:15, moveSpeed:25, fx:'gangs_momentum', affixLines:["+30% Increased Damage against Ignited Enemies"] },
  { id:'sin_trek', name:'Sin Trek', slot:'boots', utier:3, eva:180, es:140, dex:25, int:25, moveSpeed:30, fx:'sin_trek', affixLines:["Classic high-ES & Evasion leveling/endgame boots"] },
  { id:'rainbowstride', name:'Rainbowstride', slot:'boots', utier:3, es:110, elemRes:20, mp:55, moveSpeed:25, spellBlock:20, fx:'rainbowstride', affixLines:["+20% Chance to Block Spell Damage"] },

  // === NEW BELTS ===
  { id:'soul_tether', name:'Soul Tether', slot:'belt', utier:2, str:30, int:30, esPct:10, fx:'soul_tether', affixLines:["Life Leech beyond full Life recovers Energy Shield"] },
  { id:'bated_breath', name:'Bated Breath', slot:'belt', utier:3, es:50, esPct:20, int:25, esRecharge:50, fx:'bated_breath', affixLines:["50% Faster Start of Energy Shield Recharge"] },
  { id:'hyperboreus', name:'Hyperboreus', slot:'belt', utier:2, coldRes:35, coldDmgPct:25, fx:'hyperboreus', affixLines:["+60% Increased Damage with Hits against Chilled Enemies"] },
  { id:'meginord_girdle', name:"Meginord's Girdle", slot:'belt', utier:3, str:30, physAttack:18, hp:45, coldRes:20, fx:'meginord_girdle', affixLines:["+18 Added Physical Damage to Attacks"] },
  { id:'ascetic', name:'The Ascetic', slot:'belt', utier:3, iir:35, fx:'the_ascetic', affixLines:["While a Normal and a Magic item are equipped: 65% Increased Item Rarity, 25% Increased Item Quantity"] },
  { id:'magnate', name:'The Magnate', slot:'belt', utier:3, str:40, armorPct:15, elemRes:20, fx:'the_magnate', affixLines:["15% chance to deal Double Damage while you have at least 200 Strength"] },
  { id:'belt_deceiver', name:'Belt of the Deceiver', slot:'belt', utier:3, str:25, hp:45, elemRes:12, fx:'belt_deceiver', affixLines:["Nearby Enemies are Intimidated (+10% Damage taken)"] },
  { id:'warden_brand_b', name:"Gluttony", slot:'belt', utier:2, hp:70, mp:55, fx:'gluttony', affixLines:["You have 0 Armor & Evasion", "+15 Life and +6 Mana gained for each enemy Hit"] },

  // === NEW AMULETS & RINGS ===
  { id:'carnage_heart', name:'Carnage Heart', slot:'amulet', utier:3, allAttributes:45, elemRes:20, physLeech:1, fx:'carnage_heart', affixLines:["40% Increased Damage while Leeching"] },
  { id:'hinekora_sight', name:"Hinekora's Sight", slot:'amulet', utier:2, accuracy:600, dodge:8, fx:'hinekora_sight', affixLines:[] },
  { id:'xoph_blood', name:"Xoph's Blood", slot:'amulet', utier:1, hpPct:10, fireRes:35, fireDmgPct:25, fx:'xoph_blood', affixLines:["Grants Avatar of Fire: Convert all damage to fire. Deal 30% more fire damage.", "Enemies you Hit are Covered in Ash for 4s, taking 20% Increased Fire Damage"] },
  { id:'aul_uprising', name:"Aul's Uprising", slot:'amulet', utier:1, hp:65, armorPct:15, resEff:25, fx:'auls_uprising', affixLines:["A random Aura with 50% Reservation has no Reservation"] },
  { id:'marylene', name:"Marylene's Fallacy", slot:'amulet', utier:2, accuracy:180, critMulti:180, fx:'marylene', affixLines:["+180% Critical Strike Multiplier", "40% Less Critical Strike Chance"] },
  { id:'ungil_harmony', name:"Ungil's Harmony", slot:'amulet', utier:3, allAttributes:15, crit:5, fx:'ungil_harmony', affixLines:["300% Increased Global Critical Strike Chance", "Your Critical Strikes do not deal extra Damage"] },
  { id:'solstice_vigil', name:'Solstice Vigil', slot:'amulet', utier:1, dmgPct:25, hpRegen:25, mpRegen:10, fx:'solstice_vigil', affixLines:["Grants Shaper's Presence (Buffs expire 20% slower)"] },
  { id:'eye_greatwolf', name:'Eyes of the Greatwolf', slot:'amulet', utier:1, allAttributes:30, hpPct:12, critMulti:45, fx:'eye_greatwolf', affixLines:["Implicit Modifiers are Doubled"] },
  { id:'bisco_collar', name:"Bisco's Collar", slot:'amulet', utier:2, iir:100, iiq:15, fx:'biscos_collar', affixLines:["+100% Item Rarity from Magic Monsters", "+15% Item Quantity from Normal Monsters"] },
  { id:'atziri_foible', name:"Atziri's Foible", slot:'amulet', utier:2, mp:120, mpPct:20, manaRegenRate:85, fx:'atziri_foible', affixLines:[] },
  { id:'polaric_dev', name:'Polaric Devastation', slot:'ring1', utier:1, fireRes:25, coldRes:25, igniteChance:20, fx:'polaric_dev', affixLines:["Cover Enemies in Ash for 4s on Ignite (+20% Fire Damage taken)", "Cover Enemies in Frost for 4s on Freeze (+20% Cold Damage taken)"] },
  { id:'praxis_rep', name:"Thief's Torment", slot:'ring1', utier:2, elemRes:25, iiq:12, lifeOnHit:45, fx:'thiefs_torment', affixLines:["+45 Life gained for each Enemy hit by your Attacks"] },
  { id:'shav_rev', name:"Shavronne's Revelation", slot:'ring2', utier:2, int:55, es:100, mp:100, fx:'shav_rev', affixLines:["Left slot: Regenerate 40 Mana per second. You cannot Recharge Energy Shield.", "Right slot: Regenerate 40 Energy Shield per second. You cannot Regenerate Mana."] },
  { id:'dream_frag', name:'Dream Fragments', slot:'ring1', utier:3, coldRes:40, mpPct:20, manaRegenRate:50, fx:'dream_fragments', affixLines:["Cannot be Frozen or Chilled"] },
  { id:'le_heup', name:'Le Heup of All', slot:'ring1', utier:3, allAttributes:20, dmgPct:20, elemRes:20, iir:20, fx:'le_heup', affixLines:["Balanced leveling ring"] },
];

export const MAGES_LEGACIES = {
  amethyst:    { id:'amethyst',    name:'Legacy of Amethyst',    icon:'\uE13B', color:'#c084fc', desc:'+55% Chaos Resistance', stats:{ chaosRes:55 } },
  basalt:      { id:'basalt',      name:'Legacy of Basalt',      icon:'\uE125', color:'#94a3b8', desc:'+35% Armor', stats:{ armorPct:35 } },
  bismuth:     { id:'bismuth',     name:'Legacy of Bismuth',     icon:'\uE125', color:'#38bdf8', desc:'+45% All Elemental Resistances', stats:{ elemRes:45 } },
  diamond:     { id:'diamond',     name:'Legacy of Diamond',     icon:'\uE113', color:'#fde047', desc:'+4% Crit Chance & +25% Crit Multiplier', stats:{ crit:4, critMulti:25 } },
  gold:        { id:'gold',        name:'Legacy of Gold',        icon:'\uE108', color:'#fbbf24', desc:'+45% Item Rarity', stats:{ iir:45 } },
  granite:     { id:'granite',     name:'Legacy of Granite',     icon:'\uE105', color:'#cbd5e1', desc:'+650 Armor', stats:{ armor:650 } },
  jade:        { id:'jade',        name:'Legacy of Jade',        icon:'\uE11C', color:'#4ade80', desc:'+650 Evasion', stats:{ eva:650 } },
  quicksilver: { id:'quicksilver', name:'Legacy of Quicksilver', icon:'\uE10E', color:'#7dd3fc', desc:'+24% Attack & Cast Speed and +20% Movement Speed', stats:{ atkSpd:24, moveSpeed:20 } },
  ruby:        { id:'ruby',        name:'Legacy of Ruby',        icon:'\uE138', color:'#f87171', desc:'+55% Fire Res & +2% Max Elemental Res', stats:{ fireRes:55, maxRes:2 } },
  sapphire:    { id:'sapphire',    name:'Legacy of Sapphire',    icon:'\uE13A', color:'#60a5fa', desc:'+55% Cold Res & +2% Max Elemental Res', stats:{ coldRes:55, maxRes:2 } },
  silver:      { id:'silver',      name:'Legacy of Silver',      icon:'\uE102', color:'#e2e8f0', desc:'+29% Increased Attack & Cast Speed',               stats:{ atkSpd:29 } },
  stibnite:    { id:'stibnite',    name:'Legacy of Stibnite',    icon:'\uE10E', color:'#a7f3d0', desc:'+35% Evasion & +4% Dodge', stats:{ evaPct:35, dodge:4 } },
  sulphur:     { id:'sulphur',     name:'Legacy of Sulphur',     icon:'\uE11F', color:'#fcd34d', desc:'+40% Damage & Consecrated Ground while stationary', stats:{ dmgPct:40, sulphurGround:true } },
  topaz:       { id:'topaz',       name:'Legacy of Topaz',       icon:'\uE13C', color:'#fef08a', desc:'+55% Lightning Res & +2% Max Elemental Res', stats:{ lightRes:55, maxRes:2 } },
};

export const MAGES_LEGACY_KEYS = Object.keys(MAGES_LEGACIES);

export function rollLegacyBonus() { return 15 + Math.floor(Math.random() * 11); }

export function rollMagebloodLegacies(it) {
  if (!it) return it;
  it.legacies = [];
  for (let i = 0; i < 4; i++) {
    it.legacies.push(MAGES_LEGACY_KEYS[Math.floor(Math.random() * MAGES_LEGACY_KEYS.length)]);
  }
  it.legacyDupPct = rollLegacyBonus();
  return it;
}

export function getMagebloodSummary(it) {
  const legacies = Array.isArray(it?.legacies) ? it.legacies.filter(id => MAGES_LEGACIES[id]) : [];
  const counts: Record<string, number> = {};
  legacies.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
  const uniqueIds = Object.keys(counts);
  const dupCount = Math.max(0, legacies.length - uniqueIds.length);
  const dupPct = typeof it?.legacyDupPct === 'number' ? Math.min(25,it.legacyDupPct) : 20;
  const effectMult = 1 + (dupCount * dupPct) / 100;
  const stats: Record<string, any> = {};
  uniqueIds.forEach(id => {
    const leg = MAGES_LEGACIES[id];
    Object.entries(leg.stats || {}).forEach(([k, v]) => {
      if (typeof v === 'boolean') stats[k] = stats[k] || v;
      else stats[k] = (stats[k] || 0) + Math.round((v as number) * effectMult);
    });
  });
  if (stats.maxRes) stats.maxRes = Math.min(4,stats.maxRes);
  return { legacies, uniqueIds, counts, dupCount, dupPct, effectMult, stats };
}

export const ETERNITY_BUFF_DURATION = 45;

export function createEmptyEternityBuffs() {
  return { morale:0, moraleT:0, nightmare:0, nightmareT:0, shadow:0, shadowT:0, guard:0, guardT:0, reign:0, reignT:0 };
}

export function rollEternityCaps(it) {
  if (!it) return it;
  it.eternityCaps = {
    morale:    120 + Math.floor(Math.random() * 81),
    nightmare: 120 + Math.floor(Math.random() * 81),
    shadow:    120 + Math.floor(Math.random() * 81),
    guard:     120 + Math.floor(Math.random() * 81)
  };
  return it;
}

export function getEternityBelt(equipped = state?.equipped ?? null) {
  const belt = equipped?.belt;
  return (belt && !belt.bricked && belt.fx === 'eternity') ? belt : null;
}

export const UNIQUE_FLAVOR = {
  jiquanis_potential:   '"He asked how much light a body could hold. His own answered."',
  whispers_of_infinity: '"In the Atlas, you do not go mad. You are rewritten."',
  cospri:      '"Winter answers the swift blade before blood hits the stone."',
  quill:       '"Ten arrows loosed before the bowstring ceases its hum."',
  windripper:  '"Cold wind strips both frostbitten flesh and hidden treasure."',
  starforge:   '"Tempered in a dying sun; even steel carries the spark."',
  voidbat:     '"Power spirals inward until every spark becomes a star."',
  oblit:       '"Nothing remains of the fallen save an echoing void burst."',
  ngamahu:     '"The mountain heart still burns within the war-axe head."',
  poet:        '"Each stroke writes another verse in living lightning."',
  aegis:       '"An unbroken bulwark drinks the storm to mend its ward."',
  squire:      '"Beside a master weapon, even a shield learns to strike."',
  prism:       '"Refracted light turns mortal frailty into radiant haste."',
  lens:        '"What the eye magnifies, the arcane blast expands."',
  inpulsa:     '"One shattered spark cascades through the entire pack."',
  tabula:      '"An unblemished robe awaiting any gem, any blasphemy."',
  kaoms:       '"Blood of the Karui warlord, unyielding as basalt."',
  shavs:       '"Silk woven from nightmare threads shields the frailest soul."',
  carcass:     '"Stitched from fallen giants to stretch every burst wider."',
  belly:       '"Feed the beast within and your pulse grows monstrous."',
  goldrim:     '"Simple leather, blessed against frost, flame, and storm."',
  crown_eyes:  '"When sight awakens, mind and steel strike as one."',
  starkonja:   '"Sworn to strike first, vanish fast, and bleed last."',
  devoto:      '"Blessed steel carries the zealot faster than the wind."',
  acuity:      '"Precision cuts straight to the vein before breath escapes."',
  maligaro:    '"Cruelty measured to an exact, fatal degree."',
  haemo:       '"Rot and crimson answer every ruptured artery."',
  seven:       '"Seven leagues in a single stride; none outrun the storm."',
  ralakesh:    '"Standing still is merely gathering the tempest within."',
  headhunter:  '"A trophy rack of stolen horrors, each pulse hungry for more."',
  mageblood:   '"Elixirs flow ceaselessly through enchanted silver veins."',
  eternity:    '"My champion, my warrior, and my lover. Please become solid when your love is at the highest temperature. It\'s the only way that your love will last forever."',
  dyadian:     '"Dawn breaks swiftly—and burns twice as fiercely."',
  badge:       '"Twin vows bind speed of foot to speed of thought."',
  bereks:      '"Fire feeds storm, storm feeds fire, until none survive."',
  ventors:     '"Fortune and ruin spin together on a gambler\'s brass ring."',
  praxis:      '"Effortless mastery wastes neither breath nor mana."',
  voidforge:   '"An empty star drinks blood and breathes every element."',
  atziri_disf: '"Vaal steel remembers every queen\'s triumph in crimson."',
  arakaali_fang:'"From silent silk, a thousand venomous children wake."',
  deaths_opus: '"Three black arrows sing the final measure."',
  cold_iron:   '"Forged without flame to sharpen every spell."',
  wasp_nest:   '"One sting is warning; a swarm is certainty."',
  sire_shards: '"A shattered prism scatters fury to every corner."',
  svallin:     '"Even fate turns aside when the ash-oak shield rises."',
  rathpith:    '"Offer your pulse to the orb, and the orb answers in fire."',
  lightning_coil:'"Better the storm sing your skin than steel pierce your heart."',
  cloak_defiance:'"Let thought and will absorb the blow before flesh breaks."',
  loreweave:   '"Ten thousand threads of gold bind the elements in check."',
  diallas:     '"Each gem answers a different colour of her madness."',
  inward_eye:  '"When the third eye opens, body, mind, and soul strike as one."',
  heatshiver:  '"Frost cracks first; flame finishes the ruin."',
  abyssus:     '"Power without restraint invites ruin in equal measure."',
  asenaths:    '"One touch steals haste and turns corpses to ruin."',
  facebreaker: '"No weapon weighs down a fist tempered by fury."',
  thunderfist: '"Knuckles wrapped in storm-cloud never strike softly."',
  darkray:     '"Each surge of frenzy lifts the runner further off the earth."',
  bubonic_trail:'"Where the corpse-walker treads, graves open behind."',
  lone_walkers_boots:'"The road ahead is full of peril. A hero is always alone."',
  astramentis: '"Every gift of flesh, spirit, and mind gathered in silver."',
  omni:        '"When all paths are known, no resistance can stand."',
  defiance_dest:'"Fate refuses to claim a heart still stubbornly beating."',
  presence_chay:'"Dreamers fear the void; the sleeper makes it armor."',
  impresence:  '"A lingering dread weighs down every nearby soul."',
  replica_df:  '"A stolen scale still burns with dragonfire mastery."',
  ryslatha:    '"Wild fury swings between mercy and annihilation."',
  perseverance:'"Endure both anvil and gale, and speed follows."',
  arn_anguish: '"Turn steadfast patience into crushing brutality."',
  graven_secret:'"Drink the arcane shock and turn peril into ward."',
  olesya_delight:'"Pain and haste twine together in sweet venom."',
  nimis:       '"Every arrow thrown into the void returns for a second claim."',
  original_sin:'"All light fades into pure, unforgiving darkness."',
  kalandra_touch:'"The lake remembers your other hand and doubles it."',
  call_brother:'"Cold answers storm, and neither spares the prey."',
  ming_heart:  '"Trade flesh for ruinous power."',
  taming:      '"Three elements bound together strike far harder than one."',
  death_rush:  '"Every kill feeds the rush to claim the next."',
  voidfletcher: '"What escapes the bowstring is not an arrow, but a tear in the dark."',
  drillneck: '"A clean point needs no second shot; it simply keeps going."',
  kitava_feast:        '"The insatiable hunger leaves neither bone nor shadow behind."',
  brain_rattler:       '"Thunder finds the shortest path through bone."',
  kongors_rage:        '"A titan\'s fury neither misses nor tires."',
  oro_sacrifice:       '"Feed the blaze with your own frailty."',
  terminus_est:        '"This is the dividing line between quick and dead."',
  voltaxic_rift:       '"Lightning twisted past heaven into pure void."',
  reach_council:       '"Five arrows for five kings who refused to kneel."',
  chin_sol:            '"Closer still, until the feathers brush their chest."',
  arborix:             '"Rooted as oak, swift as falling leaves."',
  tulfall:             '"Power spent becomes speed reborn."',
  nebulis:             '"Beyond the threshold of survival lies boundless ruin."',
  doryani_cat:         '"Gold remembers every storm it conducted."',
  brightbeak:          '"Faster than thought, louder than anvil."',
  bino_knife:          '"A single cut spreads quietly through the feast."',
  divinarius:          '"Each kill widens the blade\'s terrible grace."',
  touch_anguish:       '"Mercy ends where the frost begins."',
  howa:                '"Thought sharpens the claw faster than rage."',
  beltimber:           '"Steel flies widest when the dancer turns."',
  dreamfeather:        '"Lighter than wind, sharper than panic."',
  replica_dream:       '"Weight itself becomes momentum."',
  saffell:             '"Let the spells break like surf against glass."',
  rise_phoenix:        '"What burns down rises brighter."',
  surrender:           '"Every blocked blow pays back in iron."',
  tukohama_fort:       '"Bleed to summon the ancestor\'s wrath."',
  victario_charity:    '"Shared fire burns twice as high."',
  esh_mirror:          '"Reflected lightning strikes back tenfold."',
  mahuxotl:            '"Four vows bound in one merciless bargain."',
  dawnbreaker:         '"Stand in the fire until the dawn yields."',
  titucius:            '"Arrows shatter against unyielding bronze."',
  skirmish:            '"Two sentinels hold the ridge alone."',
  asphyxia_wrath:      '"Winter steals the breath before the arrow hits."',
  blackgleam:          '"Charred arrowheads spark the dry brush."',
  saemus_gift:         '"Crackling insight guides the steady draw."',
  hyrri_ire:           '"The steppe wind cuts deeper than steel."',
  qotf:                '"No hound catches the shadow beneath the pines."',
  cospri_will:         '"Venom lingers where curses settle."',
  the_covenant:        '"Darkness lends strength to those who pay in pulse."',
  fourth_vow:          '"Iron weighs heavier than shadow."',
  utula_hunger:        '"Strip away distraction and feed only the core."',
  cloak_flame:         '"Better ash on the mantle than steel in the heart."',
  incandescent_heart:  '"Light refracts into darker protection."',
  ivory_tower:         '"Thought stands between the venom and the blood."',
  daresso_def:         '"The arena rewards those who answer back."',
  cherrubim:           '"Rot blossoms on blackened silk."',
  gruthkul_pelt:       '"Only bone and fury survive the tundra."',
  skin_loyal:          '"Woven tightly enough to turn away entropy."',
  skin_lords:          '"Every thread remembers a fallen master."',
  bronns_lithe:        '"Step lightly and strike before they blink."',
  death_oath:          '"Silence rots everything that lingers near."',
  restless_ward:       '"Motion heals what stillness erodes."',
  thousand_ribbons:    '"Every scrap carries a blessing."',
  rats_nest:           '"Small targets live longest."',
  fractal_thoughts:    '"Mind multiplies into razor geometry."',
  mindspiral:          '"Pain echoed becomes insight."',
  geofri_crest:        '"Faith crowned in tarnished bronze."',
  black_sun_crest:     '"Eclipse sharpens every gift of flesh."',
  doedre_scorn:        '"Curses stack heavier than iron."',
  wilma_requital:      '"Haste of mind drives haste of hand."',
  devouring_diadem:    '"Consume the fallen to fuel the living."',
  eternal_damnation:   '"Endure the dark and the storm softens."',
  eye_malice:          '"Turn their own wards into weapons."',
  sandstorm_visage:    '"Glass sees the flaw before steel strikes."',
  replica_heatshiver:  '"Ember breaks first; winter claims the rest."',
  hrimsorrow:          '"Frost turns flesh as brittle as glass."',
  shapers_touch:       '"Cosmic weight reshaped to mortal hands."',
  tanu_ahi:            '"Surge forward when blood meets steel."',
  southbound:          '"Leave them shivering on the brink."',
  admirals_arrogance:  '"Authority lands with a clenched fist."',
  painseeker:          '"Every wound rings twice as loud."',
  veruso:              '"Momentum turns iron gloves into siege engines."',
  voidbringer:         '"Power demands a steep draught of ether."',
  sadima:              '"Greedy fingers find the heaviest coin."',
  aurseize:            '"Gilded leather shines brightest in dark vaults."',
  triad_grip:          '"Three hues govern the rising dead."',
  ondar_clasp:         '"Unscathed hands move fastest."',
  deaths_door:         '"No hemorrhage slows a stubborn march."',
  goldwyrm:            '"Treasure follows the heaviest boot."',
  windscream:          '"Two dooms echo under one tread."',
  the_stampede:        '"Nothing slows the thunderous charge."',
  beacon_madness:      '"Walk lightly near the edge of reason."',
  gangs_momentum:      '"Sparks leap where boots strike stone."',
  sin_trek:            '"Balanced strides cross any abyss."',
  rainbowstride:       '"Color deflects the cruelest hex."',
  soul_tether:         '"Steel binds spirit to flesh."',
  bated_breath:        '"Hold still and let the shield knit."',
  hyperboreus:         '"Cold bites deepest into slowed prey."',
  meginord_girdle:     '"Heavy brass anchors the swinging axe."',
  the_ascetic:         '"Simplicity rewards the observant eye."',
  the_magnate:         '"Power gathers around unyielding strength."',
  belt_deceiver:       '"Cowardice hangs heavy around the neck."',
  gluttony:            '"Empty defense leaves room for appetite."',
  carnage_heart:       '"Hunger restores what fury spends."',
  hinekora_sight:      '"No shadow blinds an ancestor\'s gaze."',
  xoph_blood:          '"Everything burns when ash fills the lungs."',
  auls_uprising:       '"Ancient gold lifts the heaviest burden."',
  marylene:            '"Rarely lands, never forgives."',
  ungil_harmony:       '"Steady strikes outweigh wild luck."',
  solstice_vigil:      '"Time hesitates around starry silver."',
  eye_greatwolf:       '"Twin fangs double the blessing."',
  biscos_collar:       '"Silver rings louder around the humble."',
  atziri_foible:       '"Endless wells sustain endless spells."',
  polaric_dev:         '"Fire and frost split the world between them."',
  thiefs_torment:      '"Keep both hands busy stealing life."',
  shav_rev:            '"Twin bands divide mind and ward."',
  dream_fragments:     '"No nightmare freezes a waking soul."',
  le_heup:             '"A little of everything wins most battles."',
  lost_unity:          '"All gates are closed. All dreams are silenced. What could have been..."',
  grace_of_the_goddess:'"In a time of darkness, know that the Draíocht will bring you light."'
};
