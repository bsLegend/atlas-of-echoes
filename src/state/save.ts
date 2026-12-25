import { restoreArcana } from '../data/arcana';
import { sanitizeGearRules, sanitizeOverrides } from '../data/lootFilter';
import { ARCANIST_BRAND_SPELLS } from '../data/skills';
import { fitsOffhand, starters, weaponError } from '../data/weapons';
import { getXpForNextLevel } from '../data/experience';
export { getMonsterBaseXp, getXpForNextLevel } from '../data/experience';
import { cocLinks } from '../engine/castOnCrit';
import { migrateGems, reconcileEnergy } from './gems';
import { DELIRIUM_ORBS } from '../data/leagues';
import { normalizeAuras } from './auras';
import { AURA_LIMIT } from '../data/auraSupports';
import { DEFAULT_SKILL_KEYS, defaultControls, restoreControls, validSkillKeys } from '../data/controls';
import { ACTIVATION_MEDIUMS, acceptsMedium, mediumUnits } from '../data/supports';
import { reconcileAscendancy } from '../engine/ascendancy';
import { createCampaign, restoreCampaign } from '../engine/campaign/route';
import { createTutorial, restoreTutorial, storedGuidance, restoreGuidance, claimFirstRun, guidance, tutorialDefault } from './guidance';
import { emit } from '../events';
import { DEEP_ECHO_CLEARS, DEEP_ECHO_IMPLICITS, DEEP_ECHO_MODS, DEEP_ECHO_NODE_IDS } from '../data/deepEchoes';
import { MAX_SAVE_SLOTS, type DeepEchoItem, type DeepEchoMod, type DeepEchoSaveState, type BaseClassId, type CharacterSaveSlot, type SaveFileContainer, type SaveState, type Item, type AtlasLoadout, type PactspiritLoadout } from '../types';

import { ATLAS_MAX_POINTS, ATLAS_NODE_MAP, ATLAS_QUESTS, ATLAS_QUEST_PASSIVE_POINTS } from '../data/atlasTree';

import { BIOMES } from '../data/biomes';

import { CLASSES } from '../data/classes';

import { MAX_PLAYER_LEVEL, POE_HIGH_LVL_XP_DIV, PREFS_KEY, SAVE_KEY } from '../data/constants';

import { EPIC_PITY_LIMIT, PACTSPIRITS } from '../data/pactspirits';

import { PASSIVE_NODES, RETIRED_PASSIVES, getMasteryEffect } from '../data/passiveTree';
import { uniqueJewels } from '../data/jewels';
import { passiveAccess } from '../engine/treeRefund';
import { jewelTree, canSocket } from './jewels';
import { restoreInverseImages } from '../data/inverseImages';

import { SKILLS } from '../data/skills';

import { SUPPORT_GEMS, getCompatibleSupports } from '../data/supports';

import { EQUIP_SLOTS, UNIQUES } from '../data/uniques';

import { sanitizeDeferredRituals } from '../engine/leagues/ritual';

import { LOOT_FILTER_ORDER } from '../engine/loot';

import { mix, restoreMix } from '../render/stageAudio';
import { audio } from '../render/audio';

import { setCameraZoom } from '../render/canvas';
import { restoreGraphics, storedGraphics } from '../render/astral/quality';
import { cursorLoadouts, restoreCursor, restoreCursorLoadouts, storedCursor } from '../ui/cursor';

import { setMinimapZoom } from '../render/minimap';

import { makeItem, normalizeItem } from './items';

import { createDefaultLeagueStats, resetCharacterRuntime, runtime, setState, state } from './store';

import { createDefaultTracker, sanitizeTracker } from './tracker';



export function createGachaState() {
  return { featuredId: 'nyx_breach', pity: 0, epicPity: 0, guaranteedFeatured: false, totalPulls: 0 };
}

export function getXpSafeZone(playerLevel) {
  return 3 + Math.floor(Math.max(1, Math.floor(Number(playerLevel) || 1)) / 16);
}

export function getEffectiveXpMonsterLevel(playerLevel, mapTier = 1, inDepths = false) {
  const L = Math.max(1, Math.floor(Number(playerLevel) || 1));
  const tier = Math.max(1, Math.min(16, Math.floor(Number(mapTier) || 1)));
  const depthBonus = inDepths ? 2 : 0;
  const tierCap = 67 + tier + depthBonus;
  const areaLvl = L <= 68 ? Math.min(tierCap, L + (tier - 1) + depthBonus) : tierCap;
  const effMlvl = areaLvl <= 70 ? areaLvl : 70 + (areaLvl - 70) * 0.72;
  return { areaLvl, effMlvl };
}

export function calcPoeXpMultiplier(playerLevel, effMlvl) {
  const L = Math.max(1, Math.floor(Number(playerLevel) || 1));
  if (L >= MAX_PLAYER_LEVEL) return 0;
  const safeZone = getXpSafeZone(L);
  const effDiff = Math.max(Math.abs(L - effMlvl) - safeZone, 0);
  let mult = 1.0;
  if (effDiff > 0) {
    mult = Math.max(0.02, Math.pow((L + 5) / (L + 5 + Math.pow(effDiff, 2.5)), 1.5));
  }
  if (L >= 95 && POE_HIGH_LVL_XP_DIV[L]) {
    mult /= POE_HIGH_LVL_XP_DIV[L];
  }
  return mult;
}

export function getDeathXpLossPct(playerLevel) {
  const L = Math.max(1, Math.floor(Number(playerLevel) || 1));
  if (L >= MAX_PLAYER_LEVEL || L <= 45) return 0;
  if (L <= 67) return 0.05;
  return 0.10;
}

export function createDefaultDeepEchoState(): DeepEchoSaveState {
  return {
    awakened: false,
    t16BossClears: 0,
    starUnlocked: false,
    warpSeen: false,
    clearedNodes: [],
    fragments: 0,
    pinnacleDefeated: false,
    pinnacleClears: 0,
    failedNodes: [],
    repeatUnlocked: false,
    dryStreak: 0,
    inventory: [],
    socketedUid: null,
    nodeClears: {},
    starOpen: false,
    selectedNode: null,
  };
}

