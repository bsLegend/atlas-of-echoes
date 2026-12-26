import { bases, sizes, jewelEntries, jewelPool, themes } from './jewels';
import { affixPool } from './affixes';
import { ARMOR_BASES } from './armorBases';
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
  also?: string[]; // Further targets. An item needs to match only one of them.
  count?: number; // Minimum matching stats. Omit to require all selected mods.
  mods: { stat:string; maxTier:number }[];
}

export const DEFENSE_NAMES = { str:'Armor', dex:'Evasion', int:'Energy Shield' };
const slotNames = { offhand:'Off-hand', helm:'Helmet', chest:'Body Armor', gloves:'Gloves', boots:'Boots', belt:'Belt', ring:'Ring', amulet:'Amulet' };

// `within` lists the broader targets that contain this one.
function buildTargets() {
  const targets = new Map<string, {name:string; stats:Set<string>; within:string[]}>();
  function add(id:string, name:string, stats:Iterable<string>, within:string[] = []) {
    targets.set(id, {name, stats:new Set(stats), within:id === 'any' ? within : [...within,'any']});
  }
  const combined = () => [...targets.values()].flatMap(t => [...t.stats]);
  for (const [type,[name,tags]] of Object.entries(weapons)) {
    const stats = affixPool({slot:'weapon',weaponType:type,tags}).map(a => a.stat);
    add('type:'+type, 'Any '+name, stats, ['slot:weapon']);
    for (const base of WEAPON_BASES.filter(b => b.weaponType === type)) {
      add('base:'+base.id, base.name, base.cannotRollCaster ? affixPool(base).map(a=>a.stat) : stats, ['type:'+type,'slot:weapon']);
    }
  }
  add('slot:weapon','Any Weapon',combined());
  for (const slot of new Set(EQUIP_SLOTS.map(slotName))) {
    if (slot === 'weapon') continue;
    const types = slot === 'offhand' ? ['shield','quiver','focus'] : [undefined];
    const roll = (offhandType:string, defenseBase:string) => affixPool({slot,offhandType,defenseBase}).map(a => a.stat);
    const all = (offhandType:string) => Object.keys(DEFENSE_NAMES).flatMap(defense => roll(offhandType,defense));
    add('slot:'+slot, 'Any '+slotNames[slot], types.flatMap(all));
    if (slot === 'offhand') for (const type of types) {
      add('offhand:'+type, 'Any '+type[0].toUpperCase()+type.slice(1), all(type), ['slot:offhand']);
    }
    const parents = slot === 'offhand' ? ['offhand:shield','slot:offhand'] : ['slot:'+slot];
    for (const [defense,name] of Object.entries(DEFENSE_NAMES)) {
      const armor = ARMOR_BASES.filter(b => b.slot === slot && b.defenseBase === defense);
      if (!armor.length) continue;
      const stats = roll(slot === 'offhand' ? 'shield' : undefined,defense);
      const family = 'armor:'+slot+':'+defense;
      add(family, `Any ${slot === 'offhand' ? 'Shield' : slotNames[slot]} (${name})`, stats, parents);
      for (const base of armor) add('base:'+base.id, base.name, stats, [family,...parents]);
    }
  }
  for (const jewel of bases) {
    add('jewel:'+jewel,jewel+' Jewel',jewelPool({jewel,ilvl:84}).map(a=>a.stat),['slot:jewel']);
  }
  for (const jewel of sizes) {
    const pools = Object.keys(themes).filter(k=>themes[k].size===jewel)
      .map(theme=>({theme,stats:jewelPool({jewel,ilvl:84,cluster:{theme,count:0}}).map(a=>a.stat)}));
    add('jewel:'+jewel,'Any '+jewel+' Cluster Jewel',pools.flatMap(p=>p.stats),['slot:jewel']);
    for (const {theme,stats} of pools) {
      add('cluster:'+theme,`${jewel} Cluster Jewel (${themes[theme].label})`,stats,['jewel:'+jewel,'slot:jewel']);
    }
  }
  const jewelStats = [...targets].filter(([key]) => key.startsWith('jewel:')).flatMap(([,t]) => [...t.stats]);
  add('slot:jewel','All jewels',jewelStats);
  add('any','Any gear',combined());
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
    if (it.slot === 'jewel') return rules.find(r => !r.mods.length && ruleTargets(r).includes('slot:jewel'))?.action;
    return;
  }
  const slot = slotName(it.slot);
  const matching = ['any','slot:'+slot,'base:'+it.baseId];
  if (it.jewel) matching.push('jewel:'+it.jewel,'cluster:'+it.cluster?.theme);
  else if (slot === 'weapon') matching.push('type:'+it.weaponType);
  else {
    if (slot === 'offhand') matching.push('offhand:'+it.offhandType);
    if (it.defenseBase) matching.push('armor:'+slot+':'+it.defenseBase);
  }
  for (const {action,target,also,mods,count = mods.length} of rules) {
    if (!matching.includes(target) && !also?.some(t => matching.includes(t))) continue;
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

export const ruleTargets = (rule:Pick<GearRule,'target'|'also'>) => rule.also ? [rule.target,...rule.also] : [rule.target];

/** Every mod that at least one of these targets can roll. */
export function combinedStats(ids:string[]) {
  return new Set(ids.flatMap(id => [...gearTargets().get(id)?.stats || []]));
}

export function covers(broad:string, narrow:string) {
  return broad === narrow || !!gearTargets().get(narrow)?.within.includes(broad);
}

const coversRule = (broad:GearRule, narrow:GearRule) =>
  ruleTargets(narrow).every(n => ruleTargets(broad).some(b => covers(b,n)));
const overlaps = (a:GearRule, b:GearRule) =>
  ruleTargets(a).some(x => ruleTargets(b).some(y => covers(x,y) || covers(y,x)));

/** Index of the earlier rule that already decides everything this rule could match, or -1. */
export function shadowedBy(rules:GearRule[], index:number) {
  const rule = rules[index];
  // An unrestricted All jewels rule also decides unique jewels, which broader rules skip.
  const jewels = !rule.mods.length && ruleTargets(rule).includes('slot:jewel');
  return rules.findIndex((r,i) => i < index && !r.mods.length && coversRule(r,rule) && (!jewels || ruleTargets(r).includes('slot:jewel')));
}

/**
 * Add a rule where it takes effect without disabling more specific ones.
 * Rules with mods go on top. Rules without go below narrower rules and rules with mods.
 * A rule with the same mods is replaced when the new one lists all of its targets.
 */
export function placeRule(rules:GearRule[], rule:GearRule) {
  const listed = ruleTargets(rule);
  const replaced = (r:GearRule) => JSON.stringify([r.mods,r.count]) === JSON.stringify([rule.mods,rule.count])
    && ruleTargets(r).every(t => listed.includes(t));
  const next = rules.filter(r => !replaced(r));
  let at = 0;
  if (!rule.mods.length) for (const [i,r] of next.entries()) {
    if (!r.mods.length && coversRule(r,rule)) break;
    if (r.mods.length ? overlaps(r,rule) : coversRule(rule,r)) at = i+1;
  }
  next.splice(at,0,rule);
  return next;
}

export const RULE_LIMIT = 200;
export function validGearRule(rule:GearRule) {
  if (!gearTargets().has(rule?.target)) return false;
  const { also } = rule;
  if (also !== undefined && (!Array.isArray(also) || !also.length)) return false;
  const ids = ruleTargets(rule);
  if (new Set(ids).size !== ids.length || !ids.every(id => gearTargets().has(id))) return false;
  const stats = combinedStats(ids);
  return Object.keys(rule).length === 3 + Number(rule.count !== undefined) + Number(also !== undefined) && ['highlight','show','hide'].includes(rule.action) &&
    Array.isArray(rule.mods) && rule.mods.length <= 6 &&
    rule.mods.every(m => stats.has(m?.stat) && Object.keys(m).length === 2 && Number.isInteger(m.maxTier) && m.maxTier >= 0 && m.maxTier <= 5) &&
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
    // Rules with several targets are newer than the rename.
    if (!stats || rule.also || !Array.isArray(rule.mods)) return rule;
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
