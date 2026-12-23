// The Deep Echoes star, the warp that leads to it, and the Deepechoes tab of the backpack.
import { CURRENCIES } from '../../data/currencies';
import { FRAGMENT_COST, DEEP_ECHO_CLEARS, DEEP_ECHO_REPEAT_CHANCE, DEEP_ECHO_NODES, DEEP_ECHO_NODE_IDS, computeDeepEchoTotals, deepEchoMods } from '../../data/deepEchoes';
import { deepEchoEntryError, enterDeepEcho, enterPinnacle, pinnacleUnlocked } from '../../engine/leagues/deepEchoes';
import { audio } from '../../render/audio';
import { leagueBadgeHtml, type LeagueArt } from '../../render/leagueArt';
import { DEEP_ECHO_ORBS, craftDeepEcho, deepEchoCraftError } from '../../state/deepEchoes';
import { saveGame } from '../../state/save';
import { runtime, state } from '../../state/store';
import type { DeepEchoItem, DeepEchoMod, DeepEchoNodeId } from '../../types';
import { hideTooltip, positionTooltip } from '../tooltip';
import { renderInvModal } from './invModal';
import { closeModal, openModal } from './modalManager';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const socketed = () => state.deepEchoes.inventory.find(it => it.uid === state.deepEchoes.socketedUid) ?? null;
const juice = (item: DeepEchoItem) => {
  const { iiq, iir } = computeDeepEchoTotals(item);
  return iiq + iir;
};

let filter = 'all';
let notice = '';

// ---- Map device ----

export function renderMapFracture() {
  const { awakened, starUnlocked, t16BossClears: clears } = state.deepEchoes;
  const panel = document.getElementById('modal-map');
  const stage = starUnlocked ? 'open' : !awakened || clears < 10 ? '' : clears < 25 ? 'pulse' : clears < 40 ? 'hairline' : 'glow';
  for (const id of ['pulse', 'hairline', 'glow', 'open']) panel.classList.toggle('crack-' + id, id === stage);
  const counter = document.getElementById('echoCounter');
  counter.hidden = !awakened || starUnlocked;
  counter.textContent = `${clears} / ${DEEP_ECHO_CLEARS}` + (clears === DEEP_ECHO_CLEARS - 1 ? ' · One echo remains.' : '');
  const travel = document.getElementById('travelDeeper') as HTMLButtonElement;
  travel.hidden = !starUnlocked;
  travel.disabled = runtime.mode !== 'hideout';
}

let warp: { skip: () => void; close: () => void } | null = null;

/** The Map Device returns to the view last used. A new rift is always revealed on the normal device. */
export function mapDeviceView() {
  const riftWaits = state.secretRealm && !state.secretRealm.seen;
  return state.deepEchoes.starOpen && runtime.mode === 'hideout' && !riftWaits ? 'deepEcho' : 'map';
}

export function travelDeeper() {
  if (state.deepEchoes.starUnlocked && runtime.mode === 'hideout') playWarp(true);
}

export const travelBack = () => playWarp(false);

