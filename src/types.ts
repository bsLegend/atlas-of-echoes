import type { SequenceDef } from './data/leagues';

export type Rarity = 'normal' | 'magic' | 'rare' | 'unique';

export type StatsMap = Record<string, any>;

export interface ItemMod {
  id: string;
  label?: string;
  stat?: string;
  val: number;
  /** Upper endpoint of local added damage. val is the lower endpoint, min/max are tier bounds. */
  damageMax?: number;
  min?: number;
  max?: number;
  tier?: number | SequenceDef['tier'];
  fractured?: boolean;
  desecrated?: boolean;
  /** Second independent roll on a paired jewel desecration. Shares the parent affix slot. */
  bonus?: { stat:string; val:number; min:number; max:number };
  unrevealed?: boolean;
  abyssal?: boolean;
  sequence?: boolean;
  unit?: string;
  [key: string]: any;
}


export type AffixKind = 'implicit' | 'prefix' | 'suffix';

export type WeaponType =
  | 'sword_1h' | 'axe_1h' | 'mace_1h'
  | 'sword_2h' | 'axe_2h' | 'mace_2h'
  | 'bow' | 'dagger' | 'claw'
  | 'wand_1h' | 'staff_2h' | 'sceptre_1h';

export interface WeaponBaseDef {
  cannotRollCaster?: boolean;
  slot?: 'weapon';
  tags?: ItemTag[];
  id: string;
  name: string;
  weaponType: WeaponType;
  minILvl: number;
  physMin: number;
  physMax: number;
  baseCrit: number;
  baseAps: number;
  implicit?: { stat: string; min: number; max: number }[] | null;
}

export type ArmorSlot = 'gloves' | 'boots' | 'helm' | 'chest' | 'offhand';
/** str = Armor, dex = Evasion, int = Energy Shield. */
export type DefenseBase = 'str' | 'dex' | 'int';

export interface ArmorBaseDef {
  id: string;
  name: string;
  slot: ArmorSlot;
  /** Missing on hybrid bases, which only uniques use. */
  defenseBase?: DefenseBase;
  minILvl: number;
  /** Only the defense matching defenseBase is above zero. Hybrid bases have two. */
  armor: number;
  evasion: number;
  es: number;
  /** Innate Chance to Block (%). Only on shields. */
  baseBlock?: number;
  tags: ItemTag[];
}

export type OffhandType = 'shield' | 'quiver' | 'focus';

export type ItemTag =
  | 'weapon' | 'onehand' | 'top_tier_base_item_type' | 'one_hand_weapon' | 'two_hand_weapon'
  | 'melee' | 'ranged' | 'caster'
  | 'sword' | 'axe' | 'mace' | 'bow' | 'dagger' | 'claw'
  | 'wand' | 'staff' | 'sceptre'
  | 'shield' | 'focus' | 'offhand';

export interface AffixTierDef {
  tier: number;        // 1 = highest (T1), wand attack speed stops at T4
  minILvl: number;
  min: number;
  max: number;
  weight: number;
}

export interface RolledAffix extends ItemMod {
  affixId: string;
  kind: AffixKind;
  statKey: string;
  tier: number;        // 1..5
  value: number;
  min: number;
  max: number;
}

export type JewelBase = 'Cobalt' | 'Crimson' | 'Viridian' | 'Prismatic' | 'Small' | 'Medium' | 'Large';

export interface Item {
  cannotRollCaster?: boolean;
  jewel?: JewelBase;
  cluster?: { count: number; theme: string };
  itemLevel: number;
  weaponType?: WeaponType;
  baseId?: string;
  baseName?: string;
  /** Local damage after weapon prefixes, rebuilt from baseId. */
  physMin?: number;
  physMax?: number;
  fireMin?: number;
  fireMax?: number;
  coldMin?: number;
  coldMax?: number;
  lightMin?: number;
  lightMax?: number;
  chaosMin?: number;
  chaosMax?: number;
  aps?: number;
  pDps?: number;
  eDps?: number;
  cDps?: number;
  totalDps?: number;
  baseCrit?: number;
  baseAps?: number;
  offhandType?: OffhandType;
  handedness?: '1h' | '2h' | 'offhand';
  tags: ItemTag[];
  hiddenTags?: ItemTag[];
  defenseBase?: DefenseBase;
  /** Raw defenses from ArmorBaseDef. */
  baseArmor?: number;
  baseEvasion?: number;
  baseEs?: number;
  /** Innate Chance to Block (%) of a shield before local modifiers. */
  baseBlock?: number;
  /** Final defenses after local modifiers. rebuildItemStats copies them to stats as armor, eva and es. */
  armor?: number;
  evasion?: number;
  es?: number;
  /** Final Chance to Block (%) of a shield after localBlockPct. rebuildItemStats adds it to stats.block. */
  blockChance?: number;
  prefixes: RolledAffix[];
  suffixes: RolledAffix[];
  uid: string;
  name: string;
  slot: string;
  rarity: Rarity | string;
  ilvl: number;
  /** Rolled maximum Energy granted while equipped. */
  energy?: number;
  /** Ground-only drop tier: 5 = T5 (rarest, strongest) down to 1. Absent when untiered, and deleted on pickup. */
  lootTier?: number;
  utier?: number;
  /** Permanent, distinct shrine IDs rolled on the Djinn’s Sash. */
  shrines?: string[];
  stats: StatsMap;
  baseStat?: Record<string, any>;
  mods?: ItemMod[];
  implicits: RolledAffix[];
  fx?: string;
  affix?: string; // Legacy save text, superseded by UniqueDef.affixLines.
  corrupted?: boolean;
  bricked?: boolean;
  mirrored?: boolean;
  reflectedMult?: number;
  volatileCorrupted?: boolean;
  fractured?: boolean;
  locked?: boolean;
  foreseeing?: Record<string, any> | null;
  legacies?: string[];
  eternityCaps?: Record<string, any>;
  grantedAuraId?: string;
  grantedAuraLvl?: number;
  /** Passive tree node ID rolled by Impossible Escape. */
  escapeKeystone?: number;
  /** Passive tree node ID granted by Skin of the Lords. */
  grantedKeystone?: number;
  /** Aura without reservation, rolled by Aul's Uprising. */
  freeAuraId?: string;
  /** Watcher's Eye rolls. Each applies only while its aura is active. */
  auraMods?: import('./data/watchersEye').AuraMod[];
  [key: string]: any;
}

export interface MapMod {
  id: string;
  label?: string;
  desc?: string;
  pack?: number;
  hp?: number;
  dmg?: number;
  turbo?: number;
  multiproj?: number;
  extraElem?: string;
  extraRares?: number;
  twinned?: boolean;
  ground?: string;
  elemWeak?: number;
  iiq?: number;
  iir?: number;
  [key: string]: any;
}

export interface CurrencyDef {
  id: string;
  name: string;
  icon: string;
  col: string;
  desc: string;
  weight?: number;
  [key: string]: any;
}

/** Layouts of the 20 endgame maps, drawn by `engine/mapPlans.ts`. */
export type MapPlanId = 'open_field' | 'graveyard' | 'clearings' | 'island_chain' | 'horseshoe_bay' | 'ring_lagoon'
  | 'winding_gorge' | 'braided_canyon' | 'ring_summit' | 'nave' | 'ring_cloister' | 'channels' | 'cavern' | 'split_shelves';
/** The others belong to Deep Echoes and the secret realm. */
/** Floor plans of the five campaign environments. */
export type CampaignPlanId = 'grove' | 'sanctum' | 'embers' | 'frostbound' | 'fracture';
export type LayoutArchetypeId = MapPlanId | CampaignPlanId | 'crucible' | 'open_basin' | 'linear_strand' | 'shard_spiral' | 'arena';

/** Something solid that stands in a gap of the floor, instead of the map's usual surroundings. Tiles.
 *  A rotunda is the exception: round floor whose walls follow the circle. */
