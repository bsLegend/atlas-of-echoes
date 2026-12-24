import { tagsForStats } from '../data/modTags';
import { wandTiers } from '../data/wandAffixes';
import { metaNames } from '../data/bench';
import { bases, sizes, uniqueJewels, jewelTier, voicesRoll, jewelPool, clusterSize, themes, corruptions } from '../data/jewels';
import type { Item, OffhandType, WeaponType } from '../types';
import { normalizeEnergy } from '../data/energy';
import { localDamageLabel } from '../data/statsMeta';
import { affixPool, hybridPhysTiers, CLASS_SMART_STATS, family, localDamageTypes, isWeaponLocal, type EquipmentTier } from '../data/affixes';
import { identifyBase, pickWeaponBase, weaponById, uniqueOffhands, weapons, starters } from '../data/weapons';
export { hasItemTag } from '../data/weapons';
import { rollShrines } from '../data/mirage';
import { SHRINES } from '../data/mapEvents';
import { FRACTURED_DROP_CHANCE, VAAL_IMPLICIT_POOL } from '../data/currencies';

import { DESECRATED_MOD_POOL } from '../data/leagues';

import { AURAS } from '../data/skills';

import { rollAuraMods, validAuraMods } from '../data/watchersEye';
import { JIQUANI_RANGES, WHISPERS_BASE, WHISPERS_IMPLICIT, WHISPERS_RANGES, SOLID_RIVER_RANGES, UNIQUE_RANGES, UNIQUE_IMPLICITS, EQUIP_SLOTS, UNIQUES, UNIQUE_TIERS, rollEternityCaps, rollMagebloodLegacies } from '../data/uniques';

import { nextItemUid, state } from './store';

export function rollLoneWalkerAura(it) {
  if (!it) return it;
  const keys = Object.keys(AURAS).filter(id => !AURAS[id].itemOnly);
  const picked = keys[Math.floor(Math.random() * keys.length)] || 'zealotry';
  it.grantedAuraId = picked;
  it.grantedAuraLvl = 20;
  return it;
}



export function isRingSlot(slot: string | null | undefined): boolean {
  return slot === 'ring' || slot === 'ring1' || slot === 'ring2';
}

export function getDisplaySlotName(slot: string | null | undefined): string {
  if (isRingSlot(slot)) return 'ring';
  return slot || '';
}

export const ITEM_ICON_MAP = {
  weapon: 'assets/items/weapon.webp',
  offhand: 'assets/items/offhand.webp',
  helm: 'assets/items/helm.webp',
  chest: 'assets/items/chest.webp',
  gloves: 'assets/items/gloves.webp',
  boots: 'assets/items/boots.webp',
  belt: 'assets/items/belt.webp',
  ring: 'assets/items/ring.webp',
  ring1: 'assets/items/ring.webp',
  ring2: 'assets/items/ring.webp',
  amulet: 'assets/items/amulet.webp'
};

export const ITEM_SLOT_SIGILS = { weapon:'\uE101', offhand:'\uE105', helm:'\uE130', chest:'\uE105', gloves:'\uE122', boots:'\uE136', belt:'\uE12E', ring:'\uE120', ring1:'\uE120', ring2:'\uE120', amulet:'\uE120' };

const weaponFallbacks: Record<WeaponType, string> = {
  sword_1h: '\uE11D', axe_1h: '\uE12D', mace_1h: '\uE10F',
  sword_2h: '\uE101', axe_2h: '\uE12D', mace_2h: '\uE10F',
  bow: '\uE116', dagger: '\uE11D', claw: '\uE128',
  wand_1h: '\uE127', staff_2h: '\uE127', sceptre_1h: '\uE127'
};
const offhandFallbacks: Record<OffhandType, string> = {
  shield: '\uE105', quiver: '\uE116', focus: '\uE10B'
};

export function itemIcon(it: Item) {
  if (it.fx === 'solid_river') return { src:'assets/items/SolidRiver.svg', fallback:ITEM_SLOT_SIGILS.helm };
  if (it.jewel) return { src:`assets/items/${it.fx==='voices'?'Voices':it.jewel}.svg`, fallback:'◆' };
  if (it.slot === 'weapon' && Object.hasOwn(weaponFallbacks, it.weaponType)) {
    return { src: `assets/items/${it.weaponType}.webp`, fallback: weaponFallbacks[it.weaponType] };
  }
  if (it.slot === 'offhand' && Object.hasOwn(offhandFallbacks, it.offhandType)) {
    const src = it.offhandType === 'shield' ? ITEM_ICON_MAP.offhand : `assets/items/${it.offhandType}.webp`;
    return { src, fallback: offhandFallbacks[it.offhandType] };
  }
  return { src: ITEM_ICON_MAP[it.slot] || ITEM_ICON_MAP.weapon, fallback: ITEM_SLOT_SIGILS[it.slot] || ITEM_SLOT_SIGILS.weapon };
}

