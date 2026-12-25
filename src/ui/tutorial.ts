// Shows one tutorial tip at a time, beside the control it is about.
// Lessons advance on what the character has really done, so an action finished early skips its tip.
import { JEWEL_LEVEL } from '../data/campaign';
import { LESSONS, type Lesson } from '../data/tutorials';
import { SKILLS } from '../data/skills';
import { isSupportCompatible } from '../data/supports';
import { skillKeyLabel, type Action } from '../data/controls';
import { weaponError } from '../data/weapons';
import { atlasOpen, currencyOpen, resistancePenalty } from '../engine/campaign/progress';
import { getTotalAscendancyPoints } from '../engine/ascendancy';
import { on } from '../events';
import { finishLesson, lessonDone, setTutorials, tutorialsOn } from '../state/guidance';
import { saveGame, savePrefs } from '../state/save';
import { runtime, state } from '../state/store';
import { treePreview } from './modals/treeModal';

const heard = new Set<string>();
let start: { x: number; y: number } = null, known: string[] = [], newSkill = '', failed = false;
let box: HTMLElement = null, ring: HTMLElement = null, shown: Lesson = null, drawn = '';

const reset = () => { heard.clear(); start = null; known = [...(state?.hotbar ?? [])]; newSkill = ''; failed = false; hide(); };
on('character-loaded', reset);
on<string>('modal-opened', id => heard.add('modal:' + id));
on('campaign-previewed', () => heard.add('preview'));
on('campaign-entered', () => { if (failed) heard.add('retried'); failed = false; });
on<string>('skill-cast', id => { heard.add('cast'); heard.add('cast:' + id); });
on<string>('item-crafted', orb => heard.add('craft:' + orb));

const atHome = () => runtime.mode === 'hideout';
const inMenu = (id: string) => runtime.modalOpen === id;
const clear = () => !runtime.modalOpen;
const steps = () => state.campaign.route.length + state.campaign.history.length * 5;
const near = (list: { x: number; y: number }[], reach = 620) => (list ?? []).some(p => Math.hypot(p.x - runtime.player.x, p.y - runtime.player.y) < reach);
/** Monsters close enough to matter. */
const fighting = () => runtime.mode === 'map' && runtime.enemies.some(e => !e.dead && !e.isDummy && Math.hypot(e.x - runtime.player.x, e.y - runtime.player.y) < 760);

const linked = () => Object.values(state.equippedGems ?? {}).some(g => g.supports.some(Boolean));
const doubleLinked = () => Object.values(state.equippedGems ?? {}).some(g => g.supports.filter(Boolean).length > 1);
const spareSupport = () => state.gemInventory.some(g => g.kind === 'support' && state.hotbar.some(id => id && isSupportCompatible(SKILLS[id], g.gemId, state.skillSupports[id] ?? [])));
const spentAsc = () => state.allocatedAscendancyNodes.length;
const badWeapon = () => state.hotbar.some(id => id && weaponError(SKILLS[id], state.equipped, state.skillSupports[id]));
const crafted = (...orbs: string[]) => orbs.some(o => heard.has('craft:' + o));
const canCraft = (...orbs: string[]) => atHome() && (clear() || inMenu('inv')) && orbs.some(o => currencyOpen(state, o) && state.currencies[o] > 0);
const hasAsc = (id: string) => state.ascendancyMilestones.includes(id);
const point = (id: string, before: number): Rule => ({ due: () => hasAsc(id) && !!state.ascendancyId && (clear() || inMenu('tree')), done: () => spentAsc() > before });
const league = (key: string): Rule => ({
  due: () => clear() && !!runtime.campaign && runtime.mode === 'map' && (key === 'delirium' ? !!runtime.leagues?.delirium && runtime.leagues.delirium.state !== 'done'
    : near((runtime.leagues?.[key as 'breaches'] ?? []).filter(l => l.state !== 'done')))
});

