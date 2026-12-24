import { cards, type Card } from '../data/divination';
import { CURRENCIES } from '../data/currencies';
import { HERALD_SKILLS, SKILLS } from '../data/skills';
import { ACTIVATION_MEDIUMS } from '../data/supports';
import { UNIQUES } from '../data/uniques';
import { inventoryCapacity } from '../engine/ascendancy';
import { rollCurrency } from '../engine/dropRoll';
import { collectMedium, createGem, spaceError } from './gems';
import { makeItem, rollVaalImplicit } from './items';
import { rollRandomMedium } from './mediums';
import { runtime, state } from './store';

export function describeReward({ reward: r }: Card) {
  switch (r.kind) {
    case 'card': return '1 × ' + cards.find(c => c.id === r.id).name;
    case 'currency': return r.amount + ' × ' + (r.id ? CURRENCIES[r.id].name : 'Random currency');
    case 'skill': return 'Level ' + r.level + ' random active skill or Herald gem';
    case 'medium': return 'Random Activation Medium';
    case 'unique': {
      const prefix = r.corrupted ? (r.implicits === 2 ? 'Double corrupted ' : 'Corrupted ') : '';
      return prefix + (r.id ? UNIQUES.find(u => u.id === r.id).name : 'Random unique') +
        ' · Item level ' + (r.level ?? state.level);
    }
  }
}

export function collectCard(id: string, amount = 1) {
  state.divinationCards[id] = (state.divinationCards[id] || 0) + amount;
}

export function exchangeCard(id: string, all = false) {
  const card = cards.find(c => c.id === id);
  if (!card || runtime.mode !== 'hideout' || runtime.modalOpen !== 'navali' ||
      !(state.divinationCards[id] >= card.size)) return { error:'Bring a complete set to Navali.' };
  const sets = all ? Math.floor(state.divinationCards[id] / card.size) : 1;
  const r = card.reward;
  if (r.kind === 'currency' || r.kind === 'card') {
    let received: string;
    if (r.kind === 'card') {
      collectCard(r.id, sets);
      received = sets + ' \u00d7 ' + cards.find(c => c.id === r.id).name;
    } else {
      const totals = new Map<string, number>();
      if (r.id) totals.set(r.id, sets * r.amount);
      else for (let i = 0; i < sets; i++) {
        const { curId } = rollCurrency(state.level);
        totals.set(curId, (totals.get(curId) || 0) + r.amount);
      }
      for (const [currency, amount] of totals) {
        state.currencies[currency] = (state.currencies[currency] || 0) + amount;
      }
      received = totals.size > 3 ? (sets * r.amount) + ' currency across ' + totals.size + ' types'
        : [...totals].map(([key, amount]) => amount + ' \u00d7 ' + CURRENCIES[key].name).join(', ');
    }
    state.divinationCards[id] -= sets * card.size;
    return { received };
  }

  // Roll each item independently and only spend cards for rewards that fit.
  let received: string;
  for (let i = 0; i < sets; i++) {
    const reward = grantItem(card);
    if (reward.error) {
      if (!i) return reward;
      return { received: i + ' of ' + sets + ' rewards. ' + reward.error };
    }
    received = reward.received;
    state.divinationCards[id] -= card.size;
  }
  return { received: sets === 1 ? received : sets + ' rewards from ' + card.name };
}

function grantItem(card: Card) {
  const r = card.reward;
  let received = describeReward(card);
  switch (r.kind) {
    case 'unique': {
      if (state.inventory.length >= inventoryCapacity()) return { error:'Free a gear slot first.' };
      const item = makeItem(null, 'unique', r.level ?? state.level, 0, { uniqueId:r.id });
      if (r.corrupted) {
        item.corrupted = true;
        for (let i = 0; i < (r.implicits ?? 1); i++) {
          item.implicits.push(rollVaalImplicit(item, item.implicits.map(m => m.stat)));
        }
      }
      state.inventory.push(item);
      received = received.replace('Random unique', item.name);
      break;
    }
    case 'skill': {
      const error = spaceError();
      if (error) return { error };
      const skills = [...Object.keys(SKILLS), ...Object.keys(HERALD_SKILLS).filter(id => !HERALD_SKILLS[id].itemOnly)];
      const skill = skills[Math.floor(Math.random() * skills.length)];
      const herald = HERALD_SKILLS[skill];
      state.gemInventory.push(createGem(herald ? 'aura' : 'active', skill, r.level));
      received = 'Level ' + r.level + ' ' + (herald || SKILLS[skill]).name;
      break;
    }
    case 'medium': {
      const error = spaceError();
      if (error) return { error };
      const gem = rollRandomMedium();
      collectMedium(gem);
      received = '[T' + gem.tier + '] Activation Medium: ' + ACTIVATION_MEDIUMS[gem.mediumId].name;
      break;
    }
  }
  return { received };
}
