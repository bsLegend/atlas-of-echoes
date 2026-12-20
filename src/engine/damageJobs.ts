import { tickEnemyAilments, type DotTarget } from './ailments';
import { calculateSkillDamage } from './skillDamage';

export type Cast = { id: string; supports: string[]; level: number };
export type DamageInput = {
  skills?: { stats: Record<string, any>; player: Record<string, any>; casts: Cast[] };
  dots: { enemy: DotTarget; moving: boolean }[];
  dt: number;
  yoke: boolean;
};

export function calculateDamage(input: DamageInput) {
  const { skills, dots, dt, yoke } = input;
  const stats = { uniques:new Set(yoke ? ['yoke'] : []) };
  return {
    skills: skills?.casts.map(cast =>
      calculateSkillDamage(skills.player, cast.id, skills.stats, cast.supports, cast.level,{weaponRoll:Math.random()})),
    dots: dots.map(({enemy, moving}) => ({
      damage:tickEnemyAilments(enemy, dt, moving, stats), ailments:enemy.ailments
    }))
  };
}