/** Flies into the star, or plays the same flight backwards to the normal Map Device. */
function playWarp(deeper: boolean) {
  if (warp) return;
  const canSkip = state.deepEchoes.warpSeen, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const veil = document.createElement('div');
  veil.className = 'echo-warp';
  veil.innerHTML = `<canvas width="960" height="540"></canvas>${canSkip ? '<span>Click to skip</span>' : ''}`;
  document.body.append(veil);
  audio.playDeepEchoAwakening();

  const g = veil.querySelector('canvas').getContext('2d');
  const stars = Array.from({ length: 260 }, () => ({ a: Math.random() * 2 * Math.PI, d: .04 + Math.random(), hue: 220 + Math.random() * 70 }));
  const length = calm ? 400 : 2500, started = performance.now();
  let frame = 0;
  const close = () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    veil.remove();
    warp = null;
  };
  const finish = () => {
    close();
    state.deepEchoes.warpSeen = true;
    state.deepEchoes.starOpen = deeper;
    saveGame();
    openModal(deeper ? 'deepEcho' : 'map');
  };
  const timer = window.setTimeout(finish, length);
  const draw = (now: number) => {
    const t = Math.min(1, (now - started) / length), pull = (deeper ? t : 1 - t) ** 2;
    g.fillStyle = `rgba(4,3,14,${.5 - .35 * pull})`;
    g.fillRect(0, 0, 960, 540);
    for (const s of stars) {
      const last = s.d, step = .002 + .05 * pull;
      if (deeper) {
        s.d += step * (.3 + s.d);
        if (s.d > 1.1) s.d = .03 + Math.random() * .1;
      } else {
        s.d = (s.d - step * .3) / (1 + step);
        if (s.d < .03) s.d = 1 + Math.random() * .1;
      }
      // A star that starts over leaves no streak across the screen.
      const wrapped = deeper === s.d < last;
      const from = (wrapped ? last : Math.min(last, s.d)) * 560, to = (wrapped ? last : Math.max(last, s.d)) * 560;
      g.strokeStyle = `hsl(${s.hue} 90% ${70 + 25 * pull}%)`;
      g.lineWidth = .6 + 2 * s.d;
      g.beginPath();
      g.moveTo(480 + from * Math.cos(s.a), 270 + from * Math.sin(s.a));
      g.lineTo(480 + (to + 1) * Math.cos(s.a), 270 + (to + 1) * Math.sin(s.a));
      g.stroke();
    }
    frame = requestAnimationFrame(draw);
  };
  if (!calm) frame = requestAnimationFrame(draw);
  warp = { skip: () => { if (canSkip) finish(); }, close };
  veil.onclick = warp.skip;
}

/** True while the warp plays, after skipping it if the player has seen it before. */
export function skipWarp() {
  if (!warp) return false;
  warp.skip();
  return true;
}

// ---- Star ----

const places: Record<string, [number, number]> = { top: [50, 13], right: [86, 50], bottom: [50, 83], left: [14, 50], center: [50, 50] };

export function renderDeepEchoModal() {
  const { clearedNodes, repeatUnlocked, selectedNode: selected } = state.deepEchoes;
  document.getElementById('echoProgress').textContent = repeatUnlocked
    ? 'Echoes Unlocked — Repeatable' : clearedNodes.length === DEEP_ECHO_NODE_IDS.length ? 'Initiation: Face the Unknown' : `Initiation: ${clearedNodes.length} / ${DEEP_ECHO_NODE_IDS.length} Cleared`;
  document.getElementById('echoStar').innerHTML = `
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <path class="echo-shape" d="M50 9 57 43 91 50 57 57 50 88 43 57 9 50 43 43Z"/>
      <path class="echo-filament" pathLength="1" d="M50 13 50 50M86 50 50 50M50 83 50 50M14 50 50 50"/>
      <circle class="echo-heart" cx="50" cy="50" r="13"/>
    </svg>` + DEEP_ECHO_NODE_IDS.map(id => {
    const node = DEEP_ECHO_NODES[id], [x, y] = places[node.position], done = clearedNodes.includes(id);
    return `<button class="echo-node ${done ? 'cleared' : ''}" style="left:${x}%;top:${y}%;--node:${node.color}"
      data-action="echo-node" data-arg="${id}" aria-pressed="${selected === id}">
      <span class="echo-orb">${node.art.length ? node.art.map(a => leagueBadgeHtml(a as LeagueArt)).join('') : '\uE109'}</span>
      <b>${done ? '✓ ' : ''}${node.name}</b><small>${node.badges.join(' × ')}</small></button>`;
  }).join('');
  renderEye();
  renderDrawer();
}

