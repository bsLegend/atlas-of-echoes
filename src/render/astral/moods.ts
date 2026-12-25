// The light source of each map. Every tint in the 3D scene follows from its mood:
// key light, sky fill, reflections, rim light, shafts, haze and shadow colour.
export interface Mood {
  /** Main light: colour, strength and where it stands relative to the player (x, height, z). */
  key: string; power: number; from: [number, number, number];
  /** Fill from above and light bounced off the ground. */
  sky: string; bounce: string; fill: number;
  /** Colour that darkness falls to, distance fog, and drifting mist with its amount. */
  shade: string; fog: string; mist: string; haze: number;
  /** Strength of the lamp the hero carries. */
  lamp: number;
}

const high: Mood['from'] = [-420, 840, -180], low: Mood['from'] = [-680, 560, -260];
const moon: Mood = { key: '#aec4ff', power: 2.3, from: high, sky: '#4a6cc4', bounce: '#140c30', fill: .58, shade: '#1a2754', fog: '#050a1c', mist: '#81adff', haze: .085, lamp: 1 };
// Daylight outdoors.
const desert: Mood = { key: '#ffe2b0', power: 3.5, from: high, sky: '#8fa3b8', bounce: '#7a5230', fill: .8, shade: '#38261c', fog: '#3a2a1c', mist: '#ffd9a0', haze: .05, lamp: .3 };
const sunset: Mood = { key: '#ffc79a', power: 3.2, from: low, sky: '#8c8490', bounce: '#54382c', fill: .75, shade: '#30222a', fog: '#241614', mist: '#ffbe94', haze: .06, lamp: .4 };
const tropic: Mood = { key: '#fff0d0', power: 3.4, from: high, sky: '#7fb4c8', bounce: '#6a6440', fill: .85, shade: '#1f3038', fog: '#16323a', mist: '#c8f0e8', haze: .045, lamp: .3 };
const canopy: Mood = { key: '#ffedc0', power: 3, from: high, sky: '#889a88', bounce: '#33381f', fill: .75, shade: '#1c281f', fog: '#101a12', mist: '#d0e4a8', haze: .08, lamp: .5 };
const overcast: Mood = { key: '#dfe3e2', power: 2.6, from: high, sky: '#8d989c', bounce: '#4a4840', fill: .95, shade: '#252b2e', fog: '#1c2224', mist: '#c4d0d0', haze: .1, lamp: .5 };
const evening: Mood = { key: '#ffc684', power: 2.9, from: low, sky: '#8a7c90', bounce: '#4e3828', fill: .7, shade: '#2c2230', fog: '#1e1618', mist: '#ffcf98', haze: .06, lamp: .7 };
// Lit from within: torches, embers and glowing water.
const candlelit: Mood = { key: '#ffcfa4', power: 1.7, from: high, sky: '#6c6464', bounce: '#2c211b', fill: .6, shade: '#221c1c', fog: '#0c0808', mist: '#ffc498', haze: .06, lamp: 1.2 };

