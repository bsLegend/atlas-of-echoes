import type { ArmorBaseDef, ArmorSlot, DefenseBase } from '../types';

const slots: Record<string,ArmorSlot> = { gloves:'gloves', boots:'boots', helm:'helm', body:'chest', shield:'offhand' };
const defenses = { str:'armor', dex:'evasion', int:'es' } as const;

// The ID names the slot and defense type. No base has attribute requirements.
function base(id:string, name:string, minILvl:number, defense:number, baseBlock?:number): ArmorBaseDef {
  const [slot,type] = id.split('_') as [string,DefenseBase];
  return { id, name, slot:slots[slot], defenseBase:type, minILvl, armor:0, evasion:0, es:0, [defenses[type]]:defense, ...(baseBlock && { baseBlock }),
    tags:slot === 'shield' ? ['shield','offhand'] : [] };
}

export const ARMOR_BASES: ArmorBaseDef[] = [
  base('gloves_str_1', 'Iron Gauntlets', 1, 8),
  base('gloves_str_2', 'Bronze Gauntlets', 23, 52),
  base('gloves_str_3', 'Ancient Gauntlets', 47, 124),
  base('gloves_str_4', 'Titan Gauntlets', 69, 242),
  base('gloves_str_5', 'Leviathan Gauntlets', 84, 316),
  base('gloves_dex_1', 'Rawhide Gloves', 1, 8),
  base('gloves_dex_2', 'Goathide Gloves', 20, 48),
  base('gloves_dex_3', 'Nubuck Gloves', 45, 118),
  base('gloves_dex_4', 'Slink Gloves', 70, 242),
  base('gloves_dex_5', 'Velour Gloves', 84, 316),
  base('gloves_int_1', 'Wool Gloves', 1, 4),
  base('gloves_int_2', 'Velvet Gloves', 21, 16),
  base('gloves_int_3', 'Embroidered Gloves', 41, 32),
  base('gloves_int_4', 'Sorcerer Gloves', 69, 56),
  base('gloves_int_5', 'Warlock Gloves', 84, 82),

  base('boots_str_1', 'Iron Greaves', 1, 9),
  base('boots_str_2', 'Reinforced Greaves', 23, 58),
  base('boots_str_3', 'Soldier Greaves', 46, 132),
  base('boots_str_4', 'Titan Greaves', 68, 246),
  base('boots_str_5', 'Leviathan Greaves', 84, 328),
  base('boots_dex_1', 'Rawhide Boots', 1, 9),
  base('boots_dex_2', 'Deerskin Boots', 22, 56),
  base('boots_dex_3', 'Eelskin Boots', 44, 128),
  base('boots_dex_4', 'Slink Boots', 69, 246),
  base('boots_dex_5', 'Velour Boots', 84, 328),
  base('boots_int_1', 'Wool Shoes', 1, 4),
  base('boots_int_2', 'Velvet Slippers', 22, 17),
  base('boots_int_3', 'Samite Slippers', 44, 34),
  base('boots_int_4', 'Sorcerer Boots', 67, 58),
  base('boots_int_5', 'Warlock Boots', 84, 84),

  base('helm_str_1', 'Iron Hat', 1, 14),
  base('helm_str_2', 'Barbute Helmet', 26, 88),
  base('helm_str_3', 'Gladiatorial Helmet', 48, 192),
  base('helm_str_4', 'Royal Burgonet', 65, 328),
  base('helm_str_5', 'Giantslayer Helmet', 84, 462),
  base('helm_dex_1', 'Leather Cap', 1, 14),
  base('helm_dex_2', 'Tricorne', 26, 88),
  base('helm_dex_3', 'Wolf Pelt', 48, 192),
  base('helm_dex_4', 'Lion Pelt', 70, 336),
  base('helm_dex_5', 'Majestic Pelt', 84, 462),
  base('helm_int_1', 'Vine Circlet', 1, 7),
  base('helm_int_2', 'Tribual Circlet', 26, 24),
  base('helm_int_3', 'Necromancer Circlet', 48, 48),
  base('helm_int_4', 'Hubris Circlet', 69, 84),
  base('helm_int_5', "Lich's Circlet", 84, 122),

  base('body_str_1', 'Plate Vest', 1, 24),
  base('body_str_2', 'Copper Plate', 25, 164),
  base('body_str_3', 'Golden Plate', 49, 384),
  base('body_str_4', 'Astral Plate', 62, 711),
  base('body_str_5', 'Royal Plate', 84, 1068),
  base('body_dex_1', 'Shabby Jerkin', 1, 24),
  base('body_dex_2', 'Wild Leather', 25, 164),
  base('body_dex_3', 'Coronal Leather', 49, 384),
  base('body_dex_4', "Assassin's Garb", 68, 737),
  base('body_dex_5', 'Syndicate Garb', 84, 1068),
  base('body_int_1', 'Simple Robe', 1, 14),
  base('body_int_2', "Scholar's Robe", 25, 48),
  base('body_int_3', 'Silken Vest', 49, 98),
  base('body_int_4', 'Vaal Regalia', 68, 168),
  base('body_int_5', 'Twilight Regalia', 84, 246),

  base('shield_str_1', 'Splintered Tower Shield', 1, 18, 20),
  base('shield_str_2', 'Bronze Tower Shield', 24, 112, 23),
  base('shield_str_3', 'Ebony Tower Shield', 47, 258, 25),
  base('shield_str_4', 'Colossal Tower Shield', 67, 476, 27),
  base('shield_str_5', 'Pinnacle Tower Shield', 84, 648, 29),
  base('shield_dex_1', 'Goathide Buckler', 1, 18, 19),
  base('shield_dex_2', 'Oak Buckler', 24, 112, 21),
  base('shield_dex_3', 'Painted Buckler', 46, 258, 23),
  base('shield_dex_4', 'Imperial Buckler', 66, 476, 25),
  base('shield_dex_5', 'Cold-Forged Buckler', 84, 648, 27),
  base('shield_int_1', 'Twig Spirit Shield', 1, 9, 18),
  base('shield_int_2', 'Brass Spirit Shield', 24, 32, 20),
  base('shield_int_3', 'Walnut Spirit Shield', 46, 68, 22),
  base('shield_int_4', 'Titanium Spirit Shield', 68, 114, 24),
  base('shield_int_5', 'Fossilised Spirit Shield', 84, 158, 26)
];

