import type { Item, ItemTag, OffhandType, WeaponType, SkillDef } from '../types';

export const weapons: Record<WeaponType, [string, ItemTag[], string, number, number]> = {
  sword_1h:['Sword',['melee','sword'],'attackCrit',1,3],
  axe_1h:['Axe',['melee','axe'],'bleedChance',5,12],
  mace_1h:['Mace',['melee','mace'],'stunChance',5,12],
  sword_2h:['Greatsword',['melee','sword'],'slamDamage',15,24],
  axe_2h:['Greataxe',['melee','axe'],'slamDamage',18,28],
  mace_2h:['Maul',['melee','mace'],'slamDamage',20,30],
  bow:['Bow',['bow','ranged'],'projectileDamage',10,20],
  dagger:['Dagger',['melee','dagger'],'attackCrit',3,6],
  claw:['Claw',['melee','claw'],'lifeOnHit',4,10],
  wand_1h:['Wand',['wand','caster'],'spellDamage',12,24],
  staff_2h:['Staff',['staff','caster'],'spellDamage',25,45],
  sceptre_1h:['Sceptre',['sceptre','caster'],'resEff',5,10]
};
export const starters: Record<string, WeaponType> = {
  berserker:'sword_1h', ranger:'bow', assassin:'dagger', elementalist:'wand_1h', druid:'staff_2h', witch:'sceptre_1h'
};
export const uniqueWeapons: Record<string, WeaponType> = {
  mjolner:'mace_1h', quill_rain:'bow', windripper:'bow', starforge:'sword_2h', void_bat:'wand_1h',
  obliteration:'wand_1h', doomfletch:'bow', ngamahu:'axe_2h', poets_pen:'wand_1h', voidforge:'sword_2h',
  atziri_disf:'axe_2h', arakaali_fang:'dagger', pledge_hands:'staff_2h', deaths_opus:'bow',
  cold_iron:'dagger', wasp_nest:'claw', sire_shards:'staff_2h'
};
export const uniqueOffhands: Record<string, OffhandType> = {
  voidfletcher: 'quiver',
  rigwalds_quills: 'quiver',
  signal_fire: 'quiver',
  soul_strike: 'quiver',
  drillneck: 'quiver'
};

export function identifyBase(it) {
  it.tags = [];
  it.hiddenTags = [];
  if (it.slot === 'weapon') {
    it.weaponType ||= 'sword_1h';
    const two = it.weaponType.endsWith('_2h') || it.weaponType === 'bow';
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
  if (hasItemTag(off,'shield')) return true;
  if (!hasItemTag(off,'one_hand_weapon')) return false;
  const pair = [main.weaponType, off.weaponType];
  if (cls === 'berserker') return true;
  if (cls === 'druid') return pair.every(w => w === 'claw');
  if (cls === 'assassin' || cls === 'ranger') return pair.every(w => w === 'dagger' || w === 'claw');
  return pair.every(w => w === 'wand_1h');
}

export function weaponError(sk: SkillDef, equipped, supports:string[] = []) {
  const ballista = supports.includes('ballista_totem') && sk?.tags.includes('Attack') && sk.tags.includes('Projectile') && !sk.tags.includes('Melee');
  const required = ballista ? ['bow','wand_1h'] : sk?.requiredWeaponTypes;
  if (!required) return '';
  const main = equipped?.weapon;
  if (main && !main.bricked && required.includes(main.weaponType)) return '';
  if (sk.kind === 'spell' && equipped?.offhand?.offhandType === 'focus' &&
      !equipped.offhand.bricked && main?.handedness === '1h') return '';
  if (ballista) return 'Requires Bow or Wand';
  return required.includes('bow') ? 'Requires Bow' : 'Incompatible Weapon';
}
