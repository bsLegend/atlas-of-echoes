import {resetPassiveEvents} from '../engine/passiveEvents';
import type { RuntimeState, SaveState } from '../types';

import { BIOMES } from '../data/biomes';

import { HIDEOUT_TILES } from '../data/constants';

import { createEmptyEternityBuffs } from '../data/uniques';



export let state: SaveState = null as any;
export function setState(next: SaveState) { state = next; resetPassiveEvents(); resetCurseSupports(); }

export function createDefaultDummyDps() {
  return { dmg:0, timer:0, display:0, display5s:0, hits:[], elapsed:0, activeTime:0, idleTimer:99, visible:false, cocCount:0 };
}

function emptyVortex() {
  return { bvBlades: [] as number[], bvHitTimer:0, bvSpinAngle:0, bvRadius:0, bvPulse:0,
    bvDuration:0, bvSupports:[] as string[], bvScale:1, bvTriggered:false, bvProxyHit:undefined };
}

export function clearBladeVortex() {
  Object.assign(runtime.player, emptyVortex());
}

function emptyCurseSupports() {
  return { cursedGrounds:[], doomBlastCharges:3, doomRecharge:0, markCooldown:0, cursePulse:0 };
}

export function resetSupportEffects(p=runtime.player) {
  resetPassiveEvents();
  Object.assign(p,{intensityStacks:0,intensityDistance:0,traumaSupportStacks:0,traumaSupportT:0,
    trinityResonance:null,resonanceT:0,esLeechT:0,manaLeechPool:0,innervationT:0,crueltyT:0,crueltyPct:0,
    devourIcd:0,voidCharges:4,voidRecharge:0,cwc:null,
    otherworldlyPressure:0,hivePulseTimer:undefined,sacredWisps:[]});
}

export function resetCurseSupports() {
  runtime.player.riverCharges = 0;
  Object.assign(runtime,emptyCurseSupports());
}

const createRuntime = (): RuntimeState => ({
  ...emptyCurseSupports(),
  brands: [], brandMeteors: [], totems: [],
  mode: 'hideout',
  biome: BIOMES[0],
  mapSeed: 0,
  mapTier: 1,
  mapRarity: 'normal',
  mapCompleted: false,
  mapTime: 0,
  damageLog: [],
  lastDeathSummary: null,
  monsterLevel: 1,
  mapMods: [],
  mapStats: { pack:0, hp:0, dmg:0, turbo:0, multiproj:0, extraElem:null, extraRares:0, twinned:false, ground:null, elemWeak:0, iiq:0, iir:0 },
  grid: null, mapW: HIDEOUT_TILES, mapH: HIDEOUT_TILES, mapFeatures: [],
  chunks: new Map(), explored: null,
  player: {
    ...emptyVortex(),
    x:700, y:700, hp:160, maxHp:160, es:0, maxEs:0, mp:80, maxMp:80, aimAng:0, walkT:0, swingT:0,
    buffShrine:0, eoTimer:0, bleedT:0, hinderT:0, freezeT:0, stunT:0, flasks:{hp:5, mp:5}, hhBuffs:[], eternityBuffs:createEmptyEternityBuffs(),
    cocCds:{}, cocNext:{}, attackDeadlines:{}, poetCd:0, esDelay:0, rfActive:false, rfTick:0, siphonBuffT:0, traumaStacks:0, traumaTimer:0, lastElem:null, trinityTimer:0,
    windBurstT:0, momentumStacks:0, momentumTimer:0, phaseDashT:0, phaseRunT:0, phaseMeleeT:0, phaseSecondary:0, phaseSpeed:0, phaseMore:0, unleashSeals:3, unleashCd:0, soulCharges:0, soulChargeT:0,
    soulHarvStacks:0, soulHarvT:0, consecratedActive:false, recentHitTimer:0, hitVolleys:new Set(), stationaryT:0, sulphurCd:0, autoFlaskCd:0,
    charges:{ end:0, endT:0, frenzy:0, frenzyT:0, power:0, powerT:0 }, chargeGenCd:0,
    fortifyStacks:0, fortifyT:0, rage:0, rageGenCd:0, rageDecayDelay:0, elusiveEffect:0, elusiveT:0,
    lifetapT:0, arcaneSurgeBuffT:0, infusionT:0, channelTime:0, channelDecayT:0, combatRushT:0,
    fistOfWarCd:0, shockwaveCharges:3, shockwaveCd:0, shockwaveIcd:0, prismaticBurstCd:0, phantasmSummonCd:0, prolifFxCd:0,
    ruthlessCounts:{}
  },
  enemies: [], totalMapMobs: 0,
  projectiles: [], enemyProjs: [], hazards: [], effects: [], particles: [], floaters: [], groundLoot: [], props: [],
  spatial: new Map(),
  cam: { x:0, y:0, zoom:1, targetZoom:1, homeZoom:.55 },
  mouse: { x:0, y:0, wx:0, wy:0, left:false, right:false },
  keys: {},
  skillCds: {}, skillCdMax: {}, skillCharges: {}, skillChargeMax: {}, skillChargeUseLock: {}, movementGlobalCooldown: 0, movementGlobalCooldownMax: 0, resoluteReduction: 0,
  modalOpen: null, tabMap: false, tabMapOffset: { x: 0, y: 0 }, minimapZoom: 1, minimapOpacity: 1, animTime: 0,
  targetEnemy: null,
  dummyDps: createDefaultDummyDps(),
  portalPos: null,
  leagues: { breaches:[], abysses:[], rituals:[], legions:[], expeditions:[], afterlights:[], outlaws:[] },
  ritual: { tribute:0, completed:0, activeAltarId:null, offerings:[], rerolls:0, freeRerolls:0 },
  activeLeagueTab: 'breach',
  activeSkillsTab: 'loadout',
  activeStatsTab: 'offence',
  inspectSkillSlot: 0,
  inspectStatsSkillId: null,
  dropFeed: [],
  _dropFeedDirty: false,
  inAbyssDepths: false,
  overrealm: null,
  secretRealm: false,
  deepEcho: null,
  campaign: null,
  pinnacleBoss: null,
  deepEchoAwakening: null,
  savedParentMap: null,
  openMap: null,
  realmDeath: null,
  portalGrace: 0,
  depthsState: null,
  bossRealm: null,
  _volleySeq: 0,
  vaalConfirmPending: false,
  volatileConfirmPending: false,
  craftOpen: false,
  hinekoraSelectedOrb: null,
  winterOrbStages: 0,
  winterOrbTimer: 0,
  winterOrbDecayTimer: 0,
  winterOrbFireCd: 0,
  winterOrbChannelTimer: 0,
  winterOrbSupps: [],
  winterOrbLvl: 1,
  consecratedZones: [],
  zealotryGroundCd: 0,
  _castSeq: 0,
  _castHits: new Map(),
  shrines: [],
  activeShrines: {},
  strongboxes: [],
  pendingEchoCasts: [],
  pendingBarrageShots: [],
  phantasms: [],
  hoveredStrongboxId: null,
  outlawConvoys: [],
  outlawChests: [],
  outlawActiveBountyId: null,
  outlawPendingConvoyId: null,
  outlawPendingChoices: null,
  inOutlawVault: false,
  outlawVaultState: null,
  outlawHotStreak: null,
  outlawTargetItemUid: null
});