export function getItemIconHtml(it, sizeCls = 'w-11 h-11') {
  if (!it) return `<div class="${sizeCls} rounded-md border border-slate-800 bg-black/70 flex items-center justify-center text-slate-600 text-xs">—</div>`;
  const { src, fallback } = itemIcon(it);
  const ut = it.rarity === 'unique' ? UNIQUE_TIERS[it.utier ?? 2] : null;
  const lt = it.rarity !== 'unique' ? (it.lootTier || 1) : 1;
  const ltSpec = lt >= 2 ? LOOT_TIERS[lt] : null;
  const modCount = Array.isArray(it.mods) ? it.mods.length : 0;
  const topLeftBadge = ut
    ? `<span class="absolute top-0.5 left-0.5 text-[8px] font-bold px-1 rounded utier-${ut.id}">T${ut.id}</span>`
    : (ltSpec ? `<span class="absolute top-0.5 left-0.5 text-[8px] font-bold px-1 rounded bg-black/90 border" style="color:${ltSpec.color};border-color:${ltSpec.color}88">${ltSpec.tag}</span>` : '');
  const bottomRightBadge = !ut && modCount > 0
    ? `<span class="absolute bottom-0.5 right-0.5 text-[8px] font-mono px-1 rounded bg-black/85 border border-slate-600 text-slate-200">${modCount}M</span>`
    : '';
  const brickCls = it.bricked ? 'grayscale opacity-50' : '';
  const mirrorImgCls = it.mirrored ? 'scale-x-[-1]' : '';
  const borderCls = it.bricked ? 'border-slate-600' : it.mirrored ? 'border-sky-400/80 ring-1 ring-sky-400/50' : it.fractured ? 'border-amber-400/80' : '';
  const fracTag = (!it.bricked && it.fractured) ? '<span class="text-[8px] leading-none">\uE100</span>' : '';
  const lockTag = it.locked ? '<span class="text-[8px] leading-none bg-black/85 rounded px-0.5 border border-amber-400/70 text-amber-300" title="Locked">\uE103</span>' : '';
  const topRightBadges = (fracTag || lockTag)
    ? `<span class="absolute top-0.5 right-0.5 flex items-center gap-0.5">${fracTag}${lockTag}</span>`
    : '';
  const mirTag = it.mirrored ? '<span class="absolute bottom-0.5 left-0.5 text-[8px] leading-none">\uE10D</span>' : '';
  return `<div class="relative ${sizeCls} shrink-0 rounded-lg overflow-hidden border bg-black/80 flex items-center justify-center rarity-${it.rarity} ${borderCls}">
    <img src="${src}" alt="${it.name}" class="w-full h-full object-cover ${brickCls} ${mirrorImgCls}" data-img-fallback="next" />
    <span style="display:none" class="w-full h-full items-center justify-center text-lg ${brickCls} ${mirrorImgCls}">${fallback}</span>
    ${topLeftBadge}${topRightBadges}${mirTag}${bottomRightBadge}
  </div>`;
}

export const LOOT_TIERS = {
  1: { id:1, label:'Quality 1', tag:'',   color:'#94a3b8', rollFloor:0.00, luckyRolls:1, minRareMods:4 },
  2: { id:2, label:'Quality 2', tag:'Q2', color:'#38bdf8', rollFloor:0.28, luckyRolls:2, minRareMods:4 },
  3: { id:3, label:'Quality 3', tag:'Q3', color:'#a855f7', rollFloor:0.50, luckyRolls:2, minRareMods:4 },
  4: { id:4, label:'Quality 4', tag:'Q4', color:'#f59e0b', rollFloor:0.70, luckyRolls:3, minRareMods:5 },
  5: { id:5, label:'Quality 5', tag:'Q5', color:'#f43f5e', rollFloor:0.86, luckyRolls:4, minRareMods:5 }
};


export function rollLootTier(rarity, _ilvl = 1, rarityBonus = 1, tierBoost = 0) {
  if (rarity === 'normal' || rarity === 'unique') return 1;
  const boost = Math.min(2.6, 1 + Math.max(0, rarityBonus - 1) * 0.35 + Math.max(0, tierBoost) * 0.55);
  const r = Math.random();
  if (r < Math.min(0.14, 0.018 * boost)) return 5;
  if (r < Math.min(0.32, 0.065 * boost)) return 4;
  if (r < Math.min(0.55, 0.18 * boost))  return 3;
  if (r < Math.min(0.80, 0.40 * boost))  return 2;
  return 1;
}

export function rollLuckyRange(min, max, lootTier = 1) {
  const tierSpec = LOOT_TIERS[Math.max(1, Math.min(5, lootTier || 1))] || LOOT_TIERS[1];
  const floorMin = Math.min(max, Math.round(min + (max - min) * tierSpec.rollFloor));
  let best = floorMin;
  for (let i = 0; i < tierSpec.luckyRolls; i++) {
    const v = floorMin + Math.floor(Math.random() * (max - floorMin + 1));
    if (v > best) best = v;
  }
  return best;
}

export function computeBaseStatSpec(slot, rarity, _ilvl, item: Record<string,any> = {}) {
  const scale = rarity === 'rare' ? 1 : rarity === 'magic' ? 0.9 : 0.8;
  const range = (stat:string, lo:number, hi:number) =>
    ({ stat, min:Math.round(lo*scale), max:Math.round(hi*scale) });
  if (item.offhandType === 'quiver') return { stat:'projectileSpeed', min:5, max:12 };
  const defence = item.offhandType === 'focus' || item.defenceBase === 'int' ? 'es'
    : item.defenceBase === 'dex' ? 'eva' : 'armor';
  if (slot === 'offhand') return defence === 'es' ? range('es',70,130) : range(defence,160,280);
  if (slot === 'chest') return defence === 'es' ? range('es',80,140) : range(defence,220,360);
  if (['helm','gloves','boots'].includes(slot)) return defence === 'es' ? range('es',40,80) : range(defence,100,180);
  return range('hp',20,45);
}

export function uniqueWeaponLines(it): string[] {
  if (it.slot !== 'weapon' || it.rarity !== 'unique') return [];
  const labels = { localPhys:'Physical Damage', attackSpeed:'Attack Speed', localCrit:'Critical Strike Chance' };
  // A rolled local bonus already has its own row with the other stats.
  return (it.mods || []).filter(m => it.stats?.[m.stat] == null).map(m => localDamageLabel(it,m.stat,m.val,m.damageMax)
    || `${m.val}% Increased ${labels[m.stat]}`);
}