/** The eye of the Cosmic Being. It follows the cursor once it can be entered and closes under it. */
function renderEye() {
  const { fragments, pinnacleDefeated, pinnacleClears, failedNodes } = state.deepEchoes, open = pinnacleUnlocked();
  const hint = pinnacleDefeated ? `Consume ${FRAGMENT_COST} Fragment of the Echoes to enter.`
    : open ? 'Enter the Unknown — Unlimited attempts until defeated once.' + (failedNodes.includes('pinnacle_boss') ? ' You died here, so only the being itself drops loot.' : '') : `Sealed. Collect ${FRAGMENT_COST} Fragments of the Echoes. Every completed echo grants one.`;
  const rays = Array.from({ length: 28 }, (_, i) => {
    const a = i / 28 * 2 * Math.PI, r = i % 3 ? 20 : 23;
    return `M${(9 * Math.cos(a)).toFixed(1)} ${(9 * Math.sin(a)).toFixed(1)}L${(r * Math.cos(a + .2)).toFixed(1)} ${(r * Math.sin(a + .2)).toFixed(1)}`;
  }).join('');
  document.getElementById('echoEye').innerHTML = `
    <button class="cosmic-eye ${open ? 'open' : ''}" data-action="echo-eye" aria-disabled="${!open}" aria-label="The Cosmic Being" aria-describedby="cosmicEyeHint">
      <svg viewBox="-100 -48 200 96" aria-hidden="true">
        <defs>
          <radialGradient id="eyeSclera"><stop offset=".2" stop-color="#4a3ba0"/><stop offset=".62" stop-color="#1d1650"/><stop offset="1" stop-color="#07051a"/></radialGradient>
          <radialGradient id="eyeIris"><stop offset=".15" stop-color="#f5efff"/><stop offset=".45" stop-color="#a78bfa"/><stop offset=".85" stop-color="#5b2fd6"/><stop offset="1" stop-color="#1b0f52"/></radialGradient>
          <linearGradient id="eyeLid" x2="0" y2="1"><stop stop-color="#0b0822"/><stop offset="1" stop-color="#2b2164"/></linearGradient>
          <clipPath id="eyeShape"><path d="M-92 0Q0-82 92 0Q0 82-92 0Z"/></clipPath>
        </defs>
        <g clip-path="url(#eyeShape)">
          <rect x="-100" y="-48" width="200" height="96" fill="url(#eyeSclera)"/>
          <path class="eye-nebula" d="M-80 8Q-50-22-24-6T30 18 80-6M-66-10Q-30 26 6 20T70 12"/>
          <path class="eye-stars" d="M-62-8h0M-48 14h0M-36-20h0M44-18h0M58 6h0M38 22h0M-70 6h0M66-4h0M-28 26h0"/>
          <g class="eye-iris"><circle r="25" fill="url(#eyeIris)"/><path class="eye-rays" d="${rays}"/><ellipse class="eye-pupil" rx="4.6" ry="18"/></g>
          <g class="eye-lid upper"><path d="M-100-60H100V0Q0-2-100 0Z" fill="url(#eyeLid)"/><path class="eye-sigil" d="M-46-14l6-7 6 7-6 7ZM-6-20a6 6 0 1 0 12 0 6 6 0 1 0-12 0M0-32v24M34-14l6-7 6 7-6 7Z"/></g>
          <g class="eye-lid lower"><path d="M-100 60H100V0Q0 2-100 0Z" fill="url(#eyeLid)"/><path class="eye-sigil" d="M-24 12h16M8 12h16M0 6v14"/></g>
        </g>
        <path class="eye-rim" d="M-92 0Q0-82 92 0Q0 82-92 0Z"/>
      </svg>
      <span id="cosmicEyeHint" role="tooltip">${hint}</span>
    </button>
    <p class="echo-fragments" title="Fragment of the Echoes"><i>◆</i> <b>${fragments} / ${FRAGMENT_COST}</b> Fragment of the Echoes${pinnacleClears ? ` · Slain ×${pinnacleClears}` : ''}</p>`;
}

