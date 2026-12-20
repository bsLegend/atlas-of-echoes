import { CURSE_DEFS } from '../data/curses';
import type { ActiveCurse } from '../types';

export function witherMultiplier(e,st=null) {
  return 1+(e.wither>0 ? 0.15 : 0)+(e.withered?.length || 0)*.06*(1+(st?.gear?.witherEffect||0)/100);
}

const neutral = {
  cannotCrit:false,
  fireResDelta:0, coldResDelta:0, lightResDelta:0, chaosResDelta:0, physDrDelta:0,
  physTakenPct:0, projTakenPct:0, dotTakenPct:0, lowLifeTakenPct:0,
  critChanceAdd:0, critMultiAdd:0, flatPhysAdded:0, igniteChanceAdd:0, freezeChanceAdd:0,
  shockChanceAdd:0, bleedChanceAdd:0, stunChanceAdd:0, splitCount:0, lifeOnHit:0,
  manaOnHit:0, leechPct:0, flaskChargesOnHit:0, hasAlchemistMark:false,
  actionSpeedMult:1, ailmentDecayMult:1, dmgDealtMult:1, accuracyMult:1, moveMult:1,
  slow:0, expiry:0, lessDamage:0, lessAccuracy:0, mark:'', punishment:false
};

export function curseBoss(e) {
  return e.isBoss || e.isPinnacleBoss || e.isLeagueBoss || e.rarity==='boss' || e.rarity==='unique' || e.isUnique;
}

export function getEnemyCurseModifiers(e, st?:Record<string,any>) {
  if (!e?.curses?.length && !(e?.debilitatedT>0) && !(e?.malignantMadness>0)) return neutral;
  const m = {...neutral};
  for (const c of (e.curses || []) as ActiveCurse[]) {
    if (c.kind==='hex' && e.hexproof && !c.bypassHexproof && !st?.bypassHexproof) continue;
    if (c.preventCrit || (c.kind==='mark' && st?.masteryFlags?.has('mark_no_crit'))) m.cannotCrit = true;
    if (c.kind==='mark') m.mark = c.id;
    if (c.id==='punishment') m.punishment = true;
    const t = (c.level-1)/19;
    for (const [k,[lo,hi]] of Object.entries(CURSE_DEFS[c.id].values)) {
      const value = k==='lessDamage' && curseBoss(e) ? 10 : lo+(hi-lo)*t;
      const late=Number.isFinite(c.maxDuration) && c.duration<=.5*c.maxDuration && st?.masteryFlags?.has('curse_late');
      m[k] += value*c.effectMult*(late?1+.2/(1+(st.curseEffectPct||0)/100):1);
    }
  }
  m.hasAlchemistMark = m.mark==='alchemists_mark';
  m.splitCount = Math.floor(m.splitCount);
  m.actionSpeedMult = Math.max(0.1,1-m.slow/100);
  m.ailmentDecayMult = 1/(1+m.expiry/100);
  m.accuracyMult = Math.max(0,1-m.lessAccuracy/100)*(m.mark?1-(st?.gear?.markAccuracyLoss||0)/100:1);
  m.dmgDealtMult = Math.max(0,1-m.lessDamage/100);
  if (e.malignantMadness>0) {
    m.actionSpeedMult *= 0.9;
    m.dmgDealtMult *= 0.9;
  }
  if (e.debilitatedT>0) {
    m.dmgDealtMult *= 0.9;
    m.moveMult = 0.8;
  }
  if (e.curses?.length && st?.masteryFlags?.has('curse_hinder')) m.moveMult=Math.min(m.moveMult,.85);
  return m;
}

export function curseTaken(e, m:typeof neutral, element:string, dot=false, projectile=false) {
  const low = e.hp <= e.maxHp*0.5 ? m.lowLifeTakenPct : 0;
  return 1 + (low + (element==='phys' ? m.physTakenPct : 0)
    + (dot ? m.dotTakenPct : projectile ? m.projTakenPct : 0))/100;
}