export const runtime = createRuntime();

export function usesHomeCamera() {
  return runtime.mode === 'hideout' || !!runtime.leagues?.arcana?.arena;
}

export function resetCharacterRuntime() {
  const { cam, minimapZoom, minimapOpacity } = runtime;
  // Preserve the shared object identity while removing dynamically added fields.
  for (const key of Object.keys(runtime)) delete runtime[key];
  Object.assign(runtime, createRuntime());
  runtime.cam.zoom = cam.zoom;
  runtime.cam.targetZoom = cam.targetZoom;
  runtime.minimapZoom = minimapZoom;
  runtime.minimapOpacity = minimapOpacity;
  runtime._dropFeedDirty = true;
}

export function createDefaultLeagueStats() {
  return {
    overrealmKills: 0, overrealmContained: 0, overrealmShadows: 0, overrealmKeepers: 0, overrealmMaxFloor: 0,
    breachOpened: 0, breachKills: 0, breachHands: 0, breachCompleted: 0, breachBosses: 0, breachMaxTier: 0,
    abyssTroves: 0, abyssKills: 0, abyssDepths: 0, abyssLiches: 0, abyssMaxTier: 0,
    ritualCompleted: 0, ritualKills: 0, ritualPurchases: 0, ritualTotalTribute: 0, ritualMaxTier: 0,
    legionOpened: 0, legionBreakouts: 0, legionHoards: 0, legionCompleted: 0, legionKills: 0, legionGenerals: 0, legionMaxTier: 0,
    expeditionOpened: 0, expeditionKills: 0, expeditionChests: 0, expeditionRemnants: 0, expeditionPurchases: 0, expeditionCompleted: 0, expeditionBosses: 0, expeditionMaxTier: 0,
    afterlightCleared: 0, afterlightKills: 0, afterlightGoldens: 0, afterlightNobles: 0, afterlightAnomalies: 0, afterlightBosses: 0, afterlightMaxTier: 0,
    outlawCarjacks: 0, outlawKills: 0, outlawEnforcers: 0, outlawChests: 0, outlawSequences: 0, outlawHotStreaks: 0, outlawVaultsCleared: 0, outlawMaxTier: 0
  };
}

let itemUid = 1;
export function nextItemUid(prefix = 'i'): string {
  return `${prefix}_${itemUid++}_${Math.random().toString(36).slice(2, 6)}`;
}

export function clearGameplayInput() {
  runtime.keys = {};
  runtime.mouse.left = runtime.mouse.right = false;
}
