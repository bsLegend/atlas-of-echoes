// The slim strip under the zone header: monsters left, the boss and every league mechanic of this map.
import { drawLeagueBadge, type LeagueArt } from '../render/leagueArt';
import { objectiveView } from '../engine/campaign/objective';
import { keyHints } from './keyHints';
import { payoutHtml } from './payout';
import { runtime } from '../state/store';

/** `left` is how many of `total` are still to be done. */
export interface Tracked { id: LeagueArt | 'arcana' | 'boss'; name: string; left: number; total: number }

const lists: [LeagueArt, string, string][] = [
  ['breach', 'Breach', 'breaches'], ['abyss', 'Abyss', 'abysses'], ['ritual', 'Ritual', 'rituals'], ['legion', 'Legion', 'legions'],
  ['expedition', 'Expedition', 'expeditions'], ['afterlight', 'Afterlight', 'afterlights'], ['outlaw', 'Outlaw', 'outlaws']
];
/** What each place held at most. Finished encounters may vanish from their list, but stay on the strip. */
const seen = new WeakMap<object, Map<string, number>>();
export const MOBS_SHOWN = 250;
/** Above this many, a number replaces the dots. */
const DOTS = 4;

const isPlaceBoss = (e: Record<string, any>) => e.isBoss || runtime.inAbyssDepths && e.isAbyssBoss || runtime.inOutlawVault && e.outlawRole === 'vault_boss';

export function readMap() {
  const { leagues, enemies } = runtime, found: Tracked[] = [];
  let mobs = 0, bosses = 0;
  for (const e of enemies) if (!e.dead) { mobs++; if (isPlaceBoss(e)) bosses++; }
  if (!seen.has(leagues)) seen.set(leagues, new Map());
  const most = seen.get(leagues);
  const track = (id: Tracked['id'], name: string, count: number, left = count) => {
    const total = Math.max(most.get(id) || 0, count);
    if (!total) return;
    most.set(id, total);
    found.push({ id, name, left, total });
  };
  track('boss', bosses > 1 || most.get('boss') > 1 ? 'Bosses' : 'Boss', bosses);
  for (const [id, name, key] of lists) {
    const list: { state?: string }[] = leagues[key] || [];
    track(id, name, list.length, list.filter(e => e.state !== 'done').length);
  }
  const trials = leagues.arcana?.trials;
  if (trials) track('arcana','Arcana', trials.length, trials.filter(t=>!t.done).length);
  track('mirage', 'Mirage', Number(!!leagues.mirage));
  // Inside the Overrealm this list holds its own doors and clocks.
  if (!runtime.overrealm) track('overrealm', 'Overrealm', (leagues.overrealm || []).length);
  const mist = leagues.delirium;
  if (mist && mist.mode !== 'arena') track('delirium', 'Delirium', 1, Number(mist.state !== 'done'));
  return { mobs, found };
}

export const mobLabel = (mobs: number) => mobs > MOBS_SHOWN ? '>' + MOBS_SHOWN : String(mobs);

let mirageArt = '';
function badge(id: Tracked['id']) {
  if (id === 'arcana') return '<img alt="" src="./assets/leagues/arcana-badge.svg">';
  if (id === 'boss') return '<i class="tracker-skull" aria-hidden="true">\uE109</i>';
  if (id === 'mirage' && !mirageArt) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    drawLeagueBadge(canvas.getContext('2d'), id, 24, 24, 46);
    mirageArt = canvas.toDataURL();
  }
  return `<img alt="" src="${id === 'mirage' ? mirageArt : './assets/leagues/' + id + '-badge.png'}">`;
}

function icon({ id, name, left, total }: Tracked) {
  const status = !left ? 'done' : total > 1 ? left + ' of ' + total + ' left' : 'not done yet';
  const dots = total < 2 ? '' : total > DOTS ? `<small>${left}</small>`
    : '<span class="tracker-dots">' + Array.from({ length: total }, (_, i) => `<u${i < left ? '' : ' class="spent"'}></u>`).join('') + '</span>';
  return `<span class="tracker-icon${left ? '' : ' done'}${id === 'boss' ? ' boss' : ''}" role="img" title="${name}: ${status}" aria-label="${name}: ${status}">${badge(id)}${dots}</span>`;
}

/** Edits the text node in place. A new node would make the Tailwind runtime rescan the page, here on every hit. */
function write(id: string, text: string) {
  const el = document.getElementById(id), node = el.firstChild as Text;
  if (node) node.data = text;
  else el.textContent = text;
}

/** The objective of a star: what to do, how far it is, and what the reward chest held. */
let objective = '';
function updateObjective() {
  const panel = document.getElementById('starObjective'), run = runtime.mode === 'map' ? runtime.campaign : null;
  if (!panel) return;
  if (panel.hidden !== !run) panel.hidden = !run;
  if (!run) return;
  const { title, text, count, share } = objectiveView(run), key = [title, keyHints(text), count, share, !!run.received].join('|');
  if (key === objective) return;
  objective = key;
  panel.classList.toggle('done', run.cleared);
  write('objectiveTitle', title);
  write('objectiveCount', count);
  write('objectiveText', keyHints(text));
  document.getElementById('objectiveBar').style.width = 100 * share + '%';
  document.getElementById('objectiveLoot').innerHTML = run.received ? payoutHtml(run.received) : '';
}

let shown = '';
export function updateMapTracker() {
  updateObjective();
  const strip = document.getElementById('mapTracker');
  if (!strip) return;
  const away = runtime.mode !== 'map' || !runtime.leagues;
  if (strip.hidden !== away) strip.hidden = away;
  if (away) return;
  const { mobs, found } = readMap(), label = mobLabel(mobs);
  const count = document.getElementById('trackerMobs');
  if (count.textContent !== label) count.textContent = label;
  // The icons are only rebuilt when one of them changes.
  const key = found.map(f => f.id + f.left + '/' + f.total).join();
  if (key === shown) return;
  shown = key;
  document.getElementById('trackerIcons').innerHTML = found.map(icon).join('');
}
