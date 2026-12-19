import { rollShrines } from '../data/mirage';
import { SHRINES } from '../data/mapEvents';
import { FRACTURED_DROP_CHANCE, VAAL_IMPLICIT_POOL } from '../data/currencies';

import { DESECRATED_MOD_POOL } from '../data/leagues';

import { AURAS } from '../data/skills';

import { EQUIP_SLOTS, UNIQUES, UNIQUE_TIERS, rollEternityCaps, rollMagebloodLegacies } from '../data/uniques';

import { nextItemUid, state } from './store';

export function rollLoneWalkerAura(it) {
  if (!it) return it;
  const keys = Object.keys(AURAS);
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
  ring2: 'assets/items/ring2.webp',
  amulet: 'assets/items/amulet.webp'
};

export const ITEM_SLOT_EMOJI = { weapon:'⚔️', offhand:'🛡️', helm:'🪖', chest:'🦺', gloves:'🧤', boots:'🥾', belt:'🪢', ring:'💍', ring1:'💍', ring2:'💎', amulet:'📿' };

export function getItemIconHtml(it, sizeCls = 'w-11 h-11') {
  if (!it) return `<div class="${sizeCls} rounded-md border border-slate-800 bg-black/70 flex items-center justify-center text-slate-600 text-xs">—</div>`;
  const src = ITEM_ICON_MAP[it.slot] || 'assets/items/weapon.webp';
  const fallback = ITEM_SLOT_EMOJI[it.slot] || '⚔️';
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
  const fracTag = (!it.bricked && it.fractured) ? '<span class="text-[8px] leading-none">✴️</span>' : '';
  const lockTag = it.locked ? '<span class="text-[8px] leading-none bg-black/85 rounded px-0.5 border border-amber-400/70 text-amber-300" title="Locked">🔒</span>' : '';
  const topRightBadges = (fracTag || lockTag)
    ? `<span class="absolute top-0.5 right-0.5 flex items-center gap-0.5">${fracTag}${lockTag}</span>`
    : '';
  const mirTag = it.mirrored ? '<span class="absolute bottom-0.5 left-0.5 text-[8px] leading-none">🪞</span>' : '';
  return `<div class="relative ${sizeCls} shrink-0 rounded-lg overflow-hidden border bg-black/80 flex items-center justify-center rarity-${it.rarity} ${borderCls}">
    <img src="${src}" alt="${it.name}" class="w-full h-full object-cover ${brickCls} ${mirrorImgCls}" data-img-fallback="next" />
    <span style="display:none" class="w-full h-full items-center justify-center text-lg ${brickCls} ${mirrorImgCls}">${fallback}</span>
    ${topLeftBadge}${topRightBadges}${mirTag}${bottomRightBadge}
  </div>`;
}

export const LOOT_TIERS = {
  1: { id:1, label:'Tier 1', tag:'',   color:'#94a3b8', rollFloor:0.00, luckyRolls:1, minRareMods:3 },
  2: { id:2, label:'Tier 2', tag:'T2', color:'#38bdf8', rollFloor:0.28, luckyRolls:2, minRareMods:4 },
  3: { id:3, label:'Tier 3', tag:'T3', color:'#a855f7', rollFloor:0.50, luckyRolls:2, minRareMods:4 },
  4: { id:4, label:'Tier 4', tag:'T4', color:'#f59e0b', rollFloor:0.70, luckyRolls:3, minRareMods:5 },
  5: { id:5, label:'Tier 5', tag:'T5', color:'#f43f5e', rollFloor:0.86, luckyRolls:4, minRareMods:5 }
};

