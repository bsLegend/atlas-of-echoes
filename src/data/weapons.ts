import type { WeaponBaseDef, Item, ItemTag, OffhandType, WeaponType, SkillDef } from '../types';

export const weapons: Record<WeaponType, [string, ItemTag[]]> = {
  sword_1h:['Sword',['melee','sword']],
  axe_1h:['Axe',['melee','axe']],
  mace_1h:['Mace',['melee','mace']],
  sword_2h:['Greatsword',['melee','sword']],
  axe_2h:['Greataxe',['melee','axe']],
  mace_2h:['Maul',['melee','mace']],
  bow:['Bow',['bow','ranged']],
  dagger:['Dagger',['melee','dagger']],
  claw:['Claw',['melee','claw']],
  wand_1h:['Wand',['wand','caster']],
  staff_2h:['Staff',['staff','caster']],
  sceptre_1h:['Sceptre',['sceptre','caster']]
};
function base(weaponType: WeaponType, minILvl: number, name: string, physMin: number,
              physMax: number, baseCrit: number, baseAps: number, mods: Record<string, number> = {}): WeaponBaseDef {
  const id = name.normalize('NFD').toLowerCase().replace(/[^a-z0-9 ]/g, '').replaceAll(' ', '_');
  const implicit = Object.entries(mods).map(([stat, value]) => ({ stat, min:value, max:value }));
  return { id, name, weaponType, minILvl, physMin, physMax, baseCrit, baseAps, implicit:implicit.length ? implicit : null };
}

function attackWand(id:string, name:string, level:number, reqInt:number, min:number, max:number): WeaponBaseDef {
  const tags:ItemTag[] = ['wand','ranged','one_hand_weapon','onehand','weapon'];
  if (id==='WandK3') tags.unshift('top_tier_base_item_type');
  return {...base('wand_1h',level,name,min,max,8.5,1.6),id,slot:'weapon',reqInt,tags,cannotRollCaster:true};
}

