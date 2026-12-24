import { SUPPORT_GEMS } from '../data/supports';
import { runtime, state } from '../state/store';
import type { SacredWispProxy, SupportDef } from '../types';
import { isElite } from './ascendancyEffects';
import { castSkill } from './combat';
import { findEnemiesNear } from './spatial';

const RARE_RANGE = 420;
let nextId = 1;

/** Wisps fly in staggered rings around the player's current position. */
export function wispOffset(w: Pick<SacredWispProxy, 'id' | 'orbitAng'>) {
  const r = 45 + 7*Math.sin(w.orbitAng*1.7+w.id*2.1);
  return { x:r*Math.cos(w.orbitAng), y:r*Math.sin(w.orbitAng) };
}

function place(w: SacredWispProxy) {
  const p = runtime.player, at = wispOffset(w);
  w.x = p.x+at.x;
  w.y = p.y+at.y;
}

export function wispDamage(gem: SupportDef, level: number) {
  const { lessDmgBase, lessDmgPerLvl } = gem.sacredWisps;
  return 1-(lessDmgBase+lessDmgPerLvl*(Math.max(1,level)-1))/100;
}

export function wispLimit(gem: SupportDef, st) {
  return gem.sacredWisps.baseMaxWisps+(st.maxSacredWispsBonus || 0);
}

const holdsWand = () => state.equipped.weapon?.weaponType==='wand_1h' && !state.equipped.weapon.bricked;

export function summonWisps(skillId: string, defs: SupportDef[], supps: string[], level: number, st) {
  const gem = defs.find(g => g.sacredWisps);
  if (!gem || !holdsWand()) return;
  const p = runtime.player, wisps = p.sacredWisps ??= [];
  const max = wispLimit(gem,st), life = gem.sacredWisps.wispDurationSec;
  const count = Math.min(max,gem.sacredWisps.baseSummonCount+(st.summonedSacredWispsBonus || 0));
  for (let i=0;i<count;i++) {
    // At the limit the oldest wisp is renewed. It keeps its orbit and attack time,
    // so frequent hits cannot make it fire faster.
    const w = wisps.length<max ? { id:nextId++, x:p.x, y:p.y, attackCd:0,
      orbitAng:(wisps[0]?.orbitAng || 0)+wisps.length*2*Math.PI/max } as SacredWispProxy : wisps.shift();
    Object.assign(w,{ life, maxLife:life, skillId, supps, skLvl:level, dmgMult:wispDamage(gem,level) });
    place(w);
    wisps.push(w);
  }
}

export function updateWisps(dt: number, st) {
  const p = runtime.player;
  if (!p.sacredWisps?.length) return;
  // The oldest go first when a wand that raised the limit is taken off.
  p.sacredWisps = p.sacredWisps.filter(w => (w.life -= dt)>0).slice(-wispLimit(SUPPORT_GEMS.sacred_wisps,st));
  for (const w of p.sacredWisps) {
    // Match the rounding of runtime.skillCds, or a wisp would miss every other attack.
    const remaining = w.attackCd-dt;
    w.attackCd = remaining<1e-9 ? 0 : remaining;
    w.orbitAng += dt*1.9;
    place(w);
  }
}

/** Each ready wisp may repeat the wand attack the player just fired. */
export function echoWisps(skillId: string, defs: SupportDef[], tx: number, ty: number, attackTime: number, st) {
  const p = runtime.player;
  const gem = defs.find(g => g.sacredWisps);
  if (!gem || !p.sacredWisps?.length || !holdsWand() || st.keystones.has('ancestral_bond')) return;
  const ready = p.sacredWisps.filter(w => w.skillId===skillId && w.attackCd<=0);
  if (!ready.length) return;
  const { procChanceNormal, procChanceRareOrUnique } = gem.sacredWisps;
  const elite = findEnemiesNear(p.x,p.y,RARE_RANGE,Infinity).some(e => e.rarity==='unique' || isElite(e));
  const chance = elite ? procChanceRareOrUnique : procChanceNormal;
  // Aim at the player's target, but never at a point inside the orbit.
  const angle = Math.atan2(ty-p.y,tx-p.x), reach = Math.max(140,Math.hypot(tx-p.x,ty-p.y));
  const x = p.x+reach*Math.cos(angle), y = p.y+reach*Math.sin(angle);
  for (const w of ready) {
    if (Math.random()>=chance) continue;
    w.attackCd = attackTime;
    place(w);
    castSkill(skillId,x,y,true,{x:w.x,y:w.y},w.dmgMult,{keepSupps:true,supps:w.supps,fromWisp:true});
  }
}
