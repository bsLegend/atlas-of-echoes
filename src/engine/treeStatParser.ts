// Match complete clauses. In particular, never turn a conditional increase into a global one.
const increased: Record<string,string> = {
  'maximum life':'hpPct','maximum mana':'mpPct','maximum energy shield':'esPct',
  armour:'armorPct','evasion rating':'evaPct','energy shield recharge rate':'esRecharge',
  'life regeneration rate':'regenRate','mana regeneration rate':'manaRegenRate',
  'effect of lightning ailments':'shockEffectMod','duration of cold ailments':'freezeDuration',
  'duration of elemental ailments on enemies':'ailmentDuration',
  'movement speed':'moveSpeed','attack speed':'attackSpeed','cast speed':'castSpeed',
  'critical strike chance':'globalCritPct','global critical strike chance':'globalCritPct',
  'critical strike chance for spells':'spellCritPct','spell critical strike chance':'spellCritPct',
  'critical strike chance with attacks':'attackCritPct','accuracy rating':'accuracyPct',
  'global accuracy rating':'accuracyPct',damage:'dmgPct','physical damage':'physDmgPct',
  'elemental damage':'elemDmgPct','fire damage':'fireDmgPct','cold damage':'coldDmgPct',
  'lightning damage':'lightDmgPct','chaos damage':'chaosDmgPct','spell damage':'spellDamage',
  'attack physical damage':'attackPhys','attack damage':'attackDamage',
  'totem placement speed':'totemPlacementSpeedPct','impale effect':'impaleEffect',
  'effect of shrine buffs on you':'shrineEffectPct','life recovery from flasks':'lifeFlask',
  'elemental damage with attack skills':'attackElemental','cold damage with attack skills':'attackCold',
  'lightning damage with attack skills':'attackLight','fire damage with attack skills':'attackFire',
  'melee critical strike chance':'meleeCritPct','damage over time with bow skills':'bowDot',
  'total recovery per second from life leech':'leechRecovery',
  'duration of curses':'curseDurationPct','curse duration':'curseDurationPct',
  'endurance charge duration':'endDuration','frenzy charge duration':'frenzyDuration','power charge duration':'powerDuration',
  'mana cost efficiency':'costEfficiency','cost efficiency of attacks':'attackEfficiency',
  'defences from equipped shield':'shieldDefences','armour from equipped boots and gloves':'extremityArmour',
  'energy shield from equipped helmet':'helmShield','evasion rating from equipped body armour':'chestEvasion',
  'critical strike chance with totem skills':'totemCrit','critical strike multiplier with totem skills':'totemMulti','projectile damage':'projectileDamage','projectile speed':'projectileSpeed',
  'area of effect':'aoe','area damage':'areaDamage','melee damage':'meleeDamage',
  'melee physical damage':'meleePhys','physical damage with attacks':'attackPhys',
  'damage over time':'dotDamage','damage with ailments':'ailmentDamage','damage with bleeding':'bleedDamage',
  'skill effect duration':'skillDurationPct','damage with bows':'bowDamage',
  'effect of non-curse auras from your skills':'auraEffect','effect of your curses':'curseEffectPct',
  'effect of your marks':'markEffectPct','reservation efficiency of skills':'resEff',
  'mana reservation efficiency of skills':'resEff','cooldown recovery rate':'cdr',
  'flask effect duration':'flaskDuration','flask charges gained':'flaskGain',
  'effect of non-damaging ailments':'nonDamagingAilmentEffect','effect of shock':'shockEffectMod',
  'effect of chill':'chillEffectMod','duration of ailments on enemies':'ailmentDuration',
  'poison duration':'poisonDuration','ignite duration':'igniteDuration','bleeding duration':'bleedDuration',
  'totem damage':'totemDmgPct','totem life':'totemLifePct','totem duration':'totemDurationPct',
  'brand damage':'brandDmgPct','brand attachment range':'brandAttachmentRangePct',
  'brand activation frequency':'brandActivationFreqPct','charge duration':'chargeDurPct',
  strength:'strPct',intelligence:'intPct',dexterity:'dexPct',
  'attack and cast speed':'attackSpeed castSpeed','armour and evasion rating':'armorPct evaPct',
  'armour and energy shield':'armorPct esPct','evasion rating and energy shield':'evaPct esPct',
  'maximum life and maximum mana':'hpPct mpPct'
};
const flat: Record<string,string> = {
  strength:'str',dexterity:'dex',intelligence:'int','all attributes':'allAttributes',
  'maximum life':'hp','maximum mana':'mp','maximum energy shield':'es','accuracy rating':'accuracy',
  armour:'armor','evasion rating':'eva','all elemental resistances':'elemRes',
  'maximum rage':'rageCap','maximum fortification':'fortifyCap',
  'maximum fire resistance':'fireCap','maximum cold resistance':'coldCap','maximum lightning resistance':'lightCap',
  'maximum chaos resistance':'chaosCap','maximum effect of shock':'shockCap','cold damage over time multiplier':'coldDotMulti',
  'critical strike multiplier for spell damage':'spellMulti','critical strike multiplier with totem skills':'totemMulti',
  'all maximum elemental resistances':'maxRes','fire resistance':'fireRes','cold resistance':'coldRes',
  'lightning resistance':'lightRes','chaos resistance':'chaosRes',
  'critical strike multiplier':'critMulti','global critical strike multiplier':'critMulti',
  'damage over time multiplier for poison':'poisonMulti','damage over time multiplier for bleeding':'bleedMulti',
  'maximum endurance charges':'maxEnd','maximum power charges':'maxPower','maximum frenzy charges':'maxFrenzy',
  'maximum number of summoned totems':'maxTotems','damage over time multiplier':'dotMultiplier',
  'fire damage over time multiplier':'fireDotMulti','physical damage over time multiplier':'physDotMulti',
  'chaos damage over time multiplier':'chaosDotMulti'
};
const chance = {
  'impale enemies on hit with attacks':'impaleChance','suppress spell damage':'suppress','block attack damage':'block','block spell damage':'spellBlock',
  'ignite':'igniteChance','shock':'shockChance','freeze':'freezeChance','poison on hit':'poisonChance',
  'cause bleeding on hit':'bleedChance','gain an endurance charge when you are hit':'endOnHit',
  'gain a frenzy charge on kill':'frenzyOnKill','gain a power charge on kill':'powerOnKill',
  'gain a power charge on critical strike':'powerOnCrit'
};
// Keep equipment requirements on the modifier until the build is evaluated.
const conditions:Record<string,string> = {
  'two handed melee weapons':'twoHand','one handed melee weapons':'oneHand','dual wielding':'dual',
  'holding a shield':'shield','dual wielding or holding a shield':'dualOrShield',
  'wielding a staff':'staff', staves:'staff', 'maces or sceptres':'blunt',
  axes:'axe',swords:'sword',bows:'bow',claws:'claw',daggers:'dagger',wands:'wand'
};
const mechanics: Record<string,string> = {
  'you count as on low life while at 55% of maximum life or below':'life_low55',
  'you count as on full life while at 90% of maximum life or above':'life_full90',
  '15% increased maximum life if there are no life modifiers on equipped body armour':'life_unmodified',
  '10% more maximum life if you have at least 6 life masteries allocated':'life_six',
  'regenerate 1 life per second for each 1% uncapped fire resistance':'fire_res_regen',
  'burning enemies you kill have a 3% chance to explode, dealing a tenth of their maximum life as fire damage':'fire_explode',
  '3% chance to recover all life when you kill an enemy':'life_kill',
  '10% chance to recover 10% of mana when you use a skill':'mana_cast',
  'recover 3% of life on killing a poisoned enemy':'poison_kill',
  'poisons you inflict on non-poisoned enemies deal 300% increased damage':'first_poison',
  'enemies poisoned by you cannot deal critical strikes':'poison_safety',
  'recover 1% of life per withered debuff on each enemy you kill':'wither_kill',
  '10% less damage taken from damage over time':'dot_guard',
  '10% less physical damage taken while on full energy shield':'es_full_dr',
  'you cannot be maimed you cannot be hindered':'prot_immune_slow',
  'corrupted blood cannot be inflicted on you':'blood_immune',
  'prevent +50% of reflected damage':'reflect',
  'prevent +60% of reflected elemental damage':'reflect_elemental',
  'chance to suppress spell damage is lucky':'lucky_suppress',
  'prevent +3% of suppressed spell damage':'suppress_extra',
  '20% chance to defend with 200% of armour':'double_armour',
  '+1 armour per 2 strength':'armour_strength',
  '20% increased armour per second you\'ve been stationary, up to a maximum of 100%':'stationary_armour',
  '+1% to all maximum elemental resistances if equipped helmet, body armour, gloves, and boots all have armour':'armour_res',
  '+15% chance to suppress spell damage if equipped helmet, body armour, gloves, and boots all have evasion rating':'evasion_suppress',
  '30% increased evasion rating while you have energy shield':'shield_evasion',
  '8% increased damage for each of your aura or herald skills affecting you':'res_dmg_per_aura',
  '+1% to all maximum elemental resistances if you have reserved life and mana':'dual_reservation',
  '3% increased damage per endurance, frenzy or power charge':'chg_dmg_per_charge',
  'cannot be ignited while at maximum endurance charges':'charge_ignite',
  'cannot be chilled while at maximum frenzy charges':'charge_chill',
  '150% increased critical strike chance against enemies that are on full life':'crit_full_hp',
  '+25% to critical strike multiplier against unique enemies':'crit_vs_boss',
  'hits have 15% chance to treat enemy monster elemental resistance values as inverted':'elem_invert',
  'increases and reductions to maximum mana also apply to shock effect at 30% of their value':'mana_shock',
  'chills from your hits always reduce action speed by at least 10%':'chill_floor',
  'deal 10% more chaos damage to enemies which have energy shield':'chaos_shield',
  '1% increased projectile damage per 16 dexterity':'dex_projectile',
  '15% more projectile speed':'fast_projectile',
  '15% less projectile speed':'slow_projectile',
  'skills that summon a totem have 30% chance to summon two totems instead of one':'double_totem',
  '1% of physical attack damage dealt by your totems is leeched to you as life':'totem_leech',
  "5% of damage from hits is taken from your nearest totem's life before you":'totem_guard',
  'recover 10% of mana when a brand expires while attached':'brand_expiry'
};