// Each family is ordered by its minimum item level.
export const WEAPON_BASES: WeaponBaseDef[] = [
  base('claw', 1, "Nailed Fist", 4, 11, 7.3, 1.60, { lifeOnHit: 3 }),
  base('claw', 10, "Sharktooth Claw", 7, 19, 7.5, 1.50, { lifeOnHit: 6 }),
  base('claw', 20, "Awl", 11, 28, 7.3, 1.55, { lifeOnHit: 10 }),
  base('claw', 30, "Cat's Paw", 14, 38, 7.5, 1.60, { lifeOnHit: 14 }),
  base('claw', 40, "Blinder", 18, 46, 7.3, 1.55, { lifeOnHit: 18 }),
  base('claw', 50, "Noble Claw", 21, 56, 7.2, 1.60, { lifeOnHit: 24 }),
  base('claw', 60, "Gouger", 26, 62, 7, 1.50, { lifeOnHit: 28 }),
  base('claw', 68, "Imperial Claw", 25, 65, 7, 1.60, { lifeOnHit: 40 }),
  base('claw', 74, "Terror Claw", 28, 76, 7.3, 1.45, { physLeech: 2 }),
  base('claw', 78, "Gemini Claw", 23, 66, 7.8, 1.55, { lifeOnHit: 30, manaLeech: 2 }),
  base('bow', 1, "Crude Bow", 5, 13, 5, 1.40),
  base('bow', 10, "Short Bow", 8, 22, 5, 1.50),
  base('bow', 20, "Long Bow", 13, 39, 6, 1.30),
  base('bow', 30, "Recurve Bow", 18, 52, 6.5, 1.25, { critMulti: 18 }),
  base('bow', 40, "Royal Bow", 21, 68, 5, 1.45, { elementalAttack: 18 }),
  base('bow', 50, "Compound Bow", 34, 78, 6, 1.30),
  base('bow', 60, "Citadel Bow", 36, 118, 6, 1.25),
  base('bow', 68, "Thicket Bow", 32, 96, 5, 1.55),
  base('bow', 74, "Spine Bow", 38, 116, 6.5, 1.40),
  base('bow', 78, "Harbinger Bow", 52, 138, 5.5, 1.20, { attackCrit: 35 }),
  base('dagger', 1, "Glass Shank", 6, 10, 8, 1.50, { attackCrit: 15 }),
  base('dagger', 10, "Skinning Knife", 8, 22, 8, 1.45, { attackCrit: 20 }),
  base('dagger', 20, "Stiletto", 10, 32, 7.8, 1.50, { attackCrit: 25 }),
  base('dagger', 30, "Flaying Knife", 14, 42, 8, 1.40, { attackCrit: 25 }),
  base('dagger', 40, "Poignard", 16, 54, 8.2, 1.45, { attackCrit: 30 }),
  base('dagger', 50, "Boot Blade", 18, 64, 8, 1.45, { attackCrit: 30 }),
  base('dagger', 60, "Royal Skean", 20, 70, 8.2, 1.45, { attackCrit: 35 }),
  base('dagger', 68, "Ambusher", 19, 74, 8.3, 1.55, { attackCrit: 30 }),
  base('dagger', 74, "Platinum Kris", 24, 86, 8.7, 1.30, { crit: 45 }),
  base('dagger', 78, "Sai", 22, 88, 8.5, 1.35, { block: 8 }),
  base('wand_1h', 1, "Driftwood Wand", 5, 9, 8.3, 1.45, { spellDamage: 10 }),
  base('wand_1h', 10, "Goat's Horn", 8, 15, 8, 1.40, { spellDamage: 14 }),
  attackWand('WandK1','Somatic Wand',12,47,9,18),
  base('wand_1h', 20, "Carved Wand", 11, 21, 8, 1.55, { spellDamage: 18 }),
  base('wand_1h', 30, "Quartz Wand", 15, 29, 8, 1.45, { spellDamage: 22 }),
  base('wand_1h', 40, "Spiraled Wand", 17, 42, 8, 1.45, { spellDamage: 25 }),
  attackWand('WandK2','Blasting Wand',40,131,21,39),
  base('wand_1h', 50, "Engraved Wand", 22, 41, 8.2, 1.55, { spellDamage: 28 }),
  attackWand('WandK3','Kinetic Wand',59,188,29,54),
  base('wand_1h', 60, "Opal Wand", 26, 49, 8.3, 1.45, { spellDamage: 32 }),
  base('wand_1h', 68, "Imbued Wand", 28, 52, 8, 1.60, { spellDamage: 30 }),
  base('wand_1h', 74, "Prophecy Wand", 26, 48, 8.7, 1.50, { spellDamage: 38 }),
  base('wand_1h', 78, "Profane Wand", 30, 56, 8, 1.45, { castSpeed: 14 }),
  base('sword_1h', 1, "Rusted Sword", 4, 10, 5, 1.45, { accuracy: 30 }),
  base('sword_1h', 10, "Copper Sword", 8, 18, 5, 1.45, { accuracy: 60 }),
  base('sword_1h', 20, "Sabre", 12, 28, 5, 1.50, { accuracy: 110 }),
  base('sword_1h', 30, "Broad Sword", 18, 36, 5, 1.45, { accuracy: 160 }),
  base('sword_1h', 40, "War Sword", 24, 46, 5, 1.40, { accuracy: 220 }),
  base('sword_1h', 50, "Elegant Foil", 24, 48, 5.5, 1.60, { critMulti: 20 }),
  base('sword_1h', 60, "Corsair Sword", 31, 64, 5, 1.55, { accuracy: 320 }),
  base('sword_1h', 68, "Jewelled Foil", 32, 60, 5.5, 1.60, { critMulti: 25 }),
  base('sword_1h', 74, "Eternal Sword", 41, 68, 5, 1.50, { accuracy: 450 }),
  base('sword_1h', 78, "Vaal Blade", 46, 86, 5.5, 1.30),
  base('axe_1h', 1, "Rusted Hatchet", 6, 11, 5, 1.50),
  base('axe_1h', 10, "Jade Hatchet", 10, 18, 5, 1.45),
  base('axe_1h', 20, "Boarding Axe", 15, 29, 5, 1.50),
  base('axe_1h', 30, "Cleaver", 22, 42, 5, 1.30),
  base('axe_1h', 40, "Tomahawk", 25, 48, 5, 1.50),
  base('axe_1h', 50, "Arming Axe", 28, 66, 5, 1.40),
  base('axe_1h', 60, "Karui Axe", 42, 68, 5, 1.30),
  base('axe_1h', 68, "Siege Axe", 38, 70, 5, 1.50),
  base('axe_1h', 74, "Royal Axe", 52, 96, 5, 1.20),
  base('axe_1h', 78, "Runic Hatchet", 44, 79, 5, 1.35, { physDmgPct: 12 }),
  base('mace_1h', 1, "Driftwood Club", 6, 8, 5, 1.45, { stunChance: 5 }),
  base('mace_1h', 10, "Tribal Club", 11, 16, 5, 1.40, { stunChance: 6 }),
  base('mace_1h', 20, "Spiked Club", 17, 25, 5, 1.40, { stunChance: 8 }),
  base('mace_1h', 30, "War Hammer", 23, 38, 5, 1.35, { stunChance: 10 }),
  base('mace_1h', 40, "Bladed Mace", 28, 49, 5, 1.35, { stunChance: 12 }),
  base('mace_1h', 50, "Flanged Mace", 34, 62, 5, 1.30, { stunChance: 12 }),
  base('mace_1h', 60, "Legion Hammer", 40, 74, 5, 1.25, { stunChance: 14 }),
  base('mace_1h', 68, "Nightmare Mace", 38, 80, 5, 1.40, { stunChance: 15 }),
  base('mace_1h', 74, "Auric Mace", 48, 88, 5, 1.20, { slamDamage: 18 }),
  base('mace_1h', 78, "Behemoth Mace", 42, 78, 5.5, 1.35, { aoe: 12 }),
  base('sceptre_1h', 1, "Driftwood Sceptre", 8, 11, 7, 1.20, { dmgPct: 10 }),
  base('sceptre_1h', 10, "Darkwood Sceptre", 13, 20, 7, 1.20, { dmgPct: 14 }),
  base('sceptre_1h', 20, "Bronze Sceptre", 18, 34, 7, 1.20, { dmgPct: 18 }),
  base('sceptre_1h', 30, "Quartz Sceptre", 24, 42, 7.2, 1.25, { dmgPct: 22 }),
  base('sceptre_1h', 40, "Ochre Sceptre", 30, 52, 7.3, 1.25, { dmgPct: 26 }),
  base('sceptre_1h', 50, "Crystal Sceptre", 35, 62, 7.5, 1.25, { dmgPct: 30 }),
  base('sceptre_1h', 60, "Vaal Sceptre", 37, 70, 7, 1.40, { dmgPct: 32 }),
  base('sceptre_1h', 68, "Karui Sceptre", 37, 55, 7, 1.50, { resEff: 8 }),
  base('sceptre_1h', 74, "Opal Sceptre", 49, 73, 8, 1.25, { spellDamage: 36 }),
  base('sceptre_1h', 78, "Void Sceptre", 50, 76, 7.3, 1.25, { extraElemental: 10 }),
  base('sword_2h', 1, "Corroded Blade", 8, 16, 5, 1.45, { accuracy: 40 }),
  base('sword_2h', 10, "Longsword", 14, 30, 5, 1.40, { accuracy: 80 }),
  base('sword_2h', 20, "Bastard Sword", 22, 46, 5, 1.40, { accuracy: 140 }),
  base('sword_2h', 30, "Two-Hand Sword", 31, 65, 5, 1.35, { accuracy: 200 }),
  base('sword_2h', 40, "Highland Blade", 42, 78, 5, 1.40, { accuracy: 280 }),
  base('sword_2h', 50, "Ezomyte Blade", 50, 98, 5, 1.35, { accuracy: 350 }),
  base('sword_2h', 60, "Reaver Sword", 62, 104, 5, 1.45, { accuracy: 400 }),
  base('sword_2h', 68, "Lion Sword", 69, 115, 5, 1.45, { allAttributes: 35 }),
  base('sword_2h', 74, "Vaal Greatsword", 74, 154, 5, 1.25, { accuracy: 470 }),
  base('sword_2h', 78, "Exquisite Blade", 67, 112, 6, 1.35, { critMulti: 45 }),
  base('axe_2h', 1, "Stone Axe", 12, 20, 5, 1.30),
  base('axe_2h', 10, "Jade Chopper", 19, 32, 5, 1.25),
  base('axe_2h', 20, "Woodsplitter", 26, 52, 5, 1.30),
  base('axe_2h', 30, "Poleaxe", 36, 68, 5, 1.30),
  base('axe_2h', 40, "Double Axe", 48, 82, 5, 1.25),
  base('axe_2h', 50, "Headsman Axe", 58, 108, 5, 1.25),
  base('axe_2h', 60, "Ezomyte Axe", 72, 118, 5, 1.35),
  base('axe_2h', 68, "Despot Axe", 78, 128, 5, 1.40),
  base('axe_2h', 74, "Vaal Axe", 102, 170, 5, 1.15, { bleedChance: 15 }),
  base('axe_2h', 78, "Fleshripper", 86, 144, 6.5, 1.20, { attackCrit: 30 }),
  base('mace_2h', 1, "Driftwood Maul", 10, 16, 5, 1.30, { stunChance: 10 }),
  base('mace_2h', 10, "Tribal Maul", 18, 28, 5, 1.25, { stunChance: 12 }),
  base('mace_2h', 20, "Mallet", 24, 48, 5, 1.30, { stunChance: 14 }),
  base('mace_2h', 30, "Jagged Maul", 36, 66, 5, 1.25, { stunChance: 16 }),
  base('mace_2h', 40, "Brass Maul", 48, 82, 5, 1.20, { stunChance: 18 }),
  base('mace_2h', 50, "Plated Maul", 64, 104, 5, 1.20, { stunChance: 20 }),
  base('mace_2h', 60, "Piledriver", 77, 115, 5, 1.30, { stunChance: 20 }),
  base('mace_2h', 68, "Coronal Maul", 91, 136, 5, 1.20, { aoe: 20 }),
  base('mace_2h', 74, "Imperial Maul", 114, 172, 5, 1.05, { slamDamage: 28 }),
  base('mace_2h', 78, "Terror Maul", 98, 136, 6, 1.15, { stunChance: 25 }),
  base('staff_2h', 1, "Gnarled Branch", 9, 19, 7.5, 1.30, { block: 14 }),
  base('staff_2h', 10, "Primitive Staff", 14, 34, 7.5, 1.30, { block: 16 }),
  base('staff_2h', 20, "Long Staff", 22, 48, 7.6, 1.30, { block: 18 }),
  base('staff_2h', 30, "Royal Staff", 32, 66, 7.7, 1.25, { block: 18 }),
  base('staff_2h', 40, "Foul Staff", 44, 82, 7.8, 1.25, { block: 20 }),
  base('staff_2h', 50, "Moon Staff", 56, 102, 7.8, 1.25, { block: 22 }),
  base('staff_2h', 60, "Maelström Staff", 66, 118, 8, 1.25, { block: 22 }),
  base('staff_2h', 68, "Imperial Staff", 62, 126, 8.5, 1.25, { block: 25 }),
  base('staff_2h', 74, "Eclipse Staff", 68, 128, 7.5, 1.25, { spellDamage: 45 }),
  base('staff_2h', 78, "Judgement Staff", 76, 144, 8, 1.30, { block: 18, castSpeed: 15 }),
];