export const moods: Record<string, Mood> = {
  hideout: { ...moon, key: '#e2e4ea', sky: '#646e88', bounce: '#38342f', shade: '#1a2236', from: [-560, 640, -330], power: 2.8, fill: .9, haze: .02 },
  dunes: desert,
  mesa: { ...sunset, key: '#ffd8b4', power: 3.4, sky: '#98949c' },
  canyon: sunset,
  beach: { ...tropic, key: '#ffd9a0', from: low, sky: '#9aa8b4' },
  tropical_island: { ...tropic, key: '#ffe6c4', sky: '#98b0c4' },
  atoll: { ...tropic, key: '#fff8ea', sky: '#86bcd0' },
  strand: overcast,
  shore: { ...overcast, key: '#c8d2d6', power: 2.3, haze: .14 },
  jungle_valley: canopy,
  park: { ...canopy, key: '#ffdcaa', from: low, sky: '#98a096', haze: .06 },
  city_square: evening,
  promenade: { ...evening, key: '#ffdcae', power: 3.1, sky: '#949090' },
  glacier: { ...overcast, key: '#fff4e4', power: 2.7, from: low, sky: '#86a8c4', bounce: '#50687c', shade: '#1c3044', fog: '#1c2c3a', mist: '#e0f0ff', haze: .09 },
  ashen_wood: { ...candlelit, key: '#ffbc94', power: 2.5, from: low, sky: '#706a70', bounce: '#4a2a1c', fog: '#180e0b', mist: '#ff9c6c', haze: .11, lamp: 1 },
  cemetery: { ...moon, key: '#c4d0dc', sky: '#5a6c88', bounce: '#1c1c24', shade: '#1c2434', fog: '#0a0e16', mist: '#b0c4d8', haze: .12 },
  burial_chambers: { ...candlelit, key: '#f2d8b0', power: 2, sky: '#6c6a64', bounce: '#2c261c', shade: '#1f1f1c', fog: '#0b0a08', mist: '#d8cca8', haze: .1 },
  destiny: { key: '#ffe0c5', power: 2.1, from: [-620,690,400], sky: '#9486ba', bounce: '#5d3548', fill: .65, shade: '#341b35', fog: '#220c20', mist: '#e6888f', haze: .018, lamp: .7 },
  crimson_temple: { ...candlelit, key: '#ffc4b0', sky: '#6c5c68', bounce: '#30191a', shade: '#28161e', fog: '#10060a', mist: '#ff8478' },
  defiled_cathedral: { ...candlelit, key: '#ffcf9c', sky: '#6a5c78', shade: '#221a2c', fog: '#0a0810', mist: '#c0a0e0' },
  toxic_sewer: { ...candlelit, key: '#e6e8c0', power: 1.6, sky: '#606c60', bounce: '#20281a', shade: '#19221e', fog: '#080d09', mist: '#b0dc78', haze: .1 },
  underground_sea: { ...candlelit, key: '#b4dcd4', power: 1.9, sky: '#50747c', bounce: '#16302f', shade: '#12262c', fog: '#060f10', mist: '#80dcd0', haze: .11 },
  depths: { ...candlelit, key: '#e8e8dc', power: 2.4, sky: '#5c6e80', bounce: '#1a2c26', shade: '#131c26', fog: '#050a0c', mist: '#8cd49c', haze: .07 },
  vault: { ...candlelit, key: '#fff0d8', power: 2.5, sky: '#8a93a4', bounce: '#4a3a22', fill: .8, shade: '#1c212c', fog: '#07080b', mist: '#ffdca4', haze: .03, lamp: .8 },
  // Pearl light through sea-green glass.
  glasswake: { ...moon, key: '#ffeade', power: 2.2, sky: '#5c8a90', bounce: '#2a2c2c', shade: '#18262c', fog: '#050c10', mist: '#c4ece2', haze: .06 },
  legion_domain: { ...sunset, key: '#ffe0b8', power: 3.1, sky: '#a09a98', bounce: '#4c3a24', shade: '#2a211a', fog: '#1a120a', mist: '#ffd498', haze: .09 },
  mirage: { ...sunset, key: '#ffdcbc', sky: '#8c88a0', bounce: '#5c463c', shade: '#30243a', fog: '#20161f', mist: '#ffd0b8', haze: .1 },
  breach_domain: { ...moon, key: '#e4d0f4', sky: '#6c5890', bounce: '#281a30', shade: '#24183a', fog: '#0e0818', mist: '#c090f0' },
  simulacrum: { ...overcast, key: '#d8d8e0', power: 2, sky: '#7c7c8c', bounce: '#2c2c34', shade: '#22222c', fog: '#15151b', mist: '#d0d0dc', haze: .26 },
  // Deep Echoes. The Unbroken Fog is silver and violet, so crimson and gold warnings stand out.
  echo_usurpers: { ...evening, key: '#ffd2bc', power: 3, sky: '#7a7aa8', bounce: '#4a2c3c', shade: '#241d38', fog: '#180f18', mist: '#ff9aa8', haze: .08 },
  echo_maw: { ...canopy, key: '#f0f2c4', power: 2.8, sky: '#4f8c94', bounce: '#1c3826', shade: '#10262e', fog: '#07130d', mist: '#7dffac', haze: .11 },
  echo_engine: { ...evening, key: '#ffcb8c', power: 3, sky: '#6f7a98', bounce: '#5a3414', shade: '#201d30', fog: '#17120f', mist: '#ffd88c' },
  echo_convoy: { ...candlelit, key: '#ffcbb4', power: 2.7, sky: '#5e5a7c', bounce: '#48161a', shade: '#1e1626', fog: '#12060a', mist: '#ff7c84', haze: .09, lamp: 1 },
  echo_fog: { ...overcast, key: '#ece6ff', power: 2.1, sky: '#8a84ac', bounce: '#34304a', shade: '#28243c', fog: '#1a1828', mist: '#dcd6ff', haze: .24, lamp: .8 },
  echo_pinnacle: { ...moon, key: '#c2bcf4', power: 1, fill: .4, sky: '#2f2a66', bounce: '#1c1838', shade: '#16142e', fog: '#04030e', mist: '#8f86e8', haze: .05 },
  overrealm: { ...moon, key: '#dcd6f0', sky: '#6c6896', bounce: '#201a30', shade: '#20203a', fog: '#090a18', mist: '#a8b0e8' },
  // The Constellation Path.
  forgotten_grove: { ...canopy, key: '#e6f6d8', power: 2.7, sky: '#4f9a98', bounce: '#1f3a2c', shade: '#122a2c', fog: '#081613', mist: '#8ff0dc', haze: .1, lamp: .7 },
  shattered_sanctum: { ...evening, key: '#ffd694', power: 3.3, sky: '#4c63b0', bounce: '#4a3a24', fill: .62, shade: '#131c46', fog: '#0a1026', mist: '#ffdca0', haze: .06 },
  emberfall_depths: { ...candlelit, key: '#ffc8a0', power: 2.3, sky: '#6a5a62', bounce: '#6a2410', shade: '#22161a', fog: '#120807', mist: '#ff8a50', haze: .08, lamp: 1 },
  frostbound_ruins: { ...overcast, key: '#eef4ff', power: 2.7, from: low, sky: '#7ea6d0', bounce: '#5a7288', shade: '#1a2f4a', fog: '#1a2a3e', mist: '#e4f2ff', haze: .12 },
  astral_fracture: { ...moon, key: '#dccfff', power: 2.4, sky: '#6a55b4', bounce: '#1f1840', fill: .7, shade: '#1a1440', fog: '#06030f', mist: '#a58cff', haze: .07 },
  crucible_0: { ...moon, key: '#d8e4ff', power: 2.5, sky: '#4f78c8', fog: '#030714', mist: '#8fc0ff', haze: .05 },
  crucible_1: { ...moon, key: '#e0f6e4', power: 2.4, sky: '#3f9480', bounce: '#0f2a22', shade: '#0f2c2a', fog: '#020b09', mist: '#7dffc4', haze: .06 },
  crucible_2: { ...evening, key: '#ffe3ae', power: 2.8, sky: '#8a7a62', bounce: '#3c2c12', shade: '#2a2114', fog: '#0c0803', mist: '#ffd98a', haze: .05 },
  crucible_3: { ...candlelit, key: '#ffc8b4', power: 2.2, sky: '#7a4c54', bounce: '#3c1212', shade: '#260f14', fog: '#0b0203', mist: '#ff7468', haze: .06, lamp: 1 },
  crucible_4: { ...moon, key: '#dcc8ff', power: 2.1, sky: '#6440a8', bounce: '#1e0f3c', shade: '#1a0f38', fog: '#05010c', mist: '#b07cff', haze: .07 },
  crucible_5: { ...evening, key: '#ffe6c0', power: 2.8, sky: '#7a5cb8', bounce: '#3a2848', shade: '#221540', fog: '#080412', mist: '#e0c0ff', haze: .06 }
};

export const moodOf = (place: string) => moods[place] ?? moon;
