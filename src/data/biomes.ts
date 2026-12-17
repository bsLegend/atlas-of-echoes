import type { BiomeDef } from '../types';

export const BIOMES: BiomeDef[] = [
  { id:'crypt',    name:'Sunken Crypt',    boss:'Malakor, Bone Sovereign',  floor:['#191d26','#1e232e','#151820'], wall:'#2f3647', accent:'#38bdf8', mobs:['vanguard','archer','cultist','bats'] },
  { id:'foundry',  name:'Molten Foundry',  boss:'Ignis, Molten Colossus',   floor:['#241715','#2c1b18','#1e1311'], wall:'#4a2922', accent:'#f97316', mobs:['golem','cultist','juggernaut','bats'] },
  { id:'tundra',   name:'Frozen Tundra',   boss:'Voryn, Frost Matriarch',   floor:['#15222d','#1a2a37','#121d27'], wall:'#2e4b62', accent:'#7dd3fc', mobs:['revenant','vanguard','archer','golem'] },
  { id:'marsh',    name:'Plague Marsh',    boss:'Xylar, Plague Weaver',     floor:['#152118','#1b2a1f','#111c14'], wall:'#2c4430', accent:'#4ade80', mobs:['stalker','juggernaut','archer','bats'] },
  { id:'citadel',  name:'Astral Citadel',  boss:'Aurelion, Void Architect', floor:['#21131b','#2a1721','#1a0f15'], wall:'#4b2436', accent:'#f43f5e', mobs:['weaver','cultist','juggernaut','revenant'] }
];

export const OVERREALM_BIOME: BiomeDef = {
  id:'overrealm', name:'Overrealm', boss:'The Doorkeeper',
  floor:['#161934','#1d2240','#101428'], wall:'#373967', accent:'#a5b4fc',
  mobs:['revenant','stalker','weaver','cultist','vanguard','bats']
};

export const REALM_BIOMES: Record<'breach' | 'legion', BiomeDef> = {
  breach: {
    id: 'breach_domain',
    name: "Chayula's Rift Domain",
    boss: 'Chayula, Who Dreamt',
    floor: ['#1b0e26', '#241333', '#13091c'],
    wall: '#4d1f73',
    accent: '#c084fc',
    mobs: ['weaver', 'stalker', 'cultist', 'bats']
  },
  legion: {
    id: 'legion_domain',
    name: 'Domain of Timeless Conflict',
    boss: 'General Marceus, Eternal Lioneye',
    floor: ['#261d12', '#302416', '#1c150c'],
    wall: '#6e4e1f',
    accent: '#f59e0b',
    mobs: ['vanguard', 'archer', 'juggernaut', 'golem']
  }
};