/** Turns the iris towards the cursor, held inside the white of the eye. */
export function trackCosmicEye(e: MouseEvent) {
  if (runtime.modalOpen !== 'deepEcho') return;
  const iris = document.querySelector<SVGGElement>('.cosmic-eye.open .eye-iris');
  if (!iris) return;
  const box = iris.ownerSVGElement.getBoundingClientRect(), dx = e.clientX - box.left - box.width / 2, dy = e.clientY - box.top - box.height / 2;
  const angle = Math.atan2(dy, dx), pull = Math.min(1, Math.hypot(dx, dy) / 220);
  iris.style.transform = `translate(${(44 * pull * Math.cos(angle)).toFixed(1)}px, ${(13 * pull * Math.sin(angle)).toFixed(1)}px)`;
}

export function launchPinnacle() {
  if (enterPinnacle()) closeModal();
}

function modRow(m: DeepEchoMod) {
  const match = m.synergyNodes?.includes(state.deepEchoes.selectedNode);
  return `<li class="${match ? 'echo-synergy' : m.kind === 'suffix' ? 'text-rose-300' : m.kind === 'implicit' ? 'text-red-300' : 'text-sky-200'}">${m.desc}${match ? ' <small>· Fits this echo</small>' : ''}</li>`;
}

function craftStrip(item: DeepEchoItem | null) {
  return `<div class="echo-orbs">${DEEP_ECHO_ORBS.map(orb => {
    const error = deepEchoCraftError(item, orb), cur = CURRENCIES[orb];
    return `<button class="arpg-btn" data-action="echo-craft" data-arg="${orb}" title="${cur.name}${error ? ' · ' + error : ''}" ${error ? 'disabled' : ''}>
      <span style="color:${cur.color}">${cur.icon}</span> ${cur.name.replace('Orb of ', '').replace(' Orb', '')} <small>${state.currencies[orb] || 0}</small></button>`;
  }).join('')}</div>`;
}

/** The rucksack beside the drawer. Hover for details, click to socket or to take the Deepecho out again. */
function renderBag() {
  const { inventory, socketedUid, repeatUnlocked } = state.deepEchoes;
  document.getElementById('echoBag').hidden = !repeatUnlocked;
  document.getElementById('echoBagCount').textContent = String(inventory.length);
  document.getElementById('echoBagGrid').innerHTML = inventory.map(it => {
    const active = it.uid === socketedUid;
    return `<button class="echo-cell rarity-${it.rarity} ${it.corrupted ? 'corrupted' : ''}" data-action="echo-socket" data-arg="${it.uid}" data-tip="deepecho" data-uid="${it.uid}"
      aria-pressed="${active}" aria-label="${it.name}, ${it.rarity}${it.corrupted ? ', corrupted' : ''}${it.locked ? ', locked' : ''}, juice +${juice(it)}%">
      <span class="echo-gem">✧</span><small>+${juice(it)}%</small>${it.locked ? '<i>\uE103</i>' : ''}</button>`;
  }).join('') + '<div class="empty-cell" aria-hidden="true"></div>'.repeat(Math.max(0, 28 - inventory.length));
}

