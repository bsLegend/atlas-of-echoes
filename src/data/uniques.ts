import { state } from '../state/store';



export const UNIQUE_TIERS = {
  0: { id:0, label:'T0 CHASE UNIQUE', color:'#fde047', bg:'#991b1b', beam:'#fde047', beamH:340, weight:0.375 },
  1: { id:1, label:'T1 VERY RARE',    color:'#fb923c', bg:'#9a3412', beam:'#fb923c', beamH:260, weight:8.0  },
  2: { id:2, label:'T2 RARE UNIQUE',  color:'#f59e0b', bg:'#78350f', beam:'#f59e0b', beamH:190, weight:28.0 },
  3: { id:3, label:'T3 UNIQUE',       color:'#d6d3d1', bg:'#44403c', beam:'#d97706', beamH:125, weight:62.5 }
};

export const EQUIP_SLOTS = ['weapon','offhand','helm','chest','gloves','boots','belt','ring1','ring2','amulet'];

export const UNIQUES = [
  { id:'djinn_sash', name:"The Djinn’s Sash", slot:'belt', utier:0, fx:'djinn_sash', affix:'You have 1–2 permanent Shrine effects. Found only in Mirages.' },
  // Weapons (20)
  { id:'cospri',      name:"Cospri's Malice",        slot:'weapon',  utier:1, dmg:18, crit:6, speed:18, fx:'cospri',     affix:'Melee Crits trigger Ice Nova!' },
  { id:'mjolner',     name:'Mjölner',                slot:'weapon',  utier:1, dmg:22, hp:30,            fx:'mjolner',    affix:'Hits trigger Arc Lightning!' },
  { id:'quill_rain',  name:'Quill Rain',             slot:'weapon',  utier:3, dmg:8,  atkSpd:100,       fx:'quill',      affix:'+100% Attack Speed, -25% Damage' },
  { id:'windripper',  name:'Windripper',             slot:'weapon',  utier:2, dmg:16, crit:6, iiq:30, iir:40, convPhysToCold:40, fx:'windripper', affix:'Converts 40% of Phys Dmg to Cold, +30% IIQ & +40% IIR' },
  { id:'starforge',   name:'Starforge',              slot:'weapon',  utier:1, dmg:32, hp:55, aoe:25,    fx:'starforge',  affix:'Massive Phys Dmg & Phys can Shock' },
  { id:'void_bat',    name:'Void Battery',           slot:'weapon',  utier:1, dmg:18, mp:45, crit:7,    fx:'voidbat',    affix:'+45% Spell Dmg & +7% Crit' },
  { id:'obliteration',name:'Obliteration',           slot:'weapon',  utier:2, dmg:17, crit:4,           fx:'oblit',      affix:'Enemies explode for 20% HP Chaos dmg!' },
  { id:'doomfletch',  name:'Doomfletch',             slot:'weapon',  utier:2, dmg:20, crit:5,           fx:'doomfletch', affix:'Adds 80% Phys as extra Random Element' },
  { id:'ngamahu',     name:"Ngamahu's Flame",        slot:'weapon',  utier:2, dmg:24, hp:35, convPhysToFire:50, fx:'ngamahu',    affix:'Converts 50% of Phys Dmg to Fire & Melee hits launch Molten Fireballs!' },
  { id:'poets_pen',   name:"The Poet's Pen",         slot:'weapon',  utier:2, dmg:16, atkSpd:20,        fx:'poet',       affix:'Attacks trigger Arc every 250ms!' },
  { id:'voidforge',   name:'Voidforge',              slot:'weapon',  utier:0, dmg:36, hp:85, aoe:22, crit:5, atkSpd:14, fx:'voidforge',     affix:'Gain +55% More Random Elemental Damage on all hits!' },
  { id:'paradoxica',  name:'Paradoxica',             slot:'weapon',  utier:1, dmg:24, atkSpd:18, crit:5, dmgPct:20,     fx:'paradoxica',    affix:'Skills have 35% chance to deal Double Damage!' },
  { id:'atziri_disf', name:"Atziri's Disfavour",     slot:'weapon',  utier:1, dmg:38, skillLvl:2, aoe:24, dotMulti:35,  fx:'atziri_disf',   affix:'+2 All Skill Levels, +24% AoE & +35% DoT Multiplier' },
  { id:'arakaali_fang',name:"Arakaali's Fang",       slot:'weapon',  utier:1, dmg:21, atkSpd:22, dotMulti:45, explodePct:10, lifeOnKill:24, fx:'arakaali_fang', affix:'Raise Spiders: +45% DoT Multi, Poison on hit & Chaos burst on kill!' },
  { id:'pledge_hands',name:'Pledge of Hands',        slot:'weapon',  utier:2, dmg:24, mp:140, dmgPct:48, aoe:28, mpRegen:16, fx:'pledge_hands', affix:'Greater Spell Echo: +48% Damage, +28% Area of Effect & +140 Mana' },
  { id:'the_saviour', name:'The Saviour',            slot:'weapon',  utier:1, dmg:26, crit:6, atkSpd:16, critMulti:35,   fx:'the_saviour',   affix:'Reflection: Critical Strikes unleash a Mirage Echo bolt at foes!' },
  { id:'deaths_opus', name:"Death's Opus",           slot:'weapon',  utier:2, dmg:22, crit:5, critMulti:75, extraProj:2, atkSpd:10, fx:'deaths_opus', affix:'+2 Additional Projectiles & +75% Critical Strike Multiplier!' },
  { id:'cold_iron',   name:'Cold Iron Point',        slot:'weapon',  utier:2, dmg:16, skillLvl:3, dotMulti:25,          fx:'cold_iron',     affix:'+3 to Level of all Active Skills & +25% DoT Multiplier!' },
  { id:'wasp_nest',   name:'Wasp Nest',              slot:'weapon',  utier:3, dmg:18, atkSpd:24, crit:5, dotMulti:32, leech:4, fx:'wasp_nest', affix:'Venomous Claw: Fast attacks, +32% DoT Multi & +4% Life Leech' },
  { id:'sire_shards', name:'Sire of Shards',         slot:'weapon',  utier:2, dmg:20, extraProj:4, projChain:1, dmgPct:25, res:15, fx:'sire_shards', affix:'+4 Additional Projectiles & +1 Projectile Chain!' },
  // Offhand (7)
  { id:'aegis',       name:'Aegis Aurora',           slot:'offhand', utier:2, es:90, armor:120, res:15, fx:'aegis',      affix:'Recover 25% ES when hit' },
  { id:'squire',      name:'The Squire',             slot:'offhand', utier:0, dmgPct:30, hp:35,         fx:'squire',     affix:'+30% More Damage for all skills' },
  { id:'prism',       name:'Prism Guardian',         slot:'offhand', utier:2, res:35, atkSpd:20, es:45, fx:'prism',      affix:'+35% All Res & +20% Cast/Atk Speed' },
  { id:'malig_lens',  name:"Maligaro's Lens",        slot:'offhand', utier:3, aoe:40, hp:30,            fx:'lens',       affix:'+40% Increased Area of Effect' },
  { id:'atziri_refl', name:"Atziri's Reflection",    slot:'offhand', utier:1, es:145, eva:145, res:30, critMulti:35, dmgPct:22, fx:'atziri_refl', affix:'Golden Mirror: +145 ES, +30% All Res & +35% Crit Multiplier' },
  { id:'svallin',     name:'Svallin',                slot:'offhand', utier:0, hp:85, armor:180, physDr:14, res:25, fx:'svallin', affix:'Lucky Block Bulwark: 25% chance to negate incoming hits completely!' },
  { id:'rathpith',    name:'Rathpith Globe',         slot:'offhand', utier:1, es:125, hpPct:14, crit:7, dmgPct:36, hpRegen:18, fx:'rathpith', affix:'Blood Sacrifice: +14% Max Life, +7% Crit & +36% Global Damage' },
  // Quivers (5)
  { id:'voidfletcher',    name:'Voidfletcher',        slot:'offhand', utier:0, dmg:18, es:55, extraProj:1, coldDmgPct:35, chaosDmgPct:35, projectileSpeed:20, res:18, fx:'voidfletcher', affix:'Void Shot: Bow hits have 35% chance to unleash a Void Burst for 65% Cold & Chaos AoE damage, +1 Additional Projectile & +20% Proj Speed!' },
  { id:'rigwalds_quills', name:"Rigwald's Quills",    slot:'offhand', utier:1, dmg:14, eva:110, projFork:1, projectileDamage:40, projectileSpeed:20, bowCrit:4, lifeOnKill:18, fx:'rigwalds_quills', affix:'Arrows Fork! +40% Projectile Damage, +20% Projectile Speed, +4% Bow Crit & +18 Life on Kill' },
  { id:'signal_fire',     name:'The Signal Fire',     slot:'offhand', utier:2, dmg:12, hp:55, convPhysToFire:50, fireDmgPct:30, atkSpd:14, bowDamage:24, fx:'signal_fire', affix:'Converts 50% of Physical Damage to Fire & Gain +25% of Physical Damage as Extra Fire Damage!' },
  { id:'soul_strike',     name:'Soul Strike',         slot:'offhand', utier:2, es:135, chaosDmgPct:28, bowCrit:5, atkSpd:12, res:15, fx:'soul_strike', affix:'+135 Energy Shield, +60% Faster ES Recharge Rate & 50% Faster Start of ES Recharge (1.5s delay)!' },
  { id:'drillneck',       name:'Drillneck',           slot:'offhand', utier:3, hp:65, eva:120, pierce:2, atkSpd:12, bowDamage:32, projectileSpeed:15, fx:'drillneck', affix:'Arrows Pierce +2 Additional Targets & Deal +20% More Damage with Piercing Bow Hits!' },
  // Body Armor (12)
  { id:'inpulsa',     name:"Inpulsa's Broken Heart", slot:'chest',   utier:1, hp:70, lightDmgPct:28,    fx:'inpulsa',    affix:'Shocked enemies explode for 12% HP Lightning!' },
  { id:'tabula',      name:'Tabula Rasa',            slot:'chest',   utier:3, skillLvl:2,               fx:'tabula',     affix:'+2 to Level of all Active Skills!' },
  { id:'kaoms',       name:"Kaom's Heart",           slot:'chest',   utier:1, hp:500, fireDmgPct:40,    fx:'kaoms',      affix:'+500 Max Life & +40% Fire Damage' },
  { id:'shavs',       name:"Shavronne's Wrappings",  slot:'chest',   utier:1, es:220, dmgPct:35,        fx:'shavs',      affix:'+220 Energy Shield & +35% Spell Dmg' },
  { id:'carcass',     name:'Carcass Jack',           slot:'chest',   utier:2, hp:65, aoe:35, dmgPct:30, fx:'carcass',    affix:'+35% AoE & +30% AoE Damage' },
  { id:'belly',       name:'Belly of the Beast',     slot:'chest',   utier:2, hp:50, hpPct:35, res:15,  fx:'belly',      affix:'+35% Increased Maximum Life' },
  { id:'lightning_coil', name:'Lightning Coil',      slot:'chest',   utier:2, hp:70, eva:140, armor:140, physDr:18, res:-10, fx:'lightning_coil', affix:'Converts 30% of Physical hits to Lightning (+18% Phys DR)' },
  { id:'cloak_defiance', name:'Cloak of Defiance',   slot:'chest',   utier:2, es:120, mp:140, mpRegen:22, resEff:12, fx:'cloak_defiance', affix:'Grants Mind Over Matter (30% of damage taken from Mana before Life)!' },
  { id:'brass_dome',  name:'The Brass Dome',         slot:'chest',   utier:1, armor:650, physDr:12, res:20, fx:'brass_dome', affix:'+5% to Maximum All Resistances & Take No Extra Damage from Crits!' },
  { id:'loreweave',   name:'Loreweave',              slot:'chest',   utier:1, hp:65, es:65, dmg:14, crit:5, fireDmgPct:28, coldDmgPct:28, lightDmgPct:28, res:25, fx:'loreweave', affix:'+3% to Maximum Elemental Resistances & All-Round Elemental Power' },
  { id:'farruls_fur', name:"Farrul's Fur",           slot:'chest',   utier:1, hp:95, eva:220, atkSpd:16, frenzyOnHit:28, powerOnCrit:32, chargeDurPct:35, fx:'farruls_fur', affix:'Aspect of the Cat: Frenzy on Hit, Power on Crit & +16% Atk/Cast Speed' },
  { id:'diallas',     name:"Dialla's Malefaction",   slot:'chest',   utier:1, es:110, skillLvl:2, cdr:15, aoe:18, fx:'diallas', affix:'+2 to Level of all Active Skills, +15% CDR & +18% Area of Effect' },
  // Helmets (8)
  { id:'goldrim',     name:'Goldrim',                slot:'helm',    utier:3, res:40, eva:60,           fx:'goldrim',    affix:'+40% to All Elemental Resistances' },
  { id:'crown_eyes',  name:'Crown of Eyes',          slot:'helm',    utier:2, es:60, dmgPct:32, crit:3, fx:'crown_eyes', affix:'Spell Dmg bonuses apply to Attacks!' },
  { id:'starkonja',   name:"Starkonja's Head",       slot:'helm',    utier:3, hp:100, crit:6, atkSpd:15, fx:'starkonja',affix:'+100 Life, +6% Crit, +15% Atk Speed' },
  { id:'devoto',      name:"Devoto's Devotion",      slot:'helm',    utier:3, speed:45, atkSpd:18,      fx:'devoto',     affix:'+45 Move Speed & +18% Attack Speed' },
  { id:'inward_eye',  name:'Crown of the Inward Eye',slot:'helm',    utier:1, hp:65, hpPct:16, es:95, mp:75, dmgPct:26, fx:'inward_eye', affix:'Transfiguration of Soul, Body & Mind (+16% Max Life & +26% Damage)' },
  { id:'heatshiver',  name:'Heatshiver',             slot:'helm',    utier:1, eva:110, mpRegen:14, res:18, crit:4, convColdToFire:35, fx:'heatshiver', affix:'Converts 35% of Cold Dmg to Fire & +35% extra Fire dmg to Chilled foes!' },
  { id:'abyssus',     name:'Abyssus',                slot:'helm',    utier:2, dmg:24, critMulti:105, armor:160, fx:'abyssus', affix:'+24 Flat Damage & +105% Crit Multi, but take 20% more hit damage' },
  { id:'alpha_howl',  name:"Alpha's Howl",           slot:'helm',    utier:2, eva:160, res:20, speed:18, skillLvl:1, resEff:24, fx:'alpha_howl', affix:'+1 All Skill Levels & +24% Mana Reservation Efficiency' },
  // Gloves (7)
  { id:'acuity',      name:"Atziri's Acuity",        slot:'gloves',  utier:1, hp:55, crit:5, leech:6,   fx:'acuity',     affix:'Life & Mana Leech from Crits is Instant!' },
  { id:'malig_glv',   name:"Maligaro's Virtuosity",  slot:'gloves',  utier:2, crit:4, critMulti:120,    fx:'maligaro',   affix:'Sets Critical Strike Multiplier to 300%!' },
  { id:'interrogation', name:'The Interrogation', slot:'amulet', utier:1, crit:5, fx:'interrogation', affix:'Secrets of Suffering. Crits inflict Scorch, Brittle and Sap. Cannot Ignite, Chill, Freeze or Shock.' },
  { id:'yoke', name:'Yoke of Suffering', slot:'amulet', utier:1, res:20, fx:'yoke', affix:'Elemental damage can Shock. Enemies take 5% increased damage per ailment type.' },
  { id:'legacy_fury', name:'Legacy of Fury', slot:'boots', utier:1, speed:45, fx:'legacy_fury', affix:'Scorch nearby enemies. 40% increased Scorch effect. Scorched foes explode for 10% of life as Fire.' },
  { id:'volkuur', name:"Volkuur's Guidance", slot:'gloves', utier:2, atkSpd:15, fx:'volkuur', affix:'Elemental damage can Poison.' },
  { id:'haemo',       name:'Haemophilia',            slot:'gloves',  utier:2, hp:40, physDmgPct:26,     fx:'haemo',      affix:'25% chance to Bleed, 30% increased Bleed damage. Bleeding foes explode for 10% of life as Physical.' },
  { id:'asenaths',    name:"Asenath's Gentle Touch", slot:'gloves',  utier:1, hp:65, mp:55, es:45, explodePct:12, dmgPct:16, fx:'asenaths', affix:'Enemies explode on death for 12% Max Life & hits Chill foes!' },
  { id:'shadows_dust',name:'Shadows and Dust',       slot:'gloves',  utier:2, eva:95, es:45, crit:5, critMulti:42, speed:16, fx:'shadows_dust', affix:'Rampage Assassin: +5% Crit, +42% Crit Multi & +16 Move Speed' },
  { id:'facebreaker', name:'Facebreaker',            slot:'gloves',  utier:2, critMulti:65, physDmgPct:50, armor:80, fx:'facebreaker', affix:'+50% Physical Damage & +65% Critical Strike Multiplier' },
  { id:'thunderfist', name:'Thunderfist',            slot:'gloves',  utier:2, es:85, eva:85, dmg:14, atkSpd:16, lightDmgPct:30, convPhysToLight:40, fx:'thunderfist', affix:'Converts 40% of Phys Dmg to Lightning, +16% Speed & 35% Shock on hit' },
  // Boots (6)
  { id:'seven_league',name:'Seven-League Step',      slot:'boots',   utier:2, speed:95,                 fx:'seven',      affix:'+50% Movement Speed!' },
  { id:'ralakesh',    name:"Ralakesh's Impatience",  slot:'boots',   utier:1, speed:45, res:15,                 fx:'ralakesh',   affix:'Count as having Maximum Endurance, Frenzy & Power Charges!' },
  { id:'skyforth',    name:'Skyforth',               slot:'boots',   utier:1, speed:55, crit:6, mp:60,  fx:'skyforth',   affix:'+30% Move Speed, +6% Crit & Mana Leech' },
  { id:'darkray',     name:'Darkray Vectors',        slot:'boots',   utier:2, eva:110, speed:42, maxFrenzy:1, frenzyOnKill:25, res:12, fx:'darkray', affix:'+1 Maximum Frenzy Charge, +25% Frenzy on Kill & +42 Move Speed' },
  { id:'kaoms_roots', name:"Kaom's Roots",           slot:'boots',   utier:2, hp:195, hpPct:10, armor:160, physDr:8, fx:'kaoms_roots', affix:'Unwavering Titan: +195 Life, +8% Phys DR & Immune to Slows/Hinder' },
  { id:'bubonic_trail',name:'Bubonic Trail',         slot:'boots',   utier:1, hp:80, speed:50, chaosDmgPct:30, explodePct:10, fx:'bubonic_trail', affix:'Death Walk: +50 Move Speed & Slain enemies erupt for 10% Max Life' },
  { id:'lone_walkers_boots', name:"Lone Walker's Boots", slot:'boots', utier:0, eva:425, speed:122, auraEffAt4Auras:22, auraEffPer3PctRes:1, rollRandomAura:true, fx:'lone_walkers_boots', affix:'Grants a random Lv. 20 Aura (0% Mana Res), +(15–30)% Aura Effect at 4+ Auras & +1% Aura Effect per 3% Mana Reserved!' },
  // Belts (9)
  { id:'headhunter',  name:'Headhunter',             slot:'belt',    utier:0, hp:75, dmgPct:20,         fx:'headhunter', affix:'Killing a Rare steals its unique mods (1 copy per mod, 20s duration, refreshes on re-steal)!' },
  { id:'mageblood',   name:'Mageblood',              slot:'belt',    utier:0, hp:60, fx:'mageblood',  affix:"Utility Belt: +25% Flask Recovery, auto-Life Flask (<45% HP) & 4 Mage's Legacies!" },
  { id:'eternity',    name:'Eternity',               slot:'belt',    utier:0, hp:115, fx:'eternity',  affix:'Wayfarer of Eternity: Chance on kill for Eternal Morale, Nightmare, Shadow & Guard stacks (45s), & on Rare/Boss kill for Eternal Reign (+10% More Dmg & Size, max 10)!' },
  { id:'dyadian',     name:'Dyadian Dawn',           slot:'belt',    utier:2, hp:80, fireDmgPct:30,     fx:'dyadian',    affix:'Ignites & DoTs deal 35% faster damage' },
  { id:'ryslatha',    name:"Ryslatha's Coil",        slot:'belt',    utier:1, hp:85, dmg:16, physDmgPct:36, leech:3, fx:'ryslatha', affix:'Wild Strikes: +36% Physical Damage & 50% chance for +25% More Hit Damage!' },
  { id:'perseverance',name:'Perseverance',           slot:'belt',    utier:2, hp:65, armor:160, eva:160, atkSpd:18, speed:24, dmgPct:24, fx:'perseverance', affix:'Permanent Onslaught: +18% Atk/Cast Speed, +24 Move Speed & +24% Dmg' },
  { id:'darkness_enth',name:'Darkness Enthroned',    slot:'belt',    utier:2, hp:95, dmg:14, crit:5, critMulti:38, res:18, fx:'darkness_enth', affix:'Abyssal Twin Sockets (+100% Effect): Massive Life, Crit & Flat Damage' },
  { id:'arn_anguish', name:"Arn's Anguish",          slot:'belt',    utier:1, armor:180, res:20, maxEnd:1, endOnHit:25, physDmgPct:34, fx:'arn_anguish', affix:'Brutal Charges: +1 Max Endurance Charge, +25% End on Hit & +34% Phys Dmg' },
  { id:'graven_secret',name:"Graven's Secret",       slot:'belt',    utier:1, es:110, res:20, maxPower:1, powerOnCrit:28, critMulti:35, fx:'graven_secret', affix:'Absorption Charges: +1 Max Power Charge, +28% Power on Crit & +110 ES' },
  { id:'olesya_delight',name:"Olesya's Delight",     slot:'belt',    utier:1, eva:160, res:20, maxFrenzy:1, frenzyOnKill:28, dotMulti:32, atkSpd:14, fx:'olesya_delight', affix:'Affliction Charges: +1 Max Frenzy Charge, +28% Frenzy on Kill & +32% DoT' },
  // Amulets & Rings (19)
  { id:'ashes',       name:'Ashes of the Stars',     slot:'amulet',  utier:0, skillLvl:1, cdr:25,       fx:'ashes',      affix:'+1 All Skill Levels & +25% Cooldown Recovery' },
  { id:'badge',       name:'Badge of Brotherhood',   slot:'amulet',  utier:1, cdr:20, speed:25, crit:4, fx:'badge',      affix:'+20% Cooldown Recovery & +4% Crit' },
  { id:'astramentis', name:'Astramentis',            slot:'amulet',  utier:2, hp:90, mp:75, es:75, dmg:14, crit:4, armor:120, eva:120, fx:'astramentis', affix:'Supreme Attributes: Massive flat Life, Mana, ES, Damage & Defenses' },
  { id:'omni',        name:'Crystallised Omniscience',slot:'amulet', utier:0, res:45, dmgPct:42, critMulti:45, atkSpd:16, fx:'omni', affix:'Omniscience: +45% All Res & Penetrates Enemy Defenses (+22% More Dmg)!' },
  { id:'defiance_dest',name:'Defiance of Destiny',   slot:'amulet',  utier:0, hp:110, hpPct:12, res:25, hpRegen:28, physDr:10, fx:'defiance_dest', affix:'Recover 18% of Missing Life right before taking any hit!' },
  { id:'stranglegasp',name:'Stranglegasp',           slot:'amulet',  utier:1, hp:60, dmgPct:28, crit:4, atkSpd:14, speed:18, res:20, fx:'stranglegasp', affix:'Quadruple Anointed: Broad offensive, speed & defensive mastery' },
  { id:'presence_chay',name:'Presence of Chayula',   slot:'amulet',  utier:1, es:185, res:28, hpRegen:14, resEff:12, fx:'presence_chay', affix:'Chaos Presence: +185 Energy Shield, +28% All Res & +12% Res Eff' },
  { id:'impresence',  name:'Impresence',             slot:'amulet',  utier:2, hp:75, dmg:12, dotMulti:32, resEff:18, hpRegen:16, fx:'impresence', affix:'Maddening Presence: +18% Reservation Efficiency & +32% DoT Multi' },
  { id:'replica_df',  name:"Replica Dragonfang's Flight", slot:'amulet', utier:1, skillLvl:3, res:20, resEff:14, fx:'replica_df', affix:'+3 to Level of all Active Skills, +20% All Res & +14% Res Eff' },
  { id:'bereks',      name:"Berek's Respite",        slot:'ring1',   utier:2, fireDmgPct:26, lightDmgPct:26, convLightToFire:40, res:15, fx:'bereks', affix:'Converts 40% of Lightning Dmg to Fire; Ignite & Shock spread 200px on kill!' },
  { id:'ventors',     name:"Ventor's Gamble",        slot:'ring2',   utier:1, hp:55, res:20, iiq:35, iir:40, fx:'ventors',affix:'+35% IIQ, +40% IIR, +Life & Resists' },
  { id:'praxis',      name:'Praxis',                 slot:'ring1',   utier:3, mp:65, manaCost:-10,      fx:'praxis',     affix:'-10 Mana Cost to all skills & +Mana Regen' },
  { id:'nimis',       name:'Nimis',                  slot:'ring1',   utier:0, extraProj:2, projChain:1, dmgPct:30, atkSpd:14, fx:'nimis', affix:'Returning Projectiles: +2 Extra Projectiles, +1 Chain & +30% Damage!' },
  { id:'original_sin',name:'Original Sin',           slot:'ring2',   utier:0, chaosDmgPct:45, convElemToChaos:100, dotMulti:40, crit:5, res:20, fx:'original_sin', affix:'Pure Chaos Conversion: Converts 100% of Elemental Dmg to Chaos, +30% More Dmg & Poison!' },
  { id:'kalandra_touch',name:"Kalandra's Touch",     slot:'ring2',   utier:0, res:15, fx:'kalandra_touch', affix:'Reflects your other Ring: Duplicates all stats & implicits of your other equipped Ring!' },
  { id:'call_brother',name:'Call of the Brotherhood',slot:'ring1',   utier:2, es:55, mp:55, mpRegen:16, res:22, crit:4, coldDmgPct:26, lightDmgPct:26, convLightToCold:40, fx:'call_brother', affix:'Frost & Storm: Converts 40% of Lightning Dmg to Cold & 40% chance to Chill/Shock on hit' },
  { id:'ming_heart',  name:"Ming's Heart",           slot:'ring1',   utier:2, res:18, chaosDmgPct:48, dotMulti:36, hpPct:-12, fx:'ming_heart', affix:'+48% Chaos Damage & +36% DoT Multi, -12% Maximum Life' },
  { id:'taming',      name:'The Taming',             slot:'ring2',   utier:1, res:32, fireDmgPct:38, coldDmgPct:38, lightDmgPct:38, atkSpd:12, crit:4, fx:'taming', affix:'Elemental Mastery: +32% All Res & 30% increased Elemental hit and ailment damage per Elemental ailment type.' },
  { id:'death_rush',  name:'Death Rush',             slot:'ring1',   utier:2, hp:55, armor:110, lifeOnKill:28, atkSpd:16, speed:24, dmgPct:20, fx:'death_rush', affix:'Adrenaline on Kill: +28 Life on Kill, +16% Speed & +24 Move Speed' }
];

