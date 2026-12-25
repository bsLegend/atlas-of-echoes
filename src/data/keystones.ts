// Shared by the passive graph and item rolls without loading the graph in the loot worker.
export const keystones = {
  58556:'divine_shield',
  19732:'the_agnostic',
  31961:'melee_rt',
  41970:'ancestral_bond',
  57279:'blood_magic',
  63425:'zealots_oath',
  44941:'avatar_fire',
  39713:'glancing_blows',
  42343:'runebinder',
  23090:'call_to_arms',
  21210:'arsenal_of_vengeance',
  21650:'eternal_youth',
  24720:'imbalanced_guard',
  22088:'eo',
  34098:'mom',
  57257:'the_impaler',
  40907:'no_evade',
  17818:'crimson_dance',
  50288:'strength_spells',
  50679:'versatile_combatant',
  63903:'voracious_flame',
  12926:'iron_grip',
  45175:'necromantic_aegis',
  40351:'roiling_tempest',
  60247:'solipsism',
  56116:'magebane',
  10661:'iron_reflexes',
  12128:'bitter_frost',
  18663:'minion_instability',
  23540:'conduit',
  10808:'vaal_pact',
  23950:'wicked_ward',
  39085:'elemental_equilibrium',
  31703:'pain_attunement',
  13019:'bloodsoaked_blade',
  43988:'hex_master',
  56075:'eldritch_battery',
  49639:'supreme_ego',
  63620:'precise_technique',
  42178:'point_blank',
  11239:'wind_dancer',
  11455:'ci',
  62791:'lethe_shade',
  54922:'arrow_dancing',
  35255:'ghost_dance',
  24426:'ghost_reaver',
  54307:'acrobatics',
  23407:'perfect_agony',
};

export const KEYSTONE_IDS = Object.keys(keystones).map(Number);

const names:Record<string,string> = {
  melee_rt:'Resolute Technique', zealots_oath:"Zealot's Oath", avatar_fire:'Avatar of Fire', call_to_arms:'Call to Arms',
  arsenal_of_vengeance:'Arsenal of Vengeance', eo:'Elemental Overload', mom:'Mind Over Matter', no_evade:'Unwavering Stance',
  strength_spells:'Iron Will', ci:'Chaos Inoculation'
};
export function keystoneName(id:number) {
  const key = keystones[id];
  return key && (names[key] ?? key.split('_').map(w=>w[0].toUpperCase()+w.slice(1)).join(' '));
}