const templates:[RegExp,string][] = [
  [/^gain (\d+) life per enemy hit with attacks$/,'lifeOnHit'],
  [/^gain (\d+) rage on melee hit$/,'rageMelee'],
  [/^attacks have (\d+)% chance to ignite$/,'attackIgnite'],
  [/^inherent loss of rage is (\d+)% slower$/,'slowerRage'],
  [/^curse skills have (\d+)% increased cast speed$/,'curseCast'],
  [/^projectile attack skills have (\d+)% increased critical strike chance$/,'projectileCrit'],
  [/^you take (\d+)% reduced extra damage from critical strikes$/,'critDefence'],
  [/^auras from your skills have (\d+)% increased effect on you$/,'auraEffect'],
  [/^([\d.]+)% of physical damage converted to chaos damage$/,'physToChaos'],
  [/^minions deal (\d+)% increased damage$/,'minionDamage'],
  [/^minions have (\d+)% increased cast speed$/,'minionCast'],
  [/^attacks have (\d+)% chance to cause bleeding$/,'bleedChance'],
  [/^attacks used by totems have (\d+)% increased attack speed$/,'totemAttackSpeedPct'],
  [/^spells cast by totems have (\d+)% increased cast speed$/,'totemCastSpeedPct'],
  [/^flasks applied to you have (\d+)% increased effect$/,'flaskEffect'],
  [/^([\d.]+)% of attack damage leeched as life$/,'attackLeech'],
  [/^([\d.]+)% of attack damage leeched as mana$/,'attackManaLeech'],
  [/^(\d+)% of damage taken recouped as life$/,'seqRecoupPct'],
  [/^hits have (\d+)% chance to ignore enemy physical damage reduction$/,'ignoreArmour'],
  [/^(\d+)% chance to freeze, shock and ignite$/,'freezeChance shockChance igniteChance'],
  [/^gain (\d+)% of physical damage as extra cold damage$/,'physExtraCold'],
  [/^gain (\d+)% of physical damage as extra fire damage$/,'physExtraFire'],
  [/^gain (\d+) rage on attack hit$/,'rageOnHit'],
  [/^damage with weapons penetrates (\d+)% cold resistance$/,'attackColdPen'],
  [/^\+(\d+) to level of all cold skill gems$/,'coldLevel']
];