export function sanitizeDeepEchoes(raw: any): DeepEchoSaveState {
  const clean = createDefaultDeepEchoState();
  if (!raw || typeof raw !== 'object') return clean;
  const count = (n: unknown, max = Infinity) => Math.min(max, Math.max(0, Math.floor(Number(n)) || 0));
  // Saved affixes keep only their id, so later balance changes reach old Deepechoes.
  const mods = (list: unknown, kind: DeepEchoMod['kind'], cap: number) => {
    const ids = new Set(Array.isArray(list) ? list.map(m => m?.id) : []);
    return [...ids].map(id => DEEP_ECHO_MODS.find(m => m.kind === kind && m.id === id)).filter(Boolean).slice(0, cap).map(m => ({ ...m }));
  };
  const seen = new Set<string>();
  for (const it of Array.isArray(raw.inventory) ? raw.inventory : []) {
    if (typeof it?.uid !== 'string' || seen.has(it.uid) || !['normal', 'magic', 'rare'].includes(it.rarity)) continue;
    seen.add(it.uid);
    const cap = it.rarity === 'rare' ? 3 : it.rarity === 'magic' ? 1 : 0;
    const implicit = DEEP_ECHO_IMPLICITS.find(m => m.id === it.vaalImplicit?.id);
    const item: DeepEchoItem = {
      uid: it.uid, name: typeof it.name === 'string' ? it.name.slice(0, 80) : 'Deepecho', rarity: it.rarity, tier: 17,
      prefixes: mods(it.prefixes, 'prefix', cap), suffixes: mods(it.suffixes, 'suffix', cap),
      corrupted: it.corrupted === true, vaalImplicit: implicit ? { ...implicit } : null,
      locked: it.locked === true, createdAt: count(it.createdAt)
    };
    clean.inventory.push(item);
  }
  clean.awakened = raw.awakened === true;
  clean.t16BossClears = count(raw.t16BossClears, DEEP_ECHO_CLEARS);
  clean.starUnlocked = raw.starUnlocked === true || clean.t16BossClears >= DEEP_ECHO_CLEARS;
  clean.warpSeen = raw.warpSeen === true;
  clean.clearedNodes = DEEP_ECHO_NODE_IDS.filter(id => Array.isArray(raw.clearedNodes) && raw.clearedNodes.includes(id));
  // Nodes cleared before fragments existed still count towards the Cosmic Being.
  clean.fragments = raw.fragments === undefined ? clean.clearedNodes.length : count(raw.fragments);
  clean.pinnacleDefeated = raw.pinnacleDefeated === true;
  clean.pinnacleClears = count(raw.pinnacleClears);
  clean.failedNodes = ([...DEEP_ECHO_NODE_IDS, 'pinnacle_boss'] as const).filter(id => Array.isArray(raw.failedNodes) && raw.failedNodes.includes(id));
  clean.repeatUnlocked = clean.pinnacleDefeated && clean.clearedNodes.length === DEEP_ECHO_NODE_IDS.length;
  clean.dryStreak = count(raw.dryStreak);
  clean.socketedUid = seen.has(raw.socketedUid) ? raw.socketedUid : null;
  for (const id of DEEP_ECHO_NODE_IDS) if (count(raw.nodeClears?.[id])) clean.nodeClears[id] = count(raw.nodeClears[id]);
  clean.starOpen = clean.starUnlocked && raw.starOpen === true;
  clean.selectedNode = DEEP_ECHO_NODE_IDS.find(id => id === raw.selectedNode) ?? null;
  return clean;
}

export function createNewSave(classId) {
  const cls = CLASSES[classId] || CLASSES.berserker;
  const hero = {
    classId: cls.id,
    ascendancyId: null, allocatedAscendancyNodes: [], ascendancyMilestones: [],
    campaign: createCampaign(), tutorial: createTutorial(false),
    level: 1, xp: 0, nextXp: getXpForNextLevel(1),
    unspentPts: 2,
    treeVersion: 6,
    allocatedNodes: [cls.startNode],
    allocatedMasteries: {},
    socketedJewels: {},
    inverseImages: [],
    maxTierUnlocked: 1,
    currencies: {
      gold: 350, transmute: 0, augmentation: 0, alteration: 0, essence: 0, alchemy: 0, regal: 0, scouring: 0, chaos: 0, exalted: 0, divine: 0, annulment: 0, vaal: 0,
      fracturing: 0, reflecting_mist: 0, volatile_vaal: 0, hinekora: 0, mirror: 0,
      energy_core: 0,
      breach_splinter: 0, abyss_eye: 0, abyss_bone: 0, ancient_bone: 0, abyss_omen: 0, legion_splinter: 0, expedition_artifact: 0, expedition_coin: 0,
      simulacrum_splinter: 0, delirium_orb_currency: 0, delirium_orb_unique: 0, delirium_orb_gem: 0, delirium_orb_map: 0, delirium_orb_gear: 0,
      tower_coin: 0, tower_token: 0, vault_keycard: 0, base_mod: 0, exp_mod_warlock: 0, exp_mod_vanguard: 0, exp_mod_sniper: 0, exp_mod_tank: 0
    },
    equipped: {
      weapon: makeItem('weapon', 'magic', 1, 0, { classId: cls.id, weaponType:starters[cls.id] }),
      offhand: cls.id === 'duelist' ? makeItem('weapon', 'normal', 1, 0, { classId: cls.id, weaponType:starters[cls.id] }) : null,
      helm: makeItem('helm', 'normal', 1, 0, { classId: cls.id }), chest: makeItem('chest', 'magic', 1, 0, { classId: cls.id }),
      gloves: null, boots: makeItem('boots', 'normal', 1, 0, { classId: cls.id }), belt: null,
      ring1: null, ring2: null, amulet: null
    },
    divinationCards: {},
    inventory: [],
    stash: [],
    deepEchoes: createDefaultDeepEchoState(),
    unlockedSkills: { [cls.starter]: 1, [cls.dash]: 1 },
    skillSockets: { [cls.starter]: 1, [cls.dash]: 1 },
    skillKeys: [...DEFAULT_SKILL_KEYS],
    controls: defaultControls(),
    hotbar: [cls.starter, null, null, null, null, cls.dash],
    skillSupports: { [cls.starter]: [], [cls.dash]: [] },
    brandTriggers: {},
    cocTriggers: {},
    unlockedAuras: { [cls.starterAura]: 1 },
    activeAuras: [cls.starterAura],
    auraSlots: [cls.starterAura, ...Array(AURA_LIMIT - 1).fill(null)],
    auraSupports: {},
    atlasTreeVersion: 3,
    atlasLoadouts: createDefaultAtlasLoadouts(),
    activeAtlasLoadout: 0,
    linkAtlasPactspirits: false,
    atlasNodes: ['atlas_origin'],
    atlasPoints: 0,
    atlasClearedTiers: [],
    atlasQuestProgress: {},
    completedAtlasQuests: [],
    claimedAtlasQuestPassivePts: [],
    atlasT16Biomes: [],
    atlasMapsCompleted: 0,
    leagueProgress: { breach: 0, abyss: 0, ritual: 0, legion: 0, expedition: 0, afterlight: 0, overrealm: 0 },
    leagueStats: createDefaultLeagueStats(),
    playedMs: 0,
    tracker: createDefaultTracker(),
    completedLeagueQuests: [],
    petsOwned: {},
    pactspiritLoadouts: createDefaultPactspiritLoadouts(),
    activePactspiritLoadout: 0,
    equippedLeaguePets: [null, null, null],
    equippedStandardPets: [null, null, null],
    gacha: createGachaState(),
    deferredRituals: [],
    expeditionShop: [],
    delirium: { maxSimulacrumWave: 0 },
    craftedMap: { tier: 1, rarity: 'normal', mods: [], corrupted: false, vaalImplicit: null },
    shopStock: [],
    lootFilter: 'all',
    highlightedUniqueFx: [],
    magnet: true,
    ownedActivationMediums: [], activationMediumUid: {}
  };
  return migrateGems(hero as unknown as SaveState);
}

export const ATLAS_LOADOUT_COUNT = 3;

export const PACTSPIRIT_LOADOUT_COUNT = 3;

