import { CHARTS, CHART_COUNT, EDGES, OBJECTIVES, REWARDS, STARS, STAR_AT, STEP, STEPS, UNLOCKS, encounterLevel, gift, type SkirmishId, type StarId } from '../../data/campaign';
import { CAMPAIGN_MAPS, CRUCIBLE, type CampaignMapId } from '../../data/campaignMaps';
import { CURRENCIES } from '../../data/currencies';
import { GATEKEEPERS } from '../../data/gatekeepers';
import { SUPPORT_GEMS } from '../../data/supports';
import { MILESTONE_TEXT } from '../../engine/ascendancy';
import { enterStar, leaguesFor, penaltyAfter, type ClearReport } from '../../engine/campaign/encounter';
import { resistancePenalty } from '../../engine/campaign/progress';
import { openStars, starStatus, type StarStatus } from '../../engine/campaign/route';
import { emit, on } from '../../events';
import { runtime, state } from '../../state/store';
import { showLootBanner } from '../hud';
import { closeModal } from './modalManager';

/** Small line drawings, so that every environment is recognised without its colour. */
const GLYPHS: Record<string, string> = {
  forgotten_grove: '<path d="M12 21v-8M12 13c-5 1-7-2-6-5 1-1 2-1 3-1 0-3 2-4 4-4s4 2 4 4c2 0 3 2 2 4-1 3-4 3-7 2ZM12 17l-3-2M9 21c1-1 2-1 3-1s2 0 3 1"/>',
  shattered_sanctum: '<path d="M4 21h16M6 21V9M10 21v-6l1-2V9M14 21V9M18 21v-9l-1-2V9M4 9h16M5 6h9l2 1 3-1M12 3v3"/>',
  emberfall_depths: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-2-1-5 1-9ZM3 21l3-2 3 2 3-2 3 2 3-2 3 2"/>',
  frostbound_ruins: '<path d="M12 2v20M3.500 7l17 10M20.500 7l-17 10M9 3.500l3 2.500 3-2.500M9 20.500l3-2.500 3 2.500M3.500 11l3.500-2-.5-3.500M20.500 13 17 15l.5 3.500M20.500 11 17 9l.5-3.500M3.500 13 7 15l-.5 3.500"/>',
  astral_fracture: '<path d="m7 3 5 4-1 6-6 1-2-6ZM16 9l5 3-1 5-5 1-2-5ZM8 17l3 1v3l-4 .5L5.500 19ZM18 3v3M16.500 4.500h3"/>',
  crucible: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5M12 9.500 13 11.500l2 .5-2 .5-1 2-1-2-2-.5 2-.5Z"/>'
};
export const mapGlyph = (id: string, size = 20) => `<svg class="map-glyph" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${GLYPHS[id]}</svg>`;

const MARK: Record<StarStatus, { icon: string; label: string }> = {
  available: { icon: '✦', label: 'Available' }, committed: { icon: '⚑', label: 'Committed' }, cleared: { icon: '✓', label: 'Cleared' },
  bypassed: { icon: '✕', label: 'Bypassed' }, future: { icon: '○', label: 'Later' }, locked: { icon: '·', label: 'Locked' }
};

let chart = 0, picked: StarId | null = null, owner: object = null, report: ClearReport = null;
on<ClearReport>('campaign-cleared', r => { report = r; picked = null; chart = state.campaign.chart; });
on('character-loaded', () => { report = null; owner = null; });

const mapName = (id: string) => id === 'crucible' ? CRUCIBLE.name : CAMPAIGN_MAPS[id as CampaignMapId]?.name ?? '';

/** The stars that a choice closes for good. */
function closedBy(id: StarId) {
  const siblings = openStars(state.campaign).filter(s => s !== id), ahead = new Set<StarId>([id]);
  for (const s of ahead) EDGES[s].forEach(n => ahead.add(n));
  const lost = new Set<StarId>(siblings);
  for (const s of lost) EDGES[s].forEach(n => { if (!ahead.has(n)) lost.add(n); });
  return [...lost].sort();
}

function chartSvg() {
  const c = state.campaign, route = chart === c.chart && !c.complete ? c.route : c.history[chart]?.route ?? [];
  const walked = [...route, ...(chart === c.chart && c.committed ? [c.committed] : [])];
  const lines = STARS.flatMap(a => EDGES[a].map(b => {
    const [x1, y1] = STAR_AT[a], [x2, y2] = STAR_AT[b], i = walked.indexOf(a), taken = i >= 0 && walked[i + 1] === b;
    const dead = [a, b].some(s => starStatus(c, chart, s) === 'bypassed');
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${taken ? 'taken' : dead ? 'dead' : ''}" vector-effect="non-scaling-stroke"/>`;
  }));
  return `<svg class="chart-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${lines.join('')}</svg>`;
}