// Resolve descriptions from the current definitions, including for old saves with a single affix string.
export function uniqueAffixes(it): { lines: string[], notes: string[] } {
  const def = it?.fx && UNIQUES.find(u => u.fx === it.fx);
  const notes = def?.affixNotes ?? [];
  if (it?.fx === 'djinn_sash' && it.shrines?.length) {
    return { lines: it.shrines.map(id => 'You have ' + SHRINES[id].name + '.'), notes };
  }
  const lines = def?.affixLines ?? (it?.affix ? [it.affix] : []);
  if (it?.volatileCorrupted && it.slot === 'weapon') {
    const fixed = lines.filter(line => !/^(?:\d+% Increased (?:Physical Damage|Attack Speed|Critical Strike Chance)|Added \d+ to \d+ \w+ Damage)$/.test(line));
    return { lines:[...uniqueWeaponLines(it), ...fixed], notes };
  }
  return { lines, notes };
}

export function uniqueStats(u, _ilvl?:number): Record<string,number> {
  if (u.fx === 'lone_walkers_boots') return { eva:u.eva, speed:u.speed, auraEffAt4Auras:u.auraEffAt4Auras };
  const stats: Record<string,number> = {};
  for (const [key,value] of Object.entries(u)) {
    if (typeof value === 'number' && !key.startsWith('local') && !['id','name','slot','utier','fx','rollRandomAura'].includes(key)) stats[key] = value;
  }
  return stats;
}

export function rollUniqueStats(stats: Record<string, number>, ranges: Record<string, [number, number]>) {
  for (const [stat, [min, max]] of Object.entries(ranges)) {
    stats[stat] = min + Math.floor(Math.random() * (max - min + 1));
  }
}

export function uniqueRange(fx:string, value:number): [number,number] {
  const wide = fx === 'ventors';
  return [Math.max(1, Math.round(value * (wide ? 0.2 : 0.8))), Math.max(value + 1, Math.round(value * (wide ? 1.8 : 1.22)))];
}

function weighted<T>(pool:T[], weight:(entry:T)=>number): T {
  const weights = pool.map(weight);
  let roll = Math.random() * weights.reduce((sum,w)=>sum+w,0);
  return pool.find((_,i)=>(roll -= weights[i]) < 0) || pool[pool.length-1];
}

export function rollAffixValue(it, mod, quality=1) {
  if (mod.fractured) return;
  if (mod.bonus) rollAffixValue(it,mod.bonus,quality);
  const {min,max} = mod;
  const t = it.weaponType==='wand_1h' && wandTiers[mod.stat]?.find(t=>t.tier===mod.tier && t.min===min && t.max===max);
  if (t && t.highMin!=null) {
    mod.val = mod.value = rollLuckyRange(min,t.lowMax,quality);
    mod.damageMax = rollLuckyRange(t.highMin,max,quality);
    return;
  }
  // Split the tier around its midpoint so the two rolls stay ordered.
  if (it.slot === 'weapon' && localDamageTypes.has(mod.stat) && min < max) {
    const mid = Math.floor((min+max)/2);
    mod.val = rollLuckyRange(min,mid,quality);
    mod.damageMax = rollLuckyRange(mid+1,max,quality);
  } else mod.val = rollLuckyRange(min,max,quality);
  mod.value = mod.val;
}

function rollAffixTier(tiers: EquipmentTier[], bias: number) {
  const weight = (t: EquipmentTier) => t.weight * (1 + bias * (5 - t.tier) / 4);
  const top = tiers.find(t => t.tier === 1);
  if (!top) return weighted(tiers, weight);

  // Transfer one T1 share from the lower tiers proportionally, keeping total weight fixed.
  const lowerWeight = tiers.reduce((sum, t) => t === top ? sum : sum + weight(t), 0);
  const topWeight = weight(top);
  if (topWeight >= lowerWeight) return top;
  const lowerScale = 1 - topWeight / lowerWeight;
  return weighted(tiers, t => t === top ? 2 * topWeight : weight(t) * lowerScale);
}

export function fillAffixes(it, count:number, quality=1, rarityBonus=1, classId='') {
  if (it.jewel) {
    const cap = it.rarity==='rare' ? 2 : 1;
    const pool = jewelPool(it);
    while (it.mods.length < Math.min(count,2*cap)) {
      const notables = pool.filter(a=>a.notable && it.mods.some(m=>m.stat===a.stat));
      const choices = pool.filter(a=>!it.mods.some(m=>m.stat===a.stat || m.bonus?.stat===a.stat) &&
        it.mods.filter(m=>m.kind===a.kind).length + Number(it.desecratedPending?.kind===a.kind) < cap &&
        (!a.notable || (notables.length < clusterSize(it) && (a.kind!=='suffix' || !notables.some(n=>n.kind==='suffix')))));
      if (!choices.length) break;
      const {stat,kind,min,max} = weighted(choices,a=>a.notable ? 2 : 1);
      const val = rollLuckyRange(min,max,quality);
      it.mods.push({id:stat,affixId:stat,stat,statKey:stat,kind,min,max,val,value:val,tier:1});
    }
    return;
  }
  const cap = it.rarity === 'rare' ? 3 : it.rarity === 'magic' ? 1 : 0;
  const preferred = CLASS_SMART_STATS[classId] || [];
  const bias = Math.min(0.35,Math.max(0,rarityBonus-1)*0.08);
  const wand = it.weaponType==='wand_1h';
  const pool = affixPool(it).filter(a=>a.tiers[0].minILvl <= it.itemLevel)
    .map(a=>({...a,eligible:a.tiers.filter(t=>t.minILvl<=it.itemLevel)}));
  while (it.mods.length < Math.min(count,2*cap)) {
    const choices = pool.filter(a=>it.mods.filter(m=>m.kind === a.kind).length < cap &&
      !it.mods.some(m=>m.affixId === a.affixId));
    if (!choices.length) break;
    const a = weighted(choices,a=>(wand ? a.eligible.reduce((sum,t)=>sum+t.weight,0) : a.tiers.length < 5 ? 0.06 : 1) *
      (quality >= 2 && preferred.includes(a.stat) ? 1.5 : 1));
    const {tier,min,max,bonus} = wand ? weighted(a.eligible,t=>t.weight) : rollAffixTier(a.eligible,bias);
    const mod = {id:a.stat,affixId:a.affixId,stat:a.stat,statKey:a.stat,kind:a.kind,tier,min,max,
      ...(bonus && {bonus:{...bonus}})};
    rollAffixValue(it,mod,quality);
    it.mods.push(mod);
  }
}

