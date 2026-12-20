import { state } from '../state/store';



export const UNIQUE_TIERS = {
  0: { id:0, label:'T0 CHASE UNIQUE', color:'#fde047', bg:'#991b1b', beam:'#fde047', beamH:340, weight:0.375 },
  1: { id:1, label:'T1 VERY RARE',    color:'#fb923c', bg:'#9a3412', beam:'#fb923c', beamH:260, weight:8.0  },
  2: { id:2, label:'T2 RARE UNIQUE',  color:'#f59e0b', bg:'#78350f', beam:'#f59e0b', beamH:190, weight:28.0 },
  3: { id:3, label:'T3 UNIQUE',       color:'#d6d3d1', bg:'#44403c', beam:'#d97706', beamH:125, weight:62.5 }
};

export const EQUIP_SLOTS = ['weapon','offhand','helm','chest','gloves','boots','belt','ring1','ring2','amulet'];

export const UNIQUES = [
  { id:'djinn_sash', name:"The Djinn’s Sash", slot:'belt', utier:0, hp:45, elemRes:10, fx:'djinn_sash', affix:"You have 1 permanent Shrine effect (25% chance for 2, excluding Divine Shrine). +45 Life, +10% All Elem Res. Found only in Mirages." },
  // Weapons (20)
  { id:'cospri',      name:"Cospri's Malice",        slot:'weapon',  utier:1, baseId:'jewelled_foil', localFlatCold:[45,95], localAps:12, localCrit:30, int:25, fx:'cospri', affix:"Added 45 to 95 Cold Damage, 12% Increased Attack Speed, 30% Increased Critical Strike Chance. Trigger Ice Nova on Melee Critical Strike (0.25s CD). +25 Intelligence." },
  { id:'mjolner',     name:'Mjölner',                slot:'weapon',  utier:1, baseId:'auric_mace', localPhys:100, localFlatLight:[25,85], str:40, int:30, lightDmgPct:35, fx:'mjolner', affix:"100% Increased Physical Damage, Added 25 to 85 Lightning Damage. 30% chance on Melee Attack Hit to trigger Arc (0.25s CD). +35% Lightning Damage." },
  { id:'quill_rain',  name:'Quill Rain',             slot:'weapon',  utier:3, baseId:'short_bow', localAps:100, projectileSpeed:50, accuracy:180, dex:20, manaOnKill:4, fx:'quill', affix:"100% Increased Attack Speed. +50% Projectile Speed, +180 Accuracy, but 30% Less Damage." },
  { id:'windripper',  name:'Windripper',             slot:'weapon',  utier:2, baseId:'spine_bow', localFlatCold:[55,105], localFlatLight:[20,130], localAps:14, localCrit:35, iiq:15, iir:30, fx:'windripper', affix:"Added 55 to 105 Cold Damage, Added 20 to 130 Lightning Damage, 14% Increased Attack Speed, 35% Increased Critical Strike Chance. +15% IIQ & +30% IIR." },
  { id:'starforge',   name:'Starforge',              slot:'weapon',  utier:1, baseId:'vaal_greatsword', localPhys:240, localFlatPhys:[22,42], localAps:8, hp:95, aoe:20, fx:'starforge', affix:"240% Increased Physical Damage, Added 22 to 42 Physical Damage, 8% Increased Attack Speed. Your Physical Damage can Shock. +20% AoE, +95 Life. Deal no Elemental Damage." },
  { id:'void_bat',    name:'Void Battery',           slot:'weapon',  utier:1, baseId:'prophecy_wand', spellDamage:-40, castSpeed:15, mp:45, maxPower:1, spellCrit:2, fx:'voidbat', affix:"+1 Maximum Power Charge, +25% Increased Spell Damage per Power Charge, -40% Reduced Spell Damage, +15% Cast Speed." },
  { id:'obliteration',name:'Obliteration',           slot:'weapon',  utier:2, baseId:'imbued_wand', extraChaos:18, spellCrit:2, chaosDmgPct:20, fx:'oblit', affix:"Gain 18% of Damage as Extra Chaos Damage. Enemies killed have a 20% chance to explode for 25% of Max Life as Chaos damage." },
  { id:'doomfletch',  name:'Doomfletch',             slot:'weapon',  utier:2, baseId:'royal_bow', localAps:12, localCrit:25, manaRegenRate:40, fx:'doomfletch', affix:"12% Increased Attack Speed, 25% Increased Critical Strike Chance. Bow Attacks gain 30% of Physical Damage as Extra Fire, Cold, and Lightning Damage each (+90% total). Low base Bow damage — scale flat Physical on gear!" },
  { id:'ngamahu',     name:"Ngamahu's Flame",        slot:'weapon',  utier:2, baseId:'despot_axe', localPhys:190, localAps:10, convPhysToFire:50, fireDmgPct:25, fx:'ngamahu', affix:"190% Increased Physical Damage, 10% Increased Attack Speed. 50% of Physical Damage Converted to Fire. 20% chance on Melee Hit to trigger Molten Burst (3 Fireballs for 45% weapon hit damage, 0.15s CD)." },
  { id:'poets_pen',   name:"The Poet's Pen",         slot:'weapon',  utier:2, baseId:'carved_wand', localAps:12, spellLevel:1, fx:'poet', affix:"12% Increased Attack Speed. +1 to Level of Spell Skills. Attacks trigger Arc every 0.30s (scales with CDR)." },
  { id:'voidforge',   name:'Voidforge',              slot:'weapon',  utier:0, baseId:'vaal_greatsword', localPhys:120, localFlatPhys:[20,35], localAps:8, hp:95, aoe:18, fx:'voidforge', affix:"120% Increased Physical Damage, Added 20 to 35 Physical Damage, 8% Increased Attack Speed. Gain +35% More Damage as a Random Element with Attacks. Deal no Non-Elemental Damage." },
  { id:'paradoxica',  name:'Paradoxica',             slot:'weapon',  utier:1, baseId:'jewelled_foil', localPhys:110, localAps:12, localCrit:20, fx:'paradoxica', affix:"110% Increased Physical Damage, 12% Increased Attack Speed, 20% Increased Critical Strike Chance. Attacks with this weapon have 50% chance to deal Double Damage (low base weapon damage — scale flat Added Damage on gear!)." },
  { id:'atziri_disf', name:"Atziri's Disfavour",     slot:'weapon',  utier:1, baseId:'vaal_axe', localPhys:210, localFlatPhys:[35,55], localAps:12, meleeLevel:2, aoe:16, bleedChance:25, physDotMulti:20, fx:'atziri_disf', affix:"210% Increased Physical Damage, Added 35 to 55 Physical Damage, 12% Increased Attack Speed. +2 to Level of Melee Skills, +25% Chance to Bleed, +20% Phys DoT Multi & +16% AoE." },
  { id:'arakaali_fang',name:"Arakaali's Fang",       slot:'weapon',  utier:1, baseId:'ambusher', localPhys:160, localFlatChaos:[40,76], localAps:12, poisonChance:100, chaosDotMulti:20, lifeOnKill:15, fx:'arakaali_fang', affix:"160% Increased Physical Damage, Added 40 to 76 Chaos Damage, 12% Increased Attack Speed. 100% Chance to Poison, +20% Chaos DoT Multi & +15 Life on Kill. Slain poisoned foes erupt in a 6% Max Life Chaos spider burst." },
  { id:'pledge_hands',name:'Pledge of Hands',        slot:'weapon',  utier:2, baseId:'eclipse_staff', spellDamage:45, mp:140, mpPct:25, aoe:20, castSpeed:-10, fx:'pledge_hands', affix:"Greater Spell Echo: +45% Spell Damage, +140 Mana, +25% Increased Max Mana, +20% AoE, -10% Cast Speed." },
  { id:'the_saviour', name:'The Saviour',            slot:'weapon',  utier:1, baseId:'eternal_sword', localPhys:150, localFlatPhys:[14,26], localAps:10, localCrit:20, fx:'the_saviour', affix:"150% Increased Physical Damage, Added 14 to 26 Physical Damage, 10% Increased Attack Speed, 20% Increased Critical Strike Chance. Reflection: Attack Critical Strikes unleash a Mirage Echo bolt for 40% hit damage (0.20s CD)." },
  { id:'deaths_opus', name:"Death's Opus",           slot:'weapon',  utier:2, baseId:'harbinger_bow', localPhys:125, localFlatPhys:[15,30], localAps:6, localCrit:35, bowMulti:50, extraProj:2, fx:'deaths_opus', affix:"125% Increased Physical Damage, Added 15 to 30 Physical Damage, 6% Increased Attack Speed, 35% Increased Critical Strike Chance. +2 Additional Projectiles & +50% Bow Critical Strike Multiplier." },
  { id:'cold_iron',   name:'Cold Iron Point',        slot:'weapon',  utier:2, baseId:'platinum_kris', spellLevel:3, fx:'cold_iron', affix:"+3 to Level of Physical Skills. Deal no Elemental Damage." },
  { id:'wasp_nest',   name:'Wasp Nest',              slot:'weapon',  utier:3, baseId:'imperial_claw', localPhys:130, localFlatChaos:[32,60], localAps:18, localCrit:15, accuracy:160, poisonChance:20, lifeOnHit:8, fx:'wasp_nest', affix:"130% Increased Physical Damage, Added 32 to 60 Chaos Damage, 18% Increased Attack Speed, 15% Increased Critical Strike Chance. +160 Accuracy, +20% Poison Chance & +8 Life on Hit." },
  { id:'sire_shards', name:'Sire of Shards',         slot:'weapon',  utier:2, baseId:'maelstrom_staff', extraProj:4, projectileDamage:35, allAttributes:15, lightRes:15, fx:'sire_shards', affix:"+4 Additional Projectiles (fired in a nova spread), +35% Projectile Damage & +15 All Attributes." },
  // Offhand (7)
  { id:'aegis',       name:'Aegis Aurora',           slot:'offhand', utier:2, armor:320, es:110, block:12, coldRes:30, maxRes:2, elemRes:10, fx:'aegis', affix:"+2% Max Elemental Res, +12% Block. Recover ES equal to 2% of your Armour when Hit (max 10% Max ES per hit)." },
  { id:'squire',      name:'The Squire',             slot:'offhand', utier:0, armor:180, block:10, allAttributes:15, fx:'squire', affix:"One-Handed Weapon Mastery: +25% More Damage with Skills while wielding a One-Handed Weapon." },
  { id:'prism',       name:'Prism Guardian',         slot:'offhand', utier:2, es:75, dex:25, elemRes:18, resEff:25, fx:'prism', affix:"+25% Mana Reservation Efficiency, +18% All Elemental Resistances & +25 Dexterity." },
  { id:'malig_lens',  name:"Maligaro's Lens",        slot:'offhand', utier:3, eva:140, es:60, aoe:25, elemRes:-25, fx:'lens', affix:"+25% Increased Area of Effect, but -25% to All Elemental Resistances." },
  { id:'atziri_refl', name:"Atziri's Reflection",    slot:'offhand', utier:1, es:180, eva:280, int:35, elemRes:18, ailmentReduction:50, fx:'atziri_refl', affix:"Unaffected by Curses/Hexes (50% Reduced Ailment Duration), +180 ES, +280 Evasion, +35 Int & +18% All Elem Res." },
  { id:'svallin',     name:'Svallin',                slot:'offhand', utier:0, armor:260, es:85, block:12, fx:'svallin', affix:"Block Chance is Lucky (rolled twice), but Maximum Block Chance is reduced to 65%." },
  { id:'rathpith',    name:'Rathpith Globe',         slot:'offhand', utier:1, es:110, hpPct:10, block:8, lightRes:25, fx:'rathpith', affix:"Sacrifice 5% of Life when you Cast a Spell. +2% Spell Damage & +0.1% Spell Crit per 100 Max Life (max +120% Spell Dmg / +6% Crit)." },
  // Quivers (5)
  { id:'voidfletcher',    name:'Voidfletcher',        slot:'offhand', utier:0, es:75, coldAttack:26, extraProj:1, projectileSpeed:15, coldRes:25, manaOnKill:12, fx:'voidfletcher', affix:"Void Shot: 25% chance on Bow Hit to unleash a Void Burst for 45% Cold/Chaos AoE damage (0.25s CD), +1 Projectile & +26 Cold Attack Dmg." },
  { id:'rigwalds_quills', name:"Rigwald's Quills",    slot:'offhand', utier:1, projFork:1, projectileDamage:30, projectileSpeed:15, fireRes:25, lifeOnKill:15, fx:'rigwalds_quills', affix:"Projectiles Fork! +30% Projectile Damage, +15% Projectile Speed, +25% Fire Res & +15 Life on Kill." },
  { id:'signal_fire',     name:'The Signal Fire',     slot:'offhand', utier:2, convPhysToFire:50, fireAttack:18, manaOnKill:8, fx:'signal_fire', affix:"50% of Physical Damage Converted to Fire & Gain 20% of Physical Damage as Extra Fire Damage." },
  { id:'soul_strike',     name:'Soul Strike',         slot:'offhand', utier:2, es:110, chaosAttack:20, dex:25, attackSpeed:10, fx:'soul_strike', affix:"+110 Energy Shield, +20 Chaos Attack Dmg, +40% Faster ES Recharge Rate & 50% Faster Start of ES Recharge (1.5s delay)." },
  { id:'drillneck',       name:'Drillneck',           slot:'offhand', utier:3, hp:55, eva:180, pierce:1, attackSpeed:10, physAttack:14, fx:'drillneck', affix:"Arrows Pierce +1 Additional Target & Deal +15% More Damage with Piercing Bow Hits." },
  // Body Armor (12)
  { id:'inpulsa',     name:"Inpulsa's Broken Heart", slot:'chest',   utier:1, hp:75, eva:240, es:95, lightDmgPct:30, shockEffectMod:25, fx:'inpulsa', affix:"Shocked enemies explode on death for 6% of Max Life as Lightning damage. +25% Shock Effect." },
  { id:'tabula',      name:'Tabula Rasa',            slot:'chest',   utier:3, skillLvl:1, fx:'tabula', affix:"+1 to Level of all Active Skills (zero defenses — pure leveling/early-map offensive robe)." },
  { id:'kaoms',       name:"Kaom's Heart",           slot:'chest',   utier:1, hp:750, armor:420, fireDmgPct:35, resEff:-15, fx:'kaoms', affix:"+750 Maximum Life, +420 Armour & +35% Fire Damage, but -15% Mana Reservation Efficiency (No Sockets downside)." },
  { id:'shavs',       name:"Shavronne's Wrappings",  slot:'chest',   utier:1, es:320, spellDamage:30, lightRes:35, esPct:20, fx:'shavs', affix:"+320 Energy Shield, +20% Increased ES, +30% Spell Damage & +35% Lightning Res. Chaos Damage does not bypass ES." },
  { id:'carcass',     name:'Carcass Jack',           slot:'chest',   utier:2, hp:65, eva:260, es:85, aoe:30, dmgPct:22, elemRes:12, fx:'carcass', affix:"+30% Increased Area of Effect, +22% Global Damage, +65 Life & +12% All Elem Res." },
  { id:'belly',       name:'Belly of the Beast',     slot:'chest',   utier:2, armor:220, eva:220, hpPct:30, elemRes:12, flaskRecovery:25, fx:'belly', affix:"+30% Increased Maximum Life, +12% All Elem Res & +25% Flask Life Recovery." },
  { id:'lightning_coil', name:'Lightning Coil',      slot:'chest',   utier:2, hp:70, armor:260, eva:260, physDr:14, lightRes:-45, fx:'lightning_coil', affix:"Converts Physical hits taken to Lightning (+14% Phys DR), but -45% Lightning Resistance." },
  { id:'cloak_defiance', name:'Cloak of Defiance',   slot:'chest',   utier:2, eva:240, es:110, mp:140, manaRegenRate:40, fx:'cloak_defiance', affix:"Grants Mind Over Matter (30% of damage taken from Mana before Life), +140 Mana & +40% Mana Regen Rate." },
  { id:'brass_dome',  name:'The Brass Dome',         slot:'chest',   utier:1, armor:1150, maxRes:3, fx:'brass_dome', affix:"+1150 Armour, +3% Max Elemental Resistances & Take No Extra Damage from Critical Strikes. Strength grants no bonus to Maximum Life." },
  { id:'loreweave',   name:'Loreweave',              slot:'chest',   utier:1, hp:55, es:55, allAttributes:15, physAttack:10, crit:2, fireDmgPct:20, coldDmgPct:20, lightDmgPct:20, elemRes:15, fx:'loreweave', affix:"Your Maximum Elemental Resistances are set to 78% (cannot be raised or lowered). +15 All Attributes & balanced Elemental/Life/ES stats." },
  { id:'farruls_fur', name:"Farrul's Fur",           slot:'chest',   utier:1, hp:90, armor:240, eva:280, attackSpeed:12, frenzyOnHit:20, powerOnCrit:20, chargeDurPct:30, fx:'farruls_fur', affix:"Aspect of the Cat: +20% Frenzy on Hit, +20% Power on Crit, +30% Charge Duration & +12% Attack Speed." },
  { id:'diallas',     name:"Dialla's Malefaction",   slot:'chest',   utier:1, es:130, skillLvl:2, fx:'diallas', affix:"+2 to Level of all Active Skills (minimal defenses, zero Life/Res)." },
  // Helmets (8)
  { id:'goldrim',     name:'Goldrim',                slot:'helm',    utier:3, eva:55, elemRes:35, iir:10, fx:'goldrim', affix:"+35% to All Elemental Resistances (does NOT grant Chaos Resistance) & +10% IIR." },
  { id:'crown_eyes',  name:'Crown of Eyes',          slot:'helm',    utier:2, es:140, accuracy:240, physLeech:1, manaLeech:1, fx:'crown_eyes', affix:"Increases and Reductions to Spell Damage also apply to Attacks at 150% of their value. +240 Accuracy & +1% Life/Mana Leech." },
  { id:'starkonja',   name:"Starkonja's Head",       slot:'helm',    utier:3, hp:85, eva:240, dex:40, attackSpeed:10, attackCrit:2, fx:'starkonja', affix:"+85 Life, +40 Dexterity, +10% Attack Speed & +2% Attack Crit." },
  { id:'devoto',      name:"Devoto's Devotion",      slot:'helm',    utier:3, armor:220, eva:220, dex:45, moveSpeed:20, attackSpeed:14, chaosRes:20, physDmgPct:-10, fx:'devoto', affix:"+20% Movement Speed, +14% Attack Speed, +45 Dex, +20% Chaos Res, but -10% Reduced Physical Damage." },
  { id:'inward_eye',  name:'Crown of the Inward Eye',slot:'helm',    utier:1, armor:220, es:110, hpPct:12, mpPct:12, esPct:12, fx:'inward_eye', affix:"Transfiguration of Soul, Body & Mind: Increases to Max Life, Mana & ES also apply to Global Damage at 30% of their value." },
  { id:'heatshiver',  name:'Heatshiver',             slot:'helm',    utier:1, armor:140, eva:140, manaRegenRate:35, fireRes:25, coldRes:25, fx:'heatshiver', affix:"Gain 15% of Cold Damage as Extra Fire vs Chilled enemies (30% vs Frozen enemies). +25% Fire & Cold Res." },
  { id:'abyssus',     name:'Abyssus',                slot:'helm',    utier:2, armor:280, allAttributes:20, physAttack:30, critMulti:90, fx:'abyssus', affix:"+30 Added Phys Attack Dmg & +90% Melee Crit Multiplier, but you take 40% Increased Physical Hit Damage!" },
  { id:'alpha_howl',  name:"Alpha's Howl",           slot:'helm',    utier:2, eva:240, coldRes:25, resEff:16, avoidSlow:100, fx:'alpha_howl', affix:"+16% Mana Reservation Efficiency, +25% Cold Res & Cannot be Frozen/Slowed (100% Avoid Slow)." },
  // Gloves (7)
  { id:'acuity',      name:"Atziri's Acuity",        slot:'gloves',  utier:1, armor:220, hp:65, int:45, crit:3, fx:'acuity', affix:"Leech from Critical Strikes is Instant. +65 Life, +45 Intelligence & +3% Crit Chance." },
  { id:'malig_glv',   name:"Maligaro's Virtuosity",  slot:'gloves',  utier:2, eva:140, dex:25, attackSpeed:5, crit:2, fx:'maligaro', affix:"Your Critical Strike Multiplier is set to 300% (cannot be raised or lowered). +25 Dex, +5% Attack Speed & +2% Crit." },
  { id:'interrogation', name:'The Interrogation', slot:'amulet', utier:1, elemRes:10, fx:'interrogation', affix:"Secrets of Suffering: Crits inflict Scorch, Brittle and Sap. Cannot Ignite, Chill, Freeze or Shock. +10% All Elem Res." },
  { id:'yoke', name:'Yoke of Suffering', slot:'amulet', utier:1, fireRes:15, coldRes:15, lightRes:15, ailmentDuration:15, fx:'yoke', affix:"Elemental Damage can Shock. Enemies take 5% Increased Damage per Ailment type on them. +15% Fire/Cold/Lightning Res." },
  { id:'legacy_fury', name:'Legacy of Fury', slot:'boots', utier:1, armor:220, es:75, moveSpeed:25, fx:'legacy_fury', affix:"Scorch nearby enemies, +35% Increased Scorch Effect, and Scorched foes explode on death for 6% of Max Life as Fire damage." },
  { id:'volkuur', name:"Volkuur's Guidance", slot:'gloves', utier:2, eva:160, es:55, hp:55, attackSpeed:12, poisonChance:20, ailmentDuration:-35, fx:'volkuur', affix:"Elemental Damage can Poison & +20% Poison Chance, but -35% Reduced Ailment Duration." },
  { id:'haemo',       name:'Haemophilia',            slot:'gloves',  utier:2, armor:160, str:25, bleedChance:25, fx:'haemo', affix:"+25% Chance to Bleed, +25% Increased Bleed Damage. Bleeding enemies explode on death for 5% of Max Life as Physical damage." },
  { id:'asenaths',    name:"Asenath's Gentle Touch", slot:'gloves',  utier:1, es:65, int:25, hp:65, mp:65, explodePct:4, fx:'asenaths', affix:"All Hits Chill enemies & Slain enemies explode for 4% of Max Life as Physical damage." },
  { id:'shadows_dust',name:'Shadows and Dust',       slot:'gloves',  utier:2, eva:140, es:55, crit:2, critMulti:25, moveSpeed:10, fx:'shadows_dust', affix:"Rampage Assassin: +2% Crit Chance, +25% Crit Multiplier & +10% Movement Speed." },
  { id:'facebreaker', name:'Facebreaker',            slot:'gloves',  utier:2, armor:140, critMulti:45, fx:'facebreaker', affix:"+45% Crit Multi & +35% More Physical Melee Damage (Melee skills only; zero Life/Res/Speed)." },
  { id:'thunderfist', name:'Thunderfist',            slot:'gloves',  utier:2, eva:160, es:75, lightAttack:32, lightSpell:32, shockEffectMod:20, shockChance:25, fx:'thunderfist', affix:"+32 Added Lightning Damage to Attacks & Spells, +25% Shock Chance & +20% Shock Effect." },
  // Boots (6)
  { id:'seven_league',name:'Seven-League Step',      slot:'boots',   utier:2, eva:45, moveSpeed:50, fx:'seven', affix:"+50% Increased Movement Speed (zero Life, zero Resistances)." },
  { id:'ralakesh',    name:"Ralakesh's Impatience",  slot:'boots',   utier:1, eva:110, es:45, moveSpeed:15, chaosRes:20, fx:'ralakesh', affix:"Count as having Maximum Endurance, Frenzy & Power Charges. +15% Move Speed & +20% Chaos Res." },
  { id:'skyforth',    name:'Skyforth',               slot:'boots',   utier:1, es:75, mp:100, moveSpeed:30, resEff:12, powerOnCrit:25, fx:'skyforth', affix:"+30% Move Speed, +100 Mana, +12% Reservation Efficiency & 25% Power Charge on Crit. You have no Life Regeneration." },
  { id:'darkray',     name:'Darkray Vectors',        slot:'boots',   utier:2, eva:180, lightRes:30, maxFrenzy:1, moveSpeed:5, dodge:2, fx:'darkray', affix:"+1 Maximum Frenzy Charge, +30% Lightning Res & +5% Move Speed (+5% extra Move Speed & +2% Dodge per Frenzy Charge)." },
  { id:'kaoms_roots', name:"Kaom's Roots",           slot:'boots',   utier:2, hp:180, armor:160, fx:'kaoms_roots', affix:"+180 Maximum Life, Immune to Slow/Hinder & Freeze (Unwavering Stance: You Cannot Evade — Evasion is 0). Zero Movement Speed!" },
  { id:'bubonic_trail',name:'Bubonic Trail',         slot:'boots',   utier:1, hp:70, armor:140, es:55, moveSpeed:28, hpPct:6, explodePct:5, fx:'bubonic_trail', affix:"Death Walk: +28% Move Speed, +6% Max Life & Slain enemies erupt for 5% Max Life as Fire/Chaos damage." },
  { id:'lone_walkers_boots', name:"Lone Walker's Boots", slot:'boots', utier:0, eva:425, speed:122, auraEffAt4Auras:22, auraEffPer3PctRes:1, rollRandomAura:true, fx:'lone_walkers_boots', affix:'Grants a random Lv. 20 Aura (0% Mana Res), +(15–30)% Aura Effect at 4+ Auras & +1% Aura Effect per 3% Mana Reserved!' },
  // Belts (9)
  { id:'headhunter',  name:'Headhunter',             slot:'belt',    utier:0, str:45, dex:45, hp:55, fx:'headhunter', affix:"Killing a Rare steals its unique mods (1 copy per mod, 20s duration, refreshes on re-steal). +45 Str, +45 Dex, +55 Life." },
  { id:'mageblood',   name:'Mageblood',              slot:'belt',    utier:0, dex:40, fireRes:20, coldRes:20, fx:'mageblood', affix:"Heavy Utility Belt: +40 Dex, +20% Fire/Cold Res, auto-Life Flask (<45% HP) & 4 permanent Mage's Legacies (duplicate effect bonus tuned to 15–25% per duplicate)!" },
  { id:'eternity',    name:'Eternity',               slot:'belt',    utier:0, hp:115, fx:'eternity',  affix:'Wayfarer of Eternity: Chance on kill for Eternal Morale, Nightmare, Shadow & Guard stacks (45s), & on Rare/Boss kill for Eternal Reign (+10% More Dmg & Size, max 10)!' },
  { id:'dyadian',     name:'Dyadian Dawn',           slot:'belt',    utier:2, hp:75, fireRes:30, coldRes:30, fasterIgnite:35, fx:'dyadian', affix:"Ignites deal damage 35% faster, +75 Life, +30% Fire & Cold Res. Deal no Physical Damage with Attacks." },
  { id:'ryslatha',    name:"Ryslatha's Coil",        slot:'belt',    utier:1, str:35, hp:90, stunChance:20, fx:'ryslatha', affix:"Wild Strikes: Attacks have 50% chance for +30% More Damage and 50% chance for -20% Less Damage. +90 Life & +35 Str." },
  { id:'perseverance',name:'Perseverance',           slot:'belt',    utier:2, hp:55, armorPct:15, evaPct:15, coldRes:25, fx:'perseverance', affix:"Permanent Onslaught (+15% Attack/Cast/Move Speed) & +1% Attack Damage per 200 of the lower of Armour or Evasion (max +80%)." },
  { id:'darkness_enth',name:'Darkness Enthroned',    slot:'belt',    utier:2, hp:70, physFlat:12, crit:2, critMulti:22, elemRes:10, ailmentReduction:30, fx:'darkness_enth', affix:"Abyssal Twin Sockets (+75% Jewel Effect): Balanced Life, Flat Phys, Crit, All Elem Res & 30% Reduced Ailment Duration." },
  { id:'arn_anguish', name:"Arn's Anguish",          slot:'belt',    utier:1, armor:220, fireRes:30, maxEnd:1, armorPct:15, fx:'arn_anguish', affix:"Brutal Charges: +1 Max Endurance Charge. Each Endurance Charge grants +3% Chance to Deal Double Damage instead of Phys/Elem DR!" },
  { id:'graven_secret',name:"Graven's Secret",       slot:'belt',    utier:1, es:85, lightRes:30, maxPower:1, esPct:15, fx:'graven_secret', affix:"Absorption Charges: +1 Max Power Charge. Each Power Charge grants +3% Elem DR & +4 ES/s Regen instead of Crit Chance!" },
  { id:'olesya_delight',name:"Olesya's Delight",     slot:'belt',    utier:1, eva:220, coldRes:30, maxFrenzy:1, evaPct:15, fx:'olesya_delight', affix:"Affliction Charges: +1 Max Frenzy Charge. Each Frenzy Charge grants +8% More Ailment & DoT Damage instead of More Hit Damage!" },
  // Amulets & Rings (19)
  { id:'ashes',       name:'Ashes of the Stars',     slot:'amulet',  utier:0, skillLvl:1, resEff:12, cdr:15, aoe:12, fx:'ashes', affix:"+1 to Level of all Active Skills, +12% Mana Reservation Efficiency, +15% CDR & +12% AoE." },
  { id:'badge',       name:'Badge of Brotherhood',   slot:'amulet',  utier:1, allAttributes:10, cdr:15, moveSpeed:10, fx:'badge', affix:"Your Maximum Frenzy Charges is equal to your Maximum Power Charges! +15% Cooldown Recovery & +10% Move Speed." },
  { id:'astramentis', name:'Astramentis',            slot:'amulet',  utier:2, allAttributes:95, fx:'astramentis', affix:"+95 to All Attributes (scales Life, Mana, ES%, Evasion% & Accuracy natively!)." },
  { id:'omni',        name:'Crystallised Omniscience',slot:'amulet', utier:0, allAttributes:20, fx:'omni', affix:"Modifiers to Attributes apply to Omniscience instead (attributes no longer grant Life/Mana/ES%/Eva%/Acc). Gain +1% All Elem Res & +0.8% More Elemental Damage (max +35%) per 15 Omniscience!" },
  { id:'defiance_dest',name:'Defiance of Destiny',   slot:'amulet',  utier:0, hp:75, elemRes:18, fx:'defiance_dest', affix:"Gain 15% of Missing Unreserved Life before being Hit by an Enemy. +75 Life & +18% All Elemental Res." },
  { id:'stranglegasp',name:'Stranglegasp',           slot:'amulet',  utier:1, hp:45, dmgPct:18, atkSpd:8, elemRes:14, aoe:12, crit:2, fx:'stranglegasp', affix:"Quadruple Anointed: Broad, balanced notable bonuses (+45 Life, +18% Dmg, +8% Speed, +14% Elem Res, +12% AoE, +2% Crit)." },
  { id:'presence_chay',name:'Presence of Chayula',   slot:'amulet',  utier:1, chaosRes:60, iir:20, allAttributes:15, fx:'presence_chay', affix:"20% of Maximum Life is Converted to Energy Shield, +60% Chaos Resistance & +20% IIR." },
  { id:'impresence',  name:'Impresence',             slot:'amulet',  utier:2, hp:60, chaosRes:20, physDotMulti:18, chaosDotMulti:18, resEff:14, hpRegen:12, fx:'impresence', affix:"Maddening Presence: +14% Reservation Efficiency, +18% Phys & Chaos DoT Multi, +60 Life & +20% Chaos Res." },
  { id:'replica_df',  name:"Replica Dragonfang's Flight", slot:'amulet', utier:1, skillLvl:2, elemRes:8, resEff:8, manaCost:-4, fx:'replica_df', affix:"+2 to Level of all Active Skills, +8% All Elem Res, +8% Reservation Efficiency & -4 Mana Cost of Skills." },
  { id:'bereks',      name:"Berek's Respite",        slot:'ring1',   utier:2, fireFlat:14, lightFlat:14, fireDmgPct:22, lightDmgPct:22, fireRes:15, lightRes:15, fx:'bereks', affix:"Ignite & Shock spread 180px on Kill! +14 Added Fire & Lightning Dmg, +22% Fire/Lightning Dmg & +15% Fire/Lightning Res." },
  { id:'ventors',     name:"Ventor's Gamble",        slot:'ring2',   utier:1, hp:45, fireRes:25, coldRes:25, lightRes:25, iiq:10, iir:30, resEff:8, fx:'ventors', affix:"High-Variance Gambler's Ring: +10% IIQ, +30% IIR, +45 Life, Elemental Resists & +8% ResEff (wide roll ranges on Divine)." },
  { id:'praxis',      name:'Praxis',                 slot:'ring1',   utier:3, mp:55, mpRegen:6, manaCost:-7, fx:'praxis', affix:"-7 to Total Mana Cost of Skills, +55 Max Mana & +6 Mana Regen/s." },
  { id:'nimis',       name:'Nimis',                  slot:'ring1',   utier:0, dex:35, fx:'nimis', affix:"Projectiles return to you for +35% More Projectile Damage (Projectile skills only), but fire in random directions. +35 Dexterity." },
  { id:'original_sin',name:'Original Sin',           slot:'ring2',   utier:0, convElemToChaos:100, fx:'original_sin', affix:"All Elemental Damage is Converted to Chaos Damage. Nearby Enemies' Chaos Resistance is 0 (+15% More Chaos Hit Damage)." },
  { id:'kalandra_touch',name:"Kalandra's Touch",     slot:'ring2',   utier:0, fx:'kalandra_touch', affix:"Reflects your other Ring: Duplicates all stats & implicits of your other equipped Ring!" },
  { id:'call_brother',name:'Call of the Brotherhood',slot:'ring1',   utier:2, int:25, manaRegenRate:35, coldRes:15, lightRes:15, lightDmgPct:20, convLightToCold:40, fx:'call_brother', affix:"40% of Lightning Damage Converted to Cold, +20% Lightning Dmg, +35% Mana Regen Rate & +25% Shock Chance on Frozen/Chilled foes." },
  { id:'ming_heart',  name:"Ming's Heart",           slot:'ring1',   utier:2, chaosRes:45, extraChaos:22, hpPct:-20, esPct:-20, fx:'ming_heart', affix:"Gain 22% of Damage as Extra Chaos Damage & +45% Chaos Res, but -20% Reduced Maximum Life & Energy Shield!" },
  { id:'taming',      name:'The Taming',             slot:'ring2',   utier:1, elemRes:25, elementalAttack:25, igniteChance:10, shockChance:10, fx:'taming', affix:"+25% All Elemental Res, +25% Elemental Attack Dmg & +20% Increased Elemental Damage per Elemental Ailment type on the enemy." },
  { id:'death_rush',  name:'Death Rush',             slot:'ring1',   utier:2, armor:160, accuracy:180, chaosRes:20, lifeOnKill:25, fx:'death_rush', affix:"Gain Adrenaline for 3s on Kill (+15% Attack/Cast/Move Speed, +25% Damage & +5% Phys DR). +160 Armour, +180 Accuracy, +20% Chaos Res & +25 Life on Kill." },
];