export const MAGES_LEGACIES = {
  amethyst:    { id:'amethyst',    name:'Legacy of Amethyst',    icon:'🟣', color:'#c084fc', desc:'+26% All Res & +78 Energy Shield',                 stats:{ res:26, es:78 } },
  basalt:      { id:'basalt',      name:'Legacy of Basalt',      icon:'🪨', color:'#94a3b8', desc:'+104% Increased Armor & +5% Phys DR',              stats:{ armorPct:104, physDr:5 } },
  bismuth:     { id:'bismuth',     name:'Legacy of Bismuth',     icon:'🌈', color:'#38bdf8', desc:'+46% to All Elemental Resistances',                stats:{ res:46 } },
  diamond:     { id:'diamond',     name:'Legacy of Diamond',     icon:'💎', color:'#fde047', desc:'+7% Flat Crit Chance & +59% Crit Multiplier',      stats:{ crit:7, critMulti:59 } },
  gold:        { id:'gold',        name:'Legacy of Gold',        icon:'🪙', color:'#fbbf24', desc:'+46% Item Rarity & +20% Item Quantity',            stats:{ iir:46, iiq:20 } },
  granite:     { id:'granite',     name:'Legacy of Granite',     icon:'🛡️', color:'#cbd5e1', desc:'+845 to Armor',                                    stats:{ armor:845 } },
  jade:        { id:'jade',        name:'Legacy of Jade',        icon:'🍃', color:'#4ade80', desc:'+845 to Evasion Rating',                           stats:{ eva:845 } },
  quicksilver: { id:'quicksilver', name:'Legacy of Quicksilver', icon:'💨', color:'#7dd3fc', desc:'+59 Movement Speed',                               stats:{ speed:59 } },
  ruby:        { id:'ruby',        name:'Legacy of Ruby',        icon:'🔴', color:'#f87171', desc:'+33% All Res & +5% Max Resistance Cap',            stats:{ res:33, maxRes:5 } },
  sapphire:    { id:'sapphire',    name:'Legacy of Sapphire',    icon:'🔵', color:'#60a5fa', desc:'+33% All Res & +5% Max Resistance Cap',            stats:{ res:33, maxRes:5 } },
  silver:      { id:'silver',      name:'Legacy of Silver',      icon:'⚡', color:'#e2e8f0', desc:'+29% Increased Attack & Cast Speed',               stats:{ atkSpd:29 } },
  stibnite:    { id:'stibnite',    name:'Legacy of Stibnite',    icon:'🌫️', color:'#a7f3d0', desc:'+104% Increased Evasion & +8% Dodge',              stats:{ evaPct:104, dodge:8 } },
  sulphur:     { id:'sulphur',     name:'Legacy of Sulphur',     icon:'☀️', color:'#fcd34d', desc:'+52% Damage & Consecrated Ground while stationary',stats:{ dmgPct:52, sulphurGround:true } },
  topaz:       { id:'topaz',       name:'Legacy of Topaz',       icon:'🟡', color:'#fef08a', desc:'+33% All Res & +5% Max Resistance Cap',            stats:{ res:33, maxRes:5 } }
};