// Re-link the flat crafting list and the two groups after a JSON/worker round trip.
// Recompute on load and after crafting. Derived tags stay out of character saves.
function attachModTags(it, mod) {
  const stat = it.slot === 'weapon' && mod.stat === 'physDmgPct' ? 'localPhys' : mod.stat;
  const tags = themes[it.cluster?.theme]?.notables[stat]?.tags ?? tagsForStats(stat, mod.bonus?.stat);
  Object.defineProperty(mod, 'tags', {value:tags, enumerable:false, configurable:true});
}

function syncAffixes(it) {
  if (it.baseStat) attachModTags(it, it.baseStat);
  it.prefixes = [];
  it.suffixes = [];
  const cap = it.rarity === 'magic' ? 1 : 3;
  // Preserve old full items without displacing an existing suffix.
  if (it.weaponType === 'bow' && it.mods?.filter(m=>m.kind === 'suffix').length < cap) {
    const level = it.mods.find(m=>(m.stat || m.statKey) === 'projectileLevel');
    if (level && !level.fractured) level.kind = 'suffix';
  }
  const pool = it.slot && it.mods?.some(m=>!m.kind) ? affixPool(it) : [];
  for (const m of [...it.implicits,...(it.mods || [])]) {
    m.stat ||= m.statKey;
    m.val ??= m.value;
    m.value = m.val;
    m.statKey = m.stat;
    attachModTags(it, m);
    m.id ||= m.stat;
    if (it.weaponType==='wand_1h' || !m.affixId) m.affixId = family(m.stat,it.weaponType);
    if (m.sequence && typeof m.tier === 'string') { m.sequenceTier = m.tier; m.tier = 1; }
    m.tier ??= 3;
    m.min ??= m.val;
    m.max ??= m.val;
    if (it.implicits.includes(m)) { m.kind = 'implicit'; continue; }
    const def = pool.find(a=>a.stat === m.stat);
    if (!m.kind && def && !m.desecrated) {
      const t = def.tiers.find(t=>t.tier === 3);
      if (t) { m.min = Math.min(m.val,t.min); m.max = Math.max(m.val,t.max); }
    }
    // Preserve legacy rolls while letting a Divine Orb use the new tier ranges.
    if (m.stat === 'hybridPhys' && !m.bonus) {
      const tier = hybridPhysTiers.find(t=>t.tier === m.tier);
      if (tier) {
        m.min = tier.min;
        m.max = tier.max;
        m.bonus = {...tier.bonus,val:3*m.val};
      }
    }
    m.kind ||= def?.kind || (['res','crit','critMulti','atkSpd','cdr','leech','hpRegen','mpRegen'].includes(m.stat) ? 'suffix' : 'prefix');
    if (!m.fractured && it[m.kind+'es'].length >= cap) m.kind = m.kind === 'prefix' ? 'suffix' : 'prefix';
    it[m.kind+'es'].push(m);
  }
}

export function getVaalPool(item: string | Pick<Item,'slot'|'cannotRollCaster'>) {
  const slot = typeof item==='string' ? item : item.slot;
  if (slot==='jewel') return corruptions;
  const lookupSlot = slot === 'ring' ? 'ring1' : slot;
  const pool = VAAL_IMPLICIT_POOL[lookupSlot] || VAAL_IMPLICIT_POOL.weapon;
  return typeof item!=='string' && item.cannotRollCaster ? pool.filter(m=>!m.tags.includes('caster')) : pool;
}

export function rollVaalImplicit(item, excluded: string[] = []) {
  const pool = getVaalPool(item).filter(mod => !excluded.includes(mod.stat));
  const totalW = pool.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * totalW, tpl = pool[pool.length - 1];
  for (let i = 0; i < pool.length; i++) {
    r -= pool[i].weight;
    if (r <= 0) { tpl = pool[i]; break; }
  }
  const val = tpl.min + Math.floor(Math.random() * (tpl.max - tpl.min + 1));
  const implicit = { id:tpl.stat, affixId:tpl.stat, kind:'implicit' as const, tier:1, statKey:tpl.stat, value:val, stat: tpl.stat, val, min: tpl.min, max: tpl.max, source: 'corruption' };
  attachModTags(item, implicit);
  return implicit;
}

function hydrateUniqueWeapon(it) {
  const u = UNIQUES.find(u => u.slot === 'weapon' && (u.id === it.id || u.fx === it.fx || u.name === it.name));
  const base = weaponById.get(u?.baseId);
  if (!base) return;
  if (it.baseId !== base.id) {
    it.implicits = it.implicits.filter(m => m.source !== 'base');
    if (it.foreseeing) it.foreseeing.previews = {};
  }
  it.baseId = base.id;
  it.weaponType = base.weaponType;
  it.name = u.name;
  it.fx = u.fx;
  it.stats = { ...uniqueStats(u,it.ilvl), ...it.stats };
  // Preserve Divine and corruption rolls on global effects, including older saves.
  for (const key of ['attackSpeed','attackCrit','bowCrit','coldAttack','lightAttack','chaosAttack']) {
    if (Object.hasOwn(u, key)) continue;
    delete it.stats[key];
    if (it.rollRanges) delete it.rollRanges[key];
  }
  // Volatile corruption stores its local rolls on the weapon itself.
  if (it.volatileCorrupted && it.mods?.length) return;
  it.mods = [];
  if (u.localPhys) it.mods.push({stat:'localPhys', kind:'prefix', val:u.localPhys});
  if (u.localAps) it.mods.push({stat:'attackSpeed', kind:'suffix', val:u.localAps});
  if (u.localCrit) it.mods.push({stat:'localCrit', kind:'suffix', val:u.localCrit});
  for (const [stat,e] of localDamageTypes) {
    const range = u['localFlat'+e[0].toUpperCase()+e.slice(1)];
    if (range) it.mods.push({stat, kind:'prefix', val:range[0], damageMax:range[1]});
  }
}

