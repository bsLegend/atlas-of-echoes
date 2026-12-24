import { DELIRIUM_BONUSES } from "../data/leagues";
import { PACTSPIRITS, PET_TRIGGER_CHANCES } from '../data/pactspirits';

import { runtime, state } from '../state/store';

import { showPetActivationBanner } from '../ui/modals/gachaModal';



export function getPetTriggerChance(c = 0) {
  return PET_TRIGGER_CHANCES[Math.max(0, Math.min(6, c || 0))];
}

export function computePetBonusesForIds(petIds: any[] = []): Record<string, any> {
  const b: Record<string, any> = {
    overrealmIiq:0, overrealmIir:0, overrealmEmpower:0, overrealmAdvance:0, overrealmTime:0,
    overrealmRolls:0, overrealmKeeperRolls:0, overrealmFirstOrange:0,
    iiq:0, iir:0, xpBonus:0,
    uniqueChance:0, uniqueTierBoost:0, bossUniqueBoost:0, t0WeightMult:0, bossExtraRoll:0, rollBonus:0,
    currencyMult:0, highCurBoost:0, chaosAlchBoost:0, divineWeightBoost:0, goldBoost:0,
    gemDropBoost:0, coreDropBoost:0,
    breachDensity:0, breachSplinter:0, breachTierBoost:0, breachDur:0, breachHands:0, extraBreaches:0,
    abyssDensity:0, abyssEyeBonus:0, abyssTroveRolls:0, abyssXp:0, abyssPits:0, abyssGemTrove:false,
    ritualTribute:0, ritualDiscount:0, ritualUniqueBoost:0, ritualPack:0, ritualFreeRerolls:0, ritualSlots:0, ritualHighTier:false,
    legionDensity:0, legionSplinter:0, legionTierBoost:0, legionDur:0, legionHoards:0, legionSergeants:0, extraLegions:0,
    expeditionArtifacts:0, expeditionRadius:0, expeditionTierBoost:0, expeditionExplosives:0, expeditionPack:0, expeditionChests:0, expeditionCoinage:0, extraExpeditions:0, expeditionRemnants:0, expeditionRunicMarkers:0,
    afterlightDensity:0, afterlightNobleChance:0, afterlightTierBoost:0, afterlightGoldenChance:0, afterlightIiq:0, afterlightRolls:0, afterlightDur:0, extraAfterlights:0,
    ...DELIRIUM_BONUSES,
    outlawCoinBonus:0, outlawTokenBonus:0, outlawExpModBoost:0, outlawIiq:0, outlawKeycardBoost:0, outlawSeqHighRoll:0, outlawExtraChests:0, outlawExtraEnforcers:0, extraOutlawConvoys:0
  };
  if (!state || !Array.isArray(petIds)) return b;
  for (const pid of petIds) {
    const pet = PACTSPIRITS[pid];
    const owned = state.petsOwned && state.petsOwned[pid];
    if (!pet || !owned) continue;
    const c = Math.max(0, Math.min(6, owned.constellation || 0));
    const scale = 1 + c * 0.25;
    if (pet.mods) {
      Object.entries(pet.mods).forEach(([k, v]) => {
        if (typeof v === 'number') b[k] = (b[k] || 0) + v * scale;
      });
    }
    if (pid === 'lucia_arcana') b.arcanaRank = c>=6 ? 2 : 1;
    if (pid === 'nyx_breach') {
      if (c >= 2) b.breachDur += 2;
      if (c >= 4) b.breachHands += 2;
      if (c >= 6) b.extraBreaches += 1;
    } else if (pid === 'vespera_abyss') {
      if (c >= 2) b.abyssXp += 0.30;
      if (c >= 4) b.abyssPits += 1;
      if (c >= 6) b.abyssGemTrove = true;
    } else if (pid === 'carmilla_ritual') {
      if (c >= 2) b.ritualPack += 0.25;
      if (c >= 4) b.ritualFreeRerolls += 1;
      if (c >= 6) { b.ritualSlots += 2; b.ritualHighTier = true; b.ritualUniqueBoost += 0.25; }
    } else if (pid === 'valkyria_legion') {
      if (c >= 2) b.legionDur += 2;
      if (c >= 4) b.legionHoards += 1;
      if (c >= 6) b.extraLegions += 1;
    } else if (pid === 'freya_expedition') {
      if (c >= 2) { b.expeditionRunicMarkers += 1; b.expeditionPack += 0.20; }
      if (c >= 4) { b.expeditionChests += 1; b.expeditionCoinage += 0.25; }
      if (c >= 6) b.extraExpeditions += 1;
    } else if (pid === 'seraphina_afterlight') {
      if (c >= 2) { b.afterlightGoldenChance += 0.25; b.afterlightIiq += 0.15; }
      if (c >= 4) { b.afterlightRolls += 1; b.afterlightDur += 4; }
      if (c >= 6) b.extraAfterlights += 1;
    } else if (pid === 'aurelia_unique') {
      if (c >= 2) b.iir += 20;
      if (c >= 4) b.bossUniqueBoost += 0.35;
      if (c >= 6) b.t0WeightMult += 1.0;
    } else if (pid === 'celeste_currency') {
      if (c >= 2) b.chaosAlchBoost += 0.25;
      if (c >= 4) b.iiq += 15;
      if (c >= 6) b.divineWeightBoost += 0.60;
    } else if (pid === 'kuroha_gem') {
      if (c >= 2) b.xpBonus += 0.20;
      if (c >= 4) b.iir += 30;
      if (c >= 6) b.bossExtraRoll += 1;
    } else if (pid === 'lyra_fortune') {
      if (c >= 2) b.uniqueChance += 0.15;
      if (c >= 4) b.xpBonus += 0.15;
      if (c >= 6) b.bossExtraRoll += 1;
    } else if (pid === 'mira_breach') {
      if (c >= 2) b.breachDensity += 0.10;
      if (c >= 4) b.breachDur += 1;
      if (c >= 6) b.breachHands += 1;
    } else if (pid === 'jade_abyss') {
      if (c >= 2) b.abyssDensity += 0.10;
      if (c >= 4) b.abyssEyeBonus += 0.15;
      if (c >= 6) b.abyssTroveRolls += 1;
    } else if (pid === 'ruby_ritual') {
      if (c >= 2) b.ritualDiscount += 0.05;
      if (c >= 4) b.ritualTribute += 0.10;
      if (c >= 6) b.ritualSlots += 1;
    } else if (pid === 'sera_legion') {
      if (c >= 2) b.legionDensity += 0.10;
      if (c >= 4) b.legionSergeants += 1;
      if (c >= 6) b.legionHoards += 1;
    } else if (pid === 'astrid_expedition') {
      if (c >= 2) b.expeditionPack += 0.15;
      if (c >= 4) b.expeditionRemnants += 1;
      if (c >= 6) { b.expeditionChests += 1; b.expeditionPack += 0.20; }
    } else if (pid === 'claire_afterlight') {
      if (c >= 2) b.afterlightNobleChance += 0.20;
      if (c >= 4) b.afterlightDur += 3;
      if (c >= 6) { b.afterlightRolls += 1; b.afterlightIiq += 0.15; }
    } else if (pid === 'ione_overrealm') {
      if (c >= 2) b.overrealmAdvance += 4;
      if (c >= 4) b.overrealmRolls += 1;
      if (c >= 6) b.overrealmFirstOrange += 1;
    } else if (pid === 'nera_overrealm') {
      if (c >= 2) b.overrealmTime += 2;
      if (c >= 4) b.overrealmEmpower += 10;
      if (c >= 6) { b.overrealmIiq += 10; b.overrealmKeeperRolls += 1; }
    } else if (pid === 'morwen_delirium') {
      if (c >= 2) b.deliriumExtraReward += 0.35;
      if (c >= 4) { b.deliriumBossChance += 0.50; b.deliriumSplinterMult += 0.25; }
      if (c >= 6) { b.deliriumPersist += 0.40; b.deliriumBonusTile++; }
    } else if (pid === 'veyra_delirium') {
      if (c >= 2) b.deliriumProgress += 0.15;
      if (c >= 4) b.deliriumOrbChance += 0.20;
      if (c >= 6) { b.deliriumSplinterMult += 0.25; b.deliriumDelay += 4; }
    } else if (pid === 'kira_outlaw') {
      if (c >= 2) { b.outlawSeqHighRoll += 0.20; b.outlawIiq += 0.25; }
      if (c >= 4) { b.outlawExtraChests += 1; b.outlawKeycardBoost += 0.25; }
      if (c >= 6) b.extraOutlawConvoys += 1;
    } else if (pid === 'tessa_outlaw') {
      if (c >= 2) b.outlawCoinBonus += 0.15;
      if (c >= 4) b.outlawExtraEnforcers += 1;
      if (c >= 6) { b.outlawExtraChests += 1; b.outlawExpModBoost += 0.30; }
    } else if (pid === 'pip_gold') {
      if (c >= 2) b.iir += 10;
      if (c >= 4) b.currencyMult += 0.10;
      if (c >= 6) b.iiq += 15;
    } else if (pid === 'lumi_prism') {
      if (c >= 2) b.currencyMult += 0.10;
      if (c >= 4) b.gemDropBoost += 0.15;
      if (c >= 6) b.coreDropBoost += 0.15;
    }
  }
  return b;
}