/** Imports reject these characters because names are used in HTML templates. */
export const cleanLoadoutName = (name: string, index: number) => name.replace(/[<"]/g, '').trim() || `Loadout ${index + 1}`;

export function createDefaultPactspiritLoadouts(): PactspiritLoadout[] {
  return Array.from({ length: PACTSPIRIT_LOADOUT_COUNT }, (_, i) => ({
    name: `Loadout ${i + 1}`,
    league: [null, null, null],
    standard: [null, null, null]
  }));
}

export function syncPactspiritLoadouts(p: any): void {
  if (!p || typeof p !== 'object') return;
  if (!Array.isArray(p.equippedLeaguePets)) p.equippedLeaguePets = [null, null, null];
  if (!Array.isArray(p.equippedStandardPets)) p.equippedStandardPets = [null, null, null];

  const sanitizeSlots = (raw: any, category: 'league' | 'standard'): Array<string | null> => {
    const arr = Array.isArray(raw) ? raw : [];
    const seen = new Set<string>();
    const out: Array<string | null> = [null, null, null];
    for (let i = 0; i < 3; i++) {
      const pid = arr[i];
      if (typeof pid === 'string' && PACTSPIRITS[pid]?.category === category && !seen.has(pid)) {
        seen.add(pid);
        out[i] = pid;
      }
    }
    return out;
  };

  if (!Array.isArray(p.pactspiritLoadouts) || p.pactspiritLoadouts.length !== PACTSPIRIT_LOADOUT_COUNT) {
    const defaults = createDefaultPactspiritLoadouts();
    defaults[0].league = sanitizeSlots(p.equippedLeaguePets, 'league');
    defaults[0].standard = sanitizeSlots(p.equippedStandardPets, 'standard');
    p.pactspiritLoadouts = defaults;
    p.activePactspiritLoadout = 0;
  } else {
    p.pactspiritLoadouts = p.pactspiritLoadouts.map((lo, idx) => ({
      name: (lo && typeof lo.name === 'string' && lo.name.trim()) ? lo.name.trim() : `Loadout ${idx + 1}`,
      league: sanitizeSlots(lo?.league, 'league'),
      standard: sanitizeSlots(lo?.standard, 'standard')
    }));
    const rawIdx = Number(p.activePactspiritLoadout);
    p.activePactspiritLoadout = Number.isFinite(rawIdx)
      ? Math.max(0, Math.min(PACTSPIRIT_LOADOUT_COUNT - 1, Math.floor(rawIdx)))
      : 0;
  }

  activatePactspirits(p, p.activePactspiritLoadout);
}

function activatePactspirits(p: SaveState, idx: number): void {
  p.activePactspiritLoadout = idx;
  const active = p.pactspiritLoadouts[idx];
  p.equippedLeaguePets = [...active.league];
  p.equippedStandardPets = [...active.standard];
}

export function activateLoadout(p: SaveState, source: 'atlas' | 'pactspirits', idx: number): void {
  if (p.linkAtlasPactspirits) {
    for (let i = 0; i < ATLAS_LOADOUT_COUNT; i++) {
      const atlas = p.atlasLoadouts[i], pets = p.pactspiritLoadouts[i];
      if (source === 'atlas') pets.name = atlas.name;
      else atlas.name = pets.name;
    }
  }
  if (source === 'atlas' || p.linkAtlasPactspirits) {
    p.activeAtlasLoadout = idx;
    reconcileAtlasPoints(p);
  }
  if (source === 'pactspirits' || p.linkAtlasPactspirits) activatePactspirits(p, idx);
}

export function createDefaultAtlasLoadouts(): AtlasLoadout[] {
  return Array.from({ length: ATLAS_LOADOUT_COUNT }, (_, i) => ({
    name: `Loadout ${i + 1}`,
    nodes: ['atlas_origin']
  }));
}

export function getActiveAtlasNodes(p: any): string[] {
  if (Array.isArray(p?.atlasLoadouts) && p.atlasLoadouts.length === ATLAS_LOADOUT_COUNT) {
    const idx = Math.max(0, Math.min(ATLAS_LOADOUT_COUNT - 1, Math.floor(Number(p.activeAtlasLoadout) || 0)));
    const nodes = p.atlasLoadouts[idx]?.nodes;
    if (Array.isArray(nodes) && nodes.length) return nodes;
  }
  return Array.isArray(p?.atlasNodes) && p.atlasNodes.length ? p.atlasNodes : ['atlas_origin'];
}

export function getExpectedAtlasPoints(p) {
  const doneSet = new Set(Array.isArray(p?.completedAtlasQuests) ? p.completedAtlasQuests : []);
  let total = 0;
  ATLAS_QUESTS.forEach(q => {
    if (doneSet.has(q.id)) total += (q.pts || 1);
  });
  return Math.min(ATLAS_MAX_POINTS, total);
}

export function getExpectedAtlasQuestPassivePoints(p) {
  const doneSet = new Set(Array.isArray(p?.completedAtlasQuests) ? p.completedAtlasQuests : []);
  let total = 0;
  ATLAS_QUESTS.forEach(q => {
    if (doneSet.has(q.id) && (q.passivePts || 0) > 0) total += q.passivePts;
  });
  return Math.min(ATLAS_QUEST_PASSIVE_POINTS, total);
}

export function reconcileAtlasPoints(p) {
  if (!p || typeof p !== 'object') return 0;
  if (!p.leagueStats || typeof p.leagueStats !== 'object') p.leagueStats = createDefaultLeagueStats();
  if (!Array.isArray(p.completedLeagueQuests)) p.completedLeagueQuests = [];
  if (!Array.isArray(p.atlasClearedTiers)) p.atlasClearedTiers = [];
  if (!p.atlasQuestProgress || typeof p.atlasQuestProgress !== 'object' || Array.isArray(p.atlasQuestProgress)) p.atlasQuestProgress = {};
  if (!Array.isArray(p.completedAtlasQuests)) p.completedAtlasQuests = [];
  if (!Array.isArray(p.claimedAtlasQuestPassivePts)) p.claimedAtlasQuestPassivePts = [];
  if (!Array.isArray(p.atlasT16Biomes)) p.atlasT16Biomes = [];
  p.atlasT16Biomes = Array.from(new Set(p.atlasT16Biomes.filter(id => BIOMES.some(b => b.id === id))));
  p.atlasClearedTiers = (Array.from(new Set(
    p.atlasClearedTiers
      .map(t => Math.floor(Number(t)))
      .filter(t => Number.isInteger(t) && t >= 1 && t <= 16)
  )) as number[]).sort((a, b) => a - b);
  p.atlasMapsCompleted = Math.max(0, Math.floor(Number(p.atlasMapsCompleted) || 0));

  let migrated = false;
  if ((p.atlasTreeVersion || 1) < 3) {
    const priorTiers = [...p.atlasClearedTiers];
    const maxT = Math.max(1, Number(p.maxTierUnlocked) || 1);
    p.atlasMapsCompleted = Math.max(0, maxT - 1, priorTiers.length);
    p.atlasLoadouts = createDefaultAtlasLoadouts();
    p.activeAtlasLoadout = 0;
    p.atlasNodes = ['atlas_origin'];
    p.atlasQuestProgress = {};
    p.completedAtlasQuests = [];
    p.atlasT16Biomes = [];
    if (maxT >= 2 || priorTiers.includes(1)) {
      p.atlasQuestProgress.aq_t1 = 1;
      p.completedAtlasQuests.push('aq_t1');
    }
    if (maxT >= 3 || priorTiers.includes(2)) {
      p.atlasQuestProgress.aq_t2 = 1;
      p.completedAtlasQuests.push('aq_t2');
    }
    delete p.leagueTrees;
    delete p.leaguePoints;
    p.atlasTreeVersion = 3;
    migrated = true;
  }

  // Convert each distinct legacy conquest into one clear in its bracket.
  const progress = p.atlasQuestProgress;
  for (const [prefix, bracket] of Object.entries({ bw:'white', by:'yellow', br:'red' })) {
    const ids = BIOMES.map(b => `aq_${prefix}_${b.id}`);
    const clears = ids.filter(id => p.completedAtlasQuests.includes(id) || progress[id] >= 1).length;
    if (!clears) continue;
    for (let n = 1; n <= 5; n++) {
      const key = `aq_clear_${bracket}_${n}`;
      progress[key] = Math.max(progress[key] || 0, clears);
    }
    ids.forEach(id => delete progress[id]);
  }
  progress.aq_pin16 = Math.max(progress.aq_pin16 || 0, progress.aq_eth16 || 0, p.atlasT16Biomes.length);
  p.atlasQuestProgress.aq_atlas100 = Math.max(Math.floor(Number(p.atlasQuestProgress.aq_atlas100) || 0), p.atlasMapsCompleted || 0);
  p.atlasQuestProgress.aq_eth50 = Math.max(Math.floor(Number(p.atlasQuestProgress.aq_eth50) || 0), Math.floor(Number(p.atlasQuestProgress.aq_eth16) || 0));
  const doneSet = new Set(p.completedAtlasQuests.filter(id => ATLAS_QUESTS.some(q => q.id === id)));
  ATLAS_QUESTS.forEach(q => {
    const prog = Math.max(0, Math.floor(Number(p.atlasQuestProgress[q.id]) || 0));
    p.atlasQuestProgress[q.id] = Math.min(q.target, prog);
    if (prog >= q.target) doneSet.add(q.id);
  });
  p.completedAtlasQuests = Array.from(doneSet);

  const validPassiveIds = new Set(ATLAS_QUESTS.filter(q => (q.passivePts || 0) > 0).map(q => q.id));
  const claimedSet = new Set<string>(p.claimedAtlasQuestPassivePts.filter(id => typeof id === 'string' && validPassiveIds.has(id)));
  let passivePtsGained = 0;
  ATLAS_QUESTS.forEach(q => {
    const reward = q.passivePts || 0;
    if (reward > 0 && doneSet.has(q.id) && !claimedSet.has(q.id)) {
      claimedSet.add(q.id);
      passivePtsGained += reward;
    }
  });
  p.claimedAtlasQuestPassivePts = Array.from(claimedSet);
  if (passivePtsGained > 0) {
    const curUnspent = (typeof p.unspentPts === 'number' && Number.isFinite(p.unspentPts))
      ? Math.max(0, Math.floor(p.unspentPts))
      : 0;
    p.unspentPts = curUnspent + passivePtsGained;
    migrated = true;
  }

  const expectedTotal = getExpectedAtlasPoints(p);
  const sanitizeNodes = (raw: any): string[] => {
    const rawAlloc = Array.isArray(raw) ? raw : ['atlas_origin'];
    const validSet = new Set<string>(['atlas_origin']);
    rawAlloc.forEach(nid => {
      if (typeof nid === 'string' && ATLAS_NODE_MAP[nid]) validSet.add(nid);
    });
    const list = Array.from(validSet);
    const spent = Math.max(0, list.length - 1);
    return spent > expectedTotal ? ['atlas_origin'] : list;
  };

  if (!Array.isArray(p.atlasLoadouts) || p.atlasLoadouts.length !== ATLAS_LOADOUT_COUNT) {
    const defaults = createDefaultAtlasLoadouts();
    defaults[0].nodes = sanitizeNodes(p.atlasNodes);
    p.atlasLoadouts = defaults;
    p.activeAtlasLoadout = 0;
    migrated = true;
  } else {
    p.atlasLoadouts = p.atlasLoadouts.map((lo, idx) => ({
      name: (lo && typeof lo.name === 'string' && lo.name.trim()) ? lo.name.trim() : `Loadout ${idx + 1}`,
      nodes: sanitizeNodes(lo?.nodes)
    }));
    const rawIdx = Number(p.activeAtlasLoadout);
    p.activeAtlasLoadout = Number.isFinite(rawIdx)
      ? Math.max(0, Math.min(ATLAS_LOADOUT_COUNT - 1, Math.floor(rawIdx)))
      : 0;
  }

  const activeNodes = p.atlasLoadouts[p.activeAtlasLoadout].nodes;
  p.atlasNodes = [...activeNodes];
  const spent = Math.max(0, activeNodes.length - 1);
  const rawUnspent = (typeof p.atlasPoints === 'number' && Number.isFinite(p.atlasPoints)) ? Math.max(0, Math.floor(p.atlasPoints)) : 0;
  p.atlasPoints = Math.max(0, expectedTotal - spent);
  const delta = p.atlasPoints - rawUnspent;
  return migrated ? 1 : Math.max(0, delta);
}

export const reconcileLeagueTreePoints = reconcileAtlasPoints;

// Saves and exports made before a class was renamed still hold its old ID.
const legacyClasses = new Map([
  ['elementalist','duelist'], ['assassin','shadow'], ['druid','templar'],
  ['paladin','templar'], ['necromancer','witch']
]);

function migrateClass(p) {
  if (p) p.classId = legacyClasses.get(p.classId) ?? p.classId;
}

const legacyBiomes = new Map([
  ['crypt','burial_chambers'], ['sunken_crypt','burial_chambers'],
  ['foundry','canyon'], ['molten_foundry','canyon'],
  ['tundra','glacier'], ['frozen_tundra','glacier'],
  ['marsh','toxic_sewer'], ['plague_marsh','toxic_sewer'],
  ['citadel','crimson_temple'], ['astral_citadel','crimson_temple']
]);

function migrateMapIds(p) {
  const migrate = (id:string) => legacyBiomes.get(id) ?? id;
  const quest = (id:string) => typeof id==='string'
    ? id.replace(/^(aq_b[wyr]_)(.+)$/, (_,prefix,key)=>prefix+migrate(key)) : id;
  if (Array.isArray(p.atlasT16Biomes)) p.atlasT16Biomes=p.atlasT16Biomes.map(migrate);
  if (Array.isArray(p.completedAtlasQuests)) p.completedAtlasQuests=[...new Set(p.completedAtlasQuests.map(quest))];
  for (const id of Object.keys(p.atlasQuestProgress || {})) {
    const next=quest(id);
    if (next===id) continue;
    p.atlasQuestProgress[next]=Math.max(p.atlasQuestProgress[next] || 0,p.atlasQuestProgress[id]);
    delete p.atlasQuestProgress[id];
  }
  for (const item of [p,p.craftedMap,p.activeMap,...(Array.isArray(p.inventory) ? p.inventory : [])]) {
    if (item && typeof item==='object' && 'biomeId' in item) item.biomeId=migrate(item.biomeId);
  }
}

export function migrateSave(p) {
  if (p && typeof p==='object') migrateMapIds(p);
  migrateClass(p);
  p.arcana = restoreArcana(p.arcana);
  p.divinationCards = Object.fromEntries(Object.entries(p.divinationCards || {})
    .filter(([, count]) => Number.isSafeInteger(count) && Number(count) > 0));
  const cls = CLASSES[p.classId] || CLASSES.berserker;
  const curDef = {
    gold: 0, transmute: 0, augmentation: 0, alteration: 0, essence: 0, alchemy: 0, regal: 0, scouring: 0, chaos: 0, exalted: 0, divine: 0, annulment: 0, vaal: 0,
    fracturing: 0, reflecting_mist: 0, volatile_vaal: 0, hinekora: 0, mirror: 0,
    energy_core: 0,
    breach_splinter: 0, abyss_eye: 0, abyss_bone: 0, ancient_bone: 0, abyss_omen: 0, legion_splinter: 0, expedition_artifact: 0, expedition_coin: 0,
    simulacrum_splinter: 0, delirium_orb_currency: 0, delirium_orb_unique: 0, delirium_orb_gem: 0, delirium_orb_map: 0, delirium_orb_gear: 0,
    tower_coin: 0, tower_token: 0, vault_keycard: 0, base_mod: 0, exp_mod_warlock: 0, exp_mod_vanguard: 0, exp_mod_sniper: 0, exp_mod_tank: 0
  };
  p.currencies = { ...curDef, ...(p.currencies || {}) };
  delete p.currencies.exile_map;
  delete p.currencies.uncut_gem;
  for (const list of [p.deferredRituals, p.expeditionShop]) {
    if (Array.isArray(list)) for (const offer of list) {
      if (offer?.curId === 'uncut_gem') offer.curId = 'energy_core';
    }
  }
  for (const id of ['jeweller_lesser', 'jeweller_greater', 'jeweller_perfect']) {
    p.currencies.energy_core += Number(p.currencies[id]) || 0;
    delete p.currencies[id];
    for (const list of [p.deferredRituals, p.expeditionShop]) {
      if (Array.isArray(list)) for (const offer of list) {
        if (offer?.curId === id) offer.curId = 'energy_core';
      }
    }
  }
  if (!p.unlockedSkills || typeof p.unlockedSkills !== 'object') p.unlockedSkills = { [cls.starter]: 1 };
  if (!p.skillSockets || typeof p.skillSockets !== 'object') p.skillSockets = {};
  if (!p.skillSupports || typeof p.skillSupports !== 'object') p.skillSupports = {};
  if (!validSkillKeys(p.skillKeys)) p.skillKeys = [...DEFAULT_SKILL_KEYS];
  p.controls = restoreControls(p.controls, p.skillKeys);
  if (!Array.isArray(p.hotbar)) p.hotbar = [cls.starter, null, null, null, null, null];
  while (p.hotbar.length < 6) p.hotbar.push(null);
  if (p.hotbar.length > 6) p.hotbar = p.hotbar.slice(0, 6);

  // Migrate legacy dashSkill & dashLevels into unified active skills / hotbar slot 5 (SPACE)
  if (p.dashLevels && typeof p.dashLevels === 'object') {
    Object.entries(p.dashLevels).forEach(([did, lvl]) => {
      if (!SKILLS[did]) return;
      const numLvl = Math.max(1, Math.floor(Number(lvl) || 1));
      if (numLvl > 1 || did === p.dashSkill) {
        p.unlockedSkills[did] = Math.max(p.unlockedSkills[did] || 0, numLvl);
        if (!p.skillSockets[did]) p.skillSockets[did] = 1;
        if (!Array.isArray(p.skillSupports[did])) p.skillSupports[did] = [];
      }
    });
  }
  const legacyDash = (typeof p.dashSkill === 'string' && SKILLS[p.dashSkill]) ? p.dashSkill : null;
  if (legacyDash) {
    p.unlockedSkills[legacyDash] = Math.max(1, p.unlockedSkills[legacyDash] || 1);
    if (!p.skillSockets[legacyDash]) p.skillSockets[legacyDash] = 1;
    if (!Array.isArray(p.skillSupports[legacyDash])) p.skillSupports[legacyDash] = [];
    if (!p.hotbar[5]) p.hotbar[5] = legacyDash;
  } else if ((p.dashSkill !== undefined || p.dashLevels !== undefined) && !p.hotbar[5] && SKILLS[cls.dash]) {
    p.unlockedSkills[cls.dash] = Math.max(1, p.unlockedSkills[cls.dash] || 1);
    if (!p.skillSockets[cls.dash]) p.skillSockets[cls.dash] = 1;
    if (!Array.isArray(p.skillSupports[cls.dash])) p.skillSupports[cls.dash] = [];
    p.hotbar[5] = cls.dash;
  }
  delete p.dashSkill;
  delete p.dashLevels;

  Object.keys(p.unlockedSkills || {}).forEach(sid => {
    if (!p.skillSockets[sid]) p.skillSockets[sid] = Math.max(1, (p.skillSupports?.[sid]?.filter(Boolean).length || 1));
  });

  // Normalize legacy IDs only. Itemized links can include dormant gems and empty sockets.
  Object.entries(p.skillSupports || {}).forEach(([sid, rawArr]) => {
    if (p.equippedGems?.[sid]) return;
    if (!Array.isArray(rawArr)) {
      p.skillSupports[sid] = [];
      return;
    }
    const sk = SKILLS[sid];
    if (!sk) return;
    const compatIds = new Set(getCompatibleSupports(sk).map(g => g.id));
    const seen = new Set<string>();
    const cleaned: string[] = [];
    rawArr.forEach((rawGid, index) => {
      let gid = rawGid;
      if (gid === 'echo') {
        const isSpell = !!(sk.isSpell || sk.kind === 'spell' || sk.tags?.includes('Spell'));
        const isMelee = !!(sk.tags && sk.tags.some(t => t === 'Melee' || t === 'Strike' || t === 'Slam'));
        if (isSpell && compatIds.has('spell_echo')) gid = 'spell_echo';
        else if (isMelee && compatIds.has('multistrike')) gid = 'multistrike';
        else if (compatIds.has('faster_attacks')) gid = 'faster_attacks';
        else if (compatIds.has('faster_casting')) gid = 'faster_casting';
      }
      if (typeof gid === 'string' && gid && SUPPORT_GEMS[gid] && compatIds.has(gid) && !seen.has(gid)) {
        seen.add(gid);
        while (cleaned.length < index) cleaned.push(null);
        cleaned.push(gid);
      }
    });
    p.skillSupports[sid] = cleaned;
  });
  if (!p.unlockedAuras) p.unlockedAuras = { [cls.starterAura]: 1 };
  if (!p.activeAuras) p.activeAuras = [cls.starterAura];
  // Transfer the old active gem without reserving mana or replacing another aura.
  if (p.unlockedSkills.pride > 0) {
    p.unlockedAuras.pride = Math.max(p.unlockedAuras.pride || 0, Number(p.unlockedSkills.pride));
    p.currencies.energy_core += Math.min(4, Math.max(0, (p.skillSockets.pride || 1) - 1));
  }
  delete p.unlockedSkills.pride;
  delete p.skillSockets.pride;
  delete p.skillSupports.pride;
  const brands = p.brandTriggers?.arcanist_brand;
  p.brandTriggers = { arcanist_brand: Array.isArray(brands) ? brands.filter(id => ARCANIST_BRAND_SPELLS.some(s => s.id === id)) : [] };
  const oldTriggers = p.cocTriggers || {};
  p.cocTriggers = {};
  for (const [id, value] of Object.entries(oldTriggers)) {
    const links = cocLinks(id, value);
    if (links.length) p.cocTriggers[id] = links;
  }
  p.hotbar = p.hotbar.map(id => id === 'pride' ? null : id);
  normalizeAuras(p);
  p.leagueProgress = { breach: 0, abyss: 0, ritual: 0, legion: 0, expedition: 0, afterlight: 0, outlaw: 0, overrealm: 0, ...(p.leagueProgress || {}) };
  p.leagueStats = { ...createDefaultLeagueStats(), ...(p.leagueStats || {}) };
  if (!Number.isFinite(p.playedMs) || p.playedMs < 0) p.playedMs = 0;
  p.tracker = sanitizeTracker(p.tracker, p.leagueStats);
  if (!p.outlaw || typeof p.outlaw !== 'object') p.outlaw = { maxVaultTier: 1, hotStreakActive: null };
  if (p.outlaw.maxVaultTier === undefined) p.outlaw.maxVaultTier = 1;
  if (!Array.isArray(p.completedLeagueQuests)) p.completedLeagueQuests = [];
  reconcileAtlasPoints(p);
  if (!Array.isArray(p.expeditionShop)) p.expeditionShop = [];
  if (!p.petsOwned) p.petsOwned = {};
  if (!p.equippedLeaguePets) p.equippedLeaguePets = [null, null, null];
  if (!p.equippedStandardPets) p.equippedStandardPets = [null, null, null];
  syncPactspiritLoadouts(p);
  p.linkAtlasPactspirits = p.linkAtlasPactspirits === true;
  if (p.linkAtlasPactspirits) {
    activateLoadout(p, 'pactspirits', p.activePactspiritLoadout);
  }
  if (!p.gacha) p.gacha = createGachaState();
  if (!Number.isInteger(p.gacha.epicPity) || p.gacha.epicPity < 0 || p.gacha.epicPity >= EPIC_PITY_LIMIT) {
    p.gacha.epicPity = 0;
  }
  p.delirium = { maxSimulacrumWave: Math.min(15, Math.max(0, p.delirium?.maxSimulacrumWave | 0)) };
  p.secretRealm = p.secretRealm && Number.isFinite(p.secretRealm.tier)
    ? { tier: Math.max(1, Math.min(16, Math.floor(p.secretRealm.tier))), seen: p.secretRealm.seen === true } : null;
  p.deepEchoes = sanitizeDeepEchoes(p.deepEchoes);
  if (!p.craftedMap || typeof p.craftedMap !== 'object') {
    p.craftedMap = { tier: 1, rarity: 'normal', mods: [], corrupted: false, vaalImplicit: null };
  } else {
    delete p.craftedMap.biomeId;
    const rewards=p.craftedMap.deliriumRewards;
    p.craftedMap.deliriumRewards=Array.isArray(rewards) ? rewards.filter(r=>Object.values(DELIRIUM_ORBS).includes(r)).slice(0,5) : [];
    p.craftedMap.deliriousPct=p.craftedMap.deliriumRewards.length*20;
    p.craftedMap.mods = Array.isArray(p.craftedMap.mods)
      ? p.craftedMap.mods.filter(m => m?.id !== 'crit') : []; // Monster crits were removed
    p.craftedMap.corrupted = !!p.craftedMap.corrupted;
    p.craftedMap.vaalImplicit = p.craftedMap.vaalImplicit || null;
  }
  p.deferredRituals = (typeof sanitizeDeferredRituals === 'function') ? sanitizeDeferredRituals(p.deferredRituals) : (Array.isArray(p.deferredRituals) ? p.deferredRituals : []);
  if (typeof p.unspentPts !== 'number') p.unspentPts = 0;
  p.level = Math.max(1, Math.min(MAX_PLAYER_LEVEL, Math.floor(Number(p.level) || 1)));
  const oldNext = Number(p.nextXp) || 220;

  const expectedNext = getXpForNextLevel(p.level);
  if (p.level >= MAX_PLAYER_LEVEL) {
    p.xp = 0;
    p.nextXp = 0;
  } else if (oldNext !== expectedNext) {
    const ratio = Math.max(0, Math.min(0.999, (Number(p.xp) || 0) / Math.max(1, oldNext)));
    p.nextXp = expectedNext;
    p.xp = Math.floor(expectedNext * ratio);
  } else {
    p.xp = Math.max(0, Math.min(expectedNext - 1, Math.floor(Number(p.xp) || 0)));
  }
  p.highlightedUniqueFx = Array.isArray(p.highlightedUniqueFx)
    ? [...new Set(p.highlightedUniqueFx.filter(fx => fx==='voices' || Object.hasOwn(uniqueJewels,fx) || UNIQUES.some(u => u.fx === fx)))] : [];
  if (!Array.isArray(LOOT_FILTER_ORDER) || !LOOT_FILTER_ORDER.includes(p.lootFilter)) p.lootFilter = 'all';
  p.lootGearRules = sanitizeGearRules(p.lootGearRules, LOOT_FILTER_ORDER);
  p.lootFilterOverrides = sanitizeOverrides(p.lootFilterOverrides, LOOT_FILTER_ORDER);
  delete p.autoCast;
  delete p.autoAttack;
  const owned = new Map();
  for (const gem of Array.isArray(p.ownedActivationMediums) ? p.ownedActivationMediums : []) {
    if (typeof gem?.uid !== 'string' || !gem.uid || ![1,2,3].includes(gem.tier)) continue;
    const ranges = ACTIVATION_MEDIUMS[gem.mediumId]?.tiers?.[gem.tier];
    if (!ranges || !Object.keys(ranges).every(key => {
      const [min, max] = ranges[key];
      const value = gem[key];
      return Number.isFinite(value) && value >= min / mediumUnits(key) && value <= max / mediumUnits(key);
    })) continue;
    owned.set(gem.uid, gem);
  }
  p.ownedActivationMediums = [...owned.values()];
  const links = p.activationMediumUid;
  p.activationMediumUid = {};
  for (const sk of Object.values(SKILLS)) {
    const gem = owned.get(links?.[sk.id]);
    if (gem && p.unlockedSkills[sk.id] && (acceptsMedium(sk, gem.mediumId) || p.equippedGems?.[sk.id]?.active?.gemId === sk.id)) {
      p.activationMediumUid[sk.id] = gem.uid;
      owned.delete(gem.uid);
    }
  }
  migrateGems(p);
  if (!p.allocatedMasteries || typeof p.allocatedMasteries !== 'object' || Array.isArray(p.allocatedMasteries)) {
    p.allocatedMasteries = {};
  }
  p.inventory ||= [];
  p.stash = Array.isArray(p.stash) ? p.stash.filter(it => it && typeof it === 'object') : [];
  const resetTree = !(p.treeVersion >= 6);
  if (resetTree) {
    const free = (p.treeVersion || 1) < 3 ? 2 : 1;
    const spent = Array.isArray(p.allocatedNodes) ? Math.max(0, new Set(p.allocatedNodes).size - free) : 0;
    const temporary = ['oracle_entwinedRealities','oracle_theUnseenPath']
      .filter(id => p.allocatedAscendancyNodes?.includes?.(id)).length * 2;
    // The old level 100 award was a 101st base point. Retain all claimed map rewards.
    p.unspentPts = Math.max(0, p.unspentPts + spent - temporary);
    if(p.level===100) p.unspentPts=Math.min(p.unspentPts,100+getExpectedAtlasQuestPassivePoints(p));
    p.allocatedNodes = [cls.startNode];
    p.allocatedMasteries = {};
    p.ascendancyId = null;
    p.allocatedAscendancyNodes = [];
    p.treeVersion = 6;
  }
  // A save from before the campaign already plays the Atlas. It counts as complete, with tutorials off.
  p.campaign = restoreCampaign(p.campaign);
  p.tutorial = restoreTutorial(p.tutorial);
  reconcileAscendancy(p);
  const savedSockets = p.socketedJewels || {};
  p.socketedJewels = {};
  // Parents have smaller IDs. Restore them before validating their child sockets.
  for (const [id,it] of Object.entries(savedSockets) as [string,Item][]) {
    if (!it?.jewel) continue;
    delete it.lootTier;
    normalizeItem(it);
    if (!resetTree && Array.isArray(p.allocatedNodes) && canSocket(p,+id,it)) {
      p.socketedJewels = {...p.socketedJewels,[id]:it};
    } else p.inventory.push(it);
  }
  const restoredNodes = jewelTree(p.socketedJewels);
  if (Array.isArray(p.allocatedNodes)) {
    for (const id of new Set(p.allocatedNodes)) if (typeof id === "number" && RETIRED_PASSIVES.has(id)) p.unspentPts++;
  }
  const rawNodes = Array.isArray(p.allocatedNodes)
    ? p.allocatedNodes.filter(id => Number.isInteger(id) && id >= 0 && restoredNodes[id])
    : [cls.startNode];
  const paid = new Set<number>(rawNodes);
  const {kept:connected} = passiveAccess(paid,cls.startNode,restoredNodes,p.socketedJewels);
  for (const id of Object.keys(p.socketedJewels)) if (!connected.has(+id)) {
    p.inventory.push(p.socketedJewels[id]);
    delete p.socketedJewels[id];
    p.socketedJewels = {...p.socketedJewels};
  }
  p.unspentPts += Math.max(0, paid.size-connected.size);
  p.allocatedNodes = [...connected];
  const allocSet = new Set(p.allocatedNodes);
  const usedMasteryEffs = new Set();
  const cleanMasteries = {};
  Object.entries(p.allocatedMasteries).forEach(([nidStr, effId]) => {
    const nid = Number(nidStr);
    const n = Number.isInteger(nid) ? PASSIVE_NODES[nid] : null;
    const hasNotable = n && n.type === 'mastery' && Array.isArray(n.clusterNotables) && n.clusterNotables.some(cid => allocSet.has(cid));
    const validEff = hasNotable && typeof getMasteryEffect === 'function' ? getMasteryEffect(n.masteryCat, effId) : null;
    if (allocSet.has(nid) && validEff && !usedMasteryEffs.has(effId)) {
      usedMasteryEffs.add(effId);
      cleanMasteries[nid] = effId;
    } else if (allocSet.has(nid) && n && n.type === 'mastery') {
      allocSet.delete(nid);
    }
  });
  p.allocatedMasteries = cleanMasteries;
  p.inverseImages = restoreInverseImages(p.inverseImages);
  if (resetTree) for (const image of p.inverseImages) image.wheelId = null;
  p.allocatedNodes = p.allocatedNodes.filter(nid => {
    const n = PASSIVE_NODES[nid];
    if (n && n.type === 'mastery' && !cleanMasteries[nid]) {
      p.unspentPts++;
      return false;
    }
    return true;
  });

  const backfillTier = (it) => {
    if (it && it.rarity === 'unique' && it.utier === undefined) {
      const found = UNIQUES.find(u => u.id === it.id || u.fx === it.fx || u.name === it.name);
      it.utier = found ? found.utier : 2;
    }
  };
  EQUIP_SLOTS.forEach(s => backfillTier(p.equipped?.[s]));
  [...(p.inventory || []), ...p.stash].forEach(backfillTier);
  (p.shopStock || []).forEach(e => backfillTier(e?.item));
  const ensureNorm = (it) => {
    if (!it) return;
    // Older saves kept drop tiers on owned gear.
    delete it.lootTier;
    normalizeItem(it);
  };
  const legacyHands = p.equipped?.weapon && !p.equipped.weapon.weaponType;
  EQUIP_SLOTS.forEach(s => ensureNorm(p.equipped?.[s]));
  if (p.equipped?.offhand && !fitsOffhand(p.classId,p.equipped.weapon,p.equipped.offhand)) {
    (p.inventory ||= []).push(p.equipped.offhand);
    p.equipped.offhand = null;
  }
  p.inventory.forEach(ensureNorm);
  p.stash.forEach(ensureNorm);
  // Untyped legacy weapons predate the Duelist's switch from Fireball to Cleave.
  const legacyStarter = SKILLS[cls.id === 'duelist' ? 'fireball' : cls.starter];
  if (legacyHands && weaponError(legacyStarter,p.equipped) &&
      !p.inventory.some(it=>it?.weaponType && !it.bricked && !weaponError(legacyStarter,{weapon:it}))) {
    // Preserve the equipped legacy blade and give the player a usable starter in the bag.
    p.inventory.push(makeItem('weapon','normal',1,0,{weaponType:cls.id === 'duelist' ? 'wand_1h' : starters[cls.id]}));
  }
  (p.shopStock || []).forEach(e => ensureNorm(e?.item));
  (p.expeditionShop || []).forEach(e => ensureNorm(e?.item));
  for (const offer of p.deferredRituals || []) if (offer?.item) delete offer.item.lootTier;
  p.deferredRituals.forEach(e => ensureNorm(e?.item));
  reconcileEnergy(p);
  return p;
}

export function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    return (p && typeof p === 'object') ? p : null;
  } catch(e) { return null; }
}