export interface LayoutFeature {
  kind: 'wreck' | 'rocks' | 'thicket' | 'pond' | 'column' | 'graves' | 'mausoleum' | 'rotunda' | 'bullion' | 'house' | 'fissure';
  x: number; y: number; r: number; turn: number;
  /** Size of a rectangular feature. */
  w?: number; h?: number;
}

export interface RoomAnchor {
  x: number; y: number; w: number; h: number; cx: number; cy: number;
}

export interface GeneratedLayout {
  /** Tiles along each side of the square grid. */
  size: number;
  grid: Uint8Array;
  rooms: RoomAnchor[];
  startRoom: RoomAnchor;
  bossRoom: RoomAnchor;
  floorCount: number;
  features?: LayoutFeature[];
}

export interface BiomeDef {
  layoutArchetype?: LayoutArchetypeId;
  layoutVariant?: string;
  corridorWidth?: number;
  obstacleDensity?: number;
  /** Walkable tiles an endgame map aims for. */
  floorTiles?: number;
  /** One of the five campaign environments. Never part of the Atlas pool. */
  campaign?: boolean;
  floorColor?: string;
  wallColor?: string;
  accentColor?: string;
  fogColor?: string;
  ambientLight?: number;
  id: string;
  name: string;
  floor: string | string[];
  floor2?: string;
  wall: string;
  accent: string;
  fog?: string;
  [key: string]: any;
}

export interface ClassDef {
  id: string;
  name: string;
  icon: string;
  color: string;
  desc: string;
  starter: string;
  dash: string;
  starterAura: string;
  startNode: number | string;
  base?: StatsMap;
  [key: string]: any;
}

export type SkillTag =
  | 'Fire' | 'Cold' | 'Lightning' | 'Chaos' | 'Critical' | 'Physical' | 'Brand' | 'Totem' | 'AoE' | 'Projectile' | 'Melee' | 'Bow' | 'Strike' | 'Slam'
  | 'Trap' | 'Mine' | 'Minion' | 'Golem'
  | 'Aura' | 'Herald' | 'Curse' | 'Hex' | 'Mark' | 'Warcry' | 'Guard'
  | 'Stance' | 'Arcane' | 'Movement' | 'Travel' | 'Vaal' | 'Blink' | 'Duration'
  | 'Attack' | 'Spell' | 'Support' | 'Trigger' | 'Channelling'
  | 'Chaining' | 'Nova' | 'Orb' | 'Awakened' | 'Exceptional';

export type AilmentType = 'decay'|'ignite'|'bleed'|'poison'|'shock'|'chill'|'freeze'|'scorch'|'brittle'|'sap';

export interface KillExplosion {
  /** Fraction of maximum life. */
  lifePct: number;
  radius: number;
  elem: 'phys' | 'fire';
  /** Only burning damage over time triggers it, never a hit. */
  burning?: boolean;
}

export interface AilmentInstance {
  bonechill?:boolean;
  type: AilmentType;
  magnitude: number;
  remaining: number;
  maxDuration: number;
  aggravated?: boolean;
  sourceCrit?: boolean;
  combustion?: number;
  /** Explosion of enemies this ignite kills. */
  killExplosion?: KillExplosion;
  aura?: boolean;
}

export interface EnemyAilmentState {
  bonechill?:boolean;
  instances: AilmentInstance[];
  shockEffect: number;
  chillEffect: number;
  scorchEffect: number;
  brittleEffect: number;
  sapEffect: number;
  isFrozen: boolean;
  isIgnited: boolean;
  poisonStacks: number;
  bleedStacks: number;
  combustion: number;
  /** Explosion of the ignite that currently deals damage. */
  killExplosion?: KillExplosion;
  crimsonDance?: boolean;
  strikeTwice?: boolean;
  heavySnows?: boolean;
  lastX?: number;
  lastY?: number;
}

export type ActivationMediumId = 'rhythm' | 'still_attack' | 'wind_rhythm';
export type ActivationMediumTier = 1 | 2 | 3;

export interface ActivationMediumInstance {
  uid: string;
  mediumId: ActivationMediumId;
  tier: ActivationMediumTier;
  triggerInterval?: number;
  moveDmgPerStep?: number;
  moveDmgCap?: number;
  stillMoreDmg?: number;
  stillDmgReduction?: number;
  stillAtkSpeed?: number;
  baseCooldown?: number;
  castSpeedToCdr?: number;
}

export type ElemType = 'phys' | 'light' | 'cold' | 'fire' | 'chaos';
export interface DamageConversion { from:ElemType; to:ElemType; pct:number }
export interface SkillDef {
  arcaneMightPct?: number;
  manaAsPhysPct?: number;
  manaAsLightPct?: number;
  cannotSplit?: boolean;
  explosions?: number;
  spreadRadius?: number;
  /** Seconds before a brand meteor lands. */
  impactDelay?: number;
  /** Lifetime in seconds of the burning ground left by an impact. */
  groundDuration?: number;
  /** Burning ground damage per second as a percentage of the hit. */
  groundDmgPct?: number;
  /** Percentage of the host's damage over time dealt to enemies around it. */
  areaDotPct?: number;
  areaDamageMult?: number;
  targets?: number;
  reqLvl?: number;
  damageTypes?: ElemType[];
  conversion?: DamageConversion[];
  reqLvlStart?: number;
  manaCost?: [number,number];
  lifeCostPct?: number;
  attackSpeedMult?: number;
  castTimeSec?: number;
  cooldownSec?: number;
  attackDmgPct?: [number,number];
  addedDmgEff?: number;
  baseDmgMin?: import('./data/skillLevels').LevelRange;
  baseDmgMax?: import('./data/skillLevels').LevelRange;
  baseDotDps?: import('./data/skillLevels').LevelRange;
  baseCritChance?: number;
  projSpeedMps?: number;
  stages?: number;
  requiredWeaponTypes?: WeaponType[];
  isAttack?: boolean;
  ailmentStats?: StatsMap;
  id: string;
  name: string;
  icon: string;
  col?: string;
  color?: string;
  cls?: string;
  kind?: string;
  elem?: string;
  dmg?: number;
  range?: number;
  mana: number;
  cd: number;
  type: string;
  isSpell?: boolean;
  tags: SkillTag[];
  desc?: string;
  [key: string]: any;
}

export type RitualOffer = { defId?:string; cost:number; deferCount?:number; isDeferred?:boolean } & (
  | { kind:'gem'; gemId:string }
  | { kind:'currency'; curId:string; amt:number }
  | { kind:'item'; item:Item }
);

/** A wisp orbiting the player that echoes one supported wand attack. */
export interface SacredWispProxy {
  id: number;
  x: number;
  y: number;
  orbitAng: number;
  life: number;
  maxLife: number;
  /** Seconds until this wisp may attack again. */
  attackCd: number;
  skillId: string;
  supps: string[];
  skLvl: number;
  dmgMult: number;
}

