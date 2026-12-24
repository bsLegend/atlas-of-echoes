import { cards, cardRarity } from '../../data/divination';
import { state, runtime } from '../../state/store';
import { describeReward, exchangeCard } from '../../state/divination';
import { saveGame } from '../../state/save';
import { updateHUD } from '../hud';
import { audio } from '../../render/audio';

let selected: string;
const count = (id: string) => state.divinationCards[id] || 0;

export function renderCollection() {
  const trading = runtime.modalOpen === 'navali';
  const root = document.getElementById(trading ? 'navaliCollection' : 'invGrid');
  if (!trading) {
    document.getElementById('invCount').textContent = String(cards.filter(c => count(c.id)).length);
    document.getElementById('invCap').textContent = String(cards.length);
  }
  const initial = cards.find(c => count(c.id) >= c.size) || cards.find(c => count(c.id)) || cards[0];
  root.innerHTML = `<div class="divination">
    <div class="div-detail" aria-live="polite"></div>
    <div class="div-slots">${cards.map(c => `
      <button data-action="select-card" data-arg="${c.id}" title="${c.name} · ${describeReward(c)}"
        style="--card-color:${cardRarity(c).color}">
        <svg viewBox="0 0 48 94" aria-hidden="true">
          <path d="M3 12V6H9M39 6H45V12M3 82V88H9M39 88H45V82M16 8H32M16 86H32"/>
          <path transform="translate(0 11)" d="${c.art}"/>
        </svg><strong></strong>
      </button>`).join('')}
    </div>
  </div>`;
  selectCard(initial.id);
}

export function selectCard(id: string) {
  const card = cards.find(c => c.id === id);
  const panel = document.querySelector<HTMLElement>('.modal-box:not(.hidden) .divination');
  if (!card || !panel) return;
  selected = id;
  const trading = runtime.modalOpen === 'navali';
  const rarity = cardRarity(card);
  panel.querySelectorAll('button[data-action="select-card"]').forEach((btn, i) => {
    const c = cards[i], n = count(c.id);
    btn.setAttribute('aria-pressed', String(c.id === id));
    btn.setAttribute('aria-label', c.name + ', ' + n + ' of ' + c.size);
    btn.classList.toggle('owned', n > 0);
    btn.classList.toggle('ready', n >= c.size);
    btn.querySelector('strong').textContent = String(n);
  });
  const sets = Math.floor(count(id) / card.size);
  const ready = sets > 0;
  panel.querySelector('.div-detail').innerHTML = `
    <div><h3 class="font-arpg" style="color:${rarity.color}">${card.name}</h3>
      <p>${describeReward(card)}</p>
      <small>${rarity.label}${card.source === 'expedition' ? ' · Expedition only' : ''} · ${count(id)} / ${card.size}${ready ? ' · Set complete' : ''}</small>
    </div>
    ${trading ? `<div class="flex flex-wrap gap-2">
      <button class="arpg-btn px-3 py-2" data-action="turn-in" data-arg="${id}" ${ready ? '' : 'disabled'}>Exchange ${card.size}</button>
      <button class="arpg-btn px-3 py-2" data-action="turn-in-all" data-arg="${id}" ${ready ? '' : 'disabled'}>Exchange All (${sets})</button>
    </div>`
      : '<small>Exchange sets with Navali in your hideout.</small>'}`;
}

export function turnIn(id: string, all = false) {
  if (id !== selected) return;
  const result = exchangeCard(id, all);
  document.getElementById('navaliReceipt').textContent = result.error || 'Received ' + result.received;
  if (result.error) return;
  saveGame();
  updateHUD();
  audio.playItemUse(2);
  selectCard(id);
  document.querySelector<HTMLButtonElement>('#navaliCollection [data-action="turn-in"]:enabled, #navaliCollection [aria-pressed="true"]')?.focus();
}
