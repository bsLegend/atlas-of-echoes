import type { ArmorBaseDef } from '../types';
import { armorById, hasArmorBase } from './armorBases';
import { uniqueOffhands } from './weapons';

// Uniques use the fourth base of their defense type, or the hybrid base for two types.
// This lists the exceptions: the number of another base in the same family, or a full base ID.
const exceptions: Record<string,number|string> = {
  solid_river:'helm_int_river', skin_loyal:'body_int_1', skin_lords:'body_int_1', thousand_ribbons:'body_int_1',
  goldrim:1, fairgraves:2, rat_nest:3, blizzard_crown:3, mind_spiral:3, sandstorm_visage:5,
  loreweave:3, diallas:2, kintsugi:3, covenant:3, cloak_flame:2, gruthkul_pelt:3, vis_mortis:3, fleshcrafter:3, doryani_proto:5,
  malig_glv:3, haemo:3, asenaths:2, facebreaker:2, facebreaker_rep:3, hrym_sorrow:2, southbound:3, veruso:3, emblem_hands:3,
  kalisa_grace:3, sadima:1, aurseize:2, flesh_spirit:3, snakebite:3, ondar_clasp:2,
  seven_league:1, lone_walkers_boots:5, goldwyrm:2, wondertrap:2, corpsewalker:3, gang_momentum:3, rainbowstride:3,
  bones_ullr:2, wake_destr:2, dusktoe:2,
  malig_lens:'shield_dex_int', lioneye_remorse:5, tukohama_fort:3, redblade_banner:3, lycosidae:2, esh_mirror:3, light_lunaris:3,
  titucius:3, kaltenhalt:3
};
// These uniques increase defenses globally by their own text.
const globalDefenses = new Set(['skin_loyal','skin_lords']);
const localKeys: Record<string,string> = {
  armor:'localArmorFlat', armorPct:'localArmorPct', eva:'localEvasionFlat', evaPct:'localEvasionPct', es:'localEsFlat', esPct:'localEsPct'
};
const slots = { helm:'helm', chest:'body', gloves:'gloves', boots:'boots', offhand:'shield' };

/** The fixed base of a unique. Tabula Rasa has none, since it has no defenses. */
export function uniqueArmorBase(u): ArmorBaseDef | undefined {
  if (!u || u.id === 'tabula' || !hasArmorBase({ slot:u.slot, offhandType:uniqueOffhands[u.id] || 'shield' })) return;
  const choice = exceptions[u.id] ?? 4;
  if (typeof choice === 'string') return armorById.get(choice);
  const types = [['str','armor'],['dex','eva'],['int','es']].filter(([,stat]) => u[stat]).map(([type]) => type);
  return armorById.get([slots[u.slot], ...types, ...(types.length === 1 ? [choice] : [])].join('_'));
}

export function uniqueLocalKey(u, stat:string): string {
  return globalDefenses.has(u.id) ? stat : localKeys[stat] ?? stat;
}