let dockScale = 100;

export function setDockScale(percent = dockScale) {
  dockScale = Number.isFinite(percent) ? Math.min(150, Math.max(65, Math.round(percent))) : 100;
  const slider = document.getElementById('dockScale') as HTMLInputElement;
  slider.value = String(dockScale);
  // Reserve room for the compass tips and leave the middle of short screens clear.
  const scale = Math.min(dockScale / 100, innerWidth / 824, innerHeight / 540);
  const root = document.documentElement;
  root.style.setProperty('--dock-scale', String(scale));
  root.classList.toggle('feed-beside-dock', innerWidth >= 818 * scale + 510);
  const fitted = Math.round(scale * 100);
  document.getElementById('dockScaleValue').textContent = fitted < dockScale
    ? dockScale + '% (fits at ' + fitted + '%)' : dockScale + '%';
}

let minimapOpacity = 100;

export function setMinimapOpacity(percent = minimapOpacity) {
  minimapOpacity = Number.isFinite(percent) ? Math.min(100, Math.max(15, Math.round(percent))) : 100;
  const alpha = minimapOpacity / 100;
  runtime.minimapOpacity = alpha;
  const slider = document.getElementById('minimapOpacity') as HTMLInputElement | null;
  if (slider) slider.value = String(minimapOpacity);
  const output = document.getElementById('minimapOpacityValue');
  if (output) output.textContent = minimapOpacity + '%';
  document.documentElement?.style?.setProperty('--minimap-opacity', String(alpha));
  return alpha;
}

