/** A new character who has finished the Constellation Path: the Atlas is open and every Ascendancy point is earned. */
export const endgame = hero => Object.assign(hero, {
  ascendancyMilestones: ['trial1', 'trial2', 'map6', 'map12'],
  campaign: { complete: true, chart: 5, route: [], committed: null, stars: {}, history: [], claimed: [] }
});