export function attachWeaponBase(it, roll?: number) {
  const saved = weaponById.get(it.baseId);
  const base = saved?.weaponType === it.weaponType ? saved : pickWeaponBase(it.weaponType, it.ilvl, roll);
  delete it.baseStat;
  if (it.stats) delete it.stats.dmg;
  if (it.rollRanges) delete it.rollRanges.dmg;
  if (saved !== base || (base.implicit && !it.implicits.some(m => m.source === 'base'))) {
    // Replace legacy family implicits without disturbing corruption or sequence rewards.
    it.implicits = it.implicits.filter(m => m.source !== 'base');
    for (const mod of base.implicit || []) {
      it.implicits.push({ ...mod, val:mod.min === mod.max ? mod.min : rollLuckyRange(mod.min,mod.max,it.lootTier), tier:1, source:'base' });
    }
    if (saved !== base && it.rarity !== 'unique') {
      const family = weapons[it.weaponType][0];
      it.name = it.name?.endsWith(' '+family) && it.rarity !== 'normal'
        ? it.name.slice(0,-family.length)+base.name : base.name;
    }
  }
  it.baseId = base.id;
  if (base.cannotRollCaster || it.cannotRollCaster || !it.tags?.length) identifyBase(it);
  it.baseName = base.name;
  it.name ||= base.name;
  it.baseCrit = base.baseCrit;
  it.baseAps = base.baseAps;
}

function rebuildWeapon(it, st, base) {
  const local = {...st};
  const spread: Record<string,number> = {};
  for (const m of it.implicits) local[m.stat] = (local[m.stat] || 0) + m.val;
  for (const m of [...(it.mods || []), ...it.implicits]) {
    if (m.damageMax != null) spread[m.stat] = (spread[m.stat] || 0) + m.damageMax - m.val;
  }
  // Multiply before dividing so half-point rolls (e.g. 25 * 230%) round up.
  const physPct = Math.max(0,100+(local.localPhys || 0)+(local.hybridPhys || 0)+(local.physDmgPct || 0));
  for (const [stat,e] of localDamageTypes) {
    const min = local[stat] || 0;
    const max = min + (spread[stat] || 0);
    it[e+'Min'] = e === 'phys' ? Math.round((base.physMin+min)*physPct/100) : min;
    it[e+'Max'] = e === 'phys' ? Math.round((base.physMax+max)*physPct/100) : max;
  }
  // atkSpd is the global attack and cast speed bonus, separate from weapon attackSpeed.
  it.aps = base.baseAps * Math.max(0,1+(local.attackSpeed || 0)/100);
  it.baseCrit = base.baseCrit * (1+((local.localCrit || 0)+(it.weaponType==='wand_1h' ? local.attackCrit || 0 : 0))/100);
  const dps = (e:string) => (it[e+'Min']+it[e+'Max'])/2 * it.aps;
  it.pDps = dps('phys');
  it.eDps = dps('fire')+dps('cold')+dps('light');
  it.cDps = dps('chaos');
  it.totalDps = it.pDps+it.eDps+it.cDps;
}

export function rebuildItemStats(it) {
  if (!it) return;
  it.implicits ||= [];
  syncAffixes(it);
  if (it.jewel && it.rarity!=='unique') {
    // Cluster passives are calculated separately. Only the bone roll is global.
    it.stats = {};
    for (const mod of it.mods) {
      if (it.cluster && !mod.desecrated) continue;
      for (const part of [mod,mod.bonus]) {
        if (part) it.stats[part.stat]=(it.stats[part.stat] || 0)+part.val;
      }
    }
    const revealed = it.mods.find(m=>m.desecrated);
    if (revealed) it.desecratedMod = revealed;
    else delete it.desecratedMod;
    it.fractured = isItemFractured(it);
    return;
  }
  const base = weaponById.get(it.baseId);
  if (it.rarity === 'unique' && !base) return;
  if (it.rarity === 'unique' && UNIQUE_RANGES[it.fx]?.localPhys && it.stats?.localPhys != null) {
    // The roll lives with the other unique stats, so Divine Orbs and saves keep it.
    const mod = it.mods?.find(m => m.stat === 'localPhys');
    if (mod) mod.val = it.stats.localPhys;
  }
  const st: Record<string, any> = {};
  if (it.baseStat && it.baseStat.stat) st[it.baseStat.stat] = (st[it.baseStat.stat] || 0) + it.baseStat.val;
  if (Array.isArray(it.mods)) {
    for (const m of it.mods) {
      if (!m?.stat || metaNames.has(m.stat)) continue;
      const stat = m.stat === 'hybridSpell' ? 'spellDamage' : m.stat;
      st[stat] = (st[stat] || 0) + m.val;
      if (it.weaponType==='wand_1h' && stat.endsWith('Spell') && m.damageMax!=null)
        st[stat+'Spread'] = m.damageMax-m.val;
      if (m.bonus) st[m.bonus.stat] = (st[m.bonus.stat] || 0) + m.bonus.val;
    }
  }
  if (it.desecratedMod && it.desecratedMod.stat && !it.mods?.some(m => m && m.desecrated)) {
    st[it.desecratedMod.stat] = (st[it.desecratedMod.stat] || 0) + it.desecratedMod.val;
  }
  if (st.hybridLife) {
    st.hp = (st.hp || 0)+st.hybridLife;
    st.armor = (st.armor || 0)+2*st.hybridLife;
  }

  if (base) {
    rebuildWeapon(it,st,base);
    if (it.weaponType==='wand_1h') {
      delete st.attackCrit;
      if (st.spellCrit) { st.spellCritPct = st.spellCrit; delete st.spellCrit; }
      for (const e of ['fire','cold','light']) {
        const pct = e+'SpellPct';
        if (st[pct]) { st[e+'DmgPct'] = (st[e+'DmgPct']||0)+st[pct]; delete st[pct]; }
      }
    }
    if (it.rarity === 'unique') return;
    for (const key in st) if (isWeaponLocal(key)) delete st[key];
  }
  it.stats = st;
}

