import { effectiveSkillLevel } from '../state/gems';
import { SKILLS } from '../data/skills';
import { isSupportCompatible } from '../data/supports';
import { runtime, state } from '../state/store';
import type { Enemy } from '../types';
import { ailmentRevision, takenDebuffs, tickEnemyAilments } from './ailments';
import type { calculateDamage, DamageInput, Cast } from './damageJobs';
import { WorkerQueue } from './jobs';
import { chaosBonuses } from './passiveCombat';
import { INCREASE_RATIO, AILMENT_BASE, calculateSkillDamage, scaleDmgMap } from './skillDamage';

type Output = ReturnType<typeof calculateDamage>;
const worker = new WorkerQueue<DamageInput, Output>(
  () => new Worker(new URL('./damage.worker.ts', import.meta.url), { type:'module', name:'Damage' })
);

// Project only the inputs used by non-tooltip damage. A changed input causes
// synchronous calculation on that cast, never a wait for a worker response.
function snapshot(st) {
  const p = runtime.player;
  const { heraldMoreDmg, rawFlatDmg, physAsExtraFire, seqPhysExtra, seqNonChaosAsChaos, shrineExtraChaosPct,
    conv, keystones, effFrenzy, frenzyDamage, keystoneEffect, masteryFlags, moreSpellDmg,
    shrineMoreDmg, lifetapActive, infusionActive, rage, seqMoreElem, seqMorePhys,
    seqMeleeAoeDmg, spellIncrease, dmgPct, physDmgPct, elemDmgPct, fireDmgPct, coldDmgPct, lightDmgPct,
    brandDmgPct, totemDmgPct, chaosDmgPct, season } = st;
  return {
    stats:{
      addedSpellColdMin:st.addedSpellColdMin, addedSpellColdMax:st.addedSpellColdMax,
      addedSpellLightMin:st.addedSpellLightMin, addedSpellLightMax:st.addedSpellLightMax,
      maxMp:st.maxMp, maxEs:st.maxEs, skillsCostEs:st.skillsCostEs, skillCostMult:st.skillCostMult,
      str:st.str, classDamage:st.classDamage, effPower:st.effPower, effEnd:st.effEnd, effectiveMaxMp:st.effectiveMaxMp, manaCost:st.manaCost,
      gear:st.gear, uniques:st.uniques, omniMore:st.omniMore, squireActive:st.squireActive, attackIncrease:st.attackIncrease,
      heraldMoreDmg, rawFlatDmg, physAsExtraFire, seqPhysExtra, seqNonChaosAsChaos, shrineExtraChaosPct,
      conv, keystones, effFrenzy, frenzyDamage, keystoneEffect, masteryFlags, moreSpellDmg,
      shrineMoreDmg, lifetapActive, infusionActive, rage, seqMoreElem, seqMorePhys,
      seqMeleeAoeDmg, spellIncrease, dmgPct, physDmgPct, elemDmgPct, fireDmgPct, coldDmgPct, lightDmgPct,
      brandDmgPct, totemDmgPct, chaosDmgPct, season, asc:{ sanguimancy:st.asc.sanguimancy, druidicChampion:st.asc.druidicChampion, pyromanticPact:st.asc.pyromanticPact } },
    player:{ rfActive:p.rfActive, rfMore:p.rfMore, soulCharges:p.soulCharges, trinityTimer:Number(p.trinityTimer>0), momentumTimer:Number(p.momentumTimer>0),
      momentumStacks:p.momentumStacks, hp:p.hp, maxHp:p.maxHp, es:p.es, maxEs:p.maxEs,
      esLeechT:Number(p.esLeechT>0), innervationT:Number(p.innervationT>0), intensityStacks:p.intensityStacks,
      trinityResonance:p.trinityResonance, traumaSupportStacks:p.traumaSupportStacks }
  };
}

function keyOf(value: unknown) {
  return JSON.stringify(value, (_,v) => v instanceof Set ? Array.from(v) : v);
}

let ready: { key:string; casts:Cast[]; results:Output['skills'] };
let pending = false;
let generation = 0;
const preparedDots = new WeakMap<Enemy, {
  generation:number; dt:number; yoke:boolean; moving:boolean; revision:number;
  original:Enemy['ailments']; wither:number; vulnerability:number; physDr:number; debuffs:number;
  mods:Enemy['mods']; expMods:Enemy['expMods']; result:Output['dots'][number];
}>();

