import { bases, sizes, jewelEntries, jewelPool, themes } from './jewels';
import { affixPool } from './affixes';
import { dropTier, UNTIERED } from './lootTiers';
import { weapons, WEAPON_BASES } from './weapons';
import { CURRENCIES } from './currencies';
import { cards } from './divination';
import { MAX_MAP_TIER } from './mapMods';
import { ACTIVATION_MEDIUMS, SUPPORT_GEMS } from './supports';
import { EQUIP_SLOTS, UNIQUES, UNIQUE_TIERS } from './uniques';

function slotName(slot: string) {
  return slot === 'ring1' || slot === 'ring2' ? 'ring' : slot;
}

const tierName = (tier: number) => tier > UNTIERED ? 'tier' + tier : 'untiered';

export function filterKey(entry): string {
  switch (entry.kind) {
    case 'currency': return 'currency:' + entry.curId;
    case 'card': return 'card:' + entry.cardId;
    case 'inverse': return 'inverse';
    case 'deepecho': return 'deepecho';
    case 'map': return 'map:' + entry.map?.tier;
    case 'gem': return 'gem:' + entry.gem?.gemId;
    case 'medium': return 'medium:' + entry.gem?.mediumId + ':' + entry.gem?.tier;
    case 'item': {
      const item = entry.item;
      if (!item) return '';
      if (item.rarity === 'unique') return 'unique:' + item.fx;
      return [item.rarity, tierName(dropTier(item)), item.jewel || slotName(item.slot)].join(':');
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
    for (const lootTier of rarity === 'Normal' ? [undefined] : [5, 4, 3, 2, 1, undefined]) {
      const group = rarity === 'Normal' ? rarity : rarity + ' · ' + (lootTier ? 'T' + lootTier : 'Untiered');
      if (rarity!=='Normal') for (const jewel of [...bases,...sizes]) {
        add('Gear', group, jewel+(sizes.some(s=>s===jewel)?' Cluster Jewel':' Jewel'),
          {kind:'item',item:{slot:'jewel',jewel,rarity:rarity.toLowerCase(),lootTier}});
      }
      for (const slot of slots) {
        add('Gear', group, slot[0].toUpperCase() + slot.slice(1),
          { kind:'item', item:{ slot, rarity:rarity.toLowerCase(), lootTier } });
      }
    }
  }
  add('Uniques', UNIQUE_TIERS[0].label, 'Inverse Image', { kind:'inverse' });
  for (const item of [...UNIQUES,...jewelEntries].sort((a,b) => a.utier - b.utier || a.name.localeCompare(b.name))) {
    add('Uniques', UNIQUE_TIERS[item.utier].label, item.name, { kind:'item', item:{ ...item, rarity:'unique' } });
  }
  for (const cur of Object.values(CURRENCIES).sort((a,b) => b.tier - a.tier || a.name.localeCompare(b.name))) {
    add('Currency', 'Currency · Tier ' + cur.tier, cur.name, { kind:'currency', curId:cur.id });
  }
  add('Currency', 'Deep Echoes', 'Deepecho', { kind:'deepecho' });
  for (let tier = MAX_MAP_TIER; tier > 0; tier--) add('Maps', 'Maps', `Tier ${tier} Map`, { kind:'map', map:{ tier } });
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

// Gear rules used to be keyed by Quality, where 5 was best and 1 meant an ordinary drop.
// For one release they used T1 to T5 with T1 as the best.
const legacyTiers = {
  1:['untiered'], 2:['tier1','tier2'], 3:['tier3'], 4:['tier4'], 5:['tier5'],
  T1:['tier5'], T2:['tier4'], T3:['tier3'], T4:['tier2'], T5:['tier1']
};
function upgradeKeys(rules: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(rules).flatMap(([key, value]) => {
    const [, rarity, quality, slot] = /^(normal|magic|rare):(T?[1-5]):(.+)$/.exec(key) || [];
    return rarity ? legacyTiers[quality].map(tier => [[rarity, tier, slot].join(':'), value]) : [[key, value]];
  }));
}

export function sanitizeOverrides(raw: unknown, presets: string[]) {
  const clean: Record<string, Record<string, boolean>> = {};
  if (!raw || typeof raw !== 'object') return clean;
  for (const preset of presets) {
    if (!raw[preset] || typeof raw[preset] !== 'object') continue;
    const rules = upgradeKeys(raw[preset]);
    for (const { key } of filterRules()) {
      if (typeof rules[key] === 'boolean') (clean[preset] ??= {})[key] = rules[key];
    }
  }
  return clean;
}

// Build choices from the same pools used to roll drops, including defense variants.
export interface GearRule {
  action: 'highlight' | 'show' | 'hide';
  target: string;
  count?: number; // Minimum matching stats. Omit to require all selected mods.
  mods: { stat:string; maxTier:number }[];
}

function buildTargets() {
  const targets = new Map<string, {name:string; stats:Set<string>}>();
  function add(id:string, name:string, stats:Iterable<string>) {
    targets.set(id, {name, stats:new Set(stats)});
  }
  const combined = () => [...targets.values()].flatMap(t => [...t.stats]);
  for (const [type,[name,tags]] of Object.entries(weapons)) {
    const stats = affixPool({slot:'weapon',weaponType:type,tags}).map(a => a.stat);
    add('type:'+type, 'Any '+name, stats);
    for (const base of WEAPON_BASES.filter(b => b.weaponType === type)) {
      add('base:'+base.id, base.name+' · iLvl '+base.minILvl+'+', base.cannotRollCaster ? affixPool(base).map(a=>a.stat) : stats);
    }
  }
  add('slot:weapon','All weapons',combined());
  for (const slot of new Set(EQUIP_SLOTS.map(slotName))) {
    if (slot === 'weapon') continue;
    const types = slot === 'offhand' ? ['shield','quiver','focus'] : [undefined];
    const stats = types.flatMap(offhandType => ['str','dex','int'].flatMap(defenseBase =>
      affixPool({slot,offhandType,defenseBase}).map(a => a.stat)));
    add('slot:'+slot, slot[0].toUpperCase()+slot.slice(1), stats);
  }
  for (const jewel of bases) {
    add('jewel:'+jewel,jewel+' Jewel',jewelPool({jewel,ilvl:84}).map(a=>a.stat));
  }
  for (const jewel of sizes) {
    const pool = Object.keys(themes).filter(k=>themes[k].size===jewel)
      .flatMap(theme=>jewelPool({jewel,ilvl:84,cluster:{theme,count:0}}));
    add('jewel:'+jewel,jewel+' Cluster Jewel',pool.map(a=>a.stat));
  }
  const jewelStats = [...targets].filter(([key]) => key.startsWith('jewel:')).flatMap(([,t]) => [...t.stats]);
  add('slot:jewel','All jewels',jewelStats);
  add('any','All gear',combined());
  return targets;
}

let targets: ReturnType<typeof buildTargets>;
export function gearTargets() {
  return targets ??= buildTargets();
}

export function gearAction(entry, rules?:GearRule[]) {
  if (!rules?.length || entry.kind !== 'item') return;
  const it = entry.item;
  if (!it) return;
  // Only an explicit, unrestricted All jewels rule overrides the Uniques tab.
  if (it.rarity === 'unique') {
    if (it.slot === 'jewel') return rules.find(r => r.target === 'slot:jewel' && !r.mods.length)?.action;
    return;
  }
  const slot = 'slot:'+slotName(it.slot);
  const type = it.jewel ? 'jewel:'+it.jewel : 'type:'+it.weaponType;
  const base = 'base:'+it.baseId;
  for (const {action,target,mods,count = mods.length} of rules) {
    if (target !== 'any' && target !== slot && target !== type && target !== base) continue;
    let needed = count;
    for (let i = 0; needed > 0 && needed <= mods.length - i; i++) {
      const {stat,maxTier} = mods[i];
      if (it.mods?.some(m =>
        !m.unrevealed && m.kind !== 'implicit' && (m.stat ?? m.statKey ?? m.id) === stat &&
        (maxTier === 0 || (m.tier >= 1 && m.tier <= maxTier)))) needed--;
    }
    if (needed === 0) return action;
  }
}

export const RULE_LIMIT = 200;
export function validGearRule(rule:GearRule) {
  const target = gearTargets().get(rule?.target);
  return !!target && Object.keys(rule).length === (rule.count === undefined ? 3 : 4) && ['highlight','show','hide'].includes(rule.action) &&
    Array.isArray(rule.mods) && rule.mods.length <= 6 &&
    rule.mods.every(m => target.stats.has(m?.stat) && Object.keys(m).length === 2 && Number.isInteger(m.maxTier) && m.maxTier >= 0 && m.maxTier <= 5) &&
    (rule.count === undefined || (Number.isInteger(rule.count) && rule.count >= 1 && rule.count <= rule.mods.length &&
      new Set(rule.mods.map(m => m.stat)).size === rule.mods.length));
}

// Defense rolls on armor became local. Rename them where the target no longer rolls the old stat.
const localDefenses = {
  armor:'localArmorFlat', armorPct:'localArmorPct', eva:'localEvasionFlat', evaPct:'localEvasionPct', es:'localEsFlat', esPct:'localEsPct',
  block:'localBlockPct'
};
function upgradeGearRules(rules) {
  return !Array.isArray(rules) ? rules : rules.map(rule => {
    const stats = gearTargets().get(rule?.target)?.stats;
    if (!stats || !Array.isArray(rule.mods)) return rule;
    return {...rule, mods:rule.mods.map(m => !stats.has(m?.stat) && stats.has(localDefenses[m?.stat])
      ? {...m,stat:localDefenses[m.stat]} : m)};
  });
}

export function sanitizeGearRules(raw:unknown, presets:string[]) {
  const clean: Record<string,GearRule[]> = {};
  for (const preset of presets) {
    const rules = upgradeGearRules(raw?.[preset]);
    if (Array.isArray(rules) && rules.length && rules.length <= RULE_LIMIT && rules.every(validGearRule)) clean[preset] = rules;
  }
  return clean;
}

export function exportFilter(preset:string, overrides:Record<string,boolean> = {}, gear:GearRule[] = []) {
  return JSON.stringify({format:'atlas-loot-v1',preset,overrides,gear});
}

export function importFilter(text:string, presets:string[]) {
  if (text.length > 200000) return;
  let data;
  try { data = JSON.parse(text); } catch { return; }
  if (data?.format !== 'atlas-loot-v1' || !presets.includes(data.preset)) return;
  const {preset,overrides} = data;
  const gear = upgradeGearRules(data.gear);
  if (!overrides || typeof overrides !== 'object' || Array.isArray(overrides) ||
      !Array.isArray(gear) || gear.length > RULE_LIMIT || !gear.every(validGearRule)) return;
  const clean = sanitizeOverrides({[preset]:overrides}, presets)[preset] || {};
  if (Object.keys(clean).length !== Object.keys(upgradeKeys(overrides)).length) return;
  return {preset:preset as string, overrides:clean, gear:gear as GearRule[]};
}