export function savePrefs() {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({
      volume: typeof audio.volume === 'number' ? audio.volume : 0.75,
      muted: !!audio.muted,
      mix,
      dockScale,
      minimapOpacity,
      graphics: storedGraphics(),
      cursor: storedCursor(),
      cursorLoadouts,
      camZoom: runtime?.cam?.targetZoom || 1,
      guidance: storedGuidance(),
      homeZoom: runtime?.cam?.homeZoom || .55,
      minimapZoom: runtime?.minimapZoom || 1
    }));
  } catch(e) {}
}

export function applyPrefs(prefs) {
  restoreGuidance(prefs?.guidance);
  setDockScale(prefs?.dockScale ?? 100);
  setMinimapOpacity(prefs?.minimapOpacity ?? 100);
  restoreCursor(prefs?.cursor);
  restoreCursorLoadouts(prefs?.cursorLoadouts);
  // Early versions stored only a preset name and one glow percentage.
  const glow = typeof prefs?.glow === 'number' ? prefs.glow / 100 : undefined;
  restoreGraphics(typeof prefs?.graphics === 'string' ? { mode: prefs.graphics, bloom: glow, lighting: glow } : prefs?.graphics);
  if (!prefs || typeof prefs !== 'object') return;
  restoreMix(prefs.mix);
  if (typeof prefs.muted === 'boolean') audio.muted = prefs.muted;
  if (typeof prefs.volume === 'number' && !Number.isNaN(prefs.volume)) {
    audio.setVolume(Math.max(0, Math.min(1, prefs.volume)));
  } else {
    audio.setVolume(audio.volume);
  }
  const vs = document.getElementById('volSlider') as HTMLInputElement | null;
  if (vs) vs.value = String(Math.round((audio.volume ?? 0.75) * 100));
  const ba = document.getElementById('btnAudio');
  if (ba) ba.textContent = audio.muted ? '\uE12B' : '\uE12A';
  if (typeof prefs.camZoom === 'number' && !Number.isNaN(prefs.camZoom) && typeof setCameraZoom === 'function') {
    const z = setCameraZoom(prefs.camZoom, false);
    runtime.cam.zoom = z;
  }
  if (typeof prefs.homeZoom === 'number' && !Number.isNaN(prefs.homeZoom) && typeof setCameraZoom === 'function') setCameraZoom(prefs.homeZoom, true);
  if (typeof prefs.minimapZoom === 'number' && !Number.isNaN(prefs.minimapZoom) && typeof setMinimapZoom === 'function') {
    setMinimapZoom(prefs.minimapZoom);
  }
}

