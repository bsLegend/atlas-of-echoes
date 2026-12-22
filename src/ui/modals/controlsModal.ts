import { refreshKeyHints } from '../keyHints';
﻿import { conflicts, defaultControls, DEFAULT_SKILL_KEYS, definitions, keyFor, rebind, skillKeyLabel, validSkillKey, type Binding } from '../../data/controls';
import { state } from '../../state/store';
import { saveGame } from '../../state/save';
import { updateHUD } from '../hud';

const sections: [string, Binding[]][] = [
  ['Movement', ['up','left','down','right','hold','holdAlt']],
  ['Skill bar', [0,1,2,3,4,5]],
  ['Combat & encounters', ['hp','mp','interact','activate','pickup','portal','ritual']],
  ['Map overlay', ['overlay','center','panUp','panDown','panLeft','panRight','zoomIn','zoomOut','zoomInAlt','zoomOutAlt','centerAlt','home']],
  ['Menus', ['close','inv','skills','stats','tree','atlas','map','gacha','vendor','expedition','realms','outlaw','codex','rename']],
  ['Pactspirit reveals', ['advance','advanceAlt','advanceNum']]
];

const name = (id: Binding) => typeof id === 'number' ? 'Skill slot ' + (id + 1) : definitions[id][0];
let pending: Binding | null = null;

function row(id: Binding) {
  const key = keyFor(state, id);
  const shared = conflicts(state, id, key).map(name).join(', ');
  return `<div class="binding-row">
    <span>${name(id)}${shared ? `<small>Also ${shared}</small>` : ''}</span>
    <button class="arpg-btn" data-action="edit-binding" data-arg="${id}" aria-label="Rebind ${name(id)}" aria-pressed="${pending === id}" title="${key || 'Unbound'}">${pending === id ? 'Cancel' : key ? skillKeyLabel(key) : 'Unbound'}</button>
    <button data-action="edit-binding" data-arg="clear" data-id="${id}" aria-label="Clear ${name(id)}" title="Clear binding">×</button>
  </div>`;
}

function draw(message: string) {
  const list = document.getElementById('bindingList');
  list.innerHTML = sections.map(([title, ids]) =>
    `<h3 class="font-arpg">${title}</h3><div class="binding-grid">${ids.map(row).join('')}</div>`).join('');
  document.getElementById('bindingStatus').textContent = message;
  document.getElementById('bindRmb').classList.toggle('hidden', typeof pending !== 'number');
  if (pending !== null) list.querySelector<HTMLElement>(`[data-arg="${pending}"]`)?.focus({preventScroll:true});
}

export function renderControls() {
  pending = null;
  draw('Changes save automatically for this character.');
  document.getElementById('bindingList').scrollTop = 0;
}

function finish(message: string) {
  pending = null;
  refreshKeyHints();
  updateHUD();
  draw(saveGame() ? message : 'Changes applied, but could not save.');
}

function assign(id: Binding, key: string) {
  const moved = rebind(state, id, key);
  const changes = [id, ...moved].map(action => name(action) + ' · ' + (keyFor(state, action) ? skillKeyLabel(keyFor(state, action)) : 'Unbound'));
  finish(changes.join('   /   '));
}

export function editBinding(el: HTMLElement) {
  const {arg, id} = el.dataset;
  if (arg === 'rmb' && typeof pending === 'number') return assign(pending, 'RMB');
  if (arg === 'reset') {
    state.controls = defaultControls();
    state.skillKeys = [...DEFAULT_SKILL_KEYS];
    finish('Default bindings restored.');
    return;
  }
  const value = id ?? arg;
  const target = /^\d+$/.test(value) ? Number(value) : value as Binding;
  if (arg === 'clear') return assign(target, '');
  pending = pending === target ? null : target;
  draw(pending === null ? 'Rebinding canceled.' : 'Press a key for ' + name(pending) + '.');
}

export function captureBinding(event: KeyboardEvent) {
  if (pending === null) return false;
  event.preventDefault();
  if (!event.repeat && validSkillKey(event.code)) assign(pending, event.code);
  return true;
}
