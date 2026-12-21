import { UNIQUE_TIERS } from '../data/uniques';
import { state } from '../state/store';
import type { Item } from '../types';

export function uniqueDropStyle(item: Item) {
  const starred = item.fx && state.highlightedUniqueFx?.includes(item.fx);
  return UNIQUE_TIERS[starred ? 0 : item.utier ?? 2];
}
