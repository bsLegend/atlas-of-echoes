// What fills the space around the walkable floor of the endgame maps and boss realms. Other places keep the borders in world.ts.
export type SurroundStyle = 'cliffs' | 'drop' | 'mountains' | 'ice' | 'cave' | 'forest' | 'jungle' | 'river' | 'deadwood' | 'fire' | 'sea' | 'quay' | 'fog' | 'rift' | 'legion' | 'dream' | 'throat' | 'vault'
  | 'wake' | 'maw' | 'engine' | 'blood' | 'shroud' | 'gaze'
  | 'grove' | 'sanctum' | 'embers' | 'frost' | 'fracture' | 'crucible';
/** A sea of clouds below the floor: colours of shade, body, sunlit tops and the glow in the gaps, then its height. */
export interface Clouds { colors: [shade: string, body: string, light: string, glow: string]; height: number; stars?: boolean;
  /** Soft, dark mist with wide banks of shadow instead of heaped clouds. */
  mist?: boolean }
export interface Water {
  shallow: string; deep: string;
  /** Strength of breaking waves, and how much the water glows by itself. */
  foam: number; glow: number;
  /** Dull, thick liquid hardly mirrors the sky. */
  thick?: boolean;
}
export interface Surrounding {
  style: SurroundStyle;
  /** Three colours of the ground beyond the edge: main rock, second bed, highlights. */
  rock?: [string, string, string];
  /** Multiplies the stone of the sculpted rocks. */
  tint?: string;
  water?: Water;
  /** Drifting mist: colour, height and density. Below the floor it hides the bottom of a drop.
   *  `light` makes it shine by itself, 1 by default. */
  mist?: [color: string, height: number, density: number, light?: number];
  clouds?: Clouds;
  /** Strength of the light that seeps through the cracks of the floor, 1 by default. */
  veins?: number;
  /** Brightness of bare ground outside the floor, from 0 to 1. */
  ground?: number;
  /** What drifts through the air. */
  weather?: 'snow' | 'embers' | 'spores' | 'stardust';
}