export interface SupportDef {
  id: string;
  name: string;
  short?: string;
  icon?: string;
  col?: string;
  color?: string;
  desc: string;
  costMult?: number;
  noElements?: boolean;
  curseReservation?: number;
  curseMultiplier?: number;
  tags: SkillTag[];
  supportedTags: SkillTag[];
  requiredTags?: SkillTag[];
  excludedTags?: SkillTag[];
  moreDmg?: number;
  moreSpellDmg?: number;
  moreDotPct?: number;
  moreAilmentPct?: number;
  hitMultiplier?: number;
  /** Multiplies the hit damage of a skill, but none of its damage over time. */
  moreHitDmg?: number;
  shockDamageMultiplier?: number;
  ailmentStats?: StatsMap;
  elemMore?: { elem: 'phys' | 'fire' | 'cold' | 'light' | 'chaos'; mult: number };
  elemMoreMap?: Partial<Record<'phys' | 'fire' | 'cold' | 'light' | 'chaos', number>>;
  flatElem?: 'phys' | 'fire' | 'cold' | 'light' | 'chaos';
  flatBase?: number;
  flatPerLvl?: number;
  extraElem?: { elem: 'phys' | 'fire' | 'cold' | 'light' | 'chaos'; pct: number };
  conv?: { from: 'phys' | 'fire' | 'cold' | 'light'; to: 'fire' | 'cold' | 'light' | 'chaos'; pct: number };
  onlyPhys?: boolean;
  cannotInflictElemAilments?: boolean;
  enablesAilment?: 'burn' | 'chill' | 'shock' | 'poison';
  flatCrit?: number;
  critChanceMult?: number;
  critMulti?: number;
  elusiveCritMulti?: number;
  atkSpdPct?: number;
  castSpdPct?: number;
  atkCastSpdPct?: number;
  moreAttackSpeed?: number;
  moreCastSpeed?: number;
  aoePct?: number;
  moreAoe?: number;
  durMult?: number;
  cdMult?: number;
  // Penetration & Leech / Recovery
  firePen?: number;
  coldPen?: number;
  lightPen?: number;
  elemPen?: number;
  manaLeechPct?: number;
  esLeechPct?: number;
  lifeOnHitBase?: number;
  lifeOnHitPerLvl?: number;
  devourOnKill?: { lifePct: number; manaPct: number; icd: number };

  // Damage & Variance
  fullLifeMoreDmg?: number;
  moreDmgVsBleeding?: number;
  cannotInflictBleed?: boolean;
  bloodthirstLifePct?: number;
  moreBurnDotPct?: number;
  moreBleedPct?: number;
  morePoisonPct?: number;
  moreHitPerPoison?: { pctPerStack: number; maxStacks: number };
  physAsExtraChaosPct?: number;
  witherOnHit?: { chance: number; duration: number };
  minDmgMult?: number;
  maxDmgMult?: number;
  moreDmgPerPowerCharge?: number;
  moreDmgPerEnduranceCharge?: number;
  moreDmgPerRemainingChain?: number;
  ironWill?: boolean;
  cullMultiDebuffMoreDmg?: { minDebuffs: number; mult: number };

  // Ailments & Debuffs
  critAilmentDotMulti?: number;
  critMoreAilmentPct?: number;
  ailmentFasterPct?: number;
  ruptureOnCrit?: { maxStacks: number; moreBleedPct: number; fasterPct: number; duration: number };
  bonechill?: boolean;
  blindChance?: number;
  blindDuration?: number;
  critVsBlindedPct?: number;
  knockbackChance?: number;
  knockbackDist?: number;
  stunChance?: number;
  stunDuration?: number;
  decay?: { baseDps: number; perLvl: number; duration: number };
  /** Only supports skills usable with this weapon type. */
  requiredWeaponType?: WeaponType;
  /** Less damage scales with the level of the supported skill. */
  sacredWisps?: {
    baseSummonCount: number; baseMaxWisps: number; procChanceNormal: number; procChanceRareOrUnique: number;
    wispDurationSec: number; lessDmgBase: number; lessDmgPerLvl: number;
  };

  // Stacking, Resource & Mechanical
  trauma?: { flatPhysPerStack: number; selfPhysPerStack: number; maxStacks: number; duration: number };
  iceBiteFlatPerFrenzy?: number;
  frenzyOnChillKill?: number;
  intensify?: { maxStacks: number; moreDmgPerStack: number; aoePctPerStack: number };
  pinpoint?: { maxStacks: number; moreDmgPerStack: number; projPerStack: number };
  archmage?: { unreservedManaPctCost: number; addedLightPctOfCost: number };
  trinitySupport?: { maxResonance: number; moreElemAtHigh: number; elemPenAtHigh: number };
  cwcInterval?: number;
  focusedBallista?: boolean;
  projSpeedPct?: number;
  forkCount?: number;
  forkDepth?: number;
  /** Explosion of enemies killed by a supported hit, or only by supported burning damage. */
  killExplosion?: KillExplosion;
  /** Increased area and repeat chance (percent) of spells triggered through Cast on Critical Strike. */
  triggerAreaPct?: number;
  triggerRepeatChance?: number;
  explodeOnKill?: { chance: number; lifePct: number; elem: 'chaos' | 'fire'; radius: number };
  buffOnKillShocked?: 'innervation';
  moreDmgOnFullEs?: number;
  moreDmgWhileEsLeech?: number;
  totemKind?: 'spell' | 'ballista' | 'slam';
  manaCostMult?: number;
  costsLife?: boolean;
  leechPct?: number;
  extraProj?: number;
  extraPierce?: number;
  extraChains?: number;
  fork?: boolean;
  nova?: boolean;
  barrage?: boolean;
  volley?: boolean;
  spellCascade?: boolean;
  meleeSplash?: { radius: number; damageMult: number };
  ancestralTargets?: number;
  repeatCount?: number;
  repeatDamageScale?: number[];
  everyNthHit?: { n: number; moreDamage: number; stun?: boolean };
  cooldownBoost?: { cooldown: number; moreDamage: number; moreAoe: number };
  returningProjectiles?: { returnDamageMult: number };
  distanceScaling?: { closeMult: number; farMult: number; closeDist?: number; farDist?: number };
  extraCharges?: number;
  cooldownRecovery?: number;
  cullThreshold?: number;
  executeThreshold?: number;
  executeMoreDmg?: number;
  moreDmgVsChilled?: number;
  chillEffectPct?: number;
  ailmentDurPct?: number;
  nonDmgAilmentEffPct?: number;
  maimChance?: number;
  igniteChancePct?: number;
  combustionFireResPen?: number;
  prolifRadius?: number;
  triggerSkill?: 'shockwave' | 'prismatic_burst' | 'summon_phantasm' | 'crystalfall' | 'fissure' | 'void_shockwave';
  buffOnHit?: 'fortify' | 'rage' | 'elusive' | 'lifetap' | 'arcane_surge' | 'infusion' | 'wind_burst' | 'combat_rush' | 'cruelty';
  [key: string]: any;
}

export interface AuraDef {
  id: string;
  name: string;
  icon: string;
  col: string;
  res: number;
  desc: string;
  [key: string]: any;
}

export interface UniqueDef {
  id?: string;
  name: string;
  slot: string;
  utier: number;
  stats: StatsMap;
  fx?: string;
  affixLines: string[];
  affixNotes?: string[];
  [key: string]: any;
}

export interface PassiveNode {
  id: number | string;
  name: string;
  type?: string;
  kind?: string;
  x: number;
  y: number;
  adj: Array<number | string>;
  stats?: StatsMap;
  classId?: string;
  masteryCategory?: string;
  icon?: string;
  desc?: string;
  [key: string]: any;
}

export interface PassiveWheel {
  cx: number;
  cy: number;
  r: number;
  nodes?: Array<number | string>;
  [key: string]: any;
}

export interface AtlasNode {
  id: string;
  name: string;
  league?: string;
  type?: string;
  x: number;
  y: number;
  adj: string[];
  desc?: string;
  stats?: StatsMap;
  [key: string]: any;
}

export interface PactspiritDef {
  id: string;
  name: string;
  rarity: string;
  category: string;
  league?: string;
  title?: string;
  desc?: string;
  mods?: StatsMap;
  [key: string]: any;
}

export type EnemyArchetype = 'melee' | 'ranged' | 'caster';

export type EnemyAiState = 'idle' | 'chase' | 'attack' | 'lunge_windup' | 'lunge_dash' | 'strafe';

export interface TelegraphEffect {
  type: 'telegraph' | 'lunge_line';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  r: number;
  life: number;
  maxLife: number;
  dmg?: number;
  dmgType?: string;
  color?: string;
  source?: string;
  [key: string]: any;
}

export interface ShrineEntity {
  id: string;
  shrineId: string;
  x: number;
  y: number;
  claimed: boolean;
}

