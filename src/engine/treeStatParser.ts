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
  'magnitude of hallowing flame you inflict':'hallowingEffect',
  'effect of consecrated ground you create':'groundEffect',
  'effect of curses on you':'curseTaken','mana recovery from flasks':'manaFlask',
  'flask charges used':'flaskCost','flask recovery rate':'flaskRate',
  'elemental damage during any flask effect':'flaskElemental',
  'mana recovery rate during effect of any mana flask':'manaFlaskRate',
  "flask charges gained if you've dealt a critical strike recently":'critFlaskGain',
  'mine damage':'mineDamage','trap damage':'trapDamage','mine duration':'mineDuration',
  'mine throwing speed':'mineSpeed','trap throwing speed':'trapSpeed','trap trigger area of effect':'trapTrigger',
  'cooldown recovery rate for throwing traps':'trapCdr','mana reservation efficiency of skills that throw mines':'mineEfficiency',
  'critical strike chance with mines':'mineCrit','critical strike chance with traps':'trapCrit',
  'effect of auras from mines':'mineAura',
  'warcry duration':'warcryDuration','warcry speed':'warcrySpeed',
  'warcry cooldown recovery rate':'warcryCdr','warcry buff effect':'warcryBuff',
  'total power counted by warcries':'warcryPower','taunt duration':'tauntDuration',
  'fortification duration':'fortifyDuration','stun duration on enemies':'stunDuration',
  'stun duration with staves on enemies':'staff:stunDuration','stun duration with bows on enemies':'bow:stunDuration',
  'stun duration with two handed melee weapons on enemies':'twoHand:stunDuration',
  'stun duration on enemies per endurance charge':'endStun','enemy stun threshold':'enemyStunThreshold',
  'stun duration against enemies that are on full life':'fullStun',
  'ignite duration on you':'selfIgniteDuration','armour and evasion rating while fortified':'fortifyDefences',
  'minion duration':'minionDuration',
  'impale duration':'impaleDuration',
  'effect of impales you inflict with two handed weapons':'twoHandWeapon:impaleEffect',
  'effect of impales you inflict with two handed weapons on non-impaled enemies':'twoHandWeapon:firstImpale',
  'effect of impales you inflict on non-impaled enemies':'firstImpale',
  'armour if you have been hit recently':'hitArmour',
  "evasion rating if you haven't been hit recently":'notHitEvasion',
  'cost efficiency':'costEfficiency','physical attack damage':'attackPhys',
  'ignite duration on enemies':'igniteDuration','poison duration on enemies':'poisonDuration',
  'total recovery per second from mana leech':'manaLeechRate',
  'total recovery per second from energy shield leech':'esLeechRate',
  'maximum total life recovery per second from leech':'lifeLeechCap',
  'maximum total mana recovery per second from leech':'manaLeechCap',
  'maximum total energy shield recovery per second from leech':'esLeechCap',
  'total recovery per second from life, mana, or energy shield leech':'leechRecovery manaLeechRate esLeechRate',
  'maximum total life, mana and energy shield recovery per second from leech':'lifeLeechCap manaLeechCap esLeechCap',
  'armour and evasion rating while leeching':'leechDefences',
  'attack damage while leeching':'leechAttack',
  'attack speed while leeching':'leechSpeed',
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
  'minimum power charges':'minPower','minimum endurance charges':'minEnd','minimum frenzy charges':'minFrenzy',
  'melee critical strike multiplier':'meleeMulti',
  'maximum chance to block attack damage':'attackBlockCap','maximum chance to block spell damage':'spellBlockCap',
  'critical strike multiplier with mines':'mineMulti','critical strike multiplier with traps':'trapMulti',
  'minimum rage':'minRage','maximum rage':'rageCap','maximum fortification':'fortifyCap',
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
  'gain an endurance charge on kill':'endOnKill',
  'gain a power charge when you block':'powerBlock',
  'gain a power charge when you block spell damage':'powerSpellBlock',
  'gain an endurance charge when you block':'endBlock',
  'gain a frenzy charge when you block':'frenzyBlock',
  'gain a frenzy charge when you block attack damage':'frenzyAttackBlock',
  'poison on hit with attacks':'attackPoison',
  'gain a frenzy charge when your trap is triggered by an enemy':'trapFrenzy',
  'gain a power charge when your trap is triggered by an enemy':'trapPower',
  'gain a power charge when your mine is detonated targeting an enemy':'minePower',
  'double stun duration':'doubleStun','deal triple damage':'tripleDamage',
  'gain an endurance charge on melee critical strike':'endMeleeCrit',
  'gain an endurance charge when you stun an enemy with a melee hit':'endMeleeStun',
  'gain an endurance charge when you stun an enemy':'endStunChance',
  'gain a frenzy charge when you hit a unique enemy':'frenzyUnique',
  'gain elusive when you block while dual wielding':'dual:elusiveBlock',
  'impale enemies on hit with two handed weapons':'twoHandWeapon:impaleChance',
  'suppress spell damage while on full life':'fullLifeSuppress',
  'suppress spell damage while on full energy shield':'fullEsSuppress',
  "suppress spell damage if you've hit an enemy recently":'recentHitSuppress',
  'impale enemies on hit with attacks':'impaleChance','suppress spell damage':'suppress','block attack damage':'block','block spell damage':'spellBlock',
  'ignite':'igniteChance','shock':'shockChance','freeze':'freezeChance','poison on hit':'poisonChance',
  'cause bleeding on hit':'bleedChance','gain an endurance charge when you are hit':'endOnHit',
  'gain a frenzy charge on kill':'frenzyOnKill','gain a power charge on kill':'powerOnKill',
  'gain a power charge on critical strike':'powerOnCrit'
};
// Keep equipment requirements on the modifier until the build is evaluated.
const conditions:Record<string,string> = {
  'two handed melee weapons':'twoHand','one handed melee weapons':'oneHand','dual wielding':'dual',
  'holding a staff or shield':'staffOrShield','holding a shield':'shield','dual wielding or holding a shield':'dualOrShield',
  'wielding a staff':'staff', staves:'staff', 'maces or sceptres':'blunt',
  axes:'axe',swords:'sword',bows:'bow',claws:'claw',daggers:'dagger',wands:'wand'
};
const mechanics: Record<string,string> = {
  'gain accuracy rating equal to your intelligence':'int_accuracy',
  "dexterity's accuracy bonus instead grants +3 to accuracy rating per dexterity":'dex_accuracy',
  '1% increased evasion rating per 10 intelligence':'int_evasion',
  'dexterity provides no inherent bonus to evasion rating':'int_evasion',
  'remove maim and hinder when you use a flask':'flask_slow',
  'remove a random elemental ailment when you use a mana flask':'mana_cleanse',
  'remove a random non-elemental ailment when you use a life flask':'life_cleanse',
  'life flasks gain a charge when you hit an enemy, no more than once each second':'flask_hit',
  '25% less damage over time taken during effect of any life flask':'flask_dot',
  'warcries cannot exert travel skills':'cry_no_travel',
  'warcries have a minimum of 10 power':'cry_minimum',
  'warcries debilitate enemies for 1 second':'cry_debilitate',
  'remove all damaging ailments when you warcry':'cry_cleanse',
  'warcries have 10% chance to exert 3 additional attacks':'cry_extra',
  'warcries grant 1 rage per 5 enemy power, up to 5':'cry_rage',
  '5% chance to throw up to 4 additional traps':'extra_traps',
  'mines cannot be damaged':'mine_immune','traps cannot be damaged':'trap_immune',
  'each mine applies 2% increased damage taken to enemies within 6 metres, up to 10%':'mine_taken',
  'each mine applies 2% reduced damage dealt to enemies within 6 metres, up to 10%':'mine_dealt',
  'grants level 1 [triggereddetonatemines::1|detonate mines]':'mine_move',
  'detonate mines is triggered while you are moving':'mine_move',
  'melee hits fortify':'melee_fortify',
  'dual wielding does not inherently grant chance to block attack damage':'no_dual_block',
  'non-vaal strike skills target 1 additional nearby enemy':'extra_strike',
  '10% reduced damage over time taken while you have at least 20 fortification':'fortify_dot',
  '25% increased maximum total life recovery per second from leech while at maximum rage':'rage_leech',
  '10% more damage with hits and ailments against enemies that are on low life':'low_more',
  '15% more stun duration with two handed weapons':'two_stun',
  'hits that stun enemies have culling strike':'stun_cull',
  'increases and reductions to minion damage also affect you':'share_minion_damage',
  'increases and reductions to minion attack speed also affect you':'share_minion_speed',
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
  '25% of damage taken recouped as life if leech was removed by filling unreserved life recently':'leech_recoup',
  '10% less damage taken from damage over time':'dot_guard',
  '10% less physical damage taken while on full energy shield':'es_full_dr',
  'you cannot be maimed you cannot be hindered':'prot_immune_slow',
  'corrupted blood cannot be inflicted on you':'blood_immune',
  'prevent +50% of reflected damage':'reflect',
  'prevent +60% of reflected elemental damage':'reflect_elemental',
  'chance to suppress spell damage is lucky':'lucky_suppress',
  'prevent +3% of suppressed spell damage':'suppress_extra',
  'prevent +1% of suppressed spell damage per hit suppressed recently':'recent_suppression',
  '-2% chance to suppress spell damage per hit suppressed recently':'recent_suppression',
  'impale damage dealt to enemies impaled by you ignores enemy physical damage reduction':'impale_ignore',
  '10% chance on hitting an enemy for all impales on that enemy to last for an additional hit':'impale_extend',
  '20% chance on hit to remove all impales from enemy impales removed this way multiply their reflected damage for this hit by the number of hits they have left':'impale_remove',
  'impales you inflict gain 50% increased effect once 1 second of duration has expired':'impale_age',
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
  [/^impales you inflict last (\d+) additional hit$/,'extraImpaleHits'],
  [/^recover (\d+) energy shield when you suppress spell damage$/,'esSuppress'],
  [/^life flasks gain (\d+) charges when you suppress spell damage$/,'flaskSuppress'],
  [/^can have up to (\d+) additional traps placed at a time$/,'extraTraps'],
  [/^can have up to (\d+) additional remote mines placed at a time$/,'extraMines'],
  [/^skills which throw traps have \+(\d+) cooldown use$/,'trapUses'],
  [/^skills used by traps have (\d+)% increased area of effect$/,'trapArea'],
  [/^skills used by mines have (\d+)% increased area of effect$/,'mineArea'],
  [/^skills used by mines have (\d+)% increased area of effect if you detonated a mine recently$/,'recentMineArea'],
  [/^skills used by mines deal (\d+)% increased area damage if you detonated a mine recently$/,'recentMineDamage'],
  [/^mines have (\d+)% increased detonation speed$/,'detonationSpeed'],
  [/^mines have a (\d+)% chance to be detonated an additional time$/,'mineRepeat'],
  [/^(\d+)% chance for traps to trigger an additional time$/,'trapRepeat'],
  [/^mine damage penetrates (\d+)% elemental resistances$/,'minePen'],
  [/^recover (\d+) life when your trap is triggered by an enemy$/,'trapHeal'],
  [/^regenerate ([\d.]+)% of life per second if you've detonated a mine recently$/,'mineRegen'],
  [/^(\d+)% increased cooldown recovery rate for throwing traps per mine detonated recently$/,'mineTrapCdr'],
  [/^(\d+)% increased critical strike chance for each mine detonated recently, up to 100%$/,'recentMineCrit'],
  [/^\+(\d+)% to critical strike multiplier for each mine detonated recently, up to 40%$/,'recentMineMulti'],
  [/^warcry skills have (\d+)% increased area of effect$/,'warcryArea'],
  [/^warcries exert (\d+) additional attack$/,'extraExert'],
  [/^exerted attacks deal (\d+)% increased damage$/,'exertDamage'],
  [/^recover (\d+)% of life when you use a warcry$/,'cryHeal'],
  [/^enemies taunted by your warcries take (\d+)% increased damage$/,'cryTaken'],
  [/^(\d+)% increased melee damage for each second you've been affected by a warcry buff, up to a maximum of 60%$/,'cryMelee'],
  [/^(\d+)% increased damage for each time you've warcried recently$/,'cryDamage'],
  [/^gain (\d+) life per enemy killed$/,'lifeOnKill'],
  [/^gain (\d+) mana per enemy killed$/,'manaOnKill'],
  [/^gain (\d+) energy shield per enemy killed$/,'esOnKill'],
  [/^damage with weapons penetrates (\d+)% elemental resistances$/,'weaponPen'],
  [/^brand skills have (\d+)% increased duration$/,'brandDurationPct'],
  [/^([+-]?\d+) to accuracy rating per level$/,'accuracyLevel'],
  [/^\+(\d+)% elemental resistances while holding a shield$/,'shield:elemRes'],
  [/^\+(\d+) armour if you've blocked recently$/,'recentBlockArmour'],
  [/^(\d+) life gained when you block$/,'lifeBlock'],
  [/^(\d+) mana gained when you block$/,'manaBlock'],
  [/^recover (\d+) life when you block$/,'lifeBlock'],
  [/^recover (\d+) energy shield when you block spell damage$/,'esSpellBlock'],
  [/^\+(\d+)% chance to block spell damage per 5% chance to block attack damage$/,'spellPerBlock'],
  [/^\+(\d+)% chance to block attack damage per 5% chance to block on equipped shield$/,'blockPerShield'],
  [/^(\d+)% increased attack damage per 75 armour or evasion rating on shield$/,'shieldAttack'],
  [/^\+(\d+)% to critical strike multiplier per 10 maximum energy shield on shield$/,'shieldMulti'],
  [/^(\d+)% increased mana regeneration rate per 1% chance to block spell damage$/,'manaPerSpellBlock'],
  [/^([\d.]+)% of physical attack damage leeched as life$/,'physAttackLeech'],
  [/^([\d.]+)% of physical attack damage leeched as mana$/,'physAttackManaLeech'],
  [/^([\d.]+)% of spell damage leeched as energy shield$/,'spellEsLeech'],
  [/^(\d+)% of leech is instant$/,'instantLeech'],
  [/^(\d+)% of life leech is instant$/,'instantLifeLeech'],
  [/^(\d+)% increased damage per power charge$/,'powerDamage'],
  [/^(\d+)% increased damage per frenzy charge$/,'frenzyDamagePct'],
  [/^(\d+)% increased damage per endurance charge$/,'endDamage'],
  [/^(\d+)% increased area of effect per power charge$/,'powerArea'],
  [/^(\d+)% increased area of effect per endurance charge$/,'endArea'],
  [/^(\d+)% increased armour per endurance charge$/,'endArmour'],
  [/^regenerate ([\d.]+)% of life per second per endurance charge$/,'endRegen'],
  [/^(\d+)% increased evasion rating per frenzy charge$/,'frenzyEva'],
  [/^(\d+)% increased movement speed per frenzy charge$/,'frenzyMove'],
  [/^(\d+)% increased attack speed per frenzy charge$/,'frenzyAttack'],
  [/^(\d+)% increased spell damage per power charge$/,'powerSpell'],
  [/^(\d+)% increased wand damage per power charge$/,'wand:powerWand'],
  [/^(\d+)% increased mana regeneration rate per power charge$/,'powerMana'],
  [/^(\d+)% increased critical strike chance per power charge$/,'powerCritPct'],
  [/^\+(\d+)% to critical strike multiplier per power charge$/,'powerMulti'],
  [/^gain (\d+) life per enemy hit with attacks$/,'lifeOnHit'],
  [/^\+([\d.]+) metres to melee strike range$/,'strikeRange'],
  [/^\+([\d.]+) metres to melee strike range with swords$/,'sword:strikeRange'],
  [/^gain (\d+) rage on hit with axes$/,'axe:rageOnHit'],
  [/^gain (\d+) rage when hit by an enemy$/,'rageTaken'],
  [/^inherent rage loss starts (\d+) seconds? later$/,'rageDelay'],
  [/^inherent loss of rage is (\d+)% faster$/,'fasterRage'],
  [/^every rage also grants (\d+)% increased armour$/,'rageArmour'],
  [/^(\d+)% increased movement speed per 5 rage$/,'rageMovement'],
  [/^(\d+)% increased damage while wielding two different weapon types$/,'differentDual:dmgPct'],
  [/^(\d+)% increased defences while wielding a staff$/,'staff:armorPct staff:evaPct staff:esPct'],
  [/^(\d+)% increased area of effect if you've dealt a critical strike recently$/,'critArea'],
  [/^\+(\d+)% to critical strike multiplier if you haven't dealt a critical strike recently$/,'noCritMulti'],
  [/^\+(\d+)% chance to block attack damage if you have not blocked recently$/,'noBlockChance'],
  [/^\+(\d+)% chance to block attack damage if you've stunned an enemy recently$/,'stunBlock'],
  [/^\+(\d+)% chance to block attack damage if you've dealt a critical strike recently$/,'critBlock'],
  [/^recover (\d+)% of energy shield when you block spell damage while wielding a staff$/,'staff:staffEsBlock'],
  [/^recover (\d+)% of life when you block attack damage while wielding a staff$/,'staff:staffLifeBlock'],
  [/^(\d+)% reduced duration of ailments inflicted on you per fortification$/,'fortifyAilments'],
  [/^fortifying hits grant (\d+)% increased fortification$/,'fortifyGain'],
  [/^fortifying hits against unique enemies grant (\d+)% increased fortification$/,'uniqueFortify'],
  [/^recover (\d+) life for each fortification lost$/,'lostFortifyLife'],
  [/^gain (\d+) fortification on melee kill against a rare or unique enemy$/,'fortifyKill'],
  [/^regenerate ([\d.]+)% of life per second per fortification$/,'fortifyRegen'],
  [/^melee hits which stun have (\d+)% chance to fortify$/,'stunFortify'],
  [/^\+(\d+)% to critical strike multiplier against stunned enemies$/,'stunnedMulti'],
  [/^attacks with two handed weapons deal (\d+)% increased damage with hits and ailments$/,'twoHandWeapon:attackDamage twoHandWeapon:attackAilment'],
  [/^gain (\d+) rage on melee hit$/,'rageMelee'],
  [/^attacks have (\d+)% chance to ignite$/,'attackIgnite'],
  [/^inherent loss of rage is (\d+)% slower$/,'slowerRage'],
  [/^curse skills have (\d+)% increased cast speed$/,'curseCast'],
  [/^projectile attack skills have (\d+)% increased critical strike chance$/,'projectileCrit'],
  [/^you take (\d+)% reduced extra damage from critical strikes$/,'critDefence'],
  [/^auras from your skills have (\d+)% increased effect on you$/,'auraEffect'],
  [/^([\d.]+)% of physical damage converted to chaos damage$/,'physToChaos'],
  [/^minions have (\d+)% increased maximum life$/,'minionLife'],
  [/^minions have (\d+)% increased attack speed$/,'minionAttack'],
  [/^minions have (\d+)% increased movement speed$/,'minionMove'],
  [/^minions have (\d+)% increased critical strike chance$/,'minionCrit'],
  [/^minions have \+(\d+)% to critical strike multiplier$/,'minionMulti'],
  [/^minions have (\d+)% chance to deal double damage$/,'minionDouble'],
  [/^minions have \+(\d+)% chance to block attack damage$/,'minionBlock'],
  [/^minions have \+(\d+)% chance to block spell damage$/,'minionSpellBlock'],
  [/^minions recover (\d+)% of their life when they block$/,'minionBlockLife'],
  [/^minions regenerate ([\d.]+)% of life per second$/,'minionRegen'],
  [/^minions gain (\d+)% of maximum life as extra maximum energy shield$/,'minionShield'],
  [/^minions have \+(\d+)% to chaos resistance$/,'minionChaosRes'],
  [/^minions have \+(\d+)% to all elemental resistances$/,'minionRes'],
  [/^minions have \+(\d+)% to all maximum elemental resistances$/,'minionMaxRes'],
  [/^minions have (\d+)% additional physical damage reduction$/,'minionDr'],
  [/^minions have (\d+)% chance to gain \[onslaught\] for 4 seconds on kill$/,'minionOnslaught'],
  [/^minions have (\d+)% chance to gain unholy might for 4 seconds on kill$/,'minionUnholy'],
  [/^minions hits have (\d+)% chance to ignore enemy physical damage reduction$/,'minionIgnore'],
  [/^minions penetrate (\d+)% of cursed enemies' elemental resistances$/,'minionPen'],
  [/^minions have (\d+)% increased area of effect$/,'minionArea'],
  [/^minions leech (\d+)% of damage as life$/,'minionLeech'],
  [/^minions have (\d+)% reduced life recovery rate$/,'minionReducedRecovery'],
  [/^minions recover (\d+)% of life on minion death$/,'minionDeathLife'],
  [/^minions deal (\d+)% increased damage$/,'minionDamage'],
  [/^minions have (\d+)% increased cast speed$/,'minionCast'],
  [/^attacks have (\d+)% chance to cause bleeding$/,'bleedChance'],
  [/^attacks used by totems have (\d+)% increased attack speed$/,'totemAttackSpeedPct'],
  [/^spells cast by totems have (\d+)% increased cast speed$/,'totemCastSpeedPct'],
  [/^life flasks gain (\d+) charges? every 3 seconds$/,'lifeFlaskGen'],
  [/^mana flasks gain (\d+) charges? every 3 seconds$/,'manaFlaskGen'],
  [/^recover (\d+)% of life when you use a flask$/,'flaskHeal'],
  [/^regenerate (\d+)% of life per second if you've used a life flask in the past 10 seconds$/,'flaskRegen'],
  [/^gain (\d+) mana per enemy hit with attacks if you've used a mana flask in the past 10 seconds$/,'flaskManaHit'],
  [/^marked enemy grants (\d+)% increased flask charges to you$/,'markedFlasks'],
  [/^enemies you kill that are affected by elemental ailments grant (\d+)% increased flask charges$/,'ailmentFlasks'],
  [/^(\d+)% chance to gain a flask charge when you deal a critical strike$/,'flaskCrit'],
  [/^flasks applied to you have (\d+)% increased effect$/,'flaskEffect'],
  [/^([\d.]+)% of attack damage leeched as life$/,'attackLeech'],
  [/^([\d.]+)% of attack damage leeched as mana$/,'attackManaLeech'],
  [/^(\d+)% of damage taken recouped as life$/,'seqRecoupPct'],
  [/^hits have (\d+)% chance to ignore enemy physical damage reduction$/,'ignoreArmour'],
  [/^(\d+)% chance to freeze, shock and ignite$/,'freezeChance shockChance igniteChance'],
  [/^gain (\d+)% of physical damage as extra lightning damage$/,'physExtraLight'],
  [/^damage penetrates (\d+)% lightning resistance$/,'lightPen'],
  [/^damage penetrates (\d+)% fire resistance$/,'firePen'],
  [/^damage penetrates (\d+)% cold resistance$/,'coldPen'],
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
  return new Set([weapon,dual && weapon!==off.weaponType?.split('_')[0] && 'differentDual',weapon && main.handedness==='2h' && 'twoHandWeapon',(shield||weapon==='staff')&&'staffOrShield', dual && 'dual',shield && 'shield',(dual||shield)&&'dualOrShield',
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
    const gated=s.match(/^([+-]?\d+)%? (increased|reduced|chance to|to) (.+?) (?:with|while) (.+)$/);
    if (gated && conditions[gated[4]]) {
      const [,value,op,stat,condition]=gated;
      const key=({increased,reduced:increased, 'chance to':chance, to:flat})[op][stat];
      if (key) {
        const attackKey=({physDmgPct:'attackPhys',dmgPct:'attackDamage',globalCritPct:'attackCritPct'})[key]||key;
        add(conditions[condition]+':'+attackKey,Number(value)*(op==='reduced'?-1:1));
        continue;
      }
    }
    const gatedAilment=s.match(/^attack skills deal (\d+)% increased damage with ailments while (.+)$/);
    if (gatedAilment && conditions[gatedAilment[2]]) {
      add(conditions[gatedAilment[2]]+':attackAilment',+gatedAilment[1]);
      continue;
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
    else if (/^brand recall has \d+% increased cooldown recovery rate$/.test(s)) add('brandRecallCdrPct',+s.match(/\d+/)[0]);
    else if (import.meta.env.DEV) unmatchedTreeStats.add(line);
  }
  return result;
}