// Fixed unique bases share family balance without changing ordinary drop pools.
const uniqueBases = [
  base('axe_2h', 68, 'Void Axe', 78, 128, 5, 1.40),
  base('mace_2h', 68, 'Meatgrinder', 91, 136, 5, 1.20),
  base('sword_2h', 68, 'Infernal Sword', 69, 115, 5, 1.45),
  base('sword_1h', 68, 'Charan Sword', 32, 60, 5.5, 1.60),
  base('sword_2h', 60, 'Tiger Sword', 62, 104, 5, 1.45),
  base('bow', 60, 'Maraketh Bow', 36, 118, 6, 1.25),
  base('bow', 68, 'Imperial Bow', 32, 96, 5, 1.55),
  base('bow', 74, 'Assassin Bow', 38, 116, 6.5, 1.40),
  base('wand_1h', 30, 'Sage Wand', 15, 29, 8, 1.45, { spellDamage: 22 }),
  base('wand_1h', 60, 'Tornado Wand', 26, 49, 8.3, 1.45, { spellDamage: 32 }),
  base('dagger', 68, 'Slaughter Knife', 19, 74, 8.3, 1.55, { attackCrit: 30 }),
  base('dagger', 60, 'Imperial Skean', 20, 70, 8.2, 1.45, { attackCrit: 35 }),
  base('dagger', 74, 'Demon Dagger', 24, 86, 8.7, 1.30, { crit: 45 }),
  base('axe_1h', 68, 'Vaal Hatchet', 38, 70, 5, 1.50),
  base('staff_2h', 68, 'Serpentine Staff', 62, 126, 8.5, 1.25, { block: 25 }),
  // An Imperial Staff that blocks spells instead of attacks.
  { ...base('staff_2h', 68, 'Imperial Staff', 62, 126, 8.5, 1.25, { spellBlock: 25 }), id:'jiquani_staff' }
];
export const weaponById = new Map([...WEAPON_BASES, ...uniqueBases].map(b => [b.id, b]));

