import { CURRENCIES } from '../data/currencies';
import { SUPPORT_GEMS } from '../data/supports';
import type { Payout } from '../engine/campaign/rewards';

/** Everything a star paid, one label each. */
export const payoutHtml = ({ items, gems, orbs }: Payout) => [
  ...items.map(it => `<span class="rarity-${it.rarity}">${it.name}</span>`),
  ...gems.map(g => `<span class="text-cyan-300">${SUPPORT_GEMS[g.gemId]?.name} Support</span>`),
  ...Object.entries(orbs).map(([id, n]) => `<span>${n.toLocaleString()} ${CURRENCIES[id]?.name ?? id}</span>`)
].join('');