function starButton(id: StarId) {
  const c = state.campaign, status = starStatus(c, chart, id), [x, y] = STAR_AT[id], { icon, label } = MARK[status];
  const past = c.history[chart], at = past ? past.route.indexOf(id) : -1;
  const map = chart === c.chart ? c.stars[id]?.map : id === 'I' ? 'crucible' : past?.maps[at];
  const what = id === 'I' ? 'Gatekeeper' : map ? mapName(map) : label;
  return `<button class="star ${status}${picked === id ? ' picked' : ''}${id === 'I' ? ' boss' : ''}" style="left:${x}%;top:${y}%" data-action="campaign-pick" data-id="${id}" aria-pressed="${picked === id}"
    aria-label="Star ${id}, step ${STEP[id]} of ${STEPS}, ${what}, ${label}"><i>${map ? mapGlyph(map, id === 'I' ? 26 : 20) : ''}<b>${icon}</b></i><span>${id} · ${label}</span></button>`;
}

const row = (name: string, text: string, cls = '') => `<div class="star-row"><dt>${name}</dt><dd class="${cls}">${text}</dd></div>`;

function details() {
  const c = state.campaign, def = CHARTS[chart], current = chart === c.chart && !c.complete;
  if (!picked) return `<p class="star-hint">Choose a star to see its objective, map and reward. Looking is safe.</p>`;
  const id = picked, step = STEP[id], status = starStatus(c, chart, id), slot = current ? c.stars[id] : null, boss = id === 'I' ? GATEKEEPERS[chart] : null;
  const star = boss ? null : def.stars[id as SkirmishId], reward = star && REWARDS[star.reward], extra = gift(chart, step);
  const level = encounterLevel(chart, step), before = resistancePenalty(state), after = penaltyAfter(chart, step);
  const leagues = !boss && slot ? leaguesFor({ level: Math.max(state.level, level), campaign: c }, chart, step, slot.seed) : [];
  const lost = status === 'available' ? closedBy(id) : [];
  const enter = status === 'available' || status === 'committed';
  return `<div class="star-title">${mapGlyph(boss ? 'crucible' : slot?.map ?? 'crucible', 38)}<div><small>Step ${step} of ${STEPS} · ${MARK[status].label}</small><h3 class="font-arpg">${boss ? boss.name + ', ' + boss.title : slot ? mapName(slot.map) : 'Star ' + id}</h3></div></div>
    <dl>
      ${row('Objective', `<b>${OBJECTIVES[star?.objective ?? 'gatekeeper'].name}</b> ${OBJECTIVES[star?.objective ?? 'gatekeeper'].text}`)}
      ${slot ? row('Map', boss ? CRUCIBLE.name : `${mapName(slot.map)}. ${CAMPAIGN_MAPS[slot.map as CampaignMapId].blurb}`) : ''}
      ${row('Monster level', String(level))}
      ${reward ? row('Guaranteed', `<b>${reward.icon} ${reward.name}</b> ${reward.text}`, 'good') : ''}
      ${extra ? row(reward ? 'On every route' : 'Guaranteed', extra.note, 'good') : ''}
      ${boss ? row('How to win', boss.hint) : ''}
      ${leagues.length ? row('Encounters', leagues.map(l => l[0].toUpperCase() + l.slice(1)).join(', ')) : ''}
      ${chart === 2 && step === 3 ? row('Milestone', 'Opens your Ascendancy with 2 points.', 'good') : chart === 4 && boss ? row('Milestone', MILESTONE_TEXT.trial2 + ': 2 Ascendancy points.', 'good') : ''}
      ${current && after > before ? row('Afterwards', `Fire, cold, lightning and chaos resistance drop to a total of −${after}%. Wear resistance jewellery, or craft it on your gear.`, 'bad') : ''}
      ${status === 'available' ? row('Consequence', lost.length ? `Entering closes ${lost.length > 1 ? 'stars' : 'star'} ${lost.join(', ')} for good. You can leave and retry this star as often as you need.` : 'No other path is closed.', lost.length ? 'warn' : '') : ''}
      ${status === 'committed' ? row('Committed', 'Only this star is open until you clear it. Its map stays the same on every try.', 'warn') : ''}
      ${status === 'future' ? row('Locked', 'Clear a star with a line to this one first.') : ''}
    </dl>
    ${enter ? `<button id="enterStar" class="arpg-btn star-enter" data-action="campaign-enter" data-id="${id}" data-chart="${chart}">${status === 'committed' ? 'Retry' : 'Enter'} · Level ${level}</button>` : ''}`;
}