export interface ActiveShrineBuff {
  id: string;
  t: number;
  maxT: number;
}

export type StrongboxState = 'closed' | 'ambush' | 'opened';

export interface StrongboxMod {
  id: string;
  kind: 'danger' | 'reward';
  slot?: 'prefix' | 'suffix';
  group?: string;
  name: string;
  desc: string;
  val?: number;
  min?: number;
  max?: number;
  variant?: string;
  rewardIiq?: number;
  rewardIir?: number;
}

export interface StrongboxAmbushEvent {
  kind: 'firestorm' | 'lightning' | 'chaos_barrage' | 'stream' | 'skeletons';
  t: number;
  interval: number;
  remaining: number;
  dmg?: number;
  onslaught?: boolean;
}

export interface StrongboxEntity {
  id: string;
  boxType: string;
  rarity: 'normal' | 'magic' | 'rare' | 'unique';
  x: number;
  y: number;
  state: StrongboxState;
  mods: StrongboxMod[];
  corrupted?: boolean;
  ambushEvents?: StrongboxAmbushEvent[];
  guardsRemaining?: number;
  streamPending?: boolean;
  streamTimer?: number;
  reopenedOnce?: boolean;
}

export interface PendingEchoCast {
  t: number;
  skillId: string;
  tx: number;
  ty: number;
  ox: number;
  oy: number;
  dmgScale: number;
  keepSupps?: boolean;
  autoTargetMelee?: boolean;
  isRuthless?: boolean;
  fromShrineEcho?: boolean;
  cascadeOrigin?: { x: number; y: number };
}

export interface PendingBarrageShot {
  t: number;
  ang: number;
  spd: number;
  dmg: number;
  dmgMap: Record<string, any> | null;
  elem: string;
  supps: string[];
  skillId: string;
  isTriggered: boolean;
  color: string;
  life: number;
  pierces: number;
  canReturn: boolean;
  returnDamageMult: number;
  chains: number;
  fork: boolean;
  extraFields?: Record<string, any>;
}

export interface PhantasmMinion {
  id: number;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  fireCd: number;
  orbitAng: number;
}

export type ExileRewardConversion = 'none' | 'all_currency' | 'all_jewellery' | 'all_corrupted' | 'high_quality';

export interface RogueExileMeta {
  exileId: string;
  isBodyguard: boolean;
  isPossessed: boolean;
  hasAdditionalRewards: boolean;
  isExceptional: boolean;
  rewardConversion: ExileRewardConversion;
  giantStage: 0 | 1 | 2;
  shrineBuff?: string;
  classId: string;
  color: string;
}

export type CurseKind = 'hex' | 'mark';
export interface ActiveCurse {
  id:string;
  kind:CurseKind;
  level:number;
  effectMult:number;
  duration:number;
  maxDuration:number;
  appliedAt:number;
  isAura?:boolean;
  bypassHexproof?:boolean;
  hexBloomRadius?:number;
  impendingDoom?:boolean;
  links?:string[];
  eldritchTimer?:number;
  linger?:number;
  auraRadius?:number;
  ground?:CursedGroundZone;
}

export interface CursedGroundZone {
  curseId:string;
  level:number;
  x:number;
  y:number;
  radius:number;
  duration:number;
  maxDuration:number;
  links:string[];
  toadTimer?:number;
}

export interface Enemy {
  siphonUntil?: number;
  /** Chases the player from any distance and around walls, see engine/hunt.ts. */
  hunter?: boolean;
  huntCd?: number;
  huntClear?: boolean;
  /** Immune to all damage. */
  sealed?: boolean;
  /** Multiplies the model of a colossal boss. Its hit area follows `r`. */
  bodyScale?: number;
  /** Height above the ground at which the body is drawn. The rules ignore it. */
  lift?: number;
  /** Progress from 0 to 1 of raising a staff with both arms and driving it into the ground. */
  slam?: number;
  /** Set on the frozen exiles of the Usurpers' Wake. */
  stasis?: StasisExileEntry;
  /** A stationary pillar of the Unbroken Fog that keeps the boss sealed. */
  echoPillar?: boolean;
  /** Spawned around the moving cargo train, removed once far behind it. */
  echoSwarm?: boolean;
  curses?: ActiveCurse[];
  hextouchReady?:Record<string,number>;
  malignantMadness?:number;
  withered?:number[];
  curseImmune?:boolean;
  hexproof?:boolean;
  debilitatedT?:number;
  bane?:{dps:number; remaining:number; hexCount:number};
  penanceEnergy?: number;
  isDelirium?: boolean;
  deliriumMod?: string;
  rogueExile?: RogueExileMeta;
  id: number | string;
  type: string;
  name?: string;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  r: number;
  hp: number;
  maxHp: number;
  spd?: number;
  dmg?: number;
  rarity?: string;
  isBoss?: boolean;
  isDummy?: boolean;
  mods?: Array<{ id: string; [key: string]: any }>;
  archetype?: EnemyArchetype;
  aggroRange?: number;
  firstAggroDelay?: number; // Seconds remaining. Undefined until first aggro, zero once ready.
  combatRange?: number;
  atkSpeedMult?: number;
  canLunge?: boolean;
  canStrafe?: boolean;
  aiState?: EnemyAiState;
  aiTimer?: number;
  lungeCooldown?: number;
  lungeTargetX?: number;
  lungeTargetY?: number;
  lungeHitDone?: boolean;
  strafeDir?: { x: number; y: number } | null;
  skillCooldown?: number;
  burstLeft?: number;
  burstTimer?: number;
  burstAngle?: number;
  ashBurn?: number;
  ashBurnDps?: number;
  maimT?: number;
  impulse?: { x:number; y:number; remaining:number };
  blindT?: number;
  /** Seconds left of Intimidate (10% more damage taken) and of being Covered in Ash or Frost (20% more fire or cold damage taken). */
  intimidatedT?: number;
  ashCoverT?: number;
  frostCoverT?: number;
  ruptureStacks?: number;
  ruptureT?: number;
  stunT?: number;
  ailments?: EnemyAilmentState;
  /** Recent cold hits too small to freeze on their own, and when the next build-up freeze is allowed. */
  freezeBuildUp?: { hits: { time: number; damage: number }[]; readyAt: number };
  _lastOverkill?: number;
  _killedByAshBurn?: boolean;
  prideTime?: number;
  strongboxId?: string;
  shrineBuffId?: string | null;
  isOutlaw?: boolean;
  overrealmRole?: 'pack' | 'disturbance' | 'hunter' | 'keeper';
  outlawId?: number | string;
  outlawRole?: 'courier' | 'enforcer' | 'boss' | 'vault_guard' | 'vault_boss' | 'wagon';
  outlawVaultRoom?: number;
  [key: string]: any;
}

export interface Projectile {
  kinetic?: {count:number; spread:number; mult:number};
  forkDepthRemaining?: number;
  hasSplit?:boolean;
  fromTotemId?: number;
  proxyHit?: Record<string, any>;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  dmgMap?: Record<string, any> | null;
  elem: string;
  supps?: string[];
  skillId?: string | null;
  isTriggered?: boolean;
  canCombo?: boolean;
  color?: string;
  life: number;
  ignited?: boolean;
  pierces?: number;
  canReturn?: boolean;
  returning?: boolean;
  returnDamageMult?: number;
  chains?: number;
  fork?: boolean;
  hitSet: Set<any>;
  castId?: number;
  originX?: number;
  originY?: number;
  targetId?: any;
  isPhantasmProj?: boolean;
  isFrostbolt?: boolean;
  isTornadoPrimary?: boolean;
  isTornadoSecondary?: boolean;
  isBallLightning?: boolean;
  isEchoTwister?: boolean;
  /** Echo Twister path. Age and `turnAt` are in seconds, `side` is the first weave direction and `weave` its strength. */
  twister?: { ang: number; speed: number; radius: number; age: number; turnAt: number; minLife: number; side: number; period: number; weave: number };
  isFreezingPulse?: boolean;
  isWinterOrbProj?: boolean;
  isEtherealKnife?: boolean;
  targetX?: number;
  targetY?: number;
  pulseTimer?: number;
  pulseRadius?: number;
  aoeRadius?: number;
  hitRadius?: number;
  falloffMin?: number;
  maxDist?: number;
  distTraveled?: number;
  [key: string]: any;
}