export function equipmentConditions(main,off) {
  const weapon = main && !main.bricked ? main.weaponType?.split('_')[0] : '';
  const dual = !off?.bricked && !!weapon && main.handedness==='1h' && off?.handedness==='1h';
  const shield = !off?.bricked && (off?.offhandType==='shield' || off?.hiddenTags?.includes('shield'));
  return new Set([weapon, dual && 'dual',shield && 'shield',(dual||shield)&&'dualOrShield',
    (weapon==='mace'||weapon==='sceptre')&&'blunt',
    weapon && weapon!=='bow' && weapon!=='wand' && (main.handedness==='2h'?'twoHand':'oneHand')]);
}

export const unmatchedTreeStats = new Set<string>();
export function parseTreeStats(lines:string[]) {
  const result:Record<string,number|string> = {};
  function add(keys:string,value:number) {
    for (const key of keys.split(' ')) result[key]=Number(result[key]||0)+value;
  }
  for (const line of lines) {
    const s = line.toLowerCase().replace(/\s+/g,' ').trim();
    if (mechanics[s]) { result.masteryFlag=mechanics[s]; continue; }
    const faster=s.match(/^(bleeding|ignite|ignites|poisons|\[poison\|poisons\]) you inflict deals? damage (\d+)% \[damagefaster\|faster\]$/);
    if (faster) {
      add(faster[1]==='bleeding'?'fasterBleed':faster[1].startsWith('ignite')?'fasterIgnite':'fasterPoison',+faster[2]);
      continue;
    }
    const m = s.match(/^([+-]?\d+(?:\.\d+)?)%? (increased|reduced|to|chance to) (.+)$/);
    if (m) {
      const [,amount,op,label] = m;
      const table = op==='to' ? flat : op==='chance to' ? chance : increased;
      const keys = table[label] || label.split(' and ').map(part=>table[part] || '').join(' ');
      if (keys && keys.split(' ').every(Boolean)) {
        add(keys,Number(amount)*(op==='reduced'?-1:1));
        continue;
      }
    }
    const gated=s.match(/^\+?(\d+)% (increased|chance to|to) (.+?) (?:with|while) (.+)$/);
    if (gated && conditions[gated[4]]) {
      const [,value,op,stat,condition]=gated;
      const key=({increased, 'chance to':chance, to:flat})[op][stat];
      if (key) {
        const attackKey=({physDmgPct:'attackPhys',dmgPct:'attackDamage',globalCritPct:'attackCritPct'})[key]||key;
        add(conditions[condition]+':'+attackKey,+value);
        continue;
      }
    }
    const wielding=s.match(/^attack skills deal (\d+)% increased damage while (.+)$/);
    if (wielding && conditions[wielding[2]]) {
      add(conditions[wielding[2]]+':attackDamage',+wielding[1]);
      continue;
    }
    const attacks=s.match(/^(axe|sword|bow|wand|claw|dagger|staff|mace or sceptre) attacks deal (\d+)% increased damage with (hits and ailments|ailments)$/);
    if (attacks) {
      const key = attacks[1]==='mace or sceptre'?'blunt':attacks[1];
      if (attacks[3]==='hits and ailments') add(key+':attackDamage',+attacks[2]);
      add(key+':attackAilment',+attacks[2]);
      continue;
    }
    const handed=s.match(/^attacks with (two|one) handed melee weapons deal (\d+)% increased damage with ailments$/);
    if (handed) { add(handed[1]+'Hand:attackAilment',+handed[2]); continue; }
    const template=templates.find(([regex])=>regex.test(s));
    if (template) { add(template[1],+s.match(template[0])[1]); continue; }
    const conversion=s.match(/^(\d+)% of physical damage converted to (cold|fire|lightning) damage$/);
    if (conversion) {
      add({cold:'convPhysToCold',fire:'convPhysToFire',lightning:'convPhysToLight'}[conversion[2]],+conversion[1]);
      continue;
    }
    const regen = s.match(/^regenerate ([\d.]+)(%?) (?:of )?(life|mana|energy shield) per second$/);
    if (regen) {
      add(({life:'hp',mana:'mp','energy shield':'es'})[regen[3]]+'Regen'+(regen[2]?'Pct':''),+regen[1]);
      continue;
    }
    const projectiles = s.match(/^skills fire (\d+) additional projectiles?$/);
    const chain = s.match(/^skills chain \+(\d+) times?$/);
    if (projectiles) add('extraProj',+projectiles[1]);
    else if (chain) add('projChain',+chain[1]);
    else if (s==='you can apply an additional curse') add('extraCurses',1);
    else if (s==='your hexes can affect hexproof enemies') add('bypassHexproof',1);
    else if (s==='all damage from hits can poison') add('allDamageCanPoison',1);
    else if (s==='all damage can ignite') add('allDamageCanIgnite',1);
    else if (s==='hits always ignite') add('igniteChance',100);
    else if (s==='damaging ailments deal damage 15% [damagefaster|faster]') add('fasterAilments',15);
    else if (s==='you can cast 2 additional brands') add('maxBrands',2);
    else if (s==='brand skills have 20% increased duration') add('brandDurationPct',20);
    else if (/^brand recall has \d+% increased cooldown recovery rate$/.test(s)) add('brandRecallCdrPct',+s.match(/\d+/)[0]);
    else if (import.meta.env.DEV) unmatchedTreeStats.add(line);
  }
  return result;
}
