export const AURAS = {
  determination:  { id:'determination',  name:'Determination',     icon:'🛡️', color:'#fb923c', res:30, desc:'+Armor & Physical Damage Reduction',              stats:{ armor:140, physDr:16 } },
  grace:          { id:'grace',          name:'Grace',             icon:'🍃', color:'#4ade80', res:30, desc:'+Evasion, Dodge & Movement Speed',               stats:{ eva:140, dodge:12, speed:18 } },
  discipline:     { id:'discipline',     name:'Discipline',        icon:'🔮', color:'#22d3ee', res:25, desc:'+Energy Shield & Faster ES Recharge',            stats:{ es:110, esRecharge:40 } },
  hatred:         { id:'hatred',         name:'Hatred',            icon:'❄️', color:'#7dd3fc', res:35, desc:'+28% Cold Damage & +3% Crit Chance',             stats:{ coldDmgPct:28, crit:3 } },
  wrath:          { id:'wrath',          name:'Wrath',             icon:'⚡', color:'#fde047', res:35, desc:'+28% Lightning Damage & +14% Cast/Atk Speed',    stats:{ lightDmgPct:28, atkSpd:14 } },
  anger:          { id:'anger',          name:'Anger',             icon:'🔥', color:'#f97316', res:35, desc:'+14 Flat Damage & +24% Fire Damage',             stats:{ dmg:14, fireDmgPct:24 } },
  precision:      { id:'precision',      name:'Precision',         icon:'🎯', color:'#facc15', res:15, desc:'+5% Crit Chance & +20% Crit Multiplier',         stats:{ crit:5, critMulti:20 } },
  purity:         { id:'purity',         name:'Purity of Elements',icon:'✨', color:'#e2e8f0', res:25, desc:'+30% All Res & Immune to Chill/Bleed',           stats:{ res:30, immuneAil:true } },
  herald_ice:     { id:'herald_ice',     name:'Herald of Ice',     icon:'💠', color:'#38bdf8', res:25, desc:'+18% Cold Dmg; Chilled enemies shatter in a Cold AoE on kill',  stats:{ coldDmgPct:18, herald:'ice' } },
  herald_thunder: { id:'herald_thunder', name:'Herald of Thunder', icon:'🌩️', color:'#fef08a', res:25, desc:'+18% Lightning Dmg; Shocked enemies call lightning bolts on kill',stats:{ lightDmgPct:18, herald:'thunder' } }
};

export const DASH_SKILLS: Record<string, any> = {
  flame_dash:  { id:'flame_dash',  name:'Flame Dash',     icon:'🔥', cd:2.0, range:275, color:'#f97316' },
  leap_slam:   { id:'leap_slam',   name:'Leap Slam',      icon:'🔨', cd:2.1, range:285, color:'#ef4444' },
  blink_arrow: { id:'blink_arrow', name:'Blink Arrow',    icon:'🏹', cd:2.0, range:300, color:'#38bdf8' },
  flicker:     { id:'flicker',     name:'Flicker Strike', icon:'⚡', cd:1.6, range:330, color:'#c084fc' },
  phase_dash:  { id:'phase_dash',  name:'Phase Dash',     icon:'💨', cd:1.5, range:280, color:'#34d399' }
};