export function prepareDamage(st, dt:number) {
  const step = ++generation;
  if (!worker.active || pending || runtime.mode !== 'map') return;
  const casts: Cast[] = [];
  for (const id of state.hotbar) {
    const sk = SKILLS[id];
    if (st.uniques.has('voidforge')) break;
    // Weapon attacks roll their local range per cast and cannot reuse a cached hit.
    if (!sk || sk.doesNotHit || sk.type==='wall' || sk.type==='rf' || !sk.dmg || sk.bv || sk.tags.includes('Attack') || sk.kind === 'attack') continue;
    const sockets = Math.max(1, Math.min(5, state.skillSockets[id] || 1));
    const supports = (state.skillSupports[id] || []).slice(0,sockets).filter(g => g && isSupportCompatible(sk,g,state.skillSupports[id].slice(0,sockets)));
    const level = effectiveSkillLevel(id, st, supports);
    casts.push({ id, supports, level });
  }
  const context = snapshot(st);
  const key = keyOf(context);
  const changed = !ready || key !== ready.key || keyOf(casts) !== keyOf(ready.casts);
  const yoke = st.uniques.has('yoke');
  const input: DamageInput = { dt, yoke, dots:[], skills:changed ? { ...context, casts } : undefined };
  const targets = [];
  // postMessage clones both ways. Bound that cost even when a whole pack
  // has thousands of stacks. resolveAilments ticks the rest locally.
  let remaining = 512;
  for (const e of runtime.enemies) {
    if (remaining < 8) break;
    const a = e.ailments;
    // Small stacks are cheaper to resolve locally than to copy between threads.
    if (e.dead || e.inStasis || e.ruptureT>0 || e.curses?.length || e.withered?.length || !a || a.instances.length < 8) continue;
    if (a.instances.length > remaining) continue;
    remaining -= a.instances.length;
    const moving = a.lastX !== e.x || a.lastY !== e.y;
    const { wither, vulnerability, physDr } = e;
    const enemy = { ailments:a, wither, vulnerability, physDr, intimidatedT:e.intimidatedT, ashCoverT:e.ashCoverT, mods:e.mods?.map(m=>({id:m.id})),
      expMods:e.expMods?.map(m=>({danger:m.danger})) };
    input.dots.push({enemy, moving});
    targets.push({ e, original:a, revision:ailmentRevision(a), moving, wither, vulnerability, physDr, debuffs:takenDebuffs(e),
      mods:e.mods, expMods:e.expMods });
  }
  if (!changed && !targets.length) return;
  pending = true;
  worker.send(input, output => {
    pending = false;
    if (!output) return;
    if (output.skills) ready = { key, casts, results:output.skills };
    if (generation !== step) return;
    targets.forEach(({e,...target},i) => preparedDots.set(e, {
      ...target, generation:step, dt, yoke, result:output.dots[i]
    }));
  });
}

export function resolveAilments(e:Enemy, dt:number, moving:boolean, st) {
  const next = preparedDots.get(e);
  const chaos = st.tree && e.ailments?.instances.some(i=>i.type==='poison' || i.type==='decay') ? chaosBonuses(st,e) : undefined;
  // Prepared ticks know nothing about the player's bonuses.
  if (next && !chaos?.res && !st.tree?.a(61355) && !st.tree?.a(15616)) {
    preparedDots.delete(e);
    if (!e.ruptureT && !e.curses?.length && !e.withered?.length && next.generation === generation && next.dt === dt && next.moving === moving &&
        next.original === e.ailments && next.revision === ailmentRevision(e.ailments) &&
        next.mods === e.mods && next.expMods === e.expMods &&
        next.wither === e.wither && next.vulnerability === e.vulnerability &&
        next.physDr === e.physDr && next.debuffs === takenDebuffs(e) && next.yoke === st.uniques.has('yoke')) {
      e.ailments = next.result.ailments;
      e.ailments.lastX = e.x;
      e.ailments.lastY = e.y;
      return next.result.damage;
    }
  }
  return tickEnemyAilments(e,dt,moving,st,chaos);
}

export function castDamage(id:string, st, supports:string[], level:number, dmgScale=1, baseScale=dmgScale) {
  const sk = SKILLS[id];
  const weaponRoll = st.weapon && (sk?.kind === 'attack' || sk?.tags.includes('Attack')) ? Math.random() : undefined;
  if (weaponRoll == null && ready && dmgScale > 0 && !st.uniques?.has('voidforge')) {
    const index = ready.casts.findIndex(c => c.id === id && c.level === level &&
      c.supports.length === supports.length && c.supports.every((g,i)=>g === supports[i]));
    if (index >= 0 && keyOf(snapshot(st)) === ready.key) {
      const result = ready.results[index];
      // Each prepared spell roll is valid for one cast only.
      if (sk.baseMin!=null) ready.casts[index] = {...ready.casts[index],id:''};
      // Structured cloning omits symbol keys. Give every cast its own damage map.
      const base = scaleDmgMap(result.base, baseScale);
      const dmgMap = scaleDmgMap(result.dmgMap, dmgScale);
      Object.assign(dmgMap, { [AILMENT_BASE]:base });
      if (result.perIncrease) Object.assign(dmgMap,{[INCREASE_RATIO]:result.perIncrease});
      return { ...result, totalDmg:result.totalDmg*dmgScale, base, dmgMap };
    }
  }
  return calculateSkillDamage(runtime.player, id, st, supports, level, { dmgScale, baseScale, quality:state.equippedGems?.[id]?.active.quality, weaponRoll:weaponRoll ?? (sk?.baseMin!=null ? Math.random() : undefined) });
}