export function isItemFractured(it) {
  return Boolean(it && Array.isArray(it.mods) && it.mods.some(m => m && m.fractured));
}

export function normalizeItem(it) {
  if (!it) return it;
  it.itemLevel = it.ilvl = Math.max(1,it.itemLevel || it.ilvl || 1);
  if (!Array.isArray(it.implicits)) it.implicits = [];
  if (it.slot === 'weapon' && it.rarity === 'unique') hydrateUniqueWeapon(it);
  if (it.slot === 'offhand' && it.rarity === 'unique' && !it.offhandType) {
    const u = UNIQUES.find(u => u.name === it.name);
    if (u && uniqueOffhands[u.id]) it.offhandType = uniqueOffhands[u.id];
  }
  if (it.jewel) {
    if (it.fx==='voices') it.corrupted=true;
    if (it.fx==='watchersEye' && !validAuraMods(it.auraMods)) it.auraMods = rollAuraMods();
    it.mods ||= [];
    rebuildItemStats(it);
    return it;
  }
  identifyBase(it);
  normalizeEnergy(it);
  if (!it.mods && it.prefixes) it.mods = [...it.prefixes,...(it.suffixes || [])];
  if (Array.isArray(it.mods)) it.mods = it.mods.filter(m=>m && (m.stat || m.statKey));
  if (it.slot === 'weapon') {
    if (!it.baseId && it.foreseeing) it.foreseeing.previews = {};
    attachWeaponBase(it);
  }
  if (typeof it.corrupted !== 'boolean') it.corrupted = false;
  if (typeof it.bricked !== 'boolean') it.bricked = false;
  if (typeof it.mirrored !== 'boolean') it.mirrored = false;
  if (typeof it.locked !== 'boolean') it.locked = false;
  if (!it.foreseeing || typeof it.foreseeing.seed !== 'number') it.foreseeing = null;
  it.fractured = isItemFractured(it);
  if (it.rarity === 'unique') {
    if (it.fx === 'mageblood' && (!Array.isArray(it.legacies) || it.legacies.length !== 4 || typeof it.legacyDupPct !== 'number')) {
      rollMagebloodLegacies(it);
    }
    if (it.fx === 'eternity') {
      if (!it.eternityCaps || ['morale','nightmare','shadow','guard'].some(k => typeof it.eternityCaps[k] !== 'number')) {
        rollEternityCaps(it);
      }
      const baseHp = UNIQUES.find(u => u.fx === 'eternity')?.hp ?? 300;
      const [minHp, maxHp] = uniqueRange('eternity', baseHp);
      const oldRange = it.rollRanges?.hp;
      const legacyRange = Array.isArray(oldRange) && (oldRange[0] !== minHp || oldRange[1] !== maxHp);
      if (legacyRange || (!it.volatileCorrupted && typeof it.stats?.hp === 'number' && (it.stats.hp < minHp || it.stats.hp > maxHp))) {
        it.stats = it.stats || {};
        const oldHp = Number(it.stats.hp);
        if (it.volatileCorrupted && Array.isArray(oldRange) && oldRange[1] > 0) {
          const oldBase = (oldRange[0] + oldRange[1]) / 2;
          it.stats.hp = Math.max(Math.round(minHp * 0.78), Math.min(Math.round(maxHp * 1.22), Math.round(oldHp * baseHp / oldBase)));
        } else if (Array.isArray(oldRange) && oldRange[1] > oldRange[0] && Number.isFinite(oldHp)) {
          const ratio = Math.max(0, Math.min(1, (oldHp - oldRange[0]) / (oldRange[1] - oldRange[0])));
          it.stats.hp = Math.round(minHp + ratio * (maxHp - minHp));
        } else {
          it.stats.hp = baseHp;
        }
      }
      it.rollRanges = { ...(it.rollRanges || {}), hp: [minHp, maxHp] };
    }
    if (it.fx === 'lost_unity') {
      it.grantedAuraId = 'herald_of_the_hive';
      it.grantedAuraLvl = 30;
    }
    if (it.fx === 'lone_walkers_boots') {
      if (!it.grantedAuraId || !AURAS[it.grantedAuraId]) rollLoneWalkerAura(it);
      if (typeof it.grantedAuraLvl !== 'number') it.grantedAuraLvl = 20;
      it.stats = it.stats || {};
      if (it.stats.auraEffAt4Auras === undefined) it.stats.auraEffAt4Auras = 22;
      it.rollRanges = { eva: [350, 500], speed: [110, 135], auraEffAt4Auras: [15, 30] };
    }
    if (!it.rollRanges || typeof it.rollRanges !== 'object') it.rollRanges = {};
    Object.entries(it.stats || {}).forEach(([k, v]) => {
      if (typeof v === 'number' && v > 0 && !Array.isArray(it.rollRanges[k])) {
        it.rollRanges[k] = uniqueRange(it.fx, v);
      }
    });
    rebuildItemStats(it);
    return it;
  }
  if (it.baseStat) {
    it.baseStat.min ??= it.baseStat.val;
    it.baseStat.max ??= it.baseStat.val;
  }
  if (!it.baseStat && it.slot !== 'weapon') {
    const spec = computeBaseStatSpec(it.slot || 'helm', it.rarity || 'normal', it.ilvl || 1, it);
    const curVal = (it.stats && it.stats[spec.stat]) ? Math.min(spec.max, it.stats[spec.stat]) : spec.min;
    it.baseStat = { stat: spec.stat, min: spec.min, max: spec.max, val: curVal };
  }
  if (!Array.isArray(it.mods)) {
    it.mods = [];
    Object.entries(it.stats || {}).forEach(([k, v]) => {
      if (k === it.baseStat?.stat) {
        const rem = Number(v) - it.baseStat.val;
        if (rem > 0) it.mods.push({ stat: k, min: Math.max(1, Math.round(rem*0.7)), max: Math.max(rem+1, Math.round(rem*1.3)), val: rem });
      } else if (v) {
        it.mods.push({ stat: k, min: Math.max(1, Math.round(Number(v)*0.7)), max: Math.max(Number(v)+1, Math.round(Number(v)*1.3)), val: Number(v) });
      }
    });
  }
  if (it.desecratedMod && Array.isArray(it.mods) && !it.mods.some(m => m && m.desecrated)) {
    const replace = it.mods.findLastIndex(m => !m.fractured);
    if (replace >= 0) it.mods.splice(replace, 1);
    it.mods.push({ ...it.desecratedMod, desecrated: true });
    rebuildItemStats(it);
  }
  it.mods.forEach(m => {
    m.val ??= m.value;
    if (typeof m.val !== 'number') return;
    if (typeof m.min !== 'number' || typeof m.max !== 'number' || !Number.isFinite(m.min) || !Number.isFinite(m.max)) {
      if (m.desecrated) {
        const tpl = DESECRATED_MOD_POOL.find(t => t.stat === m.stat);
        if (tpl) {
          m.min = tpl.min;
          m.max = tpl.max;
          return;
        }
      }
      m.min = Math.min(m.val, Math.max(1, Math.round(m.val * 0.7)));
      m.max = Math.max(m.val, Math.round(m.val * 1.3));
    }
  });
  if (it.rarity !== 'unique' && !it.lootTier) it.lootTier = 1;
  if (!it.stats || it.slot === 'weapon') rebuildItemStats(it);
  else syncAffixes(it);
  return it;
}