export function weaponDropPool(type: WeaponType, ilvl: number): WeaponBaseDef[] {
  const unlocked = WEAPON_BASES.filter(b => b.weaponType === type && b.minILvl <= Math.max(1, ilvl));
  const pool = unlocked.filter(b=>!b.cannotRollCaster).slice(ilvl >= 78 ? -3 : -2);
  // Keep the highest unlocked attack base available alongside late caster bases.
  const attack = unlocked.findLast(b=>b.cannotRollCaster);
  if (attack) pool.push(attack);
  return pool;
}

export function pickWeaponBase(type: WeaponType, ilvl: number, roll = Math.random()): WeaponBaseDef {
  const pool = weaponDropPool(type, ilvl);
  return pool[Math.floor(roll * pool.length)];
}

export const starters: Record<string, WeaponType> = {
  berserker:'sword_1h', ranger:'bow', shadow:'dagger', duelist:'sword_1h', templar:'staff_2h', witch:'sceptre_1h'
};
export const uniqueOffhands: Record<string, OffhandType> = {
  voidfletcher: 'quiver',
  rigwalds_quills: 'quiver',
  signal_fire: 'quiver',
  soul_strike: 'quiver',
  drillneck: 'quiver',
  skirmish: 'quiver',
  hyrri_bite: 'quiver',
  maloney_mech: 'quiver',
  rearguard: 'quiver',
  asphyxia_wrath: 'quiver',
  blackgleam: 'quiver',
  cragfall: 'quiver',
  saemus_gift: 'quiver',
  scorned_quiver: 'quiver',
  widowhail_q: 'quiver'
};

