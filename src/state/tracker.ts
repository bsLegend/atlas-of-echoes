import type { CharacterTracker, LeagueRunKey } from '../types';
import { CURRENCIES } from '../data/currencies';
import { BOSS_REALMS } from '../data/leagues';
import { runtime, state } from './store';

export const LEAGUE_RUN_KEYS: readonly LeagueRunKey[] = [
  'breach',
  'abyss',
  'ritual',
  'legion',
  'expedition',
  'afterlight',
  'outlaw',
  'overrealm'
] as const;

function toNonNegInt(v: any): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

export function createDefaultTracker(): CharacterTracker {
  const currencyDrops: Record<string, number> = {};
  Object.keys(CURRENCIES).forEach(cid => {
    currencyDrops[cid] = 0;
  });

  const leagueRuns = {} as Record<LeagueRunKey, { started: number; completed: number }>;
  LEAGUE_RUN_KEYS.forEach(k => {
    leagueRuns[k] = { started: 0, completed: 0 };
  });

  const realmBossKills: Record<string, number> = {};
  const realmBossRuns: Record<string, number> = {};
  Object.keys(BOSS_REALMS).forEach(rid => {
    realmBossKills[rid] = 0;
    realmBossRuns[rid] = 0;
  });

  return {
    currencyDrops,
    kills: {
      total: 0,
      normal: 0,
      magic: 0,
      rare: 0,
      mapBoss: 0,
      leagueBoss: 0,
      realmBoss: 0
    },
    deaths: {
      total: 0,
      maps: 0,
      abyssDepths: 0,
      bossRealms: 0,
      outlawVault: 0,
      overrealm: 0
    },
    leagueRuns,
    mapEvents: {
      shrines: 0,
      strongboxes: 0
    },
    realmBossKills,
    realmBossRuns
  };
}

export function sanitizeTracker(raw: any, leagueStats?: Record<string, number> | null): CharacterTracker {
  const base = createDefaultTracker();
  if (!raw || typeof raw !== 'object') {
    if (leagueStats && typeof leagueStats === 'object') {
      const setPair = (key: LeagueRunKey, started: number, completed: number) => {
        const comp = toNonNegInt(completed);
        const st = Math.max(comp, toNonNegInt(started));
        base.leagueRuns[key] = { started: st, completed: comp };
      };
      setPair('breach', leagueStats.breachOpened, leagueStats.breachCompleted);
      // Legacy saves do not separate Abyss started vs completed, so leave abyss at 0 rather than guessing.
      setPair('ritual', leagueStats.ritualCompleted, leagueStats.ritualCompleted);
      setPair('legion', leagueStats.legionOpened, leagueStats.legionCompleted);
      setPair('expedition', leagueStats.expeditionOpened, leagueStats.expeditionCompleted);
      setPair('afterlight', leagueStats.afterlightCleared, leagueStats.afterlightCleared);
      setPair('outlaw', leagueStats.outlawCarjacks, 0);
    }
    return base;
  }

  if (raw.currencyDrops && typeof raw.currencyDrops === 'object') {
    Object.entries(raw.currencyDrops).forEach(([cid, val]) => {
      if (Object.hasOwn(CURRENCIES, cid)) base.currencyDrops[cid] = toNonNegInt(val);
    });
  }

  if (raw.kills && typeof raw.kills === 'object') {
    base.kills.total = toNonNegInt(raw.kills.total);
    base.kills.normal = toNonNegInt(raw.kills.normal);
    base.kills.magic = toNonNegInt(raw.kills.magic);
    base.kills.rare = toNonNegInt(raw.kills.rare);
    base.kills.mapBoss = toNonNegInt(raw.kills.mapBoss);
    base.kills.leagueBoss = toNonNegInt(raw.kills.leagueBoss);
    base.kills.realmBoss = toNonNegInt(raw.kills.realmBoss);
  }

  if (raw.deaths && typeof raw.deaths === 'object') {
    base.deaths.total = toNonNegInt(raw.deaths.total);
    base.deaths.maps = toNonNegInt(raw.deaths.maps);
    base.deaths.abyssDepths = toNonNegInt(raw.deaths.abyssDepths);
    base.deaths.bossRealms = toNonNegInt(raw.deaths.bossRealms);
    base.deaths.outlawVault = toNonNegInt(raw.deaths.outlawVault);
    base.deaths.overrealm = toNonNegInt(raw.deaths.overrealm);
  }

  if (raw.leagueRuns && typeof raw.leagueRuns === 'object') {
    LEAGUE_RUN_KEYS.forEach(k => {
      const entry = raw.leagueRuns[k];
      if (entry && typeof entry === 'object') {
        base.leagueRuns[k] = {
          started: toNonNegInt(entry.started),
          completed: toNonNegInt(entry.completed)
        };
      }
    });
  }

  if (raw.mapEvents && typeof raw.mapEvents === 'object') {
    base.mapEvents.shrines = toNonNegInt(raw.mapEvents.shrines);
    base.mapEvents.strongboxes = toNonNegInt(raw.mapEvents.strongboxes);
  }

  if (raw.realmBossKills && typeof raw.realmBossKills === 'object') {
    Object.entries(raw.realmBossKills).forEach(([rid, val]) => {
      base.realmBossKills[rid] = toNonNegInt(val);
    });
  }

  if (raw.realmBossRuns && typeof raw.realmBossRuns === 'object') {
    Object.entries(raw.realmBossRuns).forEach(([rid, val]) => {
      base.realmBossRuns[rid] = toNonNegInt(val);
    });
  }

  return base;
}

