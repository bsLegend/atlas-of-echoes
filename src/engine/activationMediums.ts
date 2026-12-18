import { ACTIVATION_MEDIUMS } from '../data/supports';
import { linkedMedium } from '../state/mediums';
import { runtime, state } from '../state/store';
import { castSkill } from './combat';
import { findEnemiesNear } from './spatial';

interface Trigger {
  uid: string;
  cooldownRemaining: number;
  distanceMovedSinceTrigger: number;
  attacking: boolean;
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
    if (!state.hotbar.includes(sid) || !state.activationMediumUid[sid]) timers.delete(sid);
  }
  if (!state.hotbar.some(sid => sid && state.activationMediumUid?.[sid])) return;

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
      const range = ACTIVATION_MEDIUMS[gem.mediumId].range;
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
