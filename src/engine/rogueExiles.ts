import { TILE_SIZE } from '../data/constants';
import { ATLAS_BASE_SPAWN_CHANCE } from '../data/atlasTree';
import { computeMonsterDamage, createEnemyAiFields, getMobArchetypeConfig } from '../data/enemyArchetypes';
import { RARE_MODS } from '../data/rareMods';
import { EXILE_CONVERSIONS, EXILE_SHRINES, ROGUE_EXILES } from '../data/rogueExiles';
import { runtime } from '../state/store';
import type { Enemy, RogueExileMeta } from '../types';
import { addEnemy, fits } from './placement';
import { computeMobBaseHp } from './mapGen';

type Bonuses = Record<string, number | boolean>;
const pick = <T>(pool: readonly T[]) => pool[Math.floor(Math.random() * pool.length)];
const roll = (chance: number | boolean = 0) => Math.random() * 100 < Number(chance);
let serial = 0;

export function wildExileCount(chance: number) {
  return Math.floor(chance / 100) + Number(roll(chance % 100));
}

function createExile(x: number, y: number, meta: RogueExileMeta, mods: Enemy['mods'], baseLife: number) {
  const kit = ROGUE_EXILES.find(k => k.id === meta.exileId)!;
  const has = (id: string) => mods.some(m => m.id === id);
  const arch = getMobArchetypeConfig(kit.type);
  const hp = baseLife * (1 + meta.giantStage * 0.75);
  const es = hp * ((has('arcane_es') ? 0.45 : 0) + (has('magma_barrier') ? 0.35 : 0) + (kit.id === 'magnus' ? 0.3 : 0));
  const haste = (meta.isPossessed ? 1.25 : 1) * (has('hasted') ? 1.35 : 1) * (has('overcharged') ? 1.18 : 1);
  const turbo = 1 + (runtime.mapStats.turbo || 0) / 100;
  const damage = computeMonsterDamage({ tier:runtime.mapTier, rarity:'rare', archetype:arch.archetype, mapStats:runtime.mapStats, mods });
  const mob: Enemy = {
    ...createEnemyAiFields(kit.type), id:800000000 + ++serial, type:kit.type, name:'[Exile] ' + kit.name,
    rarity:'unique', rogueExile:meta, shrineBuffId:meta.shrineBuff, mods, x, y,
    hp, maxHp:hp, es, maxEs:es, r:20 * (1 + meta.giantStage * 0.3),
    speed:135 * arch.speedMult * haste * turbo, atkSpeedMult:haste * turbo,
    dmg:damage * kit.damage * (meta.isPossessed ? 1.3 : 1), atkCd:0.6,
    combatRange:kit.range, canLunge:kit.id === 'xandro', soulStacks:0, modTimer:2.5,
    magmaBarrierActive:has('magma_barrier'), burn:0, chill:0, shock:0, poison:0, bleed:0, hitFlash:0
  };
  addEnemy(mob);
  return mob;
}

export function spawnExiles(rooms: {cx:number; cy:number}[], boss: Enemy, atlas: Bonuses, baseHp: number) {
  const tier = runtime.mapTier;
  function spawn(x: number, y: number, guard = false) {
    const kit = pick(ROGUE_EXILES);
    const exceptional = tier >= 12 && roll(atlas.exileExceptionalChance);
    const pool = [...RARE_MODS];
    const mods = exceptional ? Array.from({length:2}, () => pool.splice(Math.floor(Math.random()*pool.length), 1)[0]) : [];
    const meta: RogueExileMeta = {
      exileId:kit.id, classId:kit.classId, color:kit.color, isBodyguard:guard,
      isExceptional:exceptional, isPossessed:exceptional || (!guard && !!atlas.exilePossessed),
      hasAdditionalRewards:guard || (!!atlas.exileTrader && roll(50)),
      giantStage:!guard && roll(atlas.exileGiantChance) ? 2 : 0,
      shrineBuff:exceptional ? pick(EXILE_SHRINES) : undefined,
      rewardConversion:exceptional ? pick(EXILE_CONVERSIONS) : 'none'
    };
    const rareLife = baseHp * getMobArchetypeConfig(kit.type).hpMult * 4.4;
    const life = rareLife * (1.25 + 3.25 * (tier - 1) / 15) * (atlas.exileTrader ? 2 : 1)
      * (mods.some(m => m.id === 'extra_life') ? 1.65 : 1) * (mods.some(m => m.id === 'gargantuan') ? 1.55 : 1);
    return createExile(x,y,meta,mods,life);
  }
  const invasion = roll(atlas.exileRuckusChance);
  const count = wildExileCount(ATLAS_BASE_SPAWN_CHANCE + Number(atlas.exileChance || 0)) + (invasion ? 20 : 0);
  const available = [...rooms];
  for (let i = 0; i < count && rooms.length; i++) {
    if (!available.length) available.push(...rooms);
    const room = available.splice(Math.floor(Math.random()*available.length), 1)[0];
    const mob = spawn((room.cx+0.5)*TILE_SIZE, (room.cy+0.5)*TILE_SIZE);
    if (roll(atlas.exilePairChance)) spawn(mob.x + 60, mob.y);
  }
  if (roll(atlas.exileBodyguardChance)) {
    for (const sign of [-1,1]) spawn(boss.x + sign*128, boss.y, true);
  }
  return invasion;
}

