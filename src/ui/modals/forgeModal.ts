import { BOONS, FORGE } from '../../data/forge';
import { CURRENCIES } from '../../data/currencies';
import { bossChance, canEnterForge, enterForge, settleForge, startForgeWave } from '../../engine/leagues/forge';
import { runtime, state } from '../../state/store';
import { closeModal } from './modalManager';

function coin(id: string, count: number) {
  return `<span class="currency-icon coin-${id}">${count} × ${CURRENCIES[id].name}</span>`;
}

function button(label: string, arg: string, idx = 0, disabled = false) {
  return `<button data-action="forge" data-arg="${arg}" data-idx="${idx}" class="arpg-btn px-3 py-2 text-xs"
    ${disabled ? 'disabled' : ''}>${label}</button>`;
}

export function forgeAction(arg: string, idx: number) {
  if (runtime.modalOpen !== 'forge') return;
  const run = runtime.forge;
  if (arg === 'enter' && enterForge(idx)) renderForge();
  if (!run) return;
  if (arg === 'gate' && !run.pending && FORGE.gates.includes(idx)) {
    run.gates = idx;
    renderForge();
  }
  if (arg === 'fight' && startForgeWave(idx)) closeModal();
  if (arg === 'retreat' && run.pending) {
    settleForge('retreat');
    closeModal();
  }
  if (arg === 'bank' && !run.pending) {
    settleForge();
    closeModal();
  }
}

export function renderForge() {
  const body = document.getElementById('forgeBody');
  const actions = document.getElementById('forgeActions');
  const run = runtime.forge;
  const best = `Best wave · ${state.forgeBest || 0} / ${FORGE.waves}`;
  body.scrollTop = 0;
  document.querySelector<HTMLElement>('#modal-forge [data-action="close-modal"]')?.focus();
  if (!run) {
    const reason = runtime.mode !== 'hideout' ? 'Return to the Hideout to enter.'
      : state.maxTierUnlocked < FORGE.tier ? 'Unlock Atlas tier ' + FORGE.tier + ' to enter.'
      : !canEnterForge() ? 'Insufficient Orbs of Alchemy.' : 'Choose a heat to enter.';
    body.innerHTML = `<div class="forge-banner">
      <small>Atlas tier ${state.maxTierUnlocked} · ${best}</small>
      <h3 class="font-arpg">Twenty waves. One life.</h3>
      <p>Pick a trial before each wave. Bank the War Chest between waves or keep fighting for a richer haul.</p>
      <p>Gold is yours after every clear. Death loses all unprotected orbs. Leaving the game ends the run.</p>
    </div>
    <div class="forge-grid">${FORGE.heats.map((h, i) => button(`
      <small>${['Ember','Blaze','Inferno'][i]}</small>
      <strong class="font-arpg">Heat ${h}</strong>
      <span>${100 + i * 60}% enemy life · ${100 + i * 20}% damage</span>
      <b>${100 + i * 50}% orb yield · ${100 + i * 25}% XP</b>
      <span>Enter for ${FORGE.cost} Orbs of Alchemy</span>`, 'enter', h, !canEnterForge())).join('')}</div>
    <p>Every fifth wave can bring Vorr, the Siege Smith. He appears once, by wave 20, and adds one Divine Orb per heat level to the chest.</p>`;
    actions.innerHTML = coin('alchemy', state.currencies.alchemy || 0) + '<b>' + reason + '</b>';
    return;
  }

  const wave = run.pending ? run.wave : run.wave + 1;
  const complete = wave > FORGE.waves;
  const nextRoll = Math.ceil(wave / 5) * 5;
  const title = complete ? 'Forge mastered' : (run.pending ? 'Fighting wave ' : 'Choose a trial for wave ') + wave;
  const loot = Object.entries(run.chest).map(([id, n]) => coin(id, n)).join('');
  const boss = run.bossWave ? 'Siege Smith · wave ' + run.bossWave :
    'Siege Smith · ' + bossChance(run, nextRoll) + '% on wave ' + nextRoll;
  body.innerHTML = `<div class="forge-banner">
    <small>Heat ${run.heat} · ${best} · ${boss}</small>
    <h3 class="font-arpg">${title}</h3>
    <p>War Chest · <b class="${run.protected ? 'text-emerald-300' : 'text-rose-300'}">${run.protected ? 'Protected on death' : 'Lost on death'}</b> · +${Math.round(run.bonus * 100)}% bonus yield</p>
    <div class="flex flex-wrap justify-center gap-3">${loot || 'Empty until your first clear'}</div>
  </div>
  ${!run.pending && !complete ? `<div class="flex flex-wrap items-center gap-2">Gates
    ${FORGE.gates.map(n => button(String(n), 'gate', n, n === run.gates)).join('')}
    <span>${run.gates / 2}× spawn rate · Same total enemies</span></div>` : ''}
  <div class="forge-grid">${run.offers.map((o, i) => button(`
    <small>${['This wave', 'Through wave ' + o.until, 'Rest of run'][i]}</small>
    <strong class="font-arpg">${o.trial.name}</strong>
    <span>${o.trial.text}</span>
    <b>${coin(o.orb, o.amount)}</b>
    <span>${o.boon ? BOONS[o.boon] : 'Added to chest on clear'}</span>
    <em>Begin wave ${wave}</em>`, 'fight', i)).join('')}</div>
  ${run.pending ? `<p>Clear the wave to earn ${run.pending.amount} × ${CURRENCIES[run.pending.orb].name} and unlock banking.</p>
    <details class="mt-4"><summary class="text-rose-300 cursor-pointer">Abandon run</summary>
      <p>Retreat forfeits the entire chest, even with death protection. You keep your gold.</p>
      ${button('Forfeit chest & return', 'retreat')}</details>` : ''}
  ${complete ? '<p>All twenty trials are complete. Bank your chest to return to the Hideout.</p>' : ''}
  ${run.active.length ? '<small>Active trials · Effects stack</small>' + run.active.map(o =>
    `<p>${o.trial.name} · ${o.trial.text} · through wave ${o.until}</p>`).join('') : ''}`;
  actions.innerHTML = coin('gold', run.gold) + '<span>Already banked</span>' +
    (run.pending ? '<button data-action="close-modal" class="arpg-btn px-3 py-2">Resume battle</button>'
      : button(run.wave ? 'Bank chest & return' : 'Leave without refund', 'bank'));
}
