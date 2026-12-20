import { CURRENCIES } from './currencies';
import { cards } from './divination';
import { ACTIVATION_MEDIUMS, SUPPORT_GEMS } from './supports';
import { EQUIP_SLOTS, UNIQUES, UNIQUE_TIERS } from './uniques';

function slotName(slot: string) {
  return slot === 'ring1' || slot === 'ring2' ? 'ring' : slot;
}

export function filterKey(entry): string {
  switch (entry.kind) {
    case 'currency': return 'currency:' + entry.curId;
    case 'card': return 'card:' + entry.cardId;
    case 'gem': return 'gem:' + entry.gem?.gemId;
    case 'medium': return 'medium:' + entry.gem?.mediumId + ':' + entry.gem?.tier;
    case 'item': {
      const item = entry.item;
      if (!item) return '';
      if (item.rarity === 'unique') return 'unique:' + item.fx;
      return [item.rarity, item.lootTier || 1, slotName(item.slot)].join(':');
    }
    default: return '';
  }
}

// Use the same entry shapes for preset previews and live drops.
function buildRules() {
  const rules: { key:string; category:string; group:string; name:string; entry:any }[] = [];
  function add(category:string, group:string, name:string, entry) {
    rules.push({ key:filterKey(entry), category, group, name, entry });
  }
  const slots = new Set(EQUIP_SLOTS.map(slotName));
  for (const rarity of ['Normal', 'Magic', 'Rare']) {
    for (let lootTier = 1; lootTier <= (rarity === 'Normal' ? 1 : 5); lootTier++) {
      for (const slot of slots) {
        add('Gear', rarity + ' · Quality ' + lootTier, slot[0].toUpperCase() + slot.slice(1),
          { kind:'item', item:{ slot, rarity:rarity.toLowerCase(), lootTier } });
      }
    }
  }
  for (const item of [...UNIQUES].sort((a,b) => a.utier - b.utier || a.name.localeCompare(b.name))) {
    add('Uniques', UNIQUE_TIERS[item.utier].label, item.name, { kind:'item', item:{ ...item, rarity:'unique' } });
  }
  for (const cur of Object.values(CURRENCIES).sort((a,b) => b.tier - a.tier || a.name.localeCompare(b.name))) {
    add('Currency', 'Currency · Tier ' + cur.tier, cur.name, { kind:'currency', curId:cur.id });
  }
  for (const card of cards) add('Cards', 'Divination cards', card.name, { kind:'card', cardId:card.id });
  for (const [gemId, gem] of Object.entries(SUPPORT_GEMS)) {
    if (gem.dropOnly) add('Gems', 'Support gems', gem.name, { kind:'gem', gem:{ gemId } });
  }
  for (const [mediumId, medium] of Object.entries(ACTIVATION_MEDIUMS)) {
    for (const tier of Object.keys(medium.tiers)) {
      add('Mediums', 'Activation mediums · T' + tier, medium.name, { kind:'medium', gem:{ mediumId, tier } });
    }
  }
  return rules;
}

let catalog: ReturnType<typeof buildRules>;
export function filterRules() {
  return catalog ??= buildRules();
}

export function sanitizeOverrides(raw: unknown, presets: string[]) {
  const clean: Record<string, Record<string, boolean>> = {};
  if (!raw || typeof raw !== 'object') return clean;
  for (const preset of presets) {
    const rules = raw[preset];
    if (!rules || typeof rules !== 'object') continue;
    for (const { key } of filterRules()) {
      if (typeof rules[key] === 'boolean') (clean[preset] ??= {})[key] = rules[key];
    }
  }
  return clean;
}