export function getLeaguePetDupSpec(c = 0) {
  const rank = Math.max(0, Math.min(6, c || 0));
  if (rank >= 6) return { chance: 0.30, tripleChance: 1.00, label: '30% 3× ALL Drops' };
  if (rank >= 3) {
    const ch = 0.20 + (rank - 3) * 0.03;
    return { chance: Number(ch.toFixed(2)), tripleChance: 0.50, label: `${Math.round(ch*100)}% 2×/3× ALL Drops (50/50)` };
  }
  const ch = 0.10 + rank * 0.03;
  return { chance: Number(ch.toFixed(2)), tripleChance: 0.00, label: `${Math.round(ch*100)}% 2× ALL Drops` };
}

export function rollLeagueCurrencyMultiplier(blessedPetIds = []) {
  if (!state || !Array.isArray(blessedPetIds) || !blessedPetIds.length) return 1;
  let best = 1;
  for (const pid of blessedPetIds) {
    const pet = PACTSPIRITS[pid];
    if (!pet || pet.category !== 'league' || pet.rarity !== 'legendary') continue;
    const owned = state.petsOwned?.[pid];
    if (!owned) continue;
    const spec = getLeaguePetDupSpec(owned.constellation || 0);
    if (Math.random() < spec.chance) {
      const m = (spec.tripleChance >= 1.0 || (spec.tripleChance > 0 && Math.random() < spec.tripleChance)) ? 3 : 2;
      if (m > best) best = m;
    }
  }
  return best;
}