interface Rule { due(): boolean; done?(): boolean }
const RULES: Record<string, Rule> = {
  move: { due: () => atHome() && clear(), done: () => steps() > 0 || !!state.campaign.committed || !!start && Math.hypot(runtime.player.x - start.x, runtime.player.y - start.y) > 90 },
  chart: { due: () => atHome() && clear() && !state.campaign.complete, done: () => heard.has('modal:campaign') || steps() > 0 || !!state.campaign.committed },
  preview: { due: () => inMenu('campaign'), done: () => heard.has('preview') || steps() > 0 || !!state.campaign.committed },
  maps: { due: () => inMenu('campaign'), done: () => steps() > 0 || !!state.campaign.committed },
  enter: { due: () => inMenu('campaign'), done: () => steps() > 0 || !!state.campaign.committed },
  fight: { due: () => runtime.mode === 'map' && clear(), done: () => heard.has('cast') || steps() > 0 },
  objective: { due: () => !!runtime.campaign && clear(), done: () => steps() > 0 },
  leave: { due: () => !!runtime.campaign?.cleared && clear(), done: () => atHome() && steps() > 0 },
  route: { due: () => inMenu('campaign') && state.campaign.route.length > 0 && !state.campaign.committed, done: () => steps() > 1 || steps() === 1 && !!state.campaign.committed },
  retry: { due: () => { if (atHome() && state.campaign.committed) failed = true; return failed && (clear() || inMenu('campaign')); }, done: () => heard.has('retried') },

  'weapon-fix': { due: () => clear() && badWeapon(), done: () => heard.has('modal:inv') && !badWeapon() },
  'skill-open': { due: () => atHome() && clear() && steps() > 0, done: () => heard.has('modal:skills') || state.hotbar.filter(Boolean).length > 2 },
  'skill-weapon': { due: () => inMenu('skills') && state.hotbar.filter(Boolean).length < 3 },
  'skill-equip': { due: () => inMenu('skills'), done: () => state.hotbar.filter(Boolean).length > 2 },
  'skill-use': { due: () => clear() && runtime.mode === 'map' && !!newSkill && state.hotbar.includes(newSkill), done: () => !!newSkill && heard.has('cast:' + newSkill) },

  'support-open': { due: () => clear() && spareSupport(), done: () => linked() || heard.has('modal:skills') && inMenu('skills') && spareSupport() },
  'support-link': { due: () => inMenu('skills') && spareSupport(), done: linked },
  'support-check': { due: () => inMenu('skills') && linked() },
  'support-more': { due: () => state.level >= 11 && linked() && spareSupport() && (inMenu('skills') || atHome() && clear()), done: doubleLinked },

  'tree-open': { due: () => clear() && state.unspentPts > 0, done: () => state.allocatedNodes.length > 1 || inMenu('tree') },
  'tree-node': { due: () => inMenu('tree') && state.unspentPts > 0, done: () => state.allocatedNodes.length > 1 || treePreview().allocatedNodes.length > state.allocatedNodes.length },
  'tree-save': { due: () => inMenu('tree') && treePreview().allocatedNodes.length > state.allocatedNodes.length, done: () => state.allocatedNodes.length > 1 },
  'asc-open': { due: () => clear() && getTotalAscendancyPoints() > 0, done: () => !!state.ascendancyId || getTotalAscendancyPoints() > 0 && inMenu('tree') },
  'asc-nav': { due: () => inMenu('tree') && getTotalAscendancyPoints() > 0, done: () => !!treePreview().ascendancyId || heard.has('modal:ascendancy') },
  'asc-pick': { due: () => inMenu('ascendancy'), done: () => !!treePreview().ascendancyId },
  'asc-points': { due: () => inMenu('tree') && !!treePreview().ascendancyId, done: () => spentAsc() >= 2 },
  'asc-trial2': point('trial2', 2), 'asc-map6': point('map6', 4), 'asc-map12': point('map12', 6),

  penalty: { due: () => clear() && atHome() && resistancePenalty(state) > 0 },
  'craft-1': { due: () => canCraft('transmute', 'augmentation'), done: () => crafted('transmute', 'augmentation') },
  'craft-11': { due: () => canCraft('alchemy', 'alteration'), done: () => crafted('alchemy', 'alteration') },
  'craft-26': { due: () => canCraft('chaos', 'essence'), done: () => crafted('chaos', 'essence') },
  'craft-41': { due: () => canCraft('regal', 'exalted'), done: () => crafted('regal', 'exalted') },
  defense: { due: () => clear() && atHome() && state.campaign.chart === 3 && state.campaign.route.length >= 3, done: () => state.campaign.chart > 3 },
  jewels: { due: () => clear() && atHome() && state.level >= JEWEL_LEVEL, done: () => Object.keys(state.socketedJewels ?? {}).length > 0 },
  transition: { due: () => inMenu('campaign') && state.campaign.chart === 5 && state.campaign.route.length === 4, done: () => atlasOpen(state) },
  shrine: { due: () => clear() && near(runtime.shrines?.filter(s => !s.claimed), 420) },
  strongbox: { due: () => clear() && near(runtime.strongboxes?.filter(s => s.state === 'closed'), 420) },
  'league-breach': league('breaches'), 'league-abyss': league('abysses'), 'league-outlaw': league('outlaws'), 'league-ritual': league('rituals'),
  'league-legion': league('legions'), 'league-expedition': league('expeditions'), 'league-afterlight': league('afterlights'),
  'league-overrealm': league('overrealm'), 'league-delirium': league('delirium'),
  'atlas-open': { due: () => atHome() && clear() && atlasOpen(state), done: () => atlasOpen(state) && (inMenu('map') || state.atlasMapsCompleted > 0) },
  'atlas-map': { due: () => inMenu('map'), done: () => runtime.mode === 'map' && atlasOpen(state) && !runtime.campaign || state.atlasMapsCompleted > 0 }
};

function fill(text: string) {
  return text.replace(/\{(\w+)\}/g, (_, id: string) =>
    id === 'weapon' ? state.equipped.weapon?.name ?? 'no weapon' : id === 'penalty' ? String(resistancePenalty(state))
      : `<kbd>${id.startsWith('slot') ? skillKeyLabel(state.skillKeys[Number(id.slice(4))]) || 'unbound' : skillKeyLabel(state.controls[id as Action]) || 'unbound'}</kbd>`);
}