export const MAGES_LEGACY_KEYS = Object.keys(MAGES_LEGACIES);

export function rollMagebloodLegacies(it) {
  if (!it) return it;
  it.legacies = [];
  for (let i = 0; i < 4; i++) {
    it.legacies.push(MAGES_LEGACY_KEYS[Math.floor(Math.random() * MAGES_LEGACY_KEYS.length)]);
  }
  it.legacyDupPct = 25 + Math.floor(Math.random() * 26); // 25–50% per duplicate
  return it;
}

export function getMagebloodSummary(it) {
  const legacies = Array.isArray(it?.legacies) ? it.legacies.filter(id => MAGES_LEGACIES[id]) : [];
  const counts: Record<string, number> = {};
  legacies.forEach(id => { counts[id] = (counts[id] || 0) + 1; });
  const uniqueIds = Object.keys(counts);
  const dupCount = Math.max(0, legacies.length - uniqueIds.length);
  const dupPct = typeof it?.legacyDupPct === 'number' ? it.legacyDupPct : 35;
  const effectMult = 1 + (dupCount * dupPct) / 100;
  const stats: Record<string, any> = {};
  uniqueIds.forEach(id => {
    const leg = MAGES_LEGACIES[id];
    Object.entries(leg.stats || {}).forEach(([k, v]) => {
      if (typeof v === 'boolean') stats[k] = stats[k] || v;
      else stats[k] = (stats[k] || 0) + Math.round((v as number) * effectMult);
    });
  });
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