export function makeJewel(ilvl:number, rarity:string, cluster=false, voices=false, uniqueFx?:string):Item {
  const pick = <T>(options:readonly T[]) => options[Math.floor(Math.random()*options.length)];
  const fx = voices ? 'voices' : uniqueFx || (rarity==='unique' ? weighted(Object.keys(uniqueJewels).filter(k=>!uniqueJewels[k].bossOnly),k=>uniqueJewels[k].weight) : undefined);
  const unique = uniqueJewels[fx];
  const jewel = voices ? 'Large' : cluster ? pick(sizes) : unique?.base || pick(bases);
  const baseName = jewel + (cluster ? ' Cluster Jewel' : ' Jewel');
  const it:Item = { slot:'jewel', jewel, baseName, rarity, ilvl, itemLevel:ilvl, uid:nextItemUid('j'),
    name:voices ? 'Voices' : unique?.name || baseName, fx, corrupted:voices,
    stats:{...unique?.stats}, tags:[], mods:[], prefixes:[], suffixes:[], implicits:[] };
  if (voices) {
    it.cluster = {theme:'voices',count:3+voicesRoll()};
    it.utier = it.cluster.count===4 ? 0 : 1;
  } else if (unique) {
    it.utier = jewelTier(fx);
    it.corrupted = !!unique.corrupted;
    if (unique.ranges) {
      it.rollRanges = unique.ranges;
      for (const [stat,[min,max]] of Object.entries(unique.ranges)) it.stats[stat]=rollLuckyRange(min,max);
    }
  } else {
    it.lootTier = rollLootTier(rarity,ilvl);
    if (cluster) {
      const size = clusterSize(it);
      const count = 2**size + Math.floor(Math.random()*(2**(size-1)+1));
      it.cluster = {count,theme:pick(Object.keys(themes).filter(k=>themes[k].size===jewel))};
    }
    if (rarity!=='normal') fillAffixes(it,(rarity==='rare'?3:1)+Number(Math.random()<.42),it.lootTier);
  }
  return normalizeItem(it);
}

