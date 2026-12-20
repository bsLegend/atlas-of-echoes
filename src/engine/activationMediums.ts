import { SKILLS } from '../data/skills';
import { ACTIVATION_MEDIUMS } from '../data/supports';
import { effectiveSkillLevel } from '../state/gems';
import { linkedMedium } from '../state/mediums';
import { computeSkillCastParams, getPlayerStats } from '../state/stats';
import { runtime, state } from '../state/store';
import { castSkill } from './combat';
import { findEnemiesNear } from './spatial';

interface Trigger {
  uid: string;
  cooldownRemaining: number;
  distanceMovedSinceTrigger: number;
  attacking: boolean;
}

const STRIKE_SKILLS = new Set(['double_strike', 'molten_strike', 'frost_blades']);
const SELF_AOE_SKILLS = new Set([
  'cleave', 'reave', 'ground_slam', 'earthquake', 'bone_shatter',
  'consecrated_nova', 'soul_vortex', 'shock_nova', 'mana_siphon',
  'vortex', 'ice_nova'
]);
const FORWARD_OFFSET_SKILLS = new Set(['cleave', 'ground_slam', 'bone_shatter', 'soul_vortex']);

function triggerRange(sid: string, mediumRange: number) {
  const sk = SKILLS[sid];
  if (!sk) return mediumRange;
  if (STRIKE_SKILLS.has(sid)) return Math.min(mediumRange,(sk.meleeRange||105)+50*(getPlayerStats().gear.strikeRange||0));
  if (SELF_AOE_SKILLS.has(sid)) {
    if ((sid === 'vortex' || sid === 'ice_nova') && runtime.projectiles.some(pr => pr.isFrostbolt)) return mediumRange;
    const st = getPlayerStats();
    const maxSock = state.equippedGems?.[sid]?.active?.sockets || state.skillSockets?.[sid] || 1;
    const supps = (state.skillSupports?.[sid] || []).slice(0, maxSock).filter(Boolean);
    const skLvl = effectiveSkillLevel(sid, st, supps);
    const aoeMult = computeSkillCastParams(sid, st, supps, skLvl)?.aoeMult ?? 1;
    const offset = FORWARD_OFFSET_SKILLS.has(sid) ? 68 : sid === 'earthquake' ? 75 : 20;
    return Math.min(mediumRange, Math.round(sk.range * aoeMult + offset));
  }
  return mediumRange;
}

const timers = new Map<string, Trigger>();
let grid: typeof runtime.grid = null;
let lastX = 0, lastY = 0, stationary = 0;

export function updateActivationMediums(dt: number) {
  const p = runtime.player;
  runtime.resoluteReduction = 0;
  if (runtime.mode !== 'map' || p.hp <= 0 || grid !== runtime.grid) {
    timers.clear();
    stationary = 0;
    grid = runtime.grid;
    lastX = p.x;
    lastY = p.y;
    if (runtime.mode !== 'map' || p.hp <= 0) return;
  }
  const moved = Math.hypot(p.x - lastX, p.y - lastY);
  lastX = p.x;
  lastY = p.y;
  stationary = moved ? 0 : stationary + dt;
  for (const sid of timers.keys()) {
    if (!state.hotbar.includes(sid) || !linkedMedium(sid)) timers.delete(sid);
  }
  if (!state.hotbar.some(sid => sid && linkedMedium(sid))) return;

  for (const sid of new Set(state.hotbar)) {
    if (!sid || p.hp <= 0 || grid !== runtime.grid) continue;
    const gem = linkedMedium(sid);
    if (!gem) continue;
    let timer = timers.get(sid);
    if (timer?.uid !== gem.uid) {
      timer = { uid:gem.uid, cooldownRemaining:0, distanceMovedSinceTrigger:0, attacking:false };
      timers.set(sid, timer);
    }
    const still = gem.mediumId === 'still_attack';
    timer.cooldownRemaining = Math.max(0, timer.cooldownRemaining - dt);
    timer.distanceMovedSinceTrigger += moved;
    if (p.freezeT > 0 || (still && stationary < 0.1)) {
      timer.attacking = false;
      continue;
    }
    if (timer.cooldownRemaining <= 1e-8) {
      timer.attacking = false;
      const range = triggerRange(sid, ACTIVATION_MEDIUMS[gem.mediumId].range);
      let target, best = Infinity;
      for (const e of findEnemiesNear(p.x, p.y, range, Infinity)) {
        const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
        if (d < best) { best = d; target = e; }
      }
      if (!target) continue;
      const bonus = gem.mediumId === 'rhythm'
        ? Math.min(gem.moveDmgCap, Math.floor(timer.distanceMovedSinceTrigger / 40) * gem.moveDmgPerStep)
        : still ? gem.stillMoreDmg : 0;
      // Use the ordinary cast pipeline so skill cooldowns, charges, supports and mana all apply.
      const cast = castSkill(sid, target.x, target.y, false, null, 1 + bonus / 100, { fromMedium:true });
      if (!cast) continue;
      timer.cooldownRemaining = still ? cast.effectiveCd : cast.windCooldown || gem.triggerInterval;
      timer.distanceMovedSinceTrigger = 0;
      timer.attacking = true;
    }
    if (still && timer.attacking && p.x === lastX && p.y === lastY) {
      runtime.resoluteReduction = Math.max(runtime.resoluteReduction, gem.stillDmgReduction);
    }
  }
}
