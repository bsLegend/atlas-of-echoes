import type { BiomeDef, LayoutArchetypeId } from '../types';

export const LAYOUT_LABELS: Record<LayoutArchetypeId,string> = {
  open_basin:'Open Basin', linear_strand:'Linear', concentric_mesa:'Concentric Ring',
  city_grid:'City Grid', tunnel_loop:'Tunnel Loop', hybrid_zones:'Hybrid Zones',
  indoor_cathedral:'Cathedral', cellular_cavern:'Cavern', shard_spiral:'Shard Spiral', arena:'Arena'
};

// Repeated entries give the signature monster twice the pack weight.
const themes = {
  magma: { accent:'#f97316', mobs:['golem','golem','cultist','juggernaut','bats'] },
  moss: { accent:'#4ade80', mobs:['stalker','stalker','juggernaut','archer','bats'] },
  frost: { accent:'#7dd3fc', mobs:['revenant','revenant','vanguard','archer','golem'] },
  runes: { accent:'#38bdf8', mobs:['vanguard','vanguard','archer','cultist','bats'] },
  void: { accent:'#f43f5e', mobs:['weaver','weaver','cultist','juggernaut','revenant'] }
};

function shade(hex: string, factor: number) {
  return hex.replace(/[a-f0-9]{2}/gi, v=>Math.round(parseInt(v,16)*factor).toString(16).padStart(2,'0'));
}

function map(id:string, name:string, layoutArchetype:LayoutArchetypeId, floor:string, wall:string,
             detail:keyof typeof themes, boss:string, tuning?:number) {
  const { accent, mobs } = themes[detail];
  return {
    id, name, boss, mobs, layoutArchetype, layoutVariant:id,
    corridorWidth: layoutArchetype==='linear_strand' ? tuning : undefined,
    obstacleDensity: layoutArchetype==='open_basin' ? tuning : undefined,
    floor, wall, accent, floorColor:floor, wallColor:wall, accentColor:accent,
    fogColor:shade(wall,.35), ambientLight:parseInt(floor.slice(1,3),16)>140 ? .68 : .9,
    palette: { f1:floor, f2:shade(floor,.76), mortar:shade(wall,.72),
      wTop:wall, wFace:shade(wall,.65), deep:shade(wall,.28), accent, detail }
  } satisfies BiomeDef;
}

export const BIOMES = [
  map('dunes', 'Dunes', 'open_basin', '#c2a36b', '#6e5636', 'magma', 'Sarth, the Dust King', 12),
  map('jungle_valley', 'Jungle Valley', 'open_basin', '#4b6b3c', '#25381e', 'moss', 'Vesha, Root Mother', 20),
  map('strand', 'Strand', 'linear_strand', '#b8b09c', '#4a525a', 'frost', 'Oryn, Tidebreaker', 12),
  map('crimson_temple', 'Crimson Temple', 'indoor_cathedral', '#3a262c', '#1c1014', 'void', 'Aurelion, Void Architect'),
  map('burial_chambers', 'Burial Chambers', 'hybrid_zones', '#526046', '#2e3238', 'runes', 'Malakor, Bone Sovereign'),
  map('city_square', 'City Square', 'city_grid', '#7a766e', '#3d3a36', 'runes', 'The Last Magistrate'),
  map('mesa', 'Mesa', 'concentric_mesa', '#a86444', '#593222', 'magma', 'Khar, Red Sun'),
  map('toxic_sewer', 'Toxic Sewer', 'tunnel_loop', '#3c4a42', '#1e2622', 'moss', 'Xylar, Plague Weaver'),
  map('cemetery', 'Cemetery', 'open_basin', '#61666b', '#2b2e33', 'runes', 'Warden of Ash', 22),
  map('defiled_cathedral', 'Defiled Cathedral', 'indoor_cathedral', '#4a4f5c', '#1b1d24', 'void', 'The Hollow Prelate'),
  map('beach', 'Beach', 'linear_strand', '#d1be8a', '#6b5d47', 'frost', 'Keeper of Shells', 14),
  map('tropical_island', 'Tropical Island', 'hybrid_zones', '#8fa365', '#36302c', 'moss', 'Thornback'),
  map('canyon', 'Canyon', 'linear_strand', '#b5804e', '#5e3c24', 'magma', 'Ignis, Molten Colossus', 16),
  map('atoll', 'Atoll', 'tunnel_loop', '#9aa8b8', '#3d4c5c', 'frost', 'The Rime Herald'),
  map('shore', 'Shore', 'open_basin', '#c7b68d', '#4f5d66', 'frost', 'Stormcaller', 14),
  map('park', 'Park', 'concentric_mesa', '#7c8c68', '#2f4529', 'moss', 'Lord of Thorns'),
  map('promenade', 'Promenade', 'linear_strand', '#a6a298', '#4f4c45', 'void', 'The Ivory Sentinel', 13),
  map('glacier', 'Glacier', 'hybrid_zones', '#9ec4db', '#385266', 'frost', 'Voryn, Frost Matriarch'),
  map('underground_sea', 'Underground Sea', 'cellular_cavern', '#3b525c', '#18242b', 'void', 'The Drowned Oracle'),
  map('ashen_wood', 'Ashen Wood', 'open_basin', '#6b5b4e', '#2e2620', 'magma', 'Cinderheart', 18),
];

export function biomeTheme(id: string) {
  return BIOMES.find(b=>b.id===id)?.palette.detail;
}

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