export interface AtlasLoadout {
  name: string;
  nodes: string[];
}

export interface PactspiritLoadout {
  name: string;
  league: Array<string | null>;
  standard: Array<string | null>;
}

export type LeagueRunKey = 'breach' | 'abyss' | 'ritual' | 'legion' | 'expedition' | 'afterlight' | 'outlaw' | 'overrealm';

export interface LeagueRunCounter {
  started: number;
  completed: number;
}

export interface CharacterTracker {
  currencyDrops: Record<string, number>;
  kills: {
    total: number;
    normal: number;
    magic: number;
    rare: number;
    mapBoss: number;
    leagueBoss: number;
    realmBoss: number;
  };
  deaths: {
    total: number;
    maps: number;
    abyssDepths: number;
    bossRealms: number;
    outlawVault: number;
    overrealm: number;
  };
  leagueRuns: Record<LeagueRunKey, LeagueRunCounter>;
  mapEvents: {
    shrines: number;
    strongboxes: number;
  };
  realmBossKills: Record<string, number>;
  realmBossRuns: Record<string, number>;
}

export type BaseClassId = 'marauder' | 'ranger' | 'duelist' | 'shadow' | 'templar' | 'witch';
export type AscendancyId = 'juggernaut' | 'berserker' | 'chieftain' | 'warden' | 'deadeye' | 'pathfinder' | 'occultist' | 'elementalist' | 'necromancer' | 'slayer' | 'gladiator' | 'champion' | 'inquisitor' | 'hierophant' | 'guardian' | 'assassin' | 'trickster' | 'saboteur';

export interface AscendancyNodeDef {
  id: string;
  ascendancyId: AscendancyId;
  name: string;
  type: 'origin' | 'small' | 'major';
  choice?: boolean;
  wheel?: { cx:number; cy:number; r:number };
  x: number;
  y: number;
  connections: string[];
  description: string;
  stats?: Record<string, number>;
  effectFlag?: string;
}

export interface AscendancyDef {
  id: AscendancyId;
  baseClass: BaseClassId;
  name: string;
  title: string;
  themeColor: string;
  description: string;
  nodes: AscendancyNodeDef[];
}

export const MAX_SAVE_SLOTS = 20;

export interface CharacterSlotMeta {
  slotIndex: number;
  createdAt: number;
  lastPlayedAt: number;
  characterName?: string;
}

/** The skill the player used last. The renderer times its swing by it. */
export interface PlayerAction {
  /** Goes up with every use, so repeated uses of one skill can be told apart. */
  count: number;
  skillId: string;
  kind: 'attack' | 'slam' | 'spell';
  melee: boolean;
  /** Seconds between two uses at the current attack or cast speed. */
  duration: number;
}

export interface CharacterSaveSlot {
  meta: CharacterSlotMeta;
  data: SaveState;
}

export interface SaveFileContainer {
  version: number;
  activeSlotIndex: number;
  slots: (CharacterSaveSlot | null)[];
}

export interface MapItem {
  uid: string;
  tier: number;
  /** Area the map always leads to, an id from BIOMES. */
  biomeId: string;
  rarity: string;
  locked?: boolean;
  mods: MapMod[];
  corrupted: boolean;
  vaalImplicit: any;
  deliriousPct?: number;
  deliriumRewards?: string[];
  [key: string]: any;
}

export interface OpenMap {
  item: MapItem;
  /** Portals still open. Entering uses one. */
  portals: number;
  maxPortals: number;
  place: {
    world: Record<string, any>;
    title: string;
    sub: string;
    /** Where the player left alive or lost a running encounter. After any other death they return to the last portal. */
    at: { x: number; y: number } | null;
    /** A league encounter was running and waits for the player. */
    encounter: boolean;
  } | null;
}

export interface GemItem {
  quality?: number;
  id: string;
  kind: 'active' | 'support' | 'medium' | 'aura' | 'auraSupport';
  gemId: string;
  level: number;
  /** Progress toward the next level on active and aura items. */
  xp?: number;
  sockets?: number;
}

export interface InverseImage {
  wheelId: number | null;
  stats: Record<string, number>;
}

export interface SaveState {
  arcana?: import('./data/arcana').ArcanaSave;
  gemInventory: GemItem[];
  pendingGems: GemItem[];
  equippedAuraGems: SaveState['equippedGems'];
  equippedGems: Record<string, { active: GemItem; supports: Array<GemItem | null> }>;
  /** World positions keyed by stable hideout device ID, per character. */
  hideoutLayout?: Record<string, { x: number, y: number }>;
  delirium?: { maxSimulacrumWave: number };
  ascendancyId: AscendancyId | null;
  allocatedAscendancyNodes: string[];
  /** Two-point awards already earned: `trial1`, `trial2`, `map6`, `map12`. */
  ascendancyMilestones: string[];
  /** Route, maps, seeds and paid rewards of the Constellation Path. */
  campaign: import('./data/campaign').CampaignSave;
  /** Lessons this character has finished or dismissed. */
  tutorial: import('./state/guidance').TutorialSave;
  classId: string;
  level: number;
  xp: number;
  nextXp: number;
  unspentPts: number;
  treeVersion: number;
  allocatedNodes: Array<number | string>;
  allocatedMasteries: Record<string, any>;
  socketedJewels: Record<number, Item>;
  inverseImages: InverseImage[];
  maxTierUnlocked: number;
  currencies: Record<string, number>;
  equipped: Record<string, Item | null>;
  /** Counts keyed by stable card ID, separate from currencies and gear. */
  divinationCards: Record<string, number>;
  inventory: Item[];
  /** Gear stored in the hideout chest, per character. */
  stash: Item[];
  unlockedSkills: Record<string, number>;
  skillSockets: Record<string, number>;
  hotbar: Array<string | null>;
  skillKeys: string[];
  /** Physical key codes for non-skill actions. Empty strings indicate unbound actions. */
  controls: import('./data/controls').Controls;
  dashSkill?: string;
  dashLevels?: Record<string, number>;
  skillSupports: Record<string, Array<string | null>>;
  /** Ordered spell IDs per attack, including duplicate links. */
  brandTriggers: Record<string, string[]>;
  cocTriggers: Record<string, string[]>;
  unlockedAuras: Record<string, number>;
  activeAuras: string[];
  auraSlots: Array<string | null>;
  auraSupports: Record<string, string[]>;
  atlasTreeVersion: number;
  atlasLoadouts: AtlasLoadout[];
  activeAtlasLoadout: number;
  linkAtlasPactspirits: boolean;
  atlasNodes: string[];
  atlasPoints: number;
  atlasClearedTiers: number[];
  atlasQuestProgress: Record<string, number>;
  completedAtlasQuests: string[];
  /** Atlas quest IDs whose +1 character passive tree point reward has already been granted. */
  claimedAtlasQuestPassivePts: string[];
  atlasT16Biomes: string[];
  atlasMapsCompleted: number;
  leagueProgress: Record<string, number>;
  leagueStats: Record<string, number>;
  playedMs: number;
  tracker: CharacterTracker;
  completedLeagueQuests: string[];
  outlaw?: {
    maxVaultTier: number;
    hotStreakActive?: { itemUid?: string; tier?: number; type?: 'gear' | 'currency'; odds?: number } | null;
    [key: string]: any;
  };
  petsOwned: Record<string, any>;
  pactspiritLoadouts: PactspiritLoadout[];
  activePactspiritLoadout: number;
  equippedLeaguePets: Array<string | null>;
  equippedStandardPets: Array<string | null>;
  gacha: {
    featuredId: string;
    pity: number;
    /** Consecutive pulls without a 4★, shared across Pactspirit banners. */
    epicPity: number;
    guaranteedFeatured: boolean;
    totalPulls: number;
    [key: string]: any;
  };
  deferredRituals: RitualOffer[];
  expeditionShop: any[];
  /** Map items. They have no space limit and never fill the backpack. */
  maps: MapItem[];
  /** The map in the Map Device. Orbs work on it. */
  selectedMapUid: string | null;
  /** A secret realm waiting in the map device. `seen` once its reveal has played. */
  secretRealm?: { tier: number; seen: boolean } | null;
  deepEchoes?: DeepEchoSaveState;
  shopStock: any[];
  lootFilter: string;
  /** First matching non-unique gear rule wins, per loot filter preset. */
  lootGearRules?: Record<string, import('./data/lootFilter').GearRule[]>;
  lootFilterOverrides?: Record<string, Record<string, boolean>>;
  highlightedUniqueFx: string[];
  magnet: boolean;
  /** Trades up plain maps as soon as three of a tier are owned. */
  autoUpcycle: boolean;
  /** Auto upcycle also takes Magic, Rare, corrupted and delirious maps. */
  autoUpcycleSpecial: boolean;
  ownedActivationMediums: ActivationMediumInstance[];
  activationMediumUid: Record<string, string>;
  [key: string]: any;
}