export function makeItem(slot, rarity, ilvl=1, tierBoost=0, opts: Record<string, any> = {}) {
  if (slot==='jewel') return makeJewel(ilvl,rarity);
  if (rarity === 'unique') {
    const pool = UNIQUES.filter(u => (!opts.uniqueId || opts.uniqueId === u.id) && (u.fx !== 'solid_river' || (opts.source === 'doorkeeper' && opts.uniqueId === u.id))
      && (!u.bossOnly || opts.source === 'pinnacle')
      && (u.fx !== 'djinn_sash' || opts.inMirage || opts.source === 'mirage')
      && u.utier >= (opts.minUniqueTier ?? 0)
      && (!slot || u.slot === slot || (isRingSlot(slot) && isRingSlot(u.slot))));
    if (opts.uniqueId && !pool.length) throw new Error('Unavailable unique ' + opts.uniqueId);
    // Weighted Unique Rarity Tier Roll (T0 Chase is ultra-rare, T3 is common unique)
    const availTiers = [0, 1, 2, 3].filter(t => pool.some(u => u.utier === t));
    const weights = availTiers.map(t => {
      const baseW = UNIQUE_TIERS[t].weight;
      return t === 0 ? baseW * (1 + tierBoost * 1.4) : t === 1 ? baseW * (1 + tierBoost * 0.8) : baseW;
    });
    const totalW = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * totalW, chosenTier = availTiers[availTiers.length - 1] ?? 3;
    // Redistribute the removed share of T0 rolls proportionally across the other tiers.
    const redirect = opts.source === 'singularOrb' ? 0.75 : opts.source === 'legion' ? 0.5 : 0;
    if (availTiers[0] === 0 && availTiers.length > 1 && r < weights[0] * redirect) {
      r = totalW - Math.random() * (totalW - weights[0]);
    }
    for (let i = 0; i < availTiers.length; i++) {
      r -= weights[i];
      if (r <= 0) { chosenTier = availTiers[i]; break; }
    }
    const tierPool = pool.filter(u => u.utier === chosenTier);
    const u = (tierPool.length ? tierPool : pool)[Math.floor(Math.random() * (tierPool.length || pool.length))] || pool[0] || UNIQUES.find(u => u.fx !== 'djinn_sash' && u.fx !== 'solid_river' && !u.bossOnly);
    const st = uniqueStats(u, ilvl);
    const item: Record<string, any> = { uid:nextItemUid('u'), name:u.name, slot:u.slot, rarity:'unique', utier:u.utier, ilvl, stats:st, fx:u.fx, implicits:[], corrupted:false, bricked:false, mirrored:false, fractured:false, locked:false, foreseeing:null };
    if (u.fx === 'whispers_of_infinity') {
      Object.assign(item, WHISPERS_BASE);
      item.rollRanges = structuredClone(WHISPERS_RANGES);
      const { min, max } = WHISPERS_IMPLICIT;
      item.implicits.push({ ...WHISPERS_IMPLICIT, val:rollLuckyRange(min,max,1) });
    }
    if (u.fx === 'jiquanis_potential') item.rollRanges = structuredClone(JIQUANI_RANGES);
    if (u.fx === 'solid_river') {
      item.rollRanges = structuredClone(SOLID_RIVER_RANGES);
    }
    if (UNIQUE_RANGES[u.fx]) item.rollRanges = structuredClone(UNIQUE_RANGES[u.fx]);
    const implicit = UNIQUE_IMPLICITS[u.fx];
    if (implicit) {
      if (u.baseId) item.baseId = u.baseId;
      item.implicits.push({ ...implicit, val:rollLuckyRange(implicit.min,implicit.max,1) });
    }
    if (u.fx === 'djinn_sash') {
      item.shrines = rollShrines();
    }
    if (u.slot === 'offhand' && uniqueOffhands[u.id]) item.offhandType = uniqueOffhands[u.id];
    // Establish ranges from the template first. Loading an existing item must never reroll it.
    const drop = normalizeItem(item);
    rollUniqueStats(drop.stats, drop.rollRanges);
    if (drop.rollRanges.localPhys) rebuildItemStats(drop);
    return drop;
  }
  const s = slot || EQUIP_SLOTS[Math.floor(Math.random()*EQUIP_SLOTS.length)];
  const lootTier = rarity === 'normal' ? 1 : (opts.lootTier || rollLootTier(rarity, ilvl, opts.rarityBonus || 1, tierBoost));
  const tierSpec = LOOT_TIERS[lootTier] || LOOT_TIERS[1];
  const clsId = opts.classId ?? state?.classId;
  const pick = arr=>arr[Math.floor(Math.random()*arr.length)];
  const item: Record<string,any> = { uid:nextItemUid('i'), slot:s, rarity, ilvl, itemLevel:ilvl, lootTier,
    mods:[], implicits:[], corrupted:false, bricked:false, mirrored:false, locked:false, foreseeing:null };
  if (s === 'weapon') item.weaponType = opts.weaponType ||
    (starters[clsId] && Math.random()<0.25 ? starters[clsId] : pick(Object.keys(weapons)));
  if (s === 'offhand') item.offhandType = opts.offhandType || pick(['shield','focus','quiver']);
  if (['helm','gloves','boots','chest'].includes(s) || item.offhandType === 'shield') item.defenceBase = opts.defenceBase || pick(['str','dex','int']);
  identifyBase(item);
  normalizeEnergy(item as Item);
  if (s === 'weapon') attachWeaponBase(item);
  else {
    const spec = computeBaseStatSpec(s, rarity, ilvl, item);
    item.baseStat = {...spec,val:rollLuckyRange(spec.min,spec.max,lootTier)};
  }
  const identity = {
    shield:['Shield',[],'block',8,14], focus:['Focus',[],'spellDamage',8,16], quiver:['Quiver',[],'bowDamage',8,16]
  }[item.offhandType];
  if (identity) {
    const [,,stat,min,max] = identity;
    item.implicits.push({stat,min,max,val:rollLuckyRange(min,max,lootTier),tier:1,source:'base'});
  }
  const mods = item.mods;
  const count = rarity === 'normal' ? 0 : rarity === 'magic' ? 1+Math.floor(Math.random()*2)
    : Math.max(tierSpec.minRareMods,4+Math.floor(Math.random()*3));
  fillAffixes(item,count,lootTier,opts.rarityBonus,clsId);
  const pre = ['Fierce','Vampiric','Storm','Molten','Glacial','Blighted','Astral','Dread'];
  const base = { weapon:'Blade', offhand:'Aegis', helm:'Crown', chest:'Plate', gloves:'Gauntlets', boots:'Greaves', belt:'Sash', ring:'Band', ring1:'Band', ring2:'Signet', amulet:'Talisman' };
  const baseName = item.baseName || identity?.[0] || base[s];
  item.name = s === 'weapon' && rarity === 'normal' ? baseName : (rarity === 'normal' ? 'Iron' : pick(pre))+' '+baseName;
  let isFractured = false;
  if (rarity === 'rare' && opts.allowFractured && mods.length >= 3 && Math.random() < Math.min(0.85, FRACTURED_DROP_CHANCE + (opts.fracturedBonus || 0))) {
    const fIdx = Math.floor(Math.random() * mods.length);
    mods[fIdx].fractured = true;
    isFractured = true;
    if (lootTier >= 4 && mods.length >= 4 && Math.random() < 0.12) {
      const fIdx2 = (fIdx + 1 + Math.floor(Math.random() * (mods.length - 1))) % mods.length;
      mods[fIdx2].fractured = true;
    }
  }
  item.fractured = isFractured;
  rebuildItemStats(item);
  return item;
}