function anchor(lesson: Lesson) {
  for (const query of lesson.at ?? []) {
    const found = document.querySelectorAll<HTMLElement>(query.replace('{newSkill}', `[data-hotbar-slot][data-id="${newSkill}"]`));
    for (const el of found) if (el.getClientRects().length && el.checkVisibility?.({ visibilityProperty: true }) !== false) {
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) return r;
    }
  }
  return null;
}

function build() {
  box = document.createElement('section');
  box.id = 'tutorialTip';
  box.setAttribute('role', 'status');
  ring = document.createElement('div');
  ring.id = 'tutorialRing';
  document.body.append(ring, box);
}
function hide() {
  shown = null;
  drawn = '';
  if (box) box.hidden = ring.hidden = true;
}

/** Puts the tip on the side with the most room, so that it never covers its own control. */
function place(at: DOMRect | null) {
  const w = box.offsetWidth, h = box.offsetHeight, gap = 14, edge = 8;
  ring.hidden = !at;
  if (!at) {
    Object.assign(box.style, { left: Math.round((innerWidth - w) / 2) + 'px', top: Math.round(Math.max(edge, innerHeight * .7 - h)) + 'px' });
    return;
  }
  Object.assign(ring.style, { left: at.left - 5 + 'px', top: at.top - 5 + 'px', width: at.width + 10 + 'px', height: at.height + 10 + 'px' });
  const room = [innerWidth - at.right - w, at.left - w, innerHeight - at.bottom - h, at.top - h].map(r => r - gap - edge);
  // Above or below reads best for wide bars and for the rows along the screen edges. The sides suit everything else.
  const order = at.top > innerHeight * .72 ? [3, 0, 1, 2] : at.bottom < innerHeight * .12 ? [2, 0, 1, 3] : at.width > innerWidth * .4 ? [2, 3, 0, 1] : [0, 1, 2, 3];
  const side = order.find(i => room[i] >= 0) ?? -1;
  let x = side === 0 ? at.right + gap : side === 1 ? at.left - gap - w : at.left + at.width / 2 - w / 2;
  let y = side === 2 ? at.bottom + gap : side === 3 ? at.top - gap - h : side < 0 ? at.bottom - h - gap : at.top + at.height / 2 - h / 2;
  if (side < 0) x = at.right - w - gap;
  x = Math.max(edge, Math.min(innerWidth - w - edge, x));
  y = Math.max(edge, Math.min(innerHeight - h - edge, y));
  Object.assign(box.style, { left: Math.round(x) + 'px', top: Math.round(y) + 'px' });
}

export function updateTutorial() {
  if (!state || !runtime.player || !tutorialsOn() || ['class', 'death', 'characters'].includes(runtime.modalOpen)) { if (shown) hide(); return; }
  start ??= { x: runtime.player.x, y: runtime.player.y };
  for (const id of state.hotbar) if (id && !known.includes(id)) { newSkill = id; known.push(id); }
  let next: Lesson = null, learned = false;
  const busy = fighting();
  for (const lesson of LESSONS) {
    if (lessonDone(lesson.id)) continue;
    const rule = RULES[lesson.id];
    if (rule.done?.()) { finishLesson(lesson.id); learned = true; continue; }
    if (!next && !(lesson.calm && busy) && rule.due() && (!lesson.at || anchor(lesson))) next = lesson;
  }
  if (learned) saveGame();
  if (!next) { if (shown) hide(); return; }
  if (!box) build();
  const key = next.id + fill(next.text);
  if (key !== drawn) {
    drawn = key;
    box.innerHTML = `<h3 class="font-arpg">${next.title}</h3><p>${fill(next.text)}</p>
      <div><button data-action="tutorial-off">Turn off all tutorials</button><button class="arpg-btn" data-action="tutorial-next" data-id="${next.id}">Got it</button></div>`;
  }
  shown = next;
  box.hidden = false;
  place(anchor(next));
}

export function dismissTip(id: string) {
  finishLesson(id);
  saveGame();
  updateTutorial();
}

/** The one switch for tips: the button on each tip, the menu and character creation all use it. */
export function switchTutorials(on: boolean) {
  setTutorials(on);
  if (!on) hide();
  savePrefs();
  saveGame();
  showSwitch();
  if (on) updateTutorial();
}
export function showSwitch() {
  const button = document.getElementById('btnTutorials');
  if (!button) return;
  button.textContent = 'Tutorials: ' + (tutorialsOn() ? 'On' : 'Off');
  button.setAttribute('aria-pressed', String(tutorialsOn()));
}

export function initTutorials() {
  on('character-loaded', showSwitch);
  setInterval(updateTutorial, 200);
  window.addEventListener('resize', updateTutorial);
  document.addEventListener('scroll', () => { if (shown) place(anchor(shown)); }, true);
}
