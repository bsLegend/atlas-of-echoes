import type { Item } from '../types';

export const MIRAGE_CHANCE = .10;

export const wishes = {
  rares: 'Rare monsters have 2 additional modifiers.',
  boxes: '3 additional unique strongboxes are scattered across the area.',
  currency: '100% more currency drops.',
  rarity: '80% increased rarity of items found.',
  size: '20% increased pack size.',
  gold: '80% more gold.',
  bosses: '3 additional packs of map bosses.',
  packs: '12 additional packs of monsters.',
  winter: 'Enemies are chilled and hindered.',
  rush: 'You have Onslaught and Adrenaline.',
  souls: 'You have Soul Eater.'
};
export type Wish = keyof typeof wishes;
export function rollWish(): Wish {
  const keys = Object.keys(wishes) as Wish[];
  return keys[Math.floor(Math.random() * keys.length)];
}

export function wishAmount(wish: Wish | undefined, id: string, amount: number) {
  if (id === 'gold') return wish === 'gold' ? Math.round(amount * 1.8) : amount;
  return wish === 'currency' ? amount * 2 : amount;
}

const weights = {
  shrine_replenish: 100, shrine_impenetrable: 90, shrine_massive: 65,
  shrine_gloom: 50, shrine_covetous: 35, shrine_brutal: 25,
  shrine_diamond: 10, shrine_accel: 1, shrine_echo: 1
};

export function rollShrines(random = Math.random) {
  const pool = Object.entries(weights);
  const count = random() < .25 ? 2 : 1;
  const ids: string[] = [];
  while (ids.length < count) {
    let roll = random() * pool.reduce((sum, [, weight]) => sum + weight, 0);
    const index = pool.findIndex(([, weight]) => (roll -= weight) < 0);
    ids.push(pool.splice(index, 1)[0][0]);
  }
  return ids;
}

export function beltShrines(belt: Item | null | undefined): string[] {
  if (belt?.fx !== 'djinn_sash' || belt.bricked || !Array.isArray(belt.shrines)) return [];
  return belt.shrines.filter(id => Object.hasOwn(weights, id)).slice(0, 2);
}