// Hybrid bases never drop on their own. Each defense is 55% of the fourth base of that type, and shields average their Chance to Block.
function hybrid(id:string, name:string): ArmorBaseDef {
  const [slot,...types] = id.split('_') as [string,DefenseBase,DefenseBase];
  const parts = types.map(type => ARMOR_BASES.find(b => b.id === [slot,type,4].join('_')));
  const half = (key:'armor'|'evasion'|'es') => Math.round(.55*(parts[0][key]+parts[1][key]));
  return { ...parts[0], id, name, defenseBase:undefined, minILvl:Math.max(...parts.map(b => b.minILvl)),
    armor:half('armor'), evasion:half('evasion'), es:half('es'),
    ...(slot === 'shield' && { baseBlock:Math.round((parts[0].baseBlock+parts[1].baseBlock)/2) }) };
}

const uniqueBases: ArmorBaseDef[] = [
  hybrid('gloves_str_dex', 'Dragonscale Gauntlets'), hybrid('gloves_str_int', 'Crusader Gloves'), hybrid('gloves_dex_int', 'Murder Mitts'),
  hybrid('boots_str_dex', 'Dragonscale Boots'), hybrid('boots_str_int', 'Crusader Boots'), hybrid('boots_dex_int', 'Murder Boots'),
  hybrid('helm_str_dex', 'Nightmare Bascinet'), hybrid('helm_str_int', 'Praetor Crown'), hybrid('helm_dex_int', 'Deicide Mask'),
  hybrid('body_str_dex', 'Triumphant Lamellar'), hybrid('body_str_int', 'Saintly Chainmail'), hybrid('body_dex_int', 'Carnal Armor'),
  hybrid('shield_str_dex', 'Elegant Round Shield'), hybrid('shield_str_int', 'Archon Kite Shield'), hybrid('shield_dex_int', 'Supreme Spiked Shield'),
  { ...base('helm_int_river', 'Solid River Circlet', 84, 146), defenseBase:'int' }
];

export const armorById = new Map([...ARMOR_BASES, ...uniqueBases].map(b => [b.id, b]));

/** Helmets, body armor, gloves, boots and shields. Focuses and quivers keep their own bases. */
export function hasArmorBase(it): boolean {
  return ['helm','chest','gloves','boots'].includes(it.slot) || (it.slot === 'offhand' && it.offhandType === 'shield');
}

// Like weapons, low bases leave the drop pool once better ones unlock.
export function armorDropPool(slot:string, defenseBase:DefenseBase, ilvl:number): ArmorBaseDef[] {
  return ARMOR_BASES.filter(b => b.slot === slot && b.defenseBase === defenseBase && b.minILvl <= Math.max(1, ilvl)).slice(-2);
}
