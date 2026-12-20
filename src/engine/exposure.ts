import { runtime } from '../state/store';
import type { StatsMap } from '../types';
import { ascCombat } from './ascendancyEffects';

const elements = ['fire','cold','light'] as const;
type Element = typeof elements[number];
export type ExposureState = Partial<Record<Element,Map<number,number>>>;

// A weaker reapplication can outlast the strongest reduction. Refresh only equal magnitudes.
export function inflictExposure(enemy:object, element:Element, st:StatsMap, base=10) {
  const clock=ascCombat();
  let active=clock.exposures.get(enemy);
  if (!active) clock.exposures.set(enemy,active={});
  const extra=(st.asc.mastermindOfDiscord?25:0)+(element==='fire' && st.masteryFlags.has('fire_exposure')?5:0);
  const magnitude=Math.max(base+extra,st.masteryFlags.has('exposure_floor')?18:0);
  (active[element]??=new Map()).set(magnitude,clock.time+4);
  clock.timers.exposure=clock.time+4;
}

export function exposureReduction(enemy:object, element:Element) {
  const clock=ascCombat();
  const values=clock.exposures.get(enemy)?.[element];
  let strongest=0;
  if (values) for (const [amount,until] of values) {
    if (until<=clock.time) values.delete(amount);
    else strongest=Math.max(strongest,amount);
  }
  return strongest/100;
}

export function exposeOnHit(enemy:object,hit:StatsMap,st:StatsMap) {
  if (st.keystones.has('elemental_equilibrium') && elements.some(k=>hit[k]>0)) {
    for (const k of elements) {
      if (hit[k]>0) ascCombat().exposures.get(enemy)?.[k]?.clear();
      else inflictExposure(enemy,k,st,25);
    }
  } else if (hit.cold>0 && st.masteryFlags.has('cold_exposure') && Math.random()<.1) {
    inflictExposure(enemy,'cold',st);
  }
}

export function fireDotResistanceMultiplier(e:StatsMap,st:StatsMap,curseDelta:number) {
  const p=runtime.player;
  if (st.asc?.ramakoSunsLight && p.stationaryT>0 && Math.hypot(e.x-p.x,e.y-p.y)<=240) return 1.2;
  return (e.mods?.some(m=>m.id==='elem_resistant') ? .6 : 1)+exposureReduction(e,'fire')
    +(e.ailments?.scorchEffect||0)+(e.ailments?.combustion||0)+curseDelta/100;
}
