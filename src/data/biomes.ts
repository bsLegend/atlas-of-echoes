import type { BiomeDef, LayoutArchetypeId } from '../types';

export const LAYOUT_LABELS: Record<LayoutArchetypeId,string> = {
  open_field:'Open Field', graveyard:'Graveyard', clearings:'Linked Clearings', island_chain:'Island Chain',
  horseshoe_bay:'Horseshoe Bay', ring_lagoon:'Ring and Lagoon', winding_gorge:'Winding Gorge', braided_canyon:'Braided Canyon',
  ring_summit:'Ring and Summit', nave:'Nave and Chapels', ring_cloister:'Ring Cloister', channels:'Parallel Channels',
  cavern:'Cavern', split_shelves:'Split Shelves',
  open_basin:'Open Basin', linear_strand:'Linear', shard_spiral:'Shard Spiral', arena:'Arena', crucible:'Crucible',
  grove:'Forest Clearings', sanctum:'Temple Courts', embers:'Lava Streets', frostbound:'Frozen Village', fracture:'Broken Islands'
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
             detail:keyof typeof themes, boss:string, floorTiles:number) {
  const { accent, mobs } = themes[detail];
  return {
    id, name, boss, mobs, layoutArchetype, layoutVariant:id, floorTiles,
    floor, wall, accent, floorColor:floor, wallColor:wall, accentColor:accent,
    fogColor:shade(wall,.35), ambientLight:parseInt(floor.slice(1,3),16)>140 ? .68 : .9,
    palette: { f1:floor, f2:shade(floor,.76), mortar:shade(wall,.72),
      wTop:wall, wFace:shade(wall,.65), deep:shade(wall,.28), accent, detail }
  } satisfies BiomeDef;
}

export const BIOMES = [
  map('dunes', 'Dunes', 'open_field', '#c2a36b', '#6e5636', 'magma', 'Sarth, the Dust King', 7165),
  map('jungle_valley', 'Jungle Valley', 'open_field', '#4b6b3c', '#25381e', 'moss', 'Vesha, Root Mother', 7370),
  map('strand', 'Strand', 'island_chain', '#b8b09c', '#4a525a', 'frost', 'Oryn, Tidebreaker', 5900),
  map('crimson_temple', 'Crimson Temple', 'nave', '#3a262c', '#1c1014', 'void', 'Aurelion, Void Architect', 6265),
  map('burial_chambers', 'Burial Chambers', 'clearings', '#526046', '#2e3238', 'runes', 'Malakor, Bone Sovereign', 6000),
  map('city_square', 'City Square', 'ring_summit', '#7a766e', '#3d3a36', 'runes', 'The Last Magistrate', 7900),
  map('mesa', 'Mesa', 'braided_canyon', '#a86444', '#593222', 'magma', 'Khar, Red Sun', 6655),
  map('toxic_sewer', 'Toxic Sewer', 'channels', '#3c4a42', '#1e2622', 'moss', 'Xylar, Plague Weaver', 6000),
  map('cemetery', 'Cemetery', 'graveyard', '#61666b', '#2b2e33', 'runes', 'Warden of Ash', 7105),
  map('defiled_cathedral', 'Defiled Cathedral', 'ring_cloister', '#4a4f5c', '#1b1d24', 'void', 'The Hollow Prelate', 6260),
  map('beach', 'Beach', 'horseshoe_bay', '#d1be8a', '#6b5d47', 'frost', 'Keeper of Shells', 6100),
  map('tropical_island', 'Tropical Island', 'island_chain', '#8fa365', '#36302c', 'moss', 'Thornback', 5900),
  map('canyon', 'Canyon', 'winding_gorge', '#b5804e', '#5e3c24', 'magma', 'Ignis, Molten Colossus', 5940),
  map('atoll', 'Atoll', 'ring_lagoon', '#9aa8b8', '#3d4c5c', 'frost', 'The Rime Herald', 5940),
  map('shore', 'Shore', 'open_field', '#c7b68d', '#4f5d66', 'frost', 'Stormcaller', 7150),
  map('park', 'Park', 'clearings', '#7c8c68', '#2f4529', 'moss', 'Lord of Thorns', 6805),
  map('promenade', 'Promenade', 'channels', '#a6a298', '#4f4c45', 'void', 'The Ivory Sentinel', 5990),
  map('glacier', 'Glacier', 'split_shelves', '#9ec4db', '#385266', 'frost', 'Voryn, Frost Matriarch', 5900),
  map('underground_sea', 'Underground Sea', 'cavern', '#3b525c', '#18242b', 'void', 'The Drowned Oracle', 6995),
  map('ashen_wood', 'Ashen Wood', 'split_shelves', '#6b5b4e', '#2e2620', 'magma', 'Cinderheart', 7115),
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