export const CLASS_SMART_STATS = {
  berserker:    ['hp','hpPct','armor','dmg','physDmgPct','fireDmgPct','lifeOnKill','hpRegen','aoe','res'],
  ranger:       ['eva','speed','atkSpd','crit','critMulti','dotMulti','physDmgPct','lightDmgPct','coldDmgPct','chaosDmgPct','manaOnKill','res'],
  elementalist: ['mp','es','fireDmgPct','coldDmgPct','lightDmgPct','critMulti','cdr','mpRegen','manaOnKill','aoe','resEff','res'],
  assassin:     ['crit','critMulti','atkSpd','dotMulti','eva','speed','physDmgPct','chaosDmgPct','manaOnKill','lifeOnKill'],
  druid:      ['hp','armor','res','hpRegen','aoe','dmg','fireDmgPct','physDmgPct','cdr','lifeOnKill'],
  witch:  ['es','mp','dotMulti','mpRegen','manaOnKill','chaosDmgPct','physDmgPct','crit','aoe','res']
};

export function rollLootTier(rarity, ilvl = 1, rarityBonus = 1, tierBoost = 0) {
  if (rarity === 'normal' || rarity === 'unique') return 1;
  const boost = Math.min(2.6, 1 + Math.max(0, ilvl - 1) * 0.025 + Math.max(0, rarityBonus - 1) * 0.35 + Math.max(0, tierBoost) * 0.55);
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

export const ITEM_AFFIX_POOL = [
  { stat:'dmg',         min:4,  max:11, scaleIlvl:true,  slots:['weapon','gloves','ring1','ring2','amulet'] },
  { stat:'physDmgPct',  min:12, max:30, scaleIlvl:false, slots:['weapon','amulet','ring1','ring2','gloves'] },
  { stat:'fireDmgPct',  min:12, max:30, scaleIlvl:false, slots:['weapon','amulet','ring1','ring2','gloves'] },
  { stat:'coldDmgPct',  min:12, max:30, scaleIlvl:false, slots:['weapon','amulet','ring1','ring2','gloves'] },
  { stat:'lightDmgPct', min:12, max:30, scaleIlvl:false, slots:['weapon','amulet','ring1','ring2','gloves'] },
  { stat:'chaosDmgPct', min:12, max:30, scaleIlvl:false, slots:['weapon','amulet','ring1','ring2','gloves'] },
  { stat:'hp',        min:16, max:42, scaleIlvl:true,  slots:['helm','chest','gloves','boots','belt','ring1','ring2','amulet'] },
  { stat:'hpPct',     min:5,  max:14, scaleIlvl:false, slots:['chest','belt','amulet'] },
  { stat:'es',        min:14, max:38, scaleIlvl:true,  slots:['offhand','helm','chest','boots','amulet'] },
  { stat:'armor',     min:18, max:55, scaleIlvl:true,  slots:['helm','chest','gloves','boots','belt'] },
  { stat:'eva',       min:18, max:55, scaleIlvl:true,  slots:['helm','chest','gloves','boots','belt'] },
  { stat:'crit',      min:1,  max:5,  scaleIlvl:false, slots:['weapon','gloves','amulet','ring1','ring2'] },
  { stat:'critMulti', min:12, max:34, scaleIlvl:false, slots:['weapon','gloves','amulet'] },
  { stat:'atkSpd',    min:6,  max:18, scaleIlvl:false, slots:['weapon','gloves','ring1','ring2'] },
  { stat:'speed',     min:8,  max:26, scaleIlvl:false, slots:['boots','belt'] },
  { stat:'res',       min:7,  max:18, scaleIlvl:false, slots:['helm','chest','gloves','boots','belt','ring1','ring2','amulet','offhand'] },
  { stat:'cdr',       min:5,  max:15, scaleIlvl:false, slots:['belt','boots','amulet','helm'] },
  { stat:'leech',     min:1,  max:4,  scaleIlvl:false, slots:['weapon','gloves','ring1','ring2'] },
  { stat:'aoe',       min:8,  max:22, scaleIlvl:false, slots:['weapon','gloves','amulet','helm'] },
  { stat:'iir',        min:10, max:28, scaleIlvl:false, slots:['helm','ring1','ring2','amulet'] },
  { stat:'iiq',        min:5,  max:15, scaleIlvl:false, slots:['ring1','ring2','amulet','belt'] },
  { stat:'lifeOnKill', min:5,  max:16, scaleIlvl:true,  slots:['weapon','gloves','ring1','ring2','amulet','chest'] },
  { stat:'manaOnKill', min:4,  max:12, scaleIlvl:true,  slots:['weapon','offhand','helm','ring1','ring2','amulet'] },
  { stat:'hpRegen',    min:4,  max:12, scaleIlvl:true,  slots:['helm','chest','belt','boots','ring1','ring2'] },
  { stat:'mpRegen',    min:3,  max:9,  scaleIlvl:true,  slots:['offhand','helm','ring1','ring2','amulet'] },
  { stat:'dotMulti',        min:8,  max:24, scaleIlvl:false, slots:['weapon','offhand','gloves','amulet','ring1','ring2'] },
  { stat:'resEff',          min:5,  max:12, scaleIlvl:false, slots:['helm','amulet','offhand'] },
  { stat:'chargeDurPct',    min:12, max:30, scaleIlvl:false, slots:['belt','amulet','boots','ring1','ring2'] },
  { stat:'powerOnCrit',     min:12, max:26, scaleIlvl:false, slots:['weapon','offhand','amulet','gloves'] },
  { stat:'frenzyOnKill',    min:12, max:26, scaleIlvl:false, slots:['boots','gloves','ring1','ring2','weapon'] },
  { stat:'frenzyOnShatter', min:20, max:42, scaleIlvl:false, slots:['weapon','gloves','ring1','ring2'] },
  { stat:'endOnHit',        min:10, max:24, scaleIlvl:false, slots:['chest','belt','helm','amulet'] },
  { stat:'convPhysToFire',  min:15, max:30, maxCap:50, scaleIlvl:false, slots:['gloves','weapon'] },
  { stat:'convPhysToCold',  min:15, max:30, maxCap:50, scaleIlvl:false, slots:['gloves','weapon'] },
  { stat:'convPhysToLight', min:15, max:30, maxCap:50, scaleIlvl:false, slots:['gloves','weapon'] },
  { stat:'convLightToFire', min:15, max:30, maxCap:50, scaleIlvl:false, slots:['gloves','ring1','ring2','amulet'] },
  { stat:'convLightToCold', min:15, max:30, maxCap:50, scaleIlvl:false, slots:['gloves','ring1','ring2','amulet'] },
  { stat:'convColdToFire',  min:15, max:30, maxCap:50, scaleIlvl:false, slots:['gloves','ring1','ring2','amulet'] },
  { stat:'convElemToChaos', min:12, max:24, maxCap:40, scaleIlvl:false, slots:['amulet','ring1','ring2'] }
];

export function computeBaseStatSpec(slot, rarity, ilvl) {
  const sc = 1 + Math.max(0, ilvl - 1) * 0.14;
  const mult = rarity === 'rare' ? 1.40 : rarity === 'magic' ? 1.12 : 0.80;
  if (slot === 'weapon') return { stat:'dmg', min:Math.max(3, Math.round(7*sc*mult)), max:Math.max(5, Math.round(14*sc*mult)) };
  if (slot === 'offhand') return { stat:'es', min:Math.max(10, Math.round(14*sc*mult)), max:Math.max(18, Math.round(30*sc*mult)) };
  return { stat:'hp', min:Math.max(8, Math.round(14*sc*mult)), max:Math.max(16, Math.round(32*sc*mult)) };
}

export function getAffixPool(slot: string, excludeStats: string[] = []) {
  const lookupSlot = slot === 'ring' ? 'ring1' : slot;
  let pool = ITEM_AFFIX_POOL.filter(a => !excludeStats.includes(a.stat) && a.slots.includes(lookupSlot));
  if (!pool.length) pool = ITEM_AFFIX_POOL.filter(a => !excludeStats.includes(a.stat));
  if (!pool.length) pool = ITEM_AFFIX_POOL;
  return pool;
}

export function rollAffixForSlot(slot, ilvl, excludeStats = [], lootTier = 1, classId = null) {
  const pool = getAffixPool(slot, excludeStats);
  const clsPref = CLASS_SMART_STATS[classId || (typeof state !== 'undefined' && state ? state.classId : null)] || [];
  let tpl = pool[Math.floor(Math.random() * pool.length)];
  if ((lootTier || 1) >= 2 && clsPref.length && pool.length > 1) {
    const weights = pool.map(a => clsPref.includes(a.stat) ? 2.3 : 1.0);
    const totalW = weights.reduce((s, w) => s + w, 0);
    let r = Math.random() * totalW;
    for (let i = 0; i < pool.length; i++) {
      r -= weights[i];
      if (r <= 0) { tpl = pool[i]; break; }
    }
  }
  const { min, max } = getAffixRange(tpl, ilvl);
  const val = rollLuckyRange(min, max, lootTier);
  return { stat: tpl.stat, min, max, val };
}

export function getAffixRange(tpl: typeof ITEM_AFFIX_POOL[number], ilvl: number) {
  const sc = 1 + Math.max(0, ilvl - 1) * 0.14;
  const mult = tpl.scaleIlvl ? sc : (1 + Math.min(0.65, Math.max(0, ilvl - 1) * 0.025));
  let min = Math.max(1, Math.round(tpl.min * mult));
  let max = Math.max(min + 1, Math.round(tpl.max * mult));
  if (tpl.maxCap) {
    max = Math.min(tpl.maxCap, max);
    min = Math.min(max - 1, min);
  }
  return { stat: tpl.stat, min, max };
}

export function getVaalPool(slot: string) {
  const lookupSlot = slot === 'ring' ? 'ring1' : slot;
  return VAAL_IMPLICIT_POOL[lookupSlot] || VAAL_IMPLICIT_POOL.weapon;
}

export function rollVaalImplicit(slot) {
  const pool = getVaalPool(slot);
  const totalW = pool.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * totalW, tpl = pool[pool.length - 1];
  for (let i = 0; i < pool.length; i++) {
    r -= pool[i].weight;
    if (r <= 0) { tpl = pool[i]; break; }
  }
  const val = tpl.min + Math.floor(Math.random() * (tpl.max - tpl.min + 1));
  return { stat: tpl.stat, val, min: tpl.min, max: tpl.max, source: 'corruption' };
}

export function rebuildItemStats(it) {
  if (!it) return;
  if (it.rarity === 'unique') return;
  const st: Record<string, any> = {};
  if (it.baseStat && it.baseStat.stat) st[it.baseStat.stat] = (st[it.baseStat.stat] || 0) + it.baseStat.val;
  if (Array.isArray(it.mods)) {
    it.mods.forEach(m => { if (m && m.stat) st[m.stat] = (st[m.stat] || 0) + m.val; });
  }
  if (it.desecratedMod && it.desecratedMod.stat && !it.mods?.some(m => m && m.desecrated)) {
    st[it.desecratedMod.stat] = (st[it.desecratedMod.stat] || 0) + it.desecratedMod.val;
  }
  it.stats = st;
}

export function isItemFractured(it) {
  return Boolean(it && Array.isArray(it.mods) && it.mods.some(m => m && m.fractured));
}

export function normalizeItem(it) {
  if (!it) return it;
  if (!Array.isArray(it.implicits)) it.implicits = [];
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
    if (it.fx === 'eternity' && (!it.eternityCaps || ['morale','nightmare','shadow','guard'].some(k => typeof it.eternityCaps[k] !== 'number'))) {
      rollEternityCaps(it);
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
        it.rollRanges[k] = [Math.max(1, Math.round(v * 0.80)), Math.max(v + 1, Math.round(v * 1.22))];
      }
    });
    return it;
  }
  if (!it.baseStat) {
    const spec = computeBaseStatSpec(it.slot || 'helm', it.rarity || 'normal', it.ilvl || 1);
    const curVal = (it.stats && it.stats[spec.stat]) ? Math.min(spec.max, it.stats[spec.stat]) : spec.min;
    it.baseStat = { stat: spec.stat, min: spec.min, max: spec.max, val: curVal };
  }
  if (!Array.isArray(it.mods)) {
    it.mods = [];
    Object.entries(it.stats || {}).forEach(([k, v]) => {
      if (k === it.baseStat.stat) {
        const rem = Number(v) - it.baseStat.val;
        if (rem > 0) it.mods.push({ stat: k, min: Math.max(1, Math.round(rem*0.7)), max: Math.max(rem+1, Math.round(rem*1.3)), val: rem });
      } else if (v) {
        it.mods.push({ stat: k, min: Math.max(1, Math.round(Number(v)*0.7)), max: Math.max(Number(v)+1, Math.round(Number(v)*1.3)), val: Number(v) });
      }
    });
  }
  if (it.desecratedMod && Array.isArray(it.mods) && !it.mods.some(m => m && m.desecrated)) {
    if (it.mods.length > 0) it.mods.pop();
    it.mods.push({ ...it.desecratedMod, desecrated: true });
    rebuildItemStats(it);
  }
  it.mods.forEach(m => {
    if (!m || typeof m.val !== 'number') return;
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
  return it;
}

export function makeItem(slot, rarity, ilvl=1, tierBoost=0, opts: Record<string, any> = {}) {
  const sc = 1 + (ilvl - 1) * 0.14;
  if (rarity === 'unique') {
    const pool = UNIQUES.filter(u => (u.fx !== 'djinn_sash' || opts.inMirage || opts.source === 'mirage')
      && (!slot || u.slot === slot || (isRingSlot(slot) && isRingSlot(u.slot))));
    // Weighted Unique Rarity Tier Roll (T0 Chase is ultra-rare, T3 is common unique)
    const availTiers = [0, 1, 2, 3].filter(t => pool.some(u => u.utier === t));
    const weights = availTiers.map(t => {
      const baseW = UNIQUE_TIERS[t].weight;
      return t === 0 ? baseW * (1 + tierBoost * 1.4) : t === 1 ? baseW * (1 + tierBoost * 0.8) : baseW;
    });
    const totalW = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * totalW, chosenTier = availTiers[availTiers.length - 1] ?? 3;
    // Redistribute half the Legion T0 interval proportionally across the other tiers.
    if (opts.source === 'legion' && availTiers[0] === 0 && availTiers.length > 1 && r < weights[0] / 2) {
      r = totalW - Math.random() * (totalW - weights[0]);
    }
    for (let i = 0; i < availTiers.length; i++) {
      r -= weights[i];
      if (r <= 0) { chosenTier = availTiers[i]; break; }
    }
    const tierPool = pool.filter(u => u.utier === chosenTier);
    const u = (tierPool.length ? tierPool : pool)[Math.floor(Math.random() * (tierPool.length || pool.length))] || pool[0] || UNIQUES.find(u => u.fx !== 'djinn_sash');
    const st: Record<string, any> = {};
    if (u.dmg) st.dmg = Math.round(u.dmg * sc);
    if (u.hp)  st.hp  = Math.round(u.hp  * sc);
    if (u.mp)  st.mp  = Math.round(u.mp  * sc);
    if (u.es)  st.es  = Math.round(u.es  * sc);
    if (u.armor) st.armor = Math.round(u.armor * sc);
    if (u.eva) st.eva = Math.round(u.eva * sc);
    ['crit','critMulti','speed','atkSpd','leech','dmgPct','physDmgPct','fireDmgPct','coldDmgPct','lightDmgPct','chaosDmgPct','convPhysToFire','convPhysToCold','convPhysToLight','convLightToCold','convLightToFire','convColdToFire','convElemToChaos','hpPct','aoe','res','iiq','iir','cdr','skillLvl','manaCost','physDr','dotMulti','extraProj','projChain','projFork','explodePct','resEff','hpRegen','mpRegen','lifeOnKill','manaOnKill','esOnKill','maxEnd','maxFrenzy','maxPower','chargeDurPct','endOnHit','endOnKill','frenzyOnKill','frenzyOnHit','frenzyOnShatter','powerOnCrit','powerOnKill','auraEffAt4Auras'].forEach(k => { if (u[k]) st[k] = u[k]; });
    const item: Record<string, any> = { uid:nextItemUid('u'), name:u.name, slot:u.slot, rarity:'unique', utier:u.utier, ilvl, stats:st, fx:u.fx, affix:u.affix, implicits:[], corrupted:false, bricked:false, mirrored:false, fractured:false, locked:false, foreseeing:null };
    if (u.fx === 'djinn_sash') {
      item.shrines = rollShrines();
      item.affix = item.shrines.map(id => 'You have ' + SHRINES[id].name + '.').join(' ');
    }
    if (u.rollRandomAura || u.fx === 'lone_walkers_boots') {
      st.eva = 350 + Math.floor(Math.random() * 151);
      st.speed = 110 + Math.floor(Math.random() * 26);
      st.auraEffAt4Auras = 15 + Math.floor(Math.random() * 16);
      item.rollRanges = { eva: [350, 500], speed: [110, 135], auraEffAt4Auras: [15, 30] };
      rollLoneWalkerAura(item);
    }
    return normalizeItem(item);
  }
  const s = slot || EQUIP_SLOTS[Math.floor(Math.random()*EQUIP_SLOTS.length)];
  const lootTier = rarity === 'normal' ? 1 : (opts.lootTier || rollLootTier(rarity, ilvl, opts.rarityBonus || 1, tierBoost));
  const tierSpec = LOOT_TIERS[lootTier] || LOOT_TIERS[1];
  const spec = computeBaseStatSpec(s, rarity, ilvl);
  const baseVal = rollLuckyRange(spec.min, spec.max, lootTier);
  const baseStat = { stat: spec.stat, min: spec.min, max: spec.max, val: baseVal };
  const modTarget = rarity === 'normal' ? 0
    : rarity === 'magic' ? (lootTier >= 3 ? 2 : (1 + Math.floor(Math.random() * 2)))
    : Math.min(6, Math.max(tierSpec.minRareMods, 3 + Math.floor(Math.random() * 4)));
  const mods = [];
  const clsId = opts.classId ?? state?.classId;
  for (let m = 0; m < modTarget; m++) {
    mods.push(rollAffixForSlot(s, ilvl, [baseStat.stat, ...mods.map(x => x.stat)], lootTier, clsId));
  }
  const pre = ['Fierce','Vampiric','Storm','Molten','Glacial','Blighted','Astral','Dread'];
  const base = { weapon:'Blade', offhand:'Aegis', helm:'Crown', chest:'Plate', gloves:'Gauntlets', boots:'Greaves', belt:'Sash', ring:'Band', ring1:'Band', ring2:'Signet', amulet:'Talisman' };
  const name = rarity==='normal' ? `Iron ${base[s]}` : `${pre[Math.floor(Math.random()*pre.length)]} ${base[s]}`;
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
  const item = { uid:nextItemUid('i'), name, slot:s, rarity, ilvl, lootTier, baseStat, mods, implicits:[], corrupted:false, bricked:false, mirrored:false, fractured:isFractured, locked:false, foreseeing:null, stats:{} };
  rebuildItemStats(item);
  return item;
}
