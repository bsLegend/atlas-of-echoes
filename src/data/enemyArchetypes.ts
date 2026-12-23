import type { EnemyAiState, EnemyArchetype } from '../types';

import { getTierMonsterDamage } from './constants';

export interface EnemyArchetypeDef {
  hpMult: number;
  aggroRange: number;
  combatRange: number;
  preferredMinRange: number;
  atkSpeedMult: number;
  baseAtkCd: number;
  dmgMult: number;
  speedMult: number;
  projSpeed: number;
  projRadius: number;
}

export const ENEMY_ARCHETYPES: Record<EnemyArchetype, EnemyArchetypeDef> = {
  melee: {
    hpMult: 1.42,
    aggroRange: 580,
    combatRange: 44,
    preferredMinRange: 0,
    atkSpeedMult: 1.40,
    baseAtkCd: 0.72,
    dmgMult: 0.85,
    speedMult: 1.10,
    projSpeed: 0,
    projRadius: 0
  },
  ranged: {
    hpMult: 1.00,
    aggroRange: 640,
    combatRange: 340,
    preferredMinRange: 175,
    atkSpeedMult: 1.12,
    baseAtkCd: 0.95,
    dmgMult: 0.90,
    speedMult: 1.00,
    projSpeed: 390,
    projRadius: 5.5
  },
  caster: {
    hpMult: 0.75,
    aggroRange: 720,
    combatRange: 470,
    preferredMinRange: 260,
    atkSpeedMult: 0.72,
    baseAtkCd: 1.55,
    dmgMult: 1.25,
    speedMult: 0.92,
    projSpeed: 265,
    projRadius: 9
  }
};

export const RARITY_DAMAGE_MULT: Record<string, number> = {
  normal: 1.0,
  magic: 1.20,
  rare: 1.45,
  league_boss: 1.75,
  boss: 2.0
};

/** Monster damage ignores its type, so chaos hits are halved when they land. Ailments and ground damage are not hits. */
export const ENEMY_CHAOS_HIT_MULT = 0.5;

export const RARITY_SKILL_CD_MULT: Record<string, number> = {
  normal: 1.0,
  magic: 0.85,
  rare: 0.78,
  boss: 0.80
};

export interface MobArchetypeAssignment {
  archetype: EnemyArchetype;
  canLunge: boolean;
  canStrafe: boolean;
}

export const MOB_ARCHETYPE_MAP: Record<string, MobArchetypeAssignment> = {
  vanguard: { archetype: 'melee', canLunge: false, canStrafe: false },
  golem: { archetype: 'melee', canLunge: false, canStrafe: false },
  juggernaut: { archetype: 'melee', canLunge: true, canStrafe: false },
  stalker: { archetype: 'melee', canLunge: true, canStrafe: false },
  bats: { archetype: 'melee', canLunge: true, canStrafe: false },
  archer: { archetype: 'ranged', canLunge: false, canStrafe: true },
  revenant: { archetype: 'ranged', canLunge: false, canStrafe: true },
  cultist: { archetype: 'caster', canLunge: false, canStrafe: true },
  weaver: { archetype: 'caster', canLunge: false, canStrafe: true }
};

// Advance only on successful placements, so clipped packs stay balanced.
export function rollPack(pool: readonly string[], roll = Math.random()): () => string {
  function pick(role: EnemyArchetype) {
    const matches = (type: string) => MOB_ARCHETYPE_MAP[type]?.archetype === role;
    const local = pool.filter(matches);
    const choices = local.length ? local : Object.keys(MOB_ARCHETYPE_MAP).filter(matches);
    return choices[Math.floor(Math.random() * choices.length)];
  }
  const melee = pick('melee');
  if (roll < 0.5) return () => melee;
  const support = pick(roll < 0.75 ? 'ranged' : 'caster');
  // Randomize who leads and gets the extra slot in an odd-sized pack.
  let index = Math.random() < 0.5 ? 0 : 1;
  return () => index++ % 2 === 0 ? melee : support;
}