function emptyContainer(): SaveFileContainer {
  return { version: 6, activeSlotIndex: 0, slots: Array(MAX_SAVE_SLOTS).fill(null) };
}

let container = emptyContainer();
let readFailed = false;
let lastStored: string | null = null;

export function getSaveContainer(): SaveFileContainer {
  return container;
}

function makeSlot(slotIndex: number, data: SaveState): CharacterSaveSlot {
  const now = Date.now();
  return { meta: { slotIndex, createdAt: now, lastPlayedAt: now }, data };
}

// Publish slot changes only after storage accepts the entire file.
function persist(next: SaveFileContainer): boolean {
  if (readFailed) {
    emit('save-message', 'Cannot overwrite an unreadable save. Check browser storage and reload.');
    return false;
  }
  try {
    if (localStorage.getItem(SAVE_KEY) !== lastStored) {
      emit('save-message', 'Saves changed in another tab. Reload before continuing.');
      return false;
    }
    const raw = JSON.stringify(next);
    localStorage.setItem(SAVE_KEY, raw);
    lastStored = raw;
    container = next;
    return true;
  } catch {
    emit('save-message', 'Save failed. Check available browser storage.');
    return false;
  }
}

export function loadSaveContainer(): SaveFileContainer {
  container = emptyContainer();
  readFailed = false;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    lastStored = raw;
    if (!raw) return container;
    const parsed = JSON.parse(raw);
    const legacy = !Array.isArray(parsed.slots);
    const slots = legacy ? [makeSlot(0, parsed)] : parsed.slots;
    if (slots.slice(MAX_SAVE_SLOTS).some(Boolean)) throw Error('Too many characters');
    const next = emptyContainer();
    slots.slice(0, MAX_SAVE_SLOTS).forEach((slot, i) => {
      if (!slot) return;
      const data = slot.data;
      migrateClass(data);
      if (!Object.hasOwn(CLASSES, data.classId) || !data.hotbar) {
        throw Error('Invalid character');
      }
      const entry = makeSlot(i, migrateSave(data));
      entry.meta = { ...entry.meta, ...slot.meta, slotIndex: i };
      next.slots[i] = entry;
    });
    const active = parsed.activeSlotIndex;
    next.activeSlotIndex = !legacy && Number.isInteger(active) && next.slots[active]
      ? active : Math.max(0, next.slots.findIndex(Boolean));
    container = next;
    // A profile that already has characters is past its first run.
    if (characterCount()) guidance.claimed = true;
    if (legacy || slots.length !== MAX_SAVE_SLOTS || active !== next.activeSlotIndex) persist(next);
  } catch {
    readFailed = true;
    emit('save-message', 'Could not read character saves. Existing data was preserved.');
  }
  return container;
}