function clearedBox() {
  if (!report) return '';
  const { payout, levels, unlocked, trial, penalty, finished } = report;
  const orbs = Object.entries(payout.orbs).map(([id, n]) => `<span>${n.toLocaleString()} ${CURRENCIES[id]?.name ?? id}</span>`);
  const items = payout.items.map(it => `<span class="rarity-${it.rarity}">${it.name}</span>`), gems = payout.gems.map(g => `<span class="text-cyan-300">${SUPPORT_GEMS[g.gemId]?.name} Support</span>`);
  const news = [levels[1] > levels[0] ? `Level ${levels[0]} → ${levels[1]}` : '', ...unlocked.map(u => `${u.title}: ${u.gear}. ${u.systems}`),
    trial ? '2 Ascendancy points earned. Open the Passive Tree.' : '', penalty[1] > penalty[0] ? `Resistances: total penalty is now −${penalty[1]}%. Recover it with rings, amulets and crafting.` : '',
    finished ? 'The Atlas is open. A T1 map waits in your Map Device.' : ''].filter(Boolean);
  return `<section class="clear-report"><h3 class="font-arpg">Star cleared</h3><div class="report-loot">${[...items, ...gems, ...orbs].join('')}</div>${news.map(n => `<p>${n}</p>`).join('')}</section>`;
}

function progressBox() {
  const band = UNLOCKS.filter(b => state.level >= b.level).at(-1), next = UNLOCKS.find(b => b.level > state.level), pen = resistancePenalty(state);
  return `<footer class="chart-foot"><span><b>${band.title}</b> ${band.gear}</span><span>${next ? `<b>Level ${next.level}</b> ${next.title}: ${next.systems}` : 'Everything up to the Atlas is unlocked.'}</span>
    <span><b>Resistance penalty</b> ${pen ? '−' + pen + '% in total' : 'none yet'}</span></footer>`;
}

function finale() {
  return `<div class="atlas-open"><svg viewBox="0 0 600 120" aria-hidden="true">${CHARTS.map((_, i) => `<circle cx="${60 + i * 96}" cy="${60 + (i % 2 ? -26 : 26)}" r="9"/>${i ? `<line x1="${60 + (i - 1) * 96}" y1="${60 + (i % 2 ? 26 : -26)}" x2="${60 + i * 96}" y2="${60 + (i % 2 ? -26 : 26)}"/>` : ''}`).join('')}</svg>
    <h3 class="font-arpg">Atlas unlocked</h3><p>All six monuments burn. The Constellation Path is complete, and the endgame begins with your first T1 map.</p>
    <p class="bad">Your resistances now carry a permanent total penalty of −60%. It is the same everywhere and never grows again.</p>
    <button class="arpg-btn star-enter" data-action="open-modal" data-arg="map">Open the Map Device</button></div>`;
}

export function renderCampaignModal() {
  const c = state.campaign, body = document.getElementById('campaignBody');
  if (owner !== state) { owner = state; chart = c.chart; picked = null; }
  if (c.complete && !c.history.length) { body.innerHTML = finale(); return; }
  if (!picked && chart === c.chart && !c.complete) { const open = openStars(c); if (open.length === 1) picked = open[0]; }
  const def = CHARTS[chart], step = c.complete || chart < c.chart ? STEPS : c.route.length + 1;
  document.getElementById('campaignTitle').textContent = 'CONSTELLATION PATH';
  body.innerHTML = `
    <nav class="chart-tabs" aria-label="Constellations">${CHARTS.map((d, i) => {
      const done = i < c.history.length, locked = i > c.chart;
      return `<button class="tl-tab ${i === chart ? 'tl-tab-active' : ''}" data-action="campaign-chart" data-idx="${i}" aria-pressed="${i === chart}" ${locked ? 'disabled' : ''} title="${d.name}, levels ${d.from} to ${d.to}">${done ? '✓' : locked ? '🔒' : '✦'} ${d.numeral}<small>${d.from}–${d.to}</small></button>`;
    }).join('')}</nav>
    ${chart === c.chart || c.complete ? clearedBox() : ''}
    ${c.complete && chart === CHART_COUNT - 1 ? finale() : `
    <div class="chart-head"><h3 class="font-arpg">${def.numeral} · ${def.name}</h3><span>${chart < c.history.length ? 'Complete' : `Step <b>${step}</b> of ${STEPS}`}</span><span>Level ${def.from} to ${def.to}</span></div>
    <div class="chart-main"><div class="chart-sky" data-chart="${chart}">${chartSvg()}${STARS.map(starButton).join('')}</div><aside class="star-card" aria-live="polite">${details()}</aside></div>
    ${progressBox()}`}`;
}

export function pickStar(id: string) {
  picked = id as StarId;
  renderCampaignModal();
  emit('campaign-previewed', id);
}
export function pickChart(index: number) {
  if (index < 0 || index > state.campaign.chart) return;
  chart = index;
  picked = null;
  renderCampaignModal();
}
export function enterPicked(id: string, from: number) {
  const error = enterStar(from, id as StarId);
  if (error) { showLootBanner(error, 'text-rose-300'); renderCampaignModal(); return; }
  report = null;
  closeModal();
  showLootBanner(runtime.campaign.gatekeeper ? '' : runtime.biome.name, 'text-sky-200');
}