export function isTwoHanded(weaponType: string) {
  return weaponType.endsWith('_2h') || weaponType === 'bow';
}

export function identifyBase(it) {
  it.tags = [];
  it.hiddenTags = [];
  if (it.slot === 'weapon') {
    it.weaponType ||= 'sword_1h';
    const base = weaponById.get(it.baseId);
    if (base?.cannotRollCaster) {
      it.cannotRollCaster = true;
      it.handedness = '1h';
      it.tags = [...base.tags];
      return;
    }
    delete it.cannotRollCaster;
    const two = isTwoHanded(it.weaponType);
    it.handedness = two ? '2h' : '1h';
    it.tags = [two ? 'two_hand_weapon' : 'one_hand_weapon', ...weapons[it.weaponType][1]];
  } else if (it.slot === 'offhand') {
    it.offhandType ||= 'shield';
    it.handedness = 'offhand';
    if (it.offhandType !== 'quiver') it.tags = [it.offhandType,'offhand'];
    if (it.offhandType === 'focus') it.hiddenTags = ['shield'];
  }
}

export function hasItemTag(item: Item, tag: ItemTag): boolean {
  return !!(item?.tags?.includes(tag) || item?.hiddenTags?.includes(tag));
}

export function fitsOffhand(cls, main, off) {
  if (!off) return true;
  if (main?.weaponType === 'bow') return off.offhandType === 'quiver';
  if (!hasItemTag(main,'one_hand_weapon')) return false;
  // The extra totem should also serve totem builds without a bow.
  if (off.fx === 'skirmish') return true;
  if (hasItemTag(off,'shield')) return true;
  if (!hasItemTag(off,'one_hand_weapon')) return false;
  const pair = [main.weaponType, off.weaponType];
  if (pair.every(w => w === 'wand_1h')) return true;
  if (pair.some(w => w === 'wand_1h')) return false;
  if (cls === 'berserker' || cls === 'duelist') return true;
  if (cls === 'templar') return pair.every(w => w === 'claw');
  if (cls === 'shadow' || cls === 'ranger') return pair.every(w => w === 'dagger' || w === 'claw');
  return false;
}

export function weaponError(sk: SkillDef, equipped, supports:string[] = []) {
  const ballista = !sk?.arcaneMightPct && supports.includes('ballista_totem') && sk?.tags.includes('Attack') && sk.tags.includes('Projectile') && !sk.tags.includes('Melee');
  const required = ballista ? ['bow','wand_1h'] : sk?.requiredWeaponTypes;
  if (!required) return '';
  const main = equipped?.weapon;
  if (main && !main.bricked && required.includes(main.weaponType)) return '';
  if (sk.kind === 'spell' && equipped?.offhand?.offhandType === 'focus' &&
      !equipped.offhand.bricked && main?.handedness === '1h') return '';
  if (sk.arcaneMightPct) return 'Requires Wand';
  if (ballista) return 'Requires Bow or Wand';
  return required.includes('bow') ? 'Requires Bow' : 'Incompatible Weapon';
}