export interface OverrealmRun {
  /** Eligible legendary Pactspirits equipped at entry, retained through the Doorkeeper. */
  blessedPets: string[];
  /** Non-keeper quantity and door rules fixed at floor start. */
  ordinaryQuantity: number;
  everyDoor: boolean;
  floor: number;
  phase: 'hunt' | 'keeper' | 'cleared';
  seconds: number;
  /** Unweighted kills this floor, including reinforcements. */
  floorKills: number;
  /** Kill threshold for F, fixed when the floor spawns. */
  earlyFinishKills: number;
  /** Fixed kill counts in order, one or two per floor. */
  shadowKills: number[];
  keeperChance: number;
  /** Individual rolls in pickup order across all floors of this run. */
  shadows: { quality: string; name: string; bonus: string }[];
  currency: number;
  rare: number;
  unique: number;
  /** Additive percent increase to Divination Card drop chance for this run. */
  cardDropBonus: number;
  currencyEcho: number;
  upgrade: number;
  extra: number;
  cache: number;
  iiq: number;
  iir: number;
  echo: number;
  advanceChance: number;
  disturbance: 'Resurrection' | 'Fall' | 'Imprisonment' | null;
  eventTimer: number;
}

/** Fresh encounters captured before the first simulation tick, consumed once on entry. */
export interface MirageEncounters {
  leagues: Omit<RuntimeState['leagues'], 'mirage'>;
  ritual: RuntimeState['ritual'];
  shrines: ShrineEntity[];
  strongboxes: StrongboxEntity[];
  guards: Enemy[];
}

export interface BrandInstance {
  dmgScale: number;
  /** Increased area from the trigger that placed the brand. */
  triggerAreaPct?: number;
  id: number;
  skillId: 'storm_brand' | 'armageddon_brand' | 'penance_brand' | 'penance_brand_of_dissipation' | 'arcanist_brand' | 'wintertide_brand';
  winterStages?: number;
  /** Penance Energy saved from a dead host for the next one. Lost on expiry or Recall. */
  keptEnergy?: number;
  winterDps?: number;
  winterRadius?: number;
  /** Original placement position, updated on Brand Recall. */
  anchorX: number;
  anchorY: number;
  x: number;
  y: number;
  /** Currently attached enemy ID, or null if detached. */
  attachedEnemyId: number | string | null;
  /** Remaining detached lifetime (ticks down ONLY while detached). */
  detachedRemaining: number;
  detachedMax: number;
  /** Remaining attached lifetime (ticks down ONLY while attached; Infinity for Penance Brand). */
  attachedRemaining: number;
  attachedMax: number;
  /** Seconds until next activation while attached. */
  activationTimer: number;
  /** Snapshot of supports & gem level used when placed. */
  supps: string[];
  skLvl: number;
  /** Temporary bonus attachment range granted by Brand Recall until next attach. */
  recalledRangeBonusPct: number;
  /** Round-robin index for Arcanist Brand linked spells. */
  arcanistSeqIndex: number;
  /** Optional proxy totem ID if this brand was cast by a Totem. */
  ownerTotemId?: number | null;
  /** Creation tick for oldest-first replacement ordering. */
  createdTick: number;
}

export interface PendingBrandMeteor {
  x: number;
  y: number;
  delay: number;
  maxDelay: number;
  radius: number;
  dmg: number;
  dmgMap: Record<string, any> | null;
  elem: string;
  supps: string[];
  skillId: string;
  brandedEnemyId: number | string | null;
  brandedMoreMult: number;
  /** Damage per second of the burning ground left on impact. */
  groundDps: number;
  fromRecall: boolean;
  ownerTotemId?: number | null;
}

export interface TotemInstance {
  id: number;
  /** The active skill this totem casts/attacks with (e.g. 'fireball', 'split_arrow', 'storm_brand'). */
  skillId: string;
  /** 'spell' for Spell Totem Support / native spell totems, 'ballista' for Ballista Totem Support. */
  traumaTimer?:number;
  tectonicCount?:number;
  traumaStacks?:number;
  totemKind: 'spell' | 'ballista' | 'slam';
  x: number;
  y: number;
  r: number;
  hp: number;
  maxHp: number;
  /** Base 40% elem, 20% chaos + totem resistance bonuses + defensive aura bonuses. */
  fireRes: number;
  coldRes: number;
  lightRes: number;
  chaosRes: number;
  /** Remaining lifetime in seconds (scales ONLY with totemDurationPct). */
  life: number;
  maxLife: number;
  /** Remaining emergence delay before the totem can first act. */
  aimAng?: number;
  emergeMax: number;
  es: number;
  maxEs: number;
  emergeTimer: number;
  /** Independent attack/cast/cooldown timer for this totem's skill. */
  skillCd: number;
  /** Independent ailment state (totems can be Chilled/Frozen independently of player). */
  ailments?: EnemyAilmentState;
  /** Support gem IDs linked to the skill when summoned (excluding the totem support's recursion). */
  supps: string[];
  skLvl: number;
  /** Level of the totem support gem (or innate totem skill) used to compute maxHp. */
  totemGemLvl: number;
  /** Targeting range in pixels (Spell Totem ~360 px, Ballista ~480 px). */
  targetRange: number;
  /** Cached hit flash for rendering feedback. */
  hitFlash?: number;
  /** Creation tick for oldest-first replacement. */
  createdTick: number;
}

export type DeepEchoNodeId =
  | 'usurpers_wake'      // Node 1: Empowered Rogue Exiles
  | 'unbroken_fog'       // Node 2: Permanent 200% Delirious (Center)
  | 'green_maw'          // Node 3: Abyss x Breach
  | 'mourning_engine'    // Node 4: Afterlight x Expedition Train
  | 'blood_convoy';      // Node 5: Ritual x Outlaw