export function loadGame(): SaveState | null {
  const file = loadSaveContainer();
  return file.slots[file.activeSlotIndex]?.data ?? null;
}

function snapshot(): SaveFileContainer {
  const { activeSlotIndex: index, slots } = container;
  const slot = slots[index];
  if (!slot || !state) return container;
  const next = slots.slice();
  next[index] = { meta: { ...slot.meta, lastPlayedAt: Date.now() }, data: state };
  return { ...container, slots: next };
}

// The loader accepts a standalone SaveState as a single-character save.
export function serializeCharacter(index: number): string | null {
  const slot = snapshot().slots[index];
  if (!slot) return null;
  // Older saves can hold names that importCharacter rejects.
  const clean = <T extends { name: string }>(loadouts: T[]) =>
    loadouts?.map((l, i) => ({ ...l, name: cleanLoadoutName(l.name, i) }));
  const { atlasLoadouts, pactspiritLoadouts } = slot.data;
  return JSON.stringify({ ...slot.data, atlasLoadouts: clean(atlasLoadouts), pactspiritLoadouts: clean(pactspiritLoadouts) });
}

export function saveCurrentSlot(): boolean {
  return !!container.slots[container.activeSlotIndex] && persist(snapshot());
}

export const saveGame = saveCurrentSlot;