function renderDrawer() {
  renderBag();
  const drawer = document.getElementById('echoDrawer'), selected = state.deepEchoes.selectedNode;
  if (!selected) {
    drawer.innerHTML = '<p class="echo-hint">Choose an echo to see what waits there.</p>';
    return;
  }
  const node = DEEP_ECHO_NODES[selected], { clearedNodes, repeatUnlocked, inventory } = state.deepEchoes;
  const item = socketed(), left = DEEP_ECHO_NODE_IDS.length - clearedNodes.length;
  let launch = '';
  if (!repeatUnlocked && clearedNodes.includes(selected)) {
    launch = `<p class="echo-hint">${left ? `Clear the remaining ${plural(left, 'star node')}, then defeat` : 'Defeat'} the being behind the eye to unlock repeat farming.</p>`;
  } else if (!repeatUnlocked) {
    const died = state.deepEchoes.failedNodes.includes(selected);
    launch = (died ? `<p class="echo-forfeit">You died here. Until you clear it, nothing drops except the ${Math.round(100 * DEEP_ECHO_REPEAT_CHANCE)}% chance for a Deepecho at the end. You still earn the fragment.</p>`
      : '<p class="echo-hint">If you die, later free attempts here drop no loot.</p>') + '<p class="echo-free">FIRST CLEAR — FREE</p><button class="echo-enter font-arpg" data-action="echo-enter">Enter Echo</button>';
  } else {
    const totals = computeDeepEchoTotals(item), error = deepEchoEntryError(selected, item);
    launch = `<div class="echo-socket"><span>Deepecho Socket</span>
        ${item ? `<button class="rarity-${item.rarity}" data-action="echo-socket" data-arg="${item.uid}" data-tip="deepecho" data-uid="${item.uid}" aria-label="Remove ${item.name}">
          <span class="echo-gem">✧</span><b>${item.name}</b><small>Click to remove</small></button>`
        : `<p>${inventory.length ? 'Click a Deepecho in the backpack' : 'No Deepechoes · T16 bosses drop them'}</p>`}</div>
      ${craftStrip(item)}
      <p class="echo-totals">IIQ +${totals.iiq}% · IIR +${totals.iir}% · Reward +${totals.rewardMultPct}%</p>
      <ul class="echo-mods">${item ? deepEchoMods(item).map(modRow).join('') || '<li class="text-slate-400">No modifiers</li>' : ''}</ul>
      <p class="echo-notice" role="status">${notice || (item ? error : '')}</p>
      <button class="echo-enter font-arpg" data-action="echo-enter" title="${error}" ${error ? 'disabled' : ''}>Consume &amp; Enter Echo</button>`;
  }
  const clears = state.deepEchoes.nodeClears[selected] || 0;
  drawer.style.setProperty('--node', node.color);
  drawer.innerHTML = `<h3 class="font-arpg">${node.name}</h3><small>Tier 17 · ${node.badges.join(' × ')}${clears ? ` · Cleared ×${clears}` : ''}</small>
    <ul class="echo-twist">${node.twist.map(line => `<li>${line}</li>`).join('')}</ul>
    <p><b>Objective</b> ${node.objective}</p><p><b>Failure</b> ${node.fail}</p>
    <p class="echo-tags">${node.rewards.map(r => `<span>${r}</span>`).join('')}</p>${launch}`;
}

export function selectEchoNode(id: string) {
  if (!DEEP_ECHO_NODES[id]) return;
  state.deepEchoes.selectedNode = id as DeepEchoNodeId;
  notice = '';
  saveGame();
  for (const button of document.querySelectorAll<HTMLElement>('.echo-node')) button.setAttribute('aria-pressed', String(button.dataset.arg === id));
  renderDrawer();
}

export function socketEcho(uid: string) {
  state.deepEchoes.socketedUid = uid === state.deepEchoes.socketedUid ? null : uid;
  notice = '';
  saveGame();
  refresh();
  document.querySelector<HTMLElement>(`#modal-${runtime.modalOpen} [data-action="echo-socket"][data-arg="${uid}"]:not(.echo-socket *)`)?.focus({ preventScroll: true });
}

export function craftEcho(orb: string) {
  const result = craftDeepEcho(state.deepEchoes.socketedUid, orb);
  if (!result) return;
  notice = result;
  audio.playItemUse(CURRENCIES[orb].tier);
  saveGame();
  refresh(orb);
}

function refresh(orb?: string) {
  hideTooltip();
  if (runtime.modalOpen === 'inv') renderInvModal();
  else renderDrawer();
  // Rendering replaces the buttons. Keep keyboard crafting on the same orb.
  if (orb) document.querySelector<HTMLElement>(`#modal-${runtime.modalOpen} [data-action="echo-craft"][data-arg="${orb}"]`)?.focus();
}

export function launchEcho() {
  const { selectedNode, socketedUid } = state.deepEchoes;
  if (selectedNode && enterDeepEcho(selectedNode, socketedUid)) closeModal();
}

// ---- Backpack tab ----