export const SKILLS: Record<string, any> = {
  cleave:          { id:'cleave',          name:'Cleave',          icon:'⚔️', cls:'berserker',    kind:'attack', type:'slam',  elem:'phys',   dmg:1.25, mana:6,  cd:0.30, range:145, color:'#e2e8f0', desc:'Swift wide arc slash.' },
  ground_slam:     { id:'ground_slam',     name:'Ground Slam',     icon:'🔨', cls:'berserker',    kind:'attack', type:'slam',  elem:'phys',   dmg:1.65, mana:11, cd:0.44, range:185, color:'#f97316', desc:'Earth-shattering slam. Shatters Frozen.' },
  whirlwind:       { id:'whirlwind',       name:'Cyclone',         icon:'🌪️', cls:'berserker',    kind:'attack', type:'aoe',   elem:'phys',   dmg:0.85, mana:5,  cd:0.15, range:130, color:'#ef4444', desc:'Rapid spinning blades. Top CoC trigger!' },
  sunder:          { id:'sunder',          name:'Sunder',          icon:'💥', cls:'berserker',    kind:'attack', type:'proj',  elem:'phys',   dmg:1.35, mana:10, cd:0.38, range:460, proj:1, speed:680, color:'#fb923c', desc:'Shockwave fissure along the ground.' },
  split_arrow:     { id:'split_arrow',     name:'Split Arrow',     icon:'🏹', cls:'ranger',       kind:'attack', type:'proj',  elem:'phys',   dmg:0.95, mana:7,  cd:0.25, range:560, proj:3, speed:790, color:'#e2e8f0', desc:'Fan of piercing arrows.' },
  lightning_arrow: { id:'lightning_arrow', name:'Lightning Arrow', icon:'⚡', cls:'ranger',       kind:'attack', type:'proj',  elem:'light',  dmg:1.18, mana:10, cd:0.29, range:580, proj:1, speed:840, color:'#facc15', desc:'Shocks & arcs lightning on hit.' },
  frost_shot:      { id:'frost_shot',      name:'Frost Shot',      icon:'❄️', cls:'ranger',       kind:'attack', type:'proj',  elem:'cold',   dmg:1.20, mana:10, cd:0.30, range:560, proj:1, speed:760, color:'#38bdf8', desc:'Chills & Freezes foes in cold burst.' },
  rain_of_arrows:  { id:'rain_of_arrows',  name:'Rain of Arrows',  icon:'🌧️', cls:'ranger',       kind:'attack', type:'nova',  elem:'phys',   dmg:1.45, mana:13, cd:0.60, range:180, color:'#93c5fd', desc:'Volley of arrows at target cursor.' },
  fireball:        { id:'fireball',        name:'Fireball',        icon:'🔥', cls:'elementalist', kind:'spell',  isSpell:true, type:'proj',  elem:'fire',   dmg:1.35, mana:10, cd:0.32, range:600, proj:1, speed:720, color:'#f97316', desc:'Explosive fireball that Ignites.' },
  flame_wall:      { id:'flame_wall',      name:'Flame Wall',      icon:'🧱', cls:'elementalist', kind:'spell',  isSpell:true, type:'wall',  elem:'fire',   dmg:0.65, mana:14, cd:2.5,  range:340, color:'#fb923c', desc:'Burns foes & Ignites passing shots!' },
  ice_nova:        { id:'ice_nova',        name:'Ice Nova',        icon:'💠', cls:'elementalist', kind:'spell',  isSpell:true, type:'nova',  elem:'cold',   dmg:1.50, mana:12, cd:0.55, range:190, color:'#7dd3fc', desc:'Expanding frost ring. Iconic CoC spell!' },
  arc:             { id:'arc',             name:'Arc',             icon:'🌩️', cls:'elementalist', kind:'spell',  isSpell:true, type:'chain', elem:'light',  dmg:1.30, mana:11, cd:0.34, range:440, color:'#fde047', desc:'Chaining lightning bolt. Overloads Shocked.' },
  glacial_cascade: { id:'glacial_cascade', name:'Glacial Cascade', icon:'🧊', cls:'elementalist', kind:'spell',  isSpell:true, type:'proj',  elem:'cold',   dmg:1.45, mana:12, cd:0.38, range:500, proj:1, speed:650, color:'#bae6fd', desc:'Piercing wave of icy spikes.' },
  blade_vortex:    { id:'blade_vortex',    name:'Blade Vortex',    icon:'🗡️', cls:'assassin',     kind:'spell',  isSpell:true, type:'aoe',   elem:'phys',   dmg:0.92, mana:8,  cd:0.20, range:145, color:'#c084fc', desc:'Whirling spectral blades around you.' },
  soulrend:        { id:'soulrend',        name:'Soulrend',        icon:'👻', cls:'assassin',     kind:'spell',  isSpell:true, type:'proj',  elem:'chaos',  dmg:1.30, mana:10, cd:0.32, range:560, proj:2, speed:680, color:'#a855f7', desc:'Chaos projectiles that Poison & Burst.' },
  meteor:          { id:'meteor',          name:'Meteor',          icon:'☄️', cls:'elementalist', kind:'spell',  isSpell:true, type:'nova',  elem:'fire',   dmg:2.20, mana:18, cd:0.85, range:200, color:'#ef4444', desc:'Massive fiery impact at target!' },
  flicker_leap:    { id:'flicker_leap',    name:'Flicker Leap',    icon:'⚡', cls:'assassin',     kind:'attack', type:'flicker', elem:'phys',  dmg:0.78, mana:6,  cd:0.24, range:440, color:'#c084fc', desc:'Instantly leaps to the closest enemy for swift damage. Top CoC / Flicker skill!' },
  mana_siphon:     { id:'mana_siphon',     name:'Mana Siphon',     icon:'🌀', cls:'elementalist', kind:'spell',  isSpell:true, type:'siphon', elem:'light', dmg:1.05, mana:4,  cd:0.55, range:230, color:'#38bdf8', desc:'Expanding arcane ring that Shocks foes and siphons +12 + 5% Max Mana per enemy hit (+regen burst).' },
  righteous_fire:  { id:'righteous_fire',  name:'Righteous Fire',  icon:'🔆', cls:'berserker',    kind:'spell',  isSpell:true, type:'rf',     elem:'fire',  dmg:0.75, mana:12, cd:1.0,  range:195, color:'#fb923c', desc:'Toggle blazing aura dealing Fire DoT scaling with (Max Life + ES) & DoT Multi. Burns you slowly (mitigate with Res & Regen).' },
  bone_shatter:    { id:'bone_shatter',    name:'Boneshatter',     icon:'🦴', cls:'berserker',    kind:'attack', type:'trauma', elem:'phys',  dmg:1.45, mana:8,  cd:0.34, range:165, color:'#f59e0b', desc:'Heavy melee slam gaining stacking Trauma (+12% More Dmg & +4% AoE per stack, max 12) for an Armor-mitigated self-hit.' },
  toxic_rain:      { id:'toxic_rain',      name:'Toxic Rain',      icon:'☠️', cls:'ranger',       kind:'attack', type:'toxic',  elem:'chaos', dmg:0.72, mana:11, cd:0.42, range:140, color:'#4ade80', desc:'Fires Chaos spore pods at cursor that Chill & deal stacking Poison/Chaos DoT scaling with DoT Multi & Extra Proj.' },
  spark:           { id:'spark',           name:'Spark',           icon:'⚡', cls:'elementalist', kind:'spell', isSpell:true, type:'spark', elem:'light', dmg:0.95, mana:9, cd:0.28, range:640, proj:5, speed:620, color:'#fde047', desc:'Erratic lightning sparks that bounce off dungeon walls up to 3 times.' },
  frost_orb:       { id:'frost_orb',       name:'Frost Orb',       icon:'❄️', cls:'elementalist', kind:'spell', isSpell:true, type:'orb',   elem:'cold',  dmg:1.15, mana:13, cd:0.48, range:520, proj:1, speed:290, color:'#7dd3fc', desc:'Slow glacial sphere spraying icy shards before bursting into a Frost Nova.' },
  hammer_of_gods:  { id:'hammer_of_gods',  name:'Hammer of the Gods', icon:'🔨', cls:'paladin',   kind:'attack', type:'god_hammer', elem:'fire', dmg:3.20, mana:18, cd:1.35, range:220, color:'#fbbf24', desc:'Calls down a colossal radiant warhammer after 0.55s for devastating Fire AoE.' },
  consecrated_nova:{ id:'consecrated_nova',name:'Consecrated Slam',icon:'☀️', cls:'paladin',      kind:'attack', type:'consecrate', elem:'fire', dmg:1.45, mana:10, cd:0.42, range:185, color:'#fcd34d', desc:'Holy slam creating 4s Consecrated Ground (+6% Max Life/s regen & +20% Damage while inside).' },
  soul_vortex:     { id:'soul_vortex',     name:'Soul Scythe',     icon:'💀', cls:'necromancer',  kind:'spell', isSpell:true, type:'soul_scythe', elem:'chaos', dmg:1.30, mana:9, cd:0.32, range:185, color:'#a855f7', desc:'Reaping spectral arc that steals Life & Mana on hit and builds Soul Charges (up to 5, +10% Dmg each).' },
  skeletal_volley: { id:'skeletal_volley', name:'Bone Storm',      icon:'🦴', cls:'necromancer',  kind:'spell', isSpell:true, type:'proj', elem:'phys', dmg:1.05, mana:11, cd:0.30, range:560, proj:4, speed:760, pierces:2, color:'#e2e8f0', desc:'Spiral barrage of piercing bone spears that shred armored packs.' }
};

export const COC_SPELLS = Object.values(SKILLS).filter(s => s.isSpell);