function activate(next: SaveFileContainer, index: number): boolean {
  const slots = next.slots.slice();
  const slot = slots[index];
  if (slot) slots[index] = { ...slot, meta: { ...slot.meta, lastPlayedAt: Date.now() } };
  if (!persist({ ...next, slots, activeSlotIndex: index })) return false;
  resetCharacterRuntime();
  setState(slot?.data ?? createNewSave('berserker'));
  runtime.resoluteReduction = 0;
  emit('character-loaded');
  return true;
}

export function switchToSlot(index: number): boolean {
  if (!Number.isInteger(index) || !container.slots[index]) return false;
  return activate(snapshot(), index);
}

export const characterCount = () => container.slots.filter(Boolean).length;

export function createCharacterInSlot(index: number, classId: BaseClassId, tutorials = tutorialDefault(characterCount())): void {
  if (!Number.isInteger(index) || container.slots[index] !== null || !Object.hasOwn(CLASSES, classId)) return;
  const next = snapshot();
  const slots = next.slots.slice();
  const hero = createNewSave(classId);
  hero.tutorial = createTutorial(tutorials);
  slots[index] = makeSlot(index, hero);
  if (!activate({ ...next, slots }, index)) return;
  claimFirstRun(tutorials);
  savePrefs();
}

export function importCharacter(index: number, json: string): boolean {
  if (!Number.isInteger(index) || container.slots[index] !== null) {
    emit('save-message', 'Choose an empty slot to import a character.');
    return false;
  }
  let character: SaveState;
  try {
    const data = JSON.parse(json, (key, value) => {
      // Save strings are used in HTML templates throughout the UI.
      if (['__proto__', 'constructor', 'prototype'].includes(key) ||
          /[<"]/.test(key) || (typeof value === 'string' && /[<"]/.test(value))) {
        throw Error('Unsafe save data');
      }
      return value;
    });
    migrateClass(data);
    const isRecord = (value: unknown) => value !== null && typeof value === 'object' && !Array.isArray(value);
    if (typeof data.classId !== 'string' || !Object.hasOwn(CLASSES, data.classId) ||
        !Number.isSafeInteger(data.level) || data.level < 1 ||
        !Array.isArray(data.hotbar) || !data.hotbar.every(id => id === null || typeof id === 'string') ||
        !Array.isArray(data.inventory) || !data.inventory.every(isRecord) ||
        !isRecord(data.equipped) || !Object.values(data.equipped).every(item => item === null || isRecord(item)) ||
        !Array.isArray(data.allocatedNodes) || !isRecord(data.currencies) || !isRecord(data.unlockedSkills)) {
      throw Error('Invalid character');
    }
    character = migrateSave(data);
  } catch {
    emit('save-message', 'Invalid character save. Choose a JSON file from Export.');
    return false;
  }
  const next = snapshot();
  const slots = next.slots.slice();
  slots[index] = makeSlot(index, character);
  return activate({ ...next, slots }, index);
}

export function copySlot(sourceIndex: number, targetIndex?: number): boolean {
  const index = targetIndex ?? container.slots.indexOf(null);
  if (index === -1) {
    emit('save-message', 'No empty save slot available to copy into.');
    return false;
  }
  if (!Number.isInteger(index) || container.slots[index] !== null || !Number.isInteger(sourceIndex)) return false;
  const next = snapshot();
  const source = next.slots[sourceIndex];
  if (!source) return false;
  const slots = next.slots.slice();
  slots[index] = makeSlot(index, structuredClone(source.data));
  return persist({ ...next, slots });
}

export function deleteSlot(index: number): boolean {
  if (!Number.isInteger(index) || !container.slots[index]) return false;
  const active = index === container.activeSlotIndex;
  const next = active ? container : snapshot();
  const slots = next.slots.slice();
  slots[index] = null;
  if (!active) return persist({ ...next, slots });
  return activate({ ...next, slots }, Math.max(0, slots.findIndex(Boolean)));
}