export const MAGES_LEGACIES = {
  amethyst:    { id:'amethyst',    name:'Legacy of Amethyst',    icon:'\uE13B', color:'#c084fc', desc:'+55% Chaos Resistance', stats:{ chaosRes:55 } },
  basalt:      { id:'basalt',      name:'Legacy of Basalt',      icon:'\uE125', color:'#94a3b8', desc:'+35% Armour', stats:{ armorPct:35 } },
  bismuth:     { id:'bismuth',     name:'Legacy of Bismuth',     icon:'\uE125', color:'#38bdf8', desc:'+45% All Elemental Resistances', stats:{ elemRes:45 } },
  diamond:     { id:'diamond',     name:'Legacy of Diamond',     icon:'\uE113', color:'#fde047', desc:'+4% Crit Chance & +25% Crit Multiplier', stats:{ crit:4, critMulti:25 } },
  gold:        { id:'gold',        name:'Legacy of Gold',        icon:'\uE108', color:'#fbbf24', desc:'+45% Item Rarity', stats:{ iir:45 } },
  granite:     { id:'granite',     name:'Legacy of Granite',     icon:'\uE105', color:'#cbd5e1', desc:'+650 Armour', stats:{ armor:650 } },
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
  cospri:      '"Winter answers the swift blade before blood hits the stone."',
  mjolner:     '"Raise the storm-forged hammer and the sky itself obeys."',
  quill:       '"Ten arrows loosed before the bowstring ceases its hum."',
  windripper:  '"Cold wind strips both frostbitten flesh and hidden treasure."',
  starforge:   '"Tempered in a dying sun; even steel carries the spark."',
  voidbat:     '"Power spirals inward until every spark becomes a star."',
  oblit:       '"Nothing remains of the fallen save an echoing void burst."',
  doomfletch:  '"One arrow drawn; fire, frost, and thunder all answer."',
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
  skyforth:    '"Step above the earth and drink the ether with each stride."',
  headhunter:  '"A trophy rack of stolen horrors, each pulse hungry for more."',
  mageblood:   '"Elixirs flow ceaselessly through enchanted silver veins."',
  eternity:    '"My champion, my warrior, and my lover. Please become solid when your love is at the highest temperature. It\'s the only way that your love will last forever."',
  dyadian:     '"Dawn breaks swiftly—and burns twice as fiercely."',
  ashes:       '"From starlight reduced to ash, every gem burns brighter."',
  badge:       '"Twin vows bind speed of foot to speed of thought."',
  bereks:      '"Fire feeds storm, storm feeds fire, until none survive."',
  ventors:     '"Fortune and ruin spin together on a gambler\'s brass ring."',
  praxis:      '"Effortless mastery wastes neither breath nor mana."',
  voidforge:   '"An empty star drinks blood and breathes every element."',
  paradoxica:  '"Truth and lie strike together, doubling the wound."',
  atziri_disf: '"Vaal steel remembers every queen\'s triumph in crimson."',
  arakaali_fang:'"From silent silk, a thousand venomous children wake."',
  pledge_hands:'"Words spoken twice echo louder than thunder."',
  the_saviour: '"Stand beside yourself; one blade is never enough."',
  deaths_opus: '"Three black arrows sing the final measure."',
  cold_iron:   '"Forged without flame to sharpen every spell."',
  wasp_nest:   '"One sting is warning; a swarm is certainty."',
  sire_shards: '"A shattered prism scatters fury to every corner."',
  atziri_refl: '"No curse survives a mirror forged for a queen."',
  svallin:     '"Even fate turns aside when the ash-oak shield rises."',
  rathpith:    '"Offer your pulse to the orb, and the orb answers in fire."',
  lightning_coil:'"Better the storm sing your skin than steel pierce your heart."',
  cloak_defiance:'"Let thought and will absorb the blow before flesh breaks."',
  brass_dome:  '"No sudden strike pierces a fortress of living bronze."',
  loreweave:   '"Ten thousand threads of gold bind the elements in check."',
  farruls_fur: '"Silent as shadow, swift as the hunting beast."',
  diallas:     '"Each gem answers a different colour of her madness."',
  inward_eye:  '"When the third eye opens, body, mind, and soul strike as one."',
  heatshiver:  '"Frost cracks first; flame finishes the ruin."',
  abyssus:     '"Power without restraint invites ruin in equal measure."',
  alpha_howl:  '"The pack hears the call and spares no breath."',
  asenaths:    '"One touch steals haste and turns corpses to ruin."',
  shadows_dust:'"Between heartbeat and shadow, the blade already fell."',
  facebreaker: '"No weapon weighs down a fist tempered by fury."',
  thunderfist: '"Knuckles wrapped in storm-cloud never strike softly."',
  darkray:     '"Each surge of frenzy lifts the runner further off the earth."',
  kaoms_roots: '"Stand as stone; neither frost nor terror moves you."',
  bubonic_trail:'"Where the corpse-walker treads, graves open behind."',
  lone_walkers_boots:'"The road ahead is full of peril. A hero is always alone."',
  astramentis: '"Every gift of flesh, spirit, and mind gathered in silver."',
  omni:        '"When all paths are known, no resistance can stand."',
  defiance_dest:'"Fate refuses to claim a heart still stubbornly beating."',
  stranglegasp:'"Four vows knotted tightly around a single throat."',
  presence_chay:'"Dreamers fear the void; the sleeper makes it armour."',
  impresence:  '"A lingering dread weighs down every nearby soul."',
  replica_df:  '"A stolen scale still burns with dragonfire mastery."',
  ryslatha:    '"Wild fury swings between mercy and annihilation."',
  perseverance:'"Endure both anvil and gale, and speed follows."',
  darkness_enth:'"Twin abyssal eyes stare back with doubled hunger."',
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
  rigwalds_quills: '"One shaft for the wolf, two for the pack behind it."',
  signal_fire: '"Light one arrow on the ridge and the whole valley answers in flame."',
  soul_strike: '"Strike from the shadow and let the ward mend before they turn."',
  drillneck: '"A clean point needs no second shot; it simply keeps going."'
};