export function getPetBonuses(opts: Record<string, any> = {}) {
  if (!state) return computePetBonusesForIds([]);
  const stdAlways = (state.equippedStandardPets || []).filter(Boolean);
  const leagueAlways = opts.includeLeague === false ? [] : (state.equippedLeaguePets || []).filter(Boolean);
  const extra = Array.isArray(opts.petIds) ? opts.petIds : [];
  return computePetBonusesForIds(Array.from(new Set([...stdAlways, ...leagueAlways, ...extra].filter(Boolean))));
}

function rollLeagueDropProc(scope: string): LeagueProc {
  if (!state || scope === 'map') return { mult: 1, pets: [] };
  const pool = (state.equippedLeaguePets || []).filter(pid => PACTSPIRITS[pid]?.league === scope && PACTSPIRITS[pid]?.rarity === 'legendary');
  const hitPets: string[] = [];
  let bestMult = 1;
  for (const pid of pool) {
    const owned = state.petsOwned?.[pid];
    if (!owned) continue;
    const spec = getLeaguePetDupSpec(owned.constellation || 0);
    if (Math.random() < spec.chance) {
      const m = (spec.tripleChance >= 1.0 || (spec.tripleChance > 0 && Math.random() < spec.tripleChance)) ? 3 : 2;
      if (m > bestMult) bestMult = m;
      hitPets.push(pid);
    }
  }
  return { mult: bestMult, pets: hitPets };
}

export type LeagueProc = { mult: number, pets: string[] };
let pending: { animation: Animation, valid: () => boolean, start: () => void } | null = null;

export function startLeagueEncounter(scope: string, point: { x:number, y:number }, start: (proc: LeagueProc) => void) {
  // Proximity checks repeat every frame. Reserve the roll until its banner finishes.
  if (pending) return false;
  if (scope === 'overrealm') {
    const pets = (state.equippedLeaguePets || []).filter(id =>
      PACTSPIRITS[id]?.league === scope && PACTSPIRITS[id].rarity === 'legendary');
    start({ mult:1, pets });
    return true;
  }
  const proc = rollLeagueDropProc(scope);
  const animation = proc.mult > 1 && showPetActivationBanner(proc.pets, scope, point.x, point.y, proc.mult);
  if (!animation) {
    start(proc);
  } else {
    const { leagues, mode, grid } = runtime;
    const character = state;
    pending = {
      animation, start: () => start(proc),
      valid: () => state === character && runtime.leagues === leagues && runtime.mode === mode && runtime.grid === grid
    };
  }
  return true;
}

// Resume on a simulation frame so a modal can still pause the encounter.
export function updatePendingEncounter() {
  if (!pending) return;
  const { animation, valid, start } = pending;
  if (!valid()) {
    animation.cancel();
    pending = null;
  } else if (animation.playState === 'finished') {
    pending = null;
    start();
  }
}