export function getMobArchetypeConfig(mobType: string): EnemyArchetypeDef & MobArchetypeAssignment {
  const assign = MOB_ARCHETYPE_MAP[mobType] || MOB_ARCHETYPE_MAP.vanguard;
  return {
    ...ENEMY_ARCHETYPES[assign.archetype],
    archetype: assign.archetype,
    canLunge: assign.canLunge,
    canStrafe: assign.canStrafe
  };
}

// Keep T1-4 intact. A reciprocal curve tapers the reduction as base HP growth
// slows in relative terms, so even at level 100 each tier still adds life.
// At T16 the multiplier is 28 / (28 + 12) = 0.70. Apply before deriving ES.
export function rareBossLifeMultiplier(tier: number): number {
  const steps = Math.max(0, Math.min(16, tier || 1) - 4);
  return 28 / (28 + steps);
}

/** T17 hits this much harder than T16, on top of the tier curve that ends there. */
const T17_DAMAGE = 2.5;

export function computeMonsterDamage(opts: {
  tier: number;
  rarity?: string;
  archetype?: EnemyArchetype | 'boss';
  mapStats?: Record<string, any>;
  mods?: Array<{ id: string }>;
}): number {
  const base = getTierMonsterDamage(opts.tier) * (opts.tier > 16 ? T17_DAMAGE : 1);
  const rarityMult = RARITY_DAMAGE_MULT[opts.rarity || 'normal'] ?? 1.0;
  const archMult = opts.archetype === 'boss'
    ? 1.0
    : (ENEMY_ARCHETYPES[opts.archetype || 'melee']?.dmgMult ?? 1.0);

  let addBonus = Math.max(0, Number(opts.mapStats?.dmg) || 0) / 100;
  if (opts.mapStats?.extraElem) addBonus += 0.20;

  const mods = Array.isArray(opts.mods) ? opts.mods : [];
  for (let i = 0; i < mods.length; i++) {
    const id = mods[i]?.id;
    if (id === 'gargantuan') addBonus += 0.25;
    else if (id === 'overcharged') addBonus += 0.20;
    else if (id === 'siphons_flask') addBonus += 0.15;
  }

  const cappedMult = 1 + Math.min(1.15, addBonus);
  return Math.round(base * rarityMult * archMult * cappedMult);
}

export function createEnemyAiFields(mobType: string, isBoss = false) {
  if (isBoss) {
    return {
      archetype: 'caster' as EnemyArchetype,
      ranged: true,
      aggroRange: 860,
      combatRange: 380,
      atkSpeedMult: 1.0,
      canLunge: false,
      canStrafe: false,
      aiState: 'idle' as EnemyAiState,
      aiTimer: 0,
      lungeCooldown: 0,
      lungeTargetX: 0,
      lungeTargetY: 0,
      lungeHitDone: false,
      strafeDir: null as { x: number; y: number } | null,
      skillCooldown: 2.0,
      burstLeft: 0,
      burstTimer: 0,
      burstAngle: 0
    };
  }
  const cfg = getMobArchetypeConfig(mobType);
  return {
    archetype: cfg.archetype,
    ranged: cfg.archetype !== 'melee',
    aggroRange: cfg.aggroRange,
    combatRange: cfg.combatRange,
    atkSpeedMult: cfg.atkSpeedMult,
    canLunge: cfg.canLunge,
    canStrafe: cfg.canStrafe,
    aiState: 'idle' as EnemyAiState,
    aiTimer: 0,
    lungeCooldown: 1.0 + Math.random() * 2.0,
    lungeTargetX: 0,
    lungeTargetY: 0,
    lungeHitDone: false,
    strafeDir: null as { x: number; y: number } | null,
    skillCooldown: 1.5 + Math.random() * 2.5,
    burstLeft: 0,
    burstTimer: 0,
    burstAngle: 0
  };
}
