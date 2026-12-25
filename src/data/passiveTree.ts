import { STAT_META } from './statsMeta';
import { state } from '../state/store';
import { tree, MASTERY_POOLS } from './passiveTreeLoader';
export { MASTERY_POOLS };

// Preserve export IDs for saves and constant-time lookup. Iterate the dense list for drawing.
// Refund retired allocations before save validation discards unknown IDs.
export const RETIRED_PASSIVES = new Set([
  38772,19730,58336,16602,41137,46761,50734,26763,26820,
  50038,61039,49481,16882,43491,41420,45246,61573,37425,
  34625,47321,12415,13231,23886,12215,63138,27323,11689,13573,
  58603,1722,20142,34225,20167,5129,32477,37887,31438,7153,
  62490,28424,4573,20127,56922,34144,36371,58288,49779,45657,
]);
export const PASSIVE_NODES = [];
export const PASSIVE_WHEELS = [];
for (const node of tree) {
  PASSIVE_NODES[node.id] = node;
  if (node.type==='mastery') PASSIVE_WHEELS[node.wheelId] = node;
}

export function getMasteryEffect(catId, effId) {
  const pool = MASTERY_POOLS[catId];
  return pool ? (pool.effects.find(e => e.id === effId) || null) : null;
}

export function getAllocatedMasteryEffectIds(excludeNodeId = null, save = state) {
  const used = new Set();
  if (!save || !save.allocatedMasteries) return used;
  const allocSet = new Set((save.allocatedNodes || []).map(Number));
  Object.entries(save.allocatedMasteries).forEach(([nidStr, effId]) => {
    const nid = Number(nidStr);
    if (excludeNodeId !== null && nid === excludeNodeId) return;
    if (allocSet.has(nid) && effId) used.add(effId);
  });
  return used;
}

export function fmtStats(s) {
  const p = [];
  if (s.hp) p.push(`+${s.hp} Life`);
  if (s.hpPct) p.push(`+${s.hpPct}% Max Life`);
  if (s.mp) p.push(`+${s.mp} Mana`);
  if (s.es) p.push(`+${s.es} ES`);
  if (s.esRecharge) p.push(`+${s.esRecharge}% ES Recharge`);
  if (s.esPct) p.push(`+${s.esPct}% Max ES`);
  if (s.dmg) p.push(`+${s.dmg} Dmg`);
  if (s.dmgPct) p.push(`+${s.dmgPct}% Global Dmg`);
  if (s.physDmgPct) p.push(`+${s.physDmgPct}% Phys Dmg`);
  if (s.fireDmgPct) p.push(`+${s.fireDmgPct}% Fire Dmg`);
  if (s.coldDmgPct) p.push(`+${s.coldDmgPct}% Cold Dmg`);
  if (s.lightDmgPct) p.push(`+${s.lightDmgPct}% Lightning Dmg`);
  if (s.chaosDmgPct) p.push(`+${s.chaosDmgPct}% Chaos Dmg`);
  if (s.convPhysToFire) p.push(`+${s.convPhysToFire}% Phys → Fire`);
  if (s.convPhysToCold) p.push(`+${s.convPhysToCold}% Phys → Cold`);
  if (s.convPhysToLight) p.push(`+${s.convPhysToLight}% Phys → Light`);
  if (s.convLightToCold) p.push(`+${s.convLightToCold}% Light → Cold`);
  if (s.convLightToFire) p.push(`+${s.convLightToFire}% Light → Fire`);
  if (s.convColdToFire) p.push(`+${s.convColdToFire}% Cold → Fire`);
  if (s.convElemToChaos) p.push(`+${s.convElemToChaos}% Elem → Chaos`);
  if (s.crit) p.push(`+${s.crit}% Crit`);
  if (s.critMulti) p.push(`+${s.critMulti}% Crit Multi`);
  if (s.atkSpd) p.push(`+${s.atkSpd}% Speed`);
  if (s.speed) p.push(`+${s.speed} Move Spd`);
  if (s.cdr) p.push(`+${s.cdr}% Cooldown Rec`);
  if (s.leech) p.push(`+${s.leech}% Leech`);
  if (s.aoe) p.push(`+${s.aoe}% AoE`);
  if (s.res) p.push(`+${s.res}% All Res`);
  if (s.maxRes) p.push(`+${s.maxRes}% Max Res`);
  if (s.armor) p.push(`+${s.armor} Armor`);
  if (s.armorPct) p.push(`+${s.armorPct}% Armor`);
  if (s.evaPct) p.push(`+${s.evaPct}% Evasion`);
  if (s.eva) p.push(`+${s.eva} Evasion`);
  if (s.dodge) p.push(`+${s.dodge}% Dodge`);
  if (s.physDr) p.push(`+${s.physDr}% Phys DR`);
  if (s.lifeOnKill) p.push(`+${s.lifeOnKill} Life on Kill`);
  if (s.manaOnKill) p.push(`+${s.manaOnKill} Mana on Kill`);
  if (s.esOnKill) p.push(`+${s.esOnKill} ES on Kill`);
  if (s.hpRegen) p.push(`+${s.hpRegen} Life/s`);
  if (s.mpRegen) p.push(`+${s.mpRegen} Mana/s`);
  for (const key of Object.keys(s)) {
    const meta = STAT_META[key];
    if (meta?.role==='Passive') p.push('+'+s[key]+'% '+meta.label);
  }
  if (s.dotMulti) p.push(`+${s.dotMulti}% DoT Multi`);
  if (s.extraProj) p.push(`+${s.extraProj} Extra Proj`);
  if (s.projChain) p.push(`+${s.projChain} Additional Chain${s.projChain===1?'':'s'}`);
  if (s.projFork) p.push(`+${s.projFork} Proj Fork`);
  if (s.explodePct) p.push(`+${s.explodePct}% Explode on Kill`);
  if (s.resEff) p.push(`+${s.resEff}% Reservation Eff`);
  if (s.skillLvl) p.push(`+${s.skillLvl} All Skill Levels`);
  if (s.manaCost) p.push(`${s.manaCost > 0 ? '+' : ''}${s.manaCost} Mana Cost`);
  if (s.iiq) p.push(`+${s.iiq}% IIQ`);
  if (s.iir) p.push(`+${s.iir}% IIR`);
  if (s.maxEnd) p.push(`+${s.maxEnd} Max Endurance Charge`);
  if (s.maxFrenzy) p.push(`+${s.maxFrenzy} Max Frenzy Charge`);
  if (s.maxPower) p.push(`+${s.maxPower} Max Power Charge`);
  if (s.chargeDurPct) p.push(`+${s.chargeDurPct}% Charge Duration`);
  if (s.endOnHit) p.push(`+${s.endOnHit}% Endurance on Hit`);
  if (s.endOnKill) p.push(`+${s.endOnKill}% Endurance on Kill`);
  if (s.frenzyOnKill) p.push(`+${s.frenzyOnKill}% Frenzy on Kill`);
  if (s.frenzyOnHit) p.push(`+${s.frenzyOnHit}% Frenzy on Hit`);
  if (s.frenzyOnShatter) p.push(`+${s.frenzyOnShatter}% Frenzy on Shatter`);
  if (s.powerOnCrit) p.push(`+${s.powerOnCrit}% Power on Crit`);
  if (s.powerOnKill) p.push(`+${s.powerOnKill}% Power on Kill`);
  return p.join(', ');
}
