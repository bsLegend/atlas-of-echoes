import { baseNames, offhandBases } from '../data/gearBases';
import { ARMOR_BASES, armorDropPool } from '../data/armorBases';
import { bases as jewelNames, clusterSize, sizes, socketCount, themes } from '../data/jewels';
import { fmtStats } from '../data/passiveTree';
import { STAT_META } from '../data/statsMeta';
import { WEAPON_BASES, identifyBase, weaponDropPool, weapons } from '../data/weapons';
import { computeBaseStatSpec } from '../state/items';
import type { OffhandType } from '../types';

type Range = { stat:string; min:number; max:number };
// `item` is a blank base at the top item level, so its pool includes every tier.
export type GearBase = {
  id:string; name:string; type:string; item:Record<string, any>;
  minILvl:number; maxILvl?:number; stats:string[]; implicits:string[];
};

const TOP_LEVEL = 100;
const levels = Array.from({ length:TOP_LEVEL }, (_, i) => i+1);
const amount = ({ min, max }:Range) => min === max ? String(min) : min+'–'+max;

function blank(slot:string, name:string, extra:Record<string, any> = {}) {
  return { slot, name, rarity:'normal', ilvl:TOP_LEVEL, itemLevel:TOP_LEVEL, mods:[], implicits:[], ...extra };
}

function statLine(r:Range) {
  const meta = STAT_META[r.stat];
  return `+${amount(r)}${meta?.unit || ''} ${meta?.label || r.stat}`;
}

function weaponEntries(): GearBase[] {
  return WEAPON_BASES.map(b => {
    const item = blank('weapon', b.name, { weaponType:b.weaponType, baseId:b.id });
    identifyBase(item);
    // Early bases leave the drop pool once better ones unlock.
    const last = levels.findLast(l => weaponDropPool(b.weaponType, l).includes(b));
    return {
      id:b.id, name:b.name, type:weapons[b.weaponType][0], item, minILvl:b.minILvl,
      ...(last < TOP_LEVEL && { maxILvl:last }),
      stats:[
        `Physical Damage: ${b.physMin}–${b.physMax}`,
        `Crit Chance: ${b.baseCrit}% • Attacks/s: ${b.baseAps.toFixed(2)}`,
        ...(b.cannotRollCaster ? [`Requires Level ${b.minILvl}`, 'Cannot roll Caster Modifiers'] : [])
      ],
      implicits:(b.implicit || []).map(statLine)
    };
  });
}

function armorEntries(slot:string): GearBase[] {
  return ARMOR_BASES.filter(b => b.slot === slot).map(b => {
    const shield = slot === 'offhand';
    const item = blank(slot, b.name, { baseId:b.id, defenseBase:b.defenseBase, ...(shield && { offhandType:'shield' }) });
    identifyBase(item);
    const last = levels.findLast(l => armorDropPool(slot, b.defenseBase, l).includes(b));
    return {
      id:b.id, name:b.name, type:shield ? 'shield' : slot, item, minILvl:b.minILvl,
      ...(last < TOP_LEVEL && { maxILvl:last }),
      stats:[b.armor ? 'Armor: '+b.armor : b.evasion ? 'Evasion: '+b.evasion : 'Energy Shield: '+b.es, ...(b.baseBlock ? [`Chance to Block: ${b.baseBlock}%`] : [])],
      implicits:shield ? [statLine(offhandBases.shield.implicit)] : []
    };
  });
}

function plainEntry(slot:string, offhandType?:OffhandType): GearBase {
  const offhand = offhandBases[offhandType];
  const name = offhand?.name || baseNames[slot];
  const item = blank(slot, name, offhandType && { offhandType });
  identifyBase(item);
  const [normal, magic, rare] = ['normal','magic','rare'].map(r => computeBaseStatSpec(slot, r, 1, item));
  const unit = STAT_META[rare.stat]?.unit || '';
  return {
    id:offhandType || slot, name,
    type:offhandType || (slot.startsWith('ring') ? 'ring' : slot), item, minILvl:1,
    stats:amount(normal) === amount(rare) ? [statLine(rare)]
      : [statLine(rare)+' on Rare', `Magic ${amount(magic)}${unit} • Normal ${amount(normal)}${unit}`],
    implicits:offhand ? [statLine(offhand.implicit)] : []
  };
}

function jewelEntries(): GearBase[] {
  const plain = jewelNames.map(jewel => ({
    id:'jewel_'+jewel, name:jewel+' Jewel', type:'jewel', item:blank('jewel', jewel+' Jewel', { jewel }),
    minILvl:1, stats:[], implicits:[]
  }));
  const clusters = sizes.flatMap(jewel => Object.keys(themes).filter(k => themes[k].size === jewel).map(theme => {
    const name = `${jewel} Cluster Jewel (${themes[theme].label})`;
    const item = blank('jewel', name, { jewel, cluster:{ theme, count:0 } });
    const size = clusterSize(item as any);
    const least = 2**size;
    const sockets = socketCount(item as any);
    return {
      id:'cluster_'+theme, name, type:'cluster jewel', item, minILvl:1,
      stats:[
        `${least}–${least + 2**(size-1)} passives${sockets ? ` • ${sockets} jewel socket${sockets > 1 ? 's' : ''}` : ''}`,
        'Small passives: '+fmtStats(themes[theme].small)
      ],
      implicits:[]
    };
  }));
  return [...plain, ...clusters];
}

export const gearBases: GearBase[] = [
  ...weaponEntries(),
  ...armorEntries('offhand'),
  plainEntry('offhand', 'focus'),
  plainEntry('offhand', 'quiver'),
  ...['helm','chest','gloves','boots'].flatMap(armorEntries),
  ...['belt','amulet','ring1','ring2'].map(slot => plainEntry(slot)),
  ...jewelEntries()
];