export interface DeepEchoMod {
  id: string;
  kind: 'prefix' | 'suffix' | 'implicit';
  label: string;
  desc: string;
  /** Optional node IDs this affix specifically amplifies (highlighted in UI). */
  synergyNodes?: DeepEchoNodeId[];
  /** Standard map-mod fields reused by computeMapTotals */
  pack?: number;
  hp?: number;
  dmg?: number;
  turbo?: number;
  multiproj?: number;
  extraElem?: string;
  extraRares?: number;
  ground?: string;
  elemWeak?: number;
  iiq?: number;
  iir?: number;
  /** Deep Echo specific modifiers */
  rewardMultPct?: number;      // Scales Tribute, Burial Cargo, Delirium bar rate, or Splinters
  extraEvents?: number;        // +1 Outlaw Car, +1 Breach Boss, or +1 Burial Site
  echoDupChance?: number;      // % chance to duplicate a dropped Deepecho
  reducedRecoveryPct?: number; // Reduced player life/ES/mana recovery
  enemyPenPct?: number;        // Enemy elemental penetration
  volatileOrbs?: boolean;      // Monsters spawn volatile echo orbs on death
}

export interface DeepEchoItem {
  uid: string;
  name: string;
  rarity: 'normal' | 'magic' | 'rare';
  tier: 17;
  prefixes: DeepEchoMod[];
  suffixes: DeepEchoMod[];
  corrupted: boolean;
  vaalImplicit: DeepEchoMod | null;
  locked?: boolean;
  createdAt: number;
}

export interface DeepEchoSaveState {
  /** True after the first T16 boss kill awakening animation has played. */
  awakened: boolean;
  /** Counts T16 map completions (0..50). Capped at 50 for the fracture unlock. */
  t16BossClears: number;
  /** True once t16BossClears >= 50 and the Map Device fractures. */
  starUnlocked: boolean;
  /** True once the player has clicked "Travel Deeper" at least once (allows skipping long warp). */
  warpSeen: boolean;
  /** Node IDs cleared at least once during the initiation phase. */
  clearedNodes: DeepEchoNodeId[];
  /** Fragments of the Echoes held. Every completed node grants one. */
  fragments: number;
  /** True once the Cosmic Being has been killed. Later attempts cost fragments. */
  pinnacleDefeated: boolean;
  /** Kills of the Cosmic Being. */
  pinnacleClears: number;
  /** Places the player died in on a free attempt. Further free attempts there drop no loot. */
  failedNodes: (DeepEchoNodeId | 'pinnacle_boss')[];
  /** True once all 5 nodes and the Cosmic Being are cleared. Enables consuming Deepechoes to repeat any node. */
  repeatUnlocked: boolean;
  /** Tracks consecutive T16 boss kills without a Deepecho drop (for optional bad-luck safety). */
  dryStreak: number;
  /** Itemized Deepecho maps held in the dedicated Inventory tab. */
  inventory: DeepEchoItem[];
  /** Optional last-socketed Deepecho UID in the Star Menu. */
  socketedUid: string | null;
  /** Per-node completion counts for stats/codex tracking. */
  nodeClears: Partial<Record<DeepEchoNodeId, number>>;
  /** True while the star is the last view used in the Map Device, so the device reopens there. */
  starOpen: boolean;
  /** Node last selected on the star. */
  selectedNode: DeepEchoNodeId | null;
}

/** A Rogue Exile frozen in the Usurpers' Wake. The live enemy points here through `Enemy.stasis`. */
export interface StasisExileEntry {
  enemyId: number | string;
  inStasis: boolean;
  stasisHp: number;
  stasisMaxHp: number;
  /** Total seconds until this exile breaks free on its own. */
  breakDelay: number;
  breakRemaining: number;
}

/** Live state of the Cosmic Being. Null outside its arena. */
export interface PinnacleBoss {
  active: boolean;
  /** False while the being waits at the top of the arena. It wakes when the player comes near. */
  started: boolean;
  /** 2 from half life on, with the arena split into quadrants. */
  phase: 1 | 2;
  /** Seconds until the next pack of weak monsters. */
  abilityTimer: number;
  activeAbility: 'beam' | 'line_volley' | 'summon_mobs' | 'cosmic_rain' | 'gaze' | 'dying_star' | null;
  beamAngle: number;
  beamDir: 1 | -1;
  /** Seconds until the beam turns around. */
  beamSwitchTimer: number;
  lineVolleyTimer: number;
  rainTimer: number;
  quadrantSplit: boolean;
  /** Seconds since the arena broke apart, null before that. */
  splitAge: number | null;
  arenaEyes: { x: number; y: number; pupilAngle: number }[];
  defeated: boolean;
  /** Centre and radius of the arena in world units. */
  arena: { x: number; y: number; r: number };
  /** 0 while the beam gathers and cannot hurt, 1 at full strength, null without a beam. */
  beamPower: number | null;
  /** Black lasers from the eyes around the arena. The age is negative while a line only warns. */
  lasers: { x: number; y: number; heading: number; age: number }[];
  /** Phase 1: seconds until the staff strikes, negative while the shockwave runs outwards, and the stones that break it.
   *  `half` is half the angle of the shadow of a stone. `passed` is set once the wave has reached the player. */
  gaze: { left: number; passed: boolean; stones: { x: number; y: number; r: number; d: number; angle: number; half: number }[] } | null;
  /** Phase 2: a star that drags the player in. It implodes at 0 and fades while negative. */
  star: { x: number; y: number; r: number; left: number } | null;
  /** Impact circles of the falling rain, and the marked pockets it leaves dry. */
  rain: { life: number; maxLife: number; circles: { x: number; y: number; r: number }[]; pockets: { x: number; y: number; r: number }[] } | null;
}

/** Live state of a T17 encounter. Null outside the Deep Echoes. */
export interface DeepEchoRun {
  active: boolean;
  nodeId: DeepEchoNodeId | 'pinnacle_boss';
  isFirstClear: boolean;
  echoItem: DeepEchoItem | null;
  /** A free attempt after a death here. Only a Deepecho, the fragment and the uniques of the Cosmic Being can drop. */
  lootless?: boolean;
  objectiveFailed?: boolean;
  // Node 1: Usurpers' Wake
  pylonActivated?: boolean;
  stasisExiles?: StasisExileEntry[];
  exilesTotal?: number;
  exilesKilled?: number;
  // Node 2: Unbroken Fog
  deliriumPhase?: number; // 0, 1 (66%), 2 (33%)
  pillarsDestroyed?: number; // the boss is immune until all four are gone
  // Node 3: Green Maw
  breachHandOpened?: boolean;
  breachExpansion?: number; // 0..1
  abyssPitsTotal?: number;
  abyssPitsCleared?: number;
  breachBossesTotal?: number;
  breachBossesKilled?: number;
  // Node 4: Mourning Engine
  trainStarted?: boolean;
  trainProgress?: number; // 0..1 along rail loop
  trainSpeed?: number;
  tetherGrace?: number;   // 0..1 (1 = full, 0 = snap/fail)
  tetherMaxSec?: number;  // 7.0s default
  remnantsChosen?: string[];
  cargoLootBuffer?: any[];
  // Node 5: Blood Convoy
  ritualsTotal?: number;
  ritualsCompleted?: number;
  activeRitualIdx?: number | null;
  carsArmedThisRitual?: number;
  carsTotalThisRitual?: number;
  tributePool?: number;
  contrabandBonus?: number;
  /** The demand of the active altar: a countdown, then a short time in which the player must keep moving or stand still. */
  stance?: { kind: 'move' | 'stand'; phase: 'warn' | 'hold'; left: number; fault: number; x: number; y: number } | null;
  /** computeDeepEchoTotals of the consumed Deepecho. */
  totals: import('./data/deepEchoes').DeepEchoTotals;
  /** Set once the objective is met and its rewards have dropped. */
  completed?: boolean;
  /** State of the current node that no other module reads. */
  data: Record<string, any>;
}

