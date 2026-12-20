import { runtime } from '../state/store';
import type { StatsMap } from '../types';

type Ailment = 'Bleed'|'Poison'|'Freeze'|'Ignite'|'Chill';
export function avoidsPlayerAilment(st:StatsMap, kind:Ailment) {
  const {gear={},asc={},masteryFlags:flags}=st;
  if (st.purityImmune || st.shrineImpenetrable) return true;
  const elemental=kind!=='Bleed' && kind!=='Poison';
  if (flags?.has('one_ailment')) {
    const p=runtime.player;
    if (kind==='Freeze'||kind==='Chill') {
      if (p.freezeT>0 || p.chillT>0) return true;
    } else if (p.bleedT>0 || p.exilePoison>0 || p.strongboxIgniteT>0) return true;
  }
  if (!elemental && asc.shadowedBlood) return true;
  if (kind==='Poison' && st.keystones?.has('ci')) return true;
  if (kind==='Bleed' && flags?.has('blood_immune')) return true;
  if (kind==='Ignite' && (asc.pyromaniac || asc.tasalioCleansingWater || asc.shadowedBlood ||
      (flags?.has('charge_ignite') && st.effEnd===st.maxEnd))) return true;
  if (kind==='Freeze' && st.seqFreezeImmune) return true;
  if (kind==='Chill' && flags?.has('charge_chill') && st.effFrenzy===st.maxFrenzy) return true;
  if ((kind==='Freeze'||kind==='Chill') && (asc.frigidWake || asc.unstoppable ||
      flags?.has('prot_immune_slow') || st.uniques?.has('kaoms_roots'))) return true;
  const chance=(gear['avoid'+kind]||0)+(elemental?gear.avoidElemental||0:0);
  return chance>=100 || (chance>0 && Math.random()*100<chance);
}

export function clearDamagingAilments(p:StatsMap) {
  p.exilePoison=p.bleedT=p.strongboxIgniteT=0;
}

export function clearPlayerAilments(p:StatsMap) {
  clearDamagingAilments(p);
  p.freezeT=p.chillT=0;
}
