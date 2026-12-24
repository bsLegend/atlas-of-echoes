import { SKILLS } from '../data/skills';
import { effectiveSkillLevel } from '../state/gems';
import { clearBladeVortex, runtime, state } from '../state/store';
import { computeSkillCastParams, computeSkillDamageBreakdown, getPlayerStats } from '../state/stats';
import { hitEnemiesInRadius } from './spatial';

const id = 'blade_vortex';

export function bladeInterval(count: number, quality = state.equippedGems[id]?.active.quality || 0) {
  const bv = SKILLS[id].bv;
  const rate = bv.hitRatePerBlade + Math.min(20, Math.max(0, quality)) * 0.0025;
  return bv.baseHitInterval / (1 + rate * count);
}

export function bladeRadius(level: number, mult: number) {
  return (SKILLS[id].range + 5 * Math.floor((level-1) / 7)) * mult;
}

export function addBlades(params: ReturnType<typeof computeSkillCastParams>, level: number, scale: number, triggered: boolean, repeat = false, proxyHit?: Record<string, any>) {
  const p = runtime.player;
  const bv = SKILLS[id].bv;
  const empty = !p.bvBlades.length;
  const seals = !triggered && params.supps.includes('unleash') ? p.unleashSeals || 0 : 0;
  if (seals) {
    p.unleashSeals = 0;
    p.unleashCd = 1;
  }
  p.bvDuration = bv.baseDuration * params.durMult;
  if (!repeat) p.bvProxyHit = proxyHit;
  p.bvRadius = bladeRadius(level, params.aoeMult * (p.bvProxyHit?.fromArcanistBrand ? .6 : 1));
  p.bvSupports = params.supps;
  p.bvScale = scale;
  if (!repeat) p.bvTriggered = triggered;
  let collected=0;
  if (!repeat) for (const f of runtime.effects) {
    if (f.type==='lingering_blade' && f.life>0 && Math.hypot(f.x-p.x,f.y-p.y)<=p.bvRadius) {
      collected++;
      f.life=0;
    }
  }
  const count = 1 + collected + seals + (triggered ? 0 : params.repeatCount);
  for (let i = 0; i < count; i++) p.bvBlades.push(p.bvDuration);
  p.bvBlades.sort((a,b) => a-b);
  while (p.bvBlades.length > bv.maxBlades) p.bvBlades.shift();
  if (empty) p.bvHitTimer = bladeInterval(p.bvBlades.length);
}

export function updateBladeVortex(dt: number, st = getPlayerStats()) {
  const p = runtime.player;
  for (let i = 0; i < p.bvBlades.length; i++) p.bvBlades[i] -= dt;
  while (p.bvBlades[0] <= 1e-9) p.bvBlades.shift();
  const count = p.bvBlades.length;
  if (!count) return clearBladeVortex();

  p.bvSpinAngle += dt * (4.5 + count * 0.85);
  p.bvPulse = Math.max(0, p.bvPulse - dt / 0.09);
  const links = p.bvSupports;
  const level = effectiveSkillLevel(id, st, links);
  const fromArcanistBrand = p.bvProxyHit?.fromArcanistBrand;
  p.bvRadius = bladeRadius(level, computeSkillCastParams(id, st, links, level).aoeMult * (fromArcanistBrand ? .6 : 1));
  p.bvHitTimer -= dt;
  while (p.bvBlades.length && p.bvHitTimer <= 1e-9) {
    p.bvHitTimer += bladeInterval(count);
    p.bvPulse = 1;
    const hit = computeSkillDamageBreakdown(id, st, links, level, { fromArcanistBrand, dmgScale:p.bvScale, weaponRoll:Math.random() });
    hitEnemiesInRadius(p.x, p.y, p.bvRadius, hit.totalDmg, hit.dominantElem, links, id,
      true, p.bvTriggered, hit.dmgMap, { ...p.bvProxyHit, exactRadius:true, originX:p.x, originY:p.y });
  }
}
