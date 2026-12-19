export const AURA_LIMIT = 5;
export const AURA_SOCKET_LIMIT = 5;
export const AURA_SUPPORT_MAX_LEVEL = 20;

export const AURA_SUPPORTS = {
  amplification: {
    name: 'Aura Amplification',
    description: 'More aura effect and larger area for aura-triggered effects.',
    bonus: (level: number) => 9 + level,
  },
  restrain: {
    name: 'Restrain',
    description: 'Less mana reserved before conversion.',
    bonus: (level: number) => 10 + 2 * level,
  },
  conversion: {
    name: 'Seal Conversion',
    description: 'Portion of mana cost reserved as life instead.',
    bonus: (level: number) => 48 + 2 * level,
  },
};
