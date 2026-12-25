// Pure rules of the Constellation Path: which star may be entered, what a clear opens, and which maps a chart holds.
import { CAMPAIGN_MAP_IDS, type CampaignMapId } from '../../data/campaignMaps';
import { CHART_COUNT, CHARTS, EDGES, SKIRMISHES, STARS, STEP, type CampaignSave, type StarId } from '../../data/campaign';

export type StarStatus = 'available' | 'committed' | 'cleared' | 'bypassed' | 'future' | 'locked';

/** How often each map was fought so far on this character. */
export function mapsSeen(c: CampaignSave) {
  const seen = Object.fromEntries(CAMPAIGN_MAP_IDS.map(id => [id, 0])) as Record<CampaignMapId, number>;
  const count = (id?: string) => { if (id in seen) seen[id]++; };
  c.history.forEach(h => h.maps.forEach(count));
  c.route.forEach(s => count(c.stars[s]?.map));
  return seen;
}

/** Rolls the maps and seeds of a new chart. Stars joined by an edge and stars side by side always differ. */
export function createChart(c: CampaignSave, chart: number, random: () => number = Math.random) {
  const seen = mapsSeen(c), last = c.history.at(-1)?.maps.at(-1);
  const stars: CampaignSave['stars'] = {};
  const pick = (options: CampaignMapId[]) => {
    // Maps fought less often are far more likely.
    const least = Math.min(...options.map(id => seen[id]));
    const weights = options.map(id => 1 / (1 + 2 * (seen[id] - least)) ** 2);
    let r = random() * weights.reduce((a, b) => a + b, 0);
    return options.find((_, i) => (r -= weights[i]) <= 0) ?? options.at(-1);
  };
  for (const id of SKIRMISHES) {
    const near = SKIRMISHES.filter(s => EDGES[s].includes(id) || STEP[s] === STEP[id]).map(s => stars[s]?.map);
    let options = CAMPAIGN_MAP_IDS.filter(m => !near.includes(m) && !(id === 'A' && m === last));
    // Every route starts at A, so a map nobody has met yet is met there.
    const unmet = id === 'A' && chart > 0 ? options.filter(m => !seen[m]) : [];
    if (unmet.length) options = unmet;
    const map = pick(options);
    seen[map] += .5;
    stars[id] = { map, seed: Math.floor(random() * 0x100000000) >>> 0 };
  }
  stars.I = { map: 'crucible', seed: Math.floor(random() * 0x100000000) >>> 0 };
  Object.assign(c, { chart, route: [], committed: null, stars });
  return c;
}

export function createCampaign(random: () => number = Math.random): CampaignSave {
  return createChart({ complete: false, chart: 0, route: [], committed: null, stars: {}, history: [], claimed: [] }, 0, random);
}

export const legacyCampaign = (): CampaignSave =>
  ({ complete: true, legacy: true, chart: CHART_COUNT - 1, route: [], committed: null, stars: {}, history: [], claimed: [] });

/** Stars that can be chosen now. A committed encounter is the only one open until it is cleared. */
export function openStars(c: CampaignSave): readonly StarId[] {
  if (c.complete) return [];
  if (c.committed) return [c.committed];
  return c.route.length ? EDGES[c.route.at(-1)] : ['A'];
}

export function starStatus(c: CampaignSave, chart: number, id: StarId): StarStatus {
  const past = c.history[chart];
  if (past) return past.route.includes(id) ? 'cleared' : 'bypassed';
  if (chart !== c.chart || c.complete) return c.complete ? 'bypassed' : 'locked';
  if (c.route.includes(id)) return 'cleared';
  const open = openStars(c);
  if (open.includes(id)) return c.committed ? 'committed' : 'available';
  // Anything that can no longer be reached from the open stars is bypassed.
  const ahead = new Set<StarId>(open);
  for (const s of ahead) EDGES[s].forEach(n => ahead.add(n));
  return ahead.has(id) ? 'future' : 'bypassed';
}

/** Why a star cannot be entered, or an empty string. The chart is part of the click, so stale panels are refused. */
export function entryError(c: CampaignSave | undefined, chart: number, id: string): string {
  if (!c) return 'This character has no campaign.';
  if (c.complete) return 'The Constellation Path is complete.';
  if (chart !== c.chart || !(STARS as readonly string[]).includes(id)) return 'That star is not on your current constellation.';
  if (c.route.includes(id as StarId)) return 'You already cleared this star.';
  if (openStars(c).includes(id as StarId)) return '';
  return c.committed ? 'You are committed to another star. Clear it first.' : 'No cleared star leads there.';
}

