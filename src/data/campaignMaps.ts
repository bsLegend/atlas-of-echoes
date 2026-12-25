// The five campaign environments and the Gatekeeper arena. None of them is an Atlas map.
import type { BiomeDef, LayoutArchetypeId } from '../types';

export const CAMPAIGN_MAP_IDS = ['forgotten_grove', 'shattered_sanctum', 'emberfall_depths', 'frostbound_ruins', 'astral_fracture'] as const;
export type CampaignMapId = typeof CAMPAIGN_MAP_IDS[number];

export type CampaignBiome = BiomeDef & { id: string; mobs: string[]; accent: string; floorTiles: number };

const shade = (hex: string, factor: number) =>
  hex.replace(/[a-f0-9]{2}/gi, v => Math.round(parseInt(v, 16) * factor).toString(16).padStart(2, '0'));

function place(id: string, name: string, layoutArchetype: LayoutArchetypeId, floor: string, wall: string, accent: string,
               detail: string, mobs: string[], floorTiles: number): CampaignBiome {
  return {
    id, name, boss: '', mobs, layoutArchetype, floorTiles, campaign: true,
    floor, wall, accent, floorColor: floor, wallColor: wall, accentColor: accent, fogColor: shade(wall, .35), ambientLight: .85,
    palette: { f1: floor, f2: shade(floor, .76), mortar: shade(wall, .72), wTop: wall, wFace: shade(wall, .65), deep: shade(wall, .28), accent, detail }
  };
}

/** Repeated monsters appear more often. */
export const CAMPAIGN_MAPS: Record<CampaignMapId, CampaignBiome & { blurb: string }> = {
  forgotten_grove: { ...place('forgotten_grove', 'Forgotten Grove', 'grove', '#4f6a4b', '#24372c', '#5eead4', 'moss',
    ['stalker', 'stalker', 'archer', 'bats', 'golem'], 2350), blurb: 'An ancient forest, slowly turning to starlight.' },
  shattered_sanctum: { ...place('shattered_sanctum', 'Shattered Sanctum', 'sanctum', '#9d9482', '#403c46', '#fcd34d', 'runes',
    ['vanguard', 'vanguard', 'cultist', 'archer', 'revenant'], 2300), blurb: 'What remains of a great celestial temple.' },
  emberfall_depths: { ...place('emberfall_depths', 'Emberfall Depths', 'embers', '#4a3b38', '#241a1b', '#fb7a3c', 'magma',
    ['golem', 'golem', 'cultist', 'juggernaut', 'bats'], 2300), blurb: 'A buried city between rivers of lava.' },
  frostbound_ruins: { ...place('frostbound_ruins', 'Frostbound Ruins', 'frostbound', '#b9cbd8', '#4b6273', '#93dcff', 'frost',
    ['revenant', 'revenant', 'archer', 'vanguard', 'golem'], 2350), blurb: 'A settlement frozen under an endless winter.' },
  astral_fracture: { ...place('astral_fracture', 'Astral Fracture', 'fracture', '#4a4668', '#262145', '#a78bfa', 'void',
    ['weaver', 'weaver', 'cultist', 'revenant', 'bats'], 2200), blurb: 'A piece of reality, adrift in the void.' }
};

export const CRUCIBLE: CampaignBiome = place('celestial_crucible', 'Celestial Crucible', 'crucible', '#77727f', '#2b2a40', '#93c5fd', 'runes', ['revenant'], 0);

export const isCampaignMap = (id?: string): id is CampaignMapId => (CAMPAIGN_MAP_IDS as readonly string[]).includes(id);