const greySea: Water = { shallow: '#7fa9a6', deep: '#1d4554', foam: 1, glow: 0 };
export const surroundings: Record<string, Surrounding> = {
  dunes: { style: 'cliffs', rock: ['#7d6450', '#9c8068', '#c4ab8a'], tint: '#e8cba4', ground: .7 },
  mesa: { style: 'drop', rock: ['#8a4632', '#b8663f', '#e0a070'], tint: '#f7a47c', mist: ['#b98a78', -270, .85] },
  canyon: { style: 'drop', rock: ['#8c5232', '#bd7c48', '#e8bd84'], tint: '#ffb880', mist: ['#bb9880', -270, .85] },
  burial_chambers: { style: 'mountains', rock: ['#5c574c', '#7d7564', '#a39c86'], tint: '#d6cab2', ground: .7 },
  glacier: { style: 'ice', rock: ['#5f9cc0', '#9acce4', '#f2faff'], tint: '#e4f4ff', ground: .8 },
  underground_sea: { style: 'cave', rock: ['#33454f', '#4a606a', '#6f8a90'], tint: '#8fb0ba', water: { shallow: '#1d6f78', deep: '#052833', foam: .15, glow: .1 }, mist: ['#80dcd0', 14, .12] },
  jungle_valley: { style: 'river', tint: '#9aa68c', water: { shallow: '#3b8270', deep: '#124047', foam: .4, glow: 0 }, mist: ['#d0e4a8', 14, .08], ground: .65 },
  park: { style: 'forest', tint: '#a4a890', mist: ['#d0e4a8', 14, .1], ground: .65 },
  tropical_island: { style: 'jungle', tint: '#b0a288', mist: ['#c8f0e8', 14, .08], ground: .65 },
  cemetery: { style: 'deadwood', tint: '#a8b0bc', mist: ['#b0c4d8', 16, .34], ground: .55 },
  ashen_wood: { style: 'fire', tint: '#a08478', mist: ['#ff8a4c', 10, .14], ground: .62 },
  strand: { style: 'sea', tint: '#dfe3e6', water: greySea },
  beach: { style: 'sea', tint: '#f4dfc0', water: { shallow: '#5fd0c0', deep: '#0d5f7d', foam: 1, glow: 0 } },
  atoll: { style: 'sea', tint: '#e6f0f4', water: { shallow: '#7ff0d8', deep: '#0a86a4', foam: .8, glow: 0 } },
  shore: { style: 'sea', tint: '#dcdfda', water: greySea },
  promenade: { style: 'quay', tint: '#fff4e0', water: { shallow: '#4fb0a8', deep: '#0f566e', foam: .5, glow: 0 } },
  toxic_sewer: { style: 'quay', tint: '#9fae9a', water: { shallow: '#5f8c1e', deep: '#1f3a0b', foam: .1, glow: .2 }, mist: ['#b6e05a', -30, .16] },
  crimson_temple: { style: 'fog', mist: ['#ff8478', 10, .9], ground: .03 },
  city_square: { style: 'fog', mist: ['#a9b4c8', 10, .92], ground: .02 },
  defiled_cathedral: { style: 'fog', mist: ['#c0a0e0', 10, .9], ground: .03 },
  breach_domain: { style: 'rift', rock: ['#35303f', '#564c66', '#83769a'], tint: '#b9b0c8', clouds: { colors: ['#05020c', '#2a1250', '#6a4a9c', '#3a0c78'], height: -150, mist: true } },
  legion_domain: { style: 'legion', tint: '#f0dcb8', mist: ['#c0605c', -130, 1, 2.3] },
  simulacrum: { style: 'dream', tint: '#c8cad6', mist: ['#dcdcec', 14, .62], ground: .5 },
  depths: { style: 'throat', rock: ['#282e34', '#434c52', '#7a8488'], tint: '#adb2b6', clouds: { colors: ['#010504', '#06201a', '#2b7048', '#0b4a1c'], height: -170, mist: true }, veins: 3 },
  vault: { style: 'vault', tint: '#ffffff', ground: .015 },
  echo_usurpers: { style: 'wake', rock: ['#5c474d', '#7d6066', '#a98a8c'], tint: '#d8b8b6', clouds: { colors: ['#1f0c26', '#5e2a50', '#ea927c', '#a01838'], height: -160 } },
  echo_maw: { style: 'maw', tint: '#8fae92', mist: ['#7fe0c0', 14, .14], ground: .5, veins: 2 },
  echo_engine: { style: 'engine', rock: ['#5b4a34', '#8a6b40', '#c9a05c'], tint: '#dcbf90', clouds: { colors: ['#170d0a', '#4a2e22', '#c98648', '#f0560a'], height: -170 }, veins: 3 },
  echo_convoy: { style: 'blood', tint: '#a98884', water: { shallow: '#4a0a12', deep: '#1c0206', foam: .22, glow: .02, thick: true }, veins: 3, mist: ['#ff8a80', 12, .1], ground: .5 },
  echo_fog: { style: 'shroud', rock: ['#3d3e63', '#6668a0', '#c9caf4'], tint: '#a9aad8', mist: ['#b9b9e6', 16, .42], ground: .22 },
  echo_pinnacle: { style: 'gaze', rock: ['#28244c', '#3e3870', '#6b60a8'], tint: '#9a92cc', clouds: { colors: ['#010109', '#0a0c28', '#282c74', '#101a5c'], height: -190, stars: true }, veins: 2 },
  // The Constellation Path.
  forgotten_grove: { style: 'grove', tint: '#8fa58c', mist: ['#7fe6d4', 14, .16], ground: .55, veins: 1.6, weather: 'spores' },
  shattered_sanctum: { style: 'sanctum', rock: ['#7d725f', '#a3957b', '#d8c69c'], tint: '#e4d6ba', clouds: { colors: ['#060a20', '#1c2c66', '#8f97d2', '#1a2f8a'], height: -190 }, veins: 2, weather: 'stardust' },
  emberfall_depths: { style: 'embers', tint: '#7d6a64', water: { shallow: '#ff5a14', deep: '#b8240a', foam: .05, glow: .44, thick: true }, mist: ['#ff7a3c', 12, .1], ground: .4, veins: 3.4, weather: 'embers' },
  frostbound_ruins: { style: 'frost', rock: ['#6f9dba', '#a9d0e6', '#f6fbff'], tint: '#e6f3ff', mist: ['#dcefff', 14, .2], ground: .85, weather: 'snow' },
  astral_fracture: { style: 'fracture', rock: ['#3a345c', '#574e86', '#8d80c4'], tint: '#a79cd4', clouds: { colors: ['#02010c', '#140a38', '#4a2c94', '#2a0f7c'], height: -230, stars: true }, veins: 5, weather: 'stardust' },
  ...Object.fromEntries(([
    ['#02040f', '#0c1a3c', '#30589c', '#12357c'], ['#010807', '#07271f', '#1f7058', '#0a5a3c'], ['#0a0702', '#2c200a', '#8c6a26', '#6a4a0c'],
    ['#0a0203', '#260709', '#7c2420', '#7a0c0c'], ['#05010d', '#1c0836', '#5a2894', '#3f0c86'], ['#060310', '#251646', '#a07ad0', '#6a4a18']
  ] as Clouds['colors'][]).map((colors, i): [string, Surrounding] => ['crucible_' + i,
    { style: 'crucible', rock: ['#4a4664', '#6a648c', '#a49cc4'], tint: '#b9b2d6', clouds: { colors, height: -260, stars: true }, veins: 1 + i * .8, weather: 'stardust' }]))
};

/** A Mirage shows the same place through rose and turquoise glass. Each colour moves towards its counterpart. */
export function mirageOf(look: Surrounding, mix: (a: string, b: string, t: number) => string): Surrounding {
  const { rock, tint, water, mist } = look;
  return { ...look,
    ...(rock && { rock: [mix(rock[0], '#8f6f96', .6), mix(rock[1], '#d79fae', .6), mix(rock[2], '#ffe6dc', .6)] }),
    tint: mix(tint || '#ffffff', '#ffc2cf', .7),
    ...(water && { water: { ...water, shallow: mix(water.shallow, '#59f2e2', .6), deep: mix(water.deep, '#43306e', .6), glow: water.glow + .12 } }),
    ...(mist && { mist: [mix(mist[0], '#ffb9cc', .6), mist[1], mist[2], mist[3]] }) };
}