export function commit(c: CampaignSave, chart: number, id: StarId) {
  const error = entryError(c, chart, id);
  if (!error) c.committed = id;
  return error;
}

/** Marks the committed star as cleared and opens its edges. Returns false when there is nothing to clear. */
export function advance(c: CampaignSave, chart: number, id: StarId, random: () => number = Math.random) {
  if (c.complete || c.chart !== chart || c.committed !== id) return false;
  c.route = [...c.route, id];
  c.committed = null;
  if (id !== 'I') return true;
  const maps = c.route.filter(s => s !== 'I').map(s => c.stars[s].map as CampaignMapId);
  c.history = [...c.history, { route: c.route, maps }];
  if (chart + 1 < CHART_COUNT) createChart(c, chart + 1, random);
  else Object.assign(c, { complete: true, route: [], stars: {} });
  return true;
}

/** Gatekeepers beaten so far, which is also the number of monuments that burn. */
export const gatekeepersBeaten = (c?: CampaignSave) => !c || c.legacy ? 0 : c.history.length;

/** Every legal way through a chart. */
export function allRoutes(from: StarId = 'A'): StarId[][] {
  return EDGES[from].length ? EDGES[from].flatMap(n => allRoutes(n).map(r => [from, ...r])) : [[from]];
}

function restoreReward(raw: any): Pick<CampaignSave, 'reward'> {
  if (!raw || typeof raw !== 'object') return {};
  const list = (v: any) => Array.isArray(v) ? v.filter(e => e && typeof e === 'object') : [];
  const orbs = Object.entries(raw.orbs ?? {}).filter(([, n]) => Number.isFinite(n) && (n as number) > 0) as [string, number][];
  return { reward: { items: list(raw.items), gems: list(raw.gems), orbs: Object.fromEntries(orbs), notes: [] } };
}

/** Repairs a stored campaign without ever moving it backwards or handing out anything. */
export function restoreCampaign(raw: any, random: () => number = Math.random): CampaignSave {
  if (!raw || typeof raw !== 'object') return legacyCampaign();
  const star = (id: any): id is StarId => (STARS as readonly string[]).includes(id);
  const legal = (route: any): StarId[] => {
    const clean: StarId[] = [];
    for (const id of Array.isArray(route) ? route : []) {
      if (!star(id) || !(clean.length ? EDGES[clean.at(-1)] : ['A']).includes(id)) break;
      clean.push(id);
    }
    return clean;
  };
  const known = (id: any): id is CampaignMapId => CAMPAIGN_MAP_IDS.includes(id);
  const history: CampaignSave['history'] = (Array.isArray(raw.history) ? raw.history : []).slice(0, CHART_COUNT)
    .map(h => ({ route: legal(h?.route), maps: Array.isArray(h?.maps) ? h.maps.filter(known) : [] }));
  const claimed = Array.isArray(raw.claimed) ? [...new Set<string>(raw.claimed.filter(k => typeof k === 'string'))] : [];
  // A chest that was still closed when the game ended.
  const reward = restoreReward(raw.reward);
  if (raw.complete === true) return { ...legacyCampaign(), legacy: raw.legacy === true, history, claimed, ...reward };
  const c: CampaignSave = { complete: false, chart: Math.min(CHARTS.length - 1, history.length), route: [], committed: null, stars: {}, history, claimed, ...reward };
  const stored = raw.stars && typeof raw.stars === 'object' ? raw.stars : {};
  const whole = STARS.every(id => (id === 'I' ? stored.I?.map === 'crucible' : known(stored[id]?.map)) && Number.isInteger(stored[id]?.seed));
  if (!whole || raw.chart !== c.chart) createChart(c, c.chart, random);
  else for (const id of STARS) c.stars[id] = { map: stored[id].map, seed: stored[id].seed >>> 0 };
  if (raw.chart === c.chart) {
    c.route = legal(raw.route).filter(id => id !== 'I');
    if (star(raw.committed) && openStars(c).includes(raw.committed)) c.committed = raw.committed;
  }
  return c;
}
