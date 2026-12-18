export const FORGE = { cost: 5, tier: 3, waves: 20, gates: [2, 4, 6], heats: [1, 2, 3] };

export const TRIALS = [
  { name: 'Iron Skin', text: '+60% life and shield', life: .6 },
  { name: 'Bellows', text: '+45% movement speed', speed: .45 },
  { name: 'Hot Steel', text: '+25% damage', damage: .25 },
  { name: 'The Muster', text: '8 extra enemies', count: 8 },
  { name: 'The Crucible', text: '3 extra rares', rares: 3 },
  { name: 'Overheat', text: '+15% damage and +25% speed', damage: .15, speed: .25 },
  { name: 'Heavy Metal', text: '+35% life and shield, +15% damage', life: .35, damage: .15 },
  { name: 'Vanguard', text: '2 extra rares and +20% movement speed', rares: 2, speed: .2 },
];

export type ForgeOrb = 'alchemy' | 'chaos' | 'vaal' | 'exalted' | 'divine';
export type Boon = 'ward' | 'bounty' | 'summon';
export const BOONS = {
  ward: 'Protect the entire chest on death',
  bounty: '+25% orb yield for all future waves',
  summon: '+40 percentage points to future boss rolls'
};