export function ensureTracker(): CharacterTracker | null {
  if (!state) return null;
  if (!state.tracker) state.tracker = createDefaultTracker();
  return state.tracker;
}

export function recordCurrencyDrop(curId: string, amt = 1): void {
  if (!curId || !(CURRENCIES as Record<string, any>)[curId]) return;
  const add = Math.max(0, Math.floor(Number(amt) || 0));
  if (add <= 0 || runtime.deepEcho?.lootless) return;
  const t = ensureTracker();
  if (!t) return;
  t.currencyDrops[curId] = (t.currencyDrops[curId] || 0) + add;
}

export function recordEnemyKill(e: Record<string, any>): void {
  if (!e || e.isDummy) return;
  const t = ensureTracker();
  if (!t) return;
  t.kills.total += 1;
  if (e.isRealmBoss) t.kills.realmBoss += 1;
  else if (e.isBoss && !e.isLeagueBoss) t.kills.mapBoss += 1;
  else if (e.isLeagueBoss) t.kills.leagueBoss += 1;
  else if (e.rarity === 'rare') t.kills.rare += 1;
  else if (e.rarity === 'magic') t.kills.magic += 1;
  else t.kills.normal += 1;
}

export function recordPlayerDeath(zone: 'maps' | 'abyssDepths' | 'bossRealms' | 'outlawVault' | 'overrealm' | 'other'): void {
  const t = ensureTracker();
  if (!t) return;
  t.deaths.total += 1;
  if (zone !== 'other') {
    t.deaths[zone] = (t.deaths[zone] || 0) + 1;
  }
}

export function recordLeagueRun(leagueKey: LeagueRunKey, stage: 'started' | 'completed'): void {
  const t = ensureTracker();
  if (!t) return;
  if (!t.leagueRuns[leagueKey]) t.leagueRuns[leagueKey] = { started: 0, completed: 0 };
  t.leagueRuns[leagueKey][stage] += 1;
}

export function recordMapEventRun(kind: 'shrines' | 'strongboxes'): void {
  const t = ensureTracker();
  if (!t) return;
  t.mapEvents[kind] = (t.mapEvents[kind] || 0) + 1;
}

export function recordRealmBossRun(realmId: string): void {
  if (!realmId) return;
  const t = ensureTracker();
  if (!t) return;
  t.realmBossRuns[realmId] = (t.realmBossRuns[realmId] || 0) + 1;
}

export function recordRealmBossKill(realmId: string): void {
  if (!realmId) return;
  const t = ensureTracker();
  if (!t) return;
  t.realmBossKills[realmId] = (t.realmBossKills[realmId] || 0) + 1;
}