/** The campaign encounter being fought. Positions are in pixels. */
export interface CampaignRun {
  chart: number; step: number; star: import('./data/campaign').StarId;
  objective: import('./data/campaign').ObjectiveId;
  map: string;
  /** Objective count: kills or waves. */
  done: number; need: number;
  goal: { x: number; y: number };
  /** The altar that starts a trial. `charge` runs from 0 to 1 while the player stands beside it. */
  altar: { x: number; y: number; charge: number; lit: boolean } | null;
  /** The reward chest on the floor, once the star is cleared. */
  chest: { type: 'reward_chest'; x: number; y: number; opened: boolean } | null;
  /** What the opened chest held, for the objective panel. */
  received: import('./engine/campaign/rewards').Payout | null;
  /** Champion, captain or Gatekeeper. */
  target: Enemy | null;
  trial: { rest: number; foes: Enemy[] } | null;
  /** Character XP of one ordinary kill. */
  xp: number;
  cleared: boolean;
  gatekeeper: import('./engine/campaign/gatekeepers').GatekeeperFight | null;
}

export interface RuntimeState {
  campaign: CampaignRun | null;
  cursedGrounds:CursedGroundZone[];
  doomBlastCharges:number;
  doomRecharge:number;
  markCooldown:number;
  cursePulse:number;
  brands: BrandInstance[];
  brandMeteors: PendingBrandMeteor[];
  totems: TotemInstance[];
  mode: string;
  biome: BiomeDef;
  mapSeed: number;
  mapTier: number;
  mapRarity: string;
  mapCompleted: boolean;
  mapTime: number;
  damageLog: any[];
  lastDeathSummary: any;
  monsterLevel: number;
  mapMods: MapMod[];
  mapStats: Record<string, any>;
  grid: Uint8Array | number[][] | null;
  mapW: number;
  mapH: number;
  mapFeatures: LayoutFeature[];
  chunks: Map<string, any>;
  explored: Uint8Array | null;
  player: Record<string, any> & {
    x: number;
    y: number;
    bvBlades: number[];
    bvHitTimer: number;
    bvSpinAngle: number;
    bvRadius: number;
    bvPulse: number;
    bvDuration: number;
    bvSupports: string[];
    bvScale: number;
    bvTriggered: boolean;
    /** 0 to 50. Fractional because it decays continuously. */
    otherworldlyPressure?: number;
    /** Seconds until the next Herald of the Hive pulse at the base frequency. */
    hivePulseTimer?: number;
    sacredWisps?: SacredWispProxy[];
    bvProxyHit?: Record<string, any>;
    crueltyT?:number;
    crueltyPct?:number;
    innervationT?:number;
    esLeechT?:number;
    manaLeechPool?:number;
    devourIcd?:number;
    traumaSupportStacks?:number;
    traumaSupportT?:number;
    intensityStacks?:number;
    intensityDistance?:number;
    strongboxIgniteT?:number;
    strongboxCurse?:{ kind: 'vulnerability' | 'elem_weak' | 'enfeeble'; label: string; t: number; maxT: number } | null;
    intensityX?:number;
    intensityY?:number;
    trinityResonance?:{fire:number; cold:number; light:number};
    resonanceT?:number;
    voidCharges?:number;
    voidRecharge?:number;
    phaseRunT?:number;
    phaseMeleeT?:number;
    phaseSecondary?:number;
    phaseSpeed?:number;
    phaseMore?:number;
    cwc?:{id:string; elapsed:number; remaining:number; x:number; y:number};
  };
  enemies: Enemy[];
  totalMapMobs: number;
  projectiles: Projectile[];
  enemyProjs: any[];
  hazards: any[];
  /** mine marks visuals of the player's own attacks, which fade with graphics.attacks. */
  effects: any[];
  particles: any[];
  floaters: any[];
  groundLoot: any[];
  props: any[];
  spatial: Map<number, Enemy[]>;
  cam: { x: number; y: number; zoom: number; targetZoom: number; homeZoom: number };
  mouse: { x: number; y: number; wx: number; wy: number; left: boolean; right: boolean };
  keys: Record<string, boolean>;
  skillCds: Record<string, number>;
  skillCdMax: Record<string, number>;
  skillCharges?: Record<string, number>;
  skillChargeMax?: Record<string, number>;
  skillChargeUseLock?: Record<string, number>;
  /** Held skill that is ready but short on mana. Other held skills save mana for it. */
  manaWaiting?: string | null;
  movementGlobalCooldown: number;
  movementGlobalCooldownMax: number;
  resoluteReduction: number;
  modalOpen: string | null;
  tabMap: boolean;
  tabMapOffset: { x: number; y: number };
  minimapZoom: number;
  minimapOpacity: number;
  animTime: number;
  targetEnemy: Enemy | null;
  dummyDps: Record<string, any>;
  portalPos: { x: number; y: number } | null;
  /** A single-use Mirage offer retains the original layout and wish. */
  leagues: { arcana?: import('./engine/leagues/arcana').Arcana; breaches:any[], abysses:any[], rituals:any[], legions:any[], expeditions:any[], afterlights:any[], outlaws?:any[], mirage?: { x:number; y:number; wish:import('./data/mirage').Wish; layout:GeneratedLayout; encounters:MirageEncounters }; overrealm?:any[], delirium?:any };
  inSimulacrum?: boolean;
  simulacrumState?: { wave:number, lives:number, fighting:boolean, mods:string[] };
  ritual: Record<string, any> & { offerings:RitualOffer[] };
  activeLeagueTab: string;
  activeSkillsTab: string;
  activeStatsTab: string;
  inspectSkillSlot: number;
  inspectStatsSkillId: string | null;
  dropFeed: any[];
  _dropFeedDirty: boolean;
  inAbyssDepths: boolean;
  /** Live side area. Only members of guards count toward freeing the djinn. */
  mirage?: { x:number; y:number; wish:import('./data/mirage').Wish; guards:Set<Enemy>; souls:number } | null;
  overrealm: OverrealmRun | null;
  /** The current map is the secret realm. */
  secretRealm: boolean;
  deepEcho?: DeepEchoRun | null;
  pinnacleBoss?: PinnacleBoss | null;
  /** The first T16 kill shakes the camera and darkens the world. `t` counts seconds of simulation time. */
  deepEchoAwakening?: { t: number } | null;
  savedParentMap: any;
  /** The Atlas map whose portals are open. `place` holds its world while the player is elsewhere, and is null inside. */
  openMap: OpenMap | null;
  /** The player died in a side area. The next tick puts them back in the map it belongs to. */
  realmDeath: string | null;
  /** Seconds without damage after stepping through a portal. */
  portalGrace: number;
  depthsState: any;
  bossRealm: any;
  _volleySeq: number;
  vaalConfirmPending: boolean;
  volatileConfirmPending?: boolean;
  craftOpen: boolean;
  hinekoraSelectedOrb: string | null;
  winterOrbStages?: number;
  winterOrbTimer?: number;
  winterOrbDecayTimer?: number;
  winterOrbFireCd?: number;
  winterOrbChannelTimer?: number;
  winterOrbSupps?: string[];
  /** Increased area from the trigger that added the last stage. */
  winterOrbAreaPct?: number;
  winterOrbLvl?: number;
  consecratedZones?: Array<{ x: number; y: number; r: number; t: number; maxT: number }>;
  zealotryGroundCd?: number;
  _castSeq?: number;
  _castHits?: Map<number, Map<any, number>>;
  storm?: { remaining:number; next:number };
  crawler?: { x:number; y:number; stacks:number; decay:number; cooldown:number; attack:number; angle:number };
  shrines?: ShrineEntity[];
  activeShrines?: Record<string, ActiveShrineBuff>;
  strongboxes?: StrongboxEntity[];
  pendingEchoCasts?: PendingEchoCast[];
  pendingBarrageShots?: PendingBarrageShot[];
  phantasms?: PhantasmMinion[];
  hoveredStrongboxId?: string | null;
  outlawConvoys?: any[];
  outlawChests?: any[];
  outlawActiveBountyId?: string | null;
  outlawPendingConvoyId?: number | null;
  outlawPendingChoices?: any[] | null;
  inOutlawVault?: boolean;
  outlawVaultState?: any;
  outlawHotStreak?: any;
  outlawTargetItemUid?: string | null;
  [key: string]: any;
}