/** Spawns a linked squad with mixed roles that hunts the player. A champion leads it, far faster and with one more modifier. */
export function spawnExileSquad(x: number, y: number, squad: number, count: number, champion: boolean) {
  const baseHp = computeMobBaseHp(runtime.monsterLevel, 1 + runtime.mapStats.hp / 100);
  const melee = ROGUE_EXILES.filter(k => k.range <= 210), ranged = ROGUE_EXILES.filter(k => k.range > 210);
  const kits = [pick(melee), pick(ranged)];
  while (kits.length < count) {
    const kit = pick(ROGUE_EXILES);
    if (!kits.includes(kit)) kits.push(kit);
  }
  return kits.map((kit, i) => {
    const lead = champion && !i, pool = [...RARE_MODS];
    const mods = Array.from({ length:1 + Math.floor(Math.random() * 2) + Number(lead) }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    const has = (id: string) => mods.some(m => m.id === id);
    const angle = i / count * 2 * Math.PI, reach = [70, 45, 0].find(r => fits(x + r * Math.cos(angle), y + r * Math.sin(angle), 20)) ?? 0;
    const life = baseHp * getMobArchetypeConfig(kit.type).hpMult * 4.4 * 4.5 * 1.4 * (has('extra_life') ? 1.65 : 1) * (has('gargantuan') ? 1.55 : 1);
    const mob = createExile(x + reach * Math.cos(angle), y + reach * Math.sin(angle), {
      exileId:kit.id, classId:kit.classId, color:kit.color, isBodyguard:false, isExceptional:false, isPossessed:lead,
      hasAdditionalRewards:lead, giantStage:0, rewardConversion:'none'
    }, mods, life);
    mob.speed *= lead ? 1.7 : 1.3;
    mob.atkSpeedMult! *= lead ? 2 : 1.3;
    if (lead) mob.name = '[Empowered] ' + kit.name;
    return Object.assign(mob, { echoSquad:squad, ailmentResistance:.3, hunter:true });
  });
}

export function splitExile(parent: Enemy) {
  const meta = parent.rogueExile;
  if (!meta?.giantStage) return;
  const baseLife = parent.maxHp / (1 + meta.giantStage * 0.75);
  const stage = meta.giantStage === 2 ? 1 : 0;
  const before = runtime.enemies.length;
  for (const sign of [-1,1]) {
    const {x,y} = parent;
    // Change axis on the second split so the two inner grandchildren don't coincide.
    const first = runtime.enemies[before];
    const radius = 20 * (1 + stage*0.3);
    const axis = (stage ? 0 : Math.PI/2) + (sign < 0 ? Math.PI : 0);
    let point = {x:x+48*sign,y};
    search: for (const distance of [48,64,96,24,8]) {
      for (let i=0; i<8; i++) {
        const angle = axis + i*Math.PI/4;
        const px = x + Math.round(Math.cos(angle)*distance);
        const py = y + Math.round(Math.sin(angle)*distance);
        if (first && Math.hypot(first.x-px, first.y-py) < Math.min(distance,2*radius)) continue;
        if (!fits(px,py,radius)) continue;
        point = {x:px,y:py};
        break search;
      }
    }
    createExile(point.x,point.y,{ ...meta, giantStage:stage },[...parent.mods],baseLife);
  }
  runtime.totalMapMobs += runtime.enemies.length - before;
}

export function spawnStrongboxExile(x: number, y: number, strongboxId: string): Enemy {
  const tier = runtime.mapTier || 1;
  const kit = pick(ROGUE_EXILES);
  const pool = [...RARE_MODS];
  const mods = Array.from({ length: 2 }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  const meta: RogueExileMeta = {
    exileId: kit.id,
    classId: kit.classId,
    color: kit.color,
    isBodyguard: false,
    isExceptional: false,
    isPossessed: false,
    hasAdditionalRewards: true,
    giantStage: 0,
    rewardConversion: 'none'
  };
  const baseHp = computeMobBaseHp(runtime.monsterLevel || 1, 1 + (runtime.mapStats?.hp || 0) / 100);
  const rareLife = baseHp * getMobArchetypeConfig(kit.type).hpMult * 4.4;
  const life = rareLife * (1.25 + 3.25 * (tier - 1) / 15)
    * (mods.some(m => m.id === 'extra_life') ? 1.65 : 1)
    * (mods.some(m => m.id === 'gargantuan') ? 1.55 : 1);
  const mob = createExile(x, y, meta, mods, life);
  mob.strongboxId = strongboxId;
  return mob;
}