export function renderEchoInventory() {
  const { inventory, socketedUid } = state.deepEchoes, item = socketed();
  const shown = inventory.filter(it => filter === 'all' || (filter === 'corrupted' ? it.corrupted : it.rarity === filter));
  document.getElementById('invCount').textContent = String(inventory.length);
  document.getElementById('invCap').textContent = '∞';
  document.getElementById('gemQueue').innerHTML = `<div class="echo-pills">${['all', 'normal', 'rare', 'corrupted'].map(id =>
    `<button class="tl-tab ${filter === id ? 'tl-tab-active' : ''}" data-action="echo-filter" data-arg="${id}" aria-pressed="${filter === id}">${id[0].toUpperCase() + id.slice(1)}</button>`).join('')}</div>
    ${craftStrip(item)}<p class="echo-notice" role="status">${item ? `<b class="rarity-${item.rarity}">${item.name}</b> ${notice}` : 'Select a Deepecho to craft it.'}</p>`;
  document.getElementById('invGrid').innerHTML = shown.map(it => `
    <div class="echo-card border rarity-${it.rarity} ${it.corrupted ? 'corrupted' : ''} ${it.uid === socketedUid ? 'ring-1 ring-cyan-400' : ''}" data-tip="deepecho" data-uid="${it.uid}">
      <button data-action="echo-socket" data-arg="${it.uid}" aria-pressed="${it.uid === socketedUid}"><span class="echo-gem">✧</span><b>${it.name}</b>
        <small title="Item Quantity + Item Rarity">Juice +${juice(it)}%</small></button>
      <button class="arpg-btn" data-action="echo-lock" data-arg="${it.uid}" title="${it.locked ? 'Unlock' : 'Lock against crafting and use'}" aria-label="${it.locked ? 'Unlock' : 'Lock'} ${it.name}" aria-pressed="${!!it.locked}">\uE103</button>
    </div>`).join('') + '<div class="empty-cell" aria-hidden="true"></div>'.repeat(Math.max(0, 20 - shown.length));
}

export function setEchoFilter(id: string) {
  filter = id;
  renderInvModal();
}

export function toggleEchoLock(uid: string) {
  const item = state.deepEchoes.inventory.find(it => it.uid === uid);
  if (!item) return;
  item.locked = !item.locked;
  saveGame();
  refresh();
}

export function showEchoTooltip(e: MouseEvent, uid: string) {
  const item = state.deepEchoes.inventory.find(it => it.uid === uid);
  if (!item) return;
  const rows = deepEchoMods(item).map(m => `<div class="${m.kind === 'suffix' ? 'text-rose-300' : m.kind === 'implicit' ? 'text-red-300' : 'text-sky-200'}">${m.desc}
    <small class="text-slate-400">${[m.iiq && `+${m.iiq}% IIQ`, m.iir && `+${m.iir}% IIR`].filter(Boolean).join(' · ')}</small>
    ${m.synergyNodes && m.synergyNodes.length < DEEP_ECHO_NODE_IDS.length ? `<div class="text-[10px] text-amber-200">Fits ${m.synergyNodes.map(id => DEEP_ECHO_NODES[id].name).join(', ')}</div>` : ''}</div>`);
  const totals = computeDeepEchoTotals(item), box = document.getElementById('itemTooltip');
  box.innerHTML = `<div class="poe-card poe-card-${item.rarity} w-80"><div class="poe-hdr poe-hdr-${item.rarity}"><div class="font-arpg font-bold">${item.name}</div></div>
    <div class="p-3"><div class="text-[11px] text-slate-400">Tier 17 Deepecho · ${item.rarity}${item.corrupted ? ' · <span class="text-red-400">Corrupted</span>' : ''}</div>
    <div class="space-y-1 my-2 text-xs">${rows.join('') || '<span class="text-slate-400">No modifiers. Craft it with orbs.</span>'}</div>
    <div class="text-xs text-emerald-300">IIQ +${totals.iiq}% · IIR +${totals.iir}% · Reward +${totals.rewardMultPct}%</div></div></div>`;
  box.classList.remove('hidden');
  positionTooltip(e);
}
