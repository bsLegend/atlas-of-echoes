export const RARE_MODS = [
  { id:'hasted',     name:'Hasted',             color:'#38bdf8', desc:'+35% Move & Attack Speed' },
  { id:'extra_life', name:'Extra Life',         color:'#4ade80', desc:'+65% Maximum Life' },
  { id:'soul_eater', name:'Soul Eater',         color:'#c084fc', desc:'Grows larger & faster on nearby deaths' },
  { id:'vampiric',   name:'Vampiric',           color:'#f43f5e', desc:'Leeches Life on hit' },
  { id:'mirage',     name:'Lightning Mirage',   color:'#fde047', desc:'Spawns delayed lightning strikes' },
  { id:'flame',      name:'Flame Strider',      color:'#fb923c', desc:'Leaves burning trail' },
  { id:'siphoner',   name:'Mana Siphoner',      color:'#60a5fa', desc:'Draining blue aura ring' },
  { id:'berserk',    name:'Berserking',         color:'#ef4444', desc:'+45% Speed & Dmg below 50% HP' },
  { id:'armored',    name:'Armored',            color:'#94a3b8', desc:'40% Physical Damage Reduction' },
  { id:'corrupting', name:'Corrupting Blood',   color:'#dc2626', desc:'Applies stacking Bleed on hit' },
  { id:'deadeye',    name:'Deadeye',            color:'#a3e635', desc:'+2 Projectiles & high accuracy' },
  { id:'arcane_es',  name:'Arcane Shield',      color:'#22d3ee', desc:'Protected by Energy Shield' },
  { id:'echoist',         name:'Echoist',                color:'#a78bfa', desc:'Attacks & skills repeat with a rapid echo strike' },
  { id:'bombardier',      name:'Bombardier',             color:'#f97316', desc:'Launches explosive mortar barrages' },
  { id:'shroud_walker',   name:'Shroud Walker',          color:'#6366f1', desc:'Periodically blinks onto the hero in smoke' },
  { id:'rejuvenating',    name:'Regenerates Life',       color:'#22c55e', desc:'Rapidly regenerates Maximum Life over time' },
  { id:'gargantuan',      name:'Gargantuan',             color:'#f59e0b', desc:'Massive size, +55% Life & +25% Damage' },
  { id:'magma_barrier',   name:'Magma Barrier',          color:'#ea580c', desc:'Molten shield erupts into fireballs when broken' },
  { id:'storm_strider',   name:'Storm Strider',          color:'#facc15', desc:'Calls down lightning storms & resists Lightning' },
  { id:'toxic',           name:'Toxic',                  color:'#84cc16', desc:'35% Chaos Damage Reduction' },
  { id:'executioner',     name:'Executioner',            color:'#b91c1c', desc:'+55% Damage vs wounded hero & Cull immune' },
  { id:'overcharged',     name:'Overcharged',            color:'#38bdf8', desc:'Empowered by Endurance, Frenzy & Power charges' },
  { id:'elem_resistant',  name:'Elemental Resistant',    color:'#06b6d4', desc:'40% resistance to Fire, Cold & Lightning' },
  { id:'consecrator',     name:'Consecrator',            color:'#fef08a', desc:'Creates Consecrated Ground healing nearby allies' },
  { id:'hinder',          name:'Hinderer',               color:'#8b5cf6', desc:'Hits hinder hero Movement Speed by 30%' },
  { id:'siphons_flask',   name:'Drought Bringer',        color:'#d97706', desc:'Aura drains flask charges & +18% Damage' }
];

export const HH_MOD_STATS = {
  hasted:     { atkSpd:25, speed:30 },
  extra_life: { hpPct:24 },
  soul_eater: { dmgPct:24, atkSpd:18, aoe:15 },
  vampiric:   { leech:4, lifeOnKill:25 },
  mirage:     { crit:5, critMulti:25 },
  frost:      { coldDmgPct:24, res:15 },
  flame:      { fireDmgPct:24, speed:18 },
  siphoner:   { mpRegen:12, manaOnKill:20 },
  berserk:    { dmgPct:28, atkSpd:22, speed:16 },
  armored:    { armor:350, physDr:12 },
  corrupting: { dotMulti:30, physDmgPct:20 },
  volatile:   { fireDmgPct:26, explodePct:14 },
  deadeye:    { extraProj:1, crit:4 },
  arcane_es:  { es:140, esPct:20 },
  echoist:         { atkSpd:26, cdr:22, dmgPct:16 },
  bombardier:      { aoe:26, extraProj:1, dmgPct:20 },
  shroud_walker:   { speed:34, atkSpd:18, crit:4 },
  rejuvenating:    { hpPct:18, hpRegen:35, lifeOnKill:20 },
  gargantuan:      { hpPct:32, dmgPct:20, aoe:22 },
  magma_barrier:   { armor:280, res:20, explodePct:12, fireDmgPct:22 },
  storm_strider:   { speed:24, atkSpd:20, critMulti:30 },
  toxic:           { dotMulti:35, chaosDmgPct:24, res:12 },
  executioner:     { dmgPct:32, critMulti:35, leech:3 },
  overcharged:     { crit:8, atkSpd:20, physDr:10, lightDmgPct:24 },
  elem_resistant:  { res:25, fireDmgPct:16, coldDmgPct:16, lightDmgPct:16, es:100 },
  heralding:       { aoe:24, lightDmgPct:26, explodePct:10 },
  consecrator:     { hpRegen:30, dmgPct:18, res:18 },
  hinder:          { speed:24, chaosDmgPct:22, dotMulti:20 },
  siphons_flask:   { lifeOnKill:30, manaOnKill:25, dmgPct:20 }
};

export const RARE_PREFIX = ['Dread','Blight','Storm','Blood','Ash','Void','Frost','Soul','Iron','Grim'];

export const RARE_SUFFIX = ['fang','reaver','maw','render','weaver','born','bane','caller','stalker','claw'];

export const RARE_TITLE  = ['the Undying','the Cruel','the Devourer','the Merciless','the Corrupted','the Relentless'];
