import { BOONS, FORGE } from '../../data/forge';
import { CURRENCIES } from '../../data/currencies';
import { bossChance, forgeClears, forgeDifficulty, forgeRewards, summonChest, canEnterForge, enterForge, settleForge, startForgeWave } from '../../engine/leagues/forge';
import { runtime, state } from '../../state/store';
import { closeModal } from './modalManager';

function coin(id: string, count: number) {
  if (['annulment','fracturing','hinekora','mirror'].includes(id))
    return `<span style="color:${CURRENCIES[id].color}">${CURRENCIES[id].icon} ${count} × ${CURRENCIES[id].name}</span>`;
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
  if (arg === 'exit' && run.coffer?.opened) { settleForge(); closeModal(); return; }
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
    if (run.wave) summonChest();
    else settleForge();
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
      : forgeClears() < FORGE.requiredClears ? `Complete Tier 16 maps · ${forgeClears()} / ${FORGE.requiredClears}`
      : !canEnterForge() ? 'Insufficient Orbs of Alchemy.' : 'Choose a heat to enter.';
    body.innerHTML = `<div class="forge-banner">
      <small>Atlas tier ${state.maxTierUnlocked} · ${best}</small>
      <h3 class="font-arpg">100 waves. One life.</h3>
      <p>Pick a trial before each wave. Summon your War Chest between waves or risk it for a richer haul.</p>
      <p>Gold is yours after every clear. Death loses all unprotected orbs. Leaving the game ends the run.</p>
    </div>
    <div class="forge-grid">${FORGE.heats.map((h, i) => button(`
      <small>${['Ember','Blaze','Inferno'][i]}</small>
      <strong class="font-arpg">Heat ${h}</strong>
      <span>${100 + i * 60}% enemy life · ${100 + i * 20}% damage</span>
      <b>${100 + i * 50}% orb yield · ${100 + i * 25}% XP</b>
      <span>Enter for ${FORGE.cost} Orbs of Alchemy</span>`, 'enter', h, !canEnterForge())).join('')}</div>
    <p>Vorr can appear every fifth wave, once per run. Defeat him for 5 Divine Orbs per heat level.</p>
    <p class="text-amber-200">Bonus every 10 waves · Hinekora’s Lock at 50 · Mirror of Kalandra at 100</p>`;
    actions.innerHTML = coin('alchemy', state.currencies.alchemy || 0) + '<b>' + reason + '</b>';
    return;
  }

  const wave = run.pending ? run.wave : run.wave + 1;
  const rewards = forgeRewards(run, wave);
  const nextRoll = Math.ceil(wave / 5) * 5;
  const title = (run.pending ? 'Fighting wave ' : 'Choose a trial for wave ') + wave;
  const loot = Object.entries(run.chest).map(([id, n]) => coin(id, n)).join('');
  if (run.coffer) {
    body.innerHTML = `<div class="forge-banner"><small>Heat ${run.heat} · Wave ${run.wave}</small>
      <h3 class="font-arpg">${run.coffer.opened ? 'War Chest collected' : 'War Chest ready'}</h3>
      <p>${run.coffer.opened ? 'All rewards have been added to your currencies.' : 'Walk to the centre and click the chest or press F.'}</p>
      <div class="grid grid-cols-2 gap-3 text-left mt-4">${loot}</div></div>`;
    actions.innerHTML = coin('gold', run.gold) + (run.coffer.opened ? button('Return to Hideout [T]', 'exit')
      : '<button data-action="close-modal" class="arpg-btn px-3 py-2">Back to arena</button>');
    return;
  }
  const difficulty = forgeDifficulty(run, wave);
  const boss = run.bossWave ? 'Siege Smith · wave ' + run.bossWave :
    'Siege Smith · ' + bossChance(run, nextRoll) + '% on wave ' + nextRoll;
  body.innerHTML = `<div class="forge-banner">
    <small>Heat ${run.heat} · ${best} · ${boss}</small>
    <h3 class="font-arpg">${title}</h3>
    <div>Enemy life ×${difficulty.life.toFixed(2)} · Damage ×${difficulty.damage.toFixed(2)}${run.pending ? '' : ' before your next trial'}</div>
    <p>War Chest · <b class="${run.protected ? 'text-emerald-300' : 'text-rose-300'}">${run.protected ? 'Protected on death' : 'Lost on death'}</b> · +${Math.round(run.bonus * 100)}% bonus yield</p>
    <div class="flex flex-wrap justify-center gap-3">${loot || 'Empty until your first clear'}</div>
  </div>
  <div class="flex flex-wrap gap-3 items-center mb-2 text-amber-200">On clear · ${coin('chaos', rewards.chaos)}
    ${rewards.milestone ? coin(...rewards.milestone) : ''} + trial reward</div>
  ${!run.pending ? `<div class="flex flex-wrap items-center gap-2">Gates
    ${FORGE.gates.map(n => button(String(n), 'gate', n, n === run.gates)).join('')}
    <span>${run.gates / 2}× spawn rate · Same total enemies</span></div>` : ''}
  <div class="forge-grid">${run.offers.map((o, i) => button(`
    <small>${['This wave', 'Through wave ' + o.until, 'Rest of run'][i]}</small>
    <strong class="font-arpg">${o.trial.name}</strong>
    <span>${o.trial.text}</span>
    <b>${coin(o.orb, o.amount)}</b>
    <span>${o.boon ? BOONS[o.boon] : 'Added to chest on clear'}</span>
    <em>Begin wave ${wave}</em>`, 'fight', i)).join('')}</div>
  ${run.pending ? `<p>Clear the wave to earn ${run.pending.amount} × ${CURRENCIES[run.pending.orb].name} and unlock the War Chest.</p>
    <details class="mt-4"><summary class="text-rose-300 cursor-pointer">Abandon run</summary>
      <p>Retreat forfeits the entire chest, even with death protection. You keep your gold.</p>
      ${button('Forfeit chest & return', 'retreat')}</details>` : ''}
  ${run.active.length ? '<small>Active trials · Effects stack · Speed bonus capped at 200%</small>' + run.active.map(o =>
    `<p>${o.trial.name} · ${o.trial.text} · through wave ${o.until}</p>`).join('') : ''}`;
  actions.innerHTML = coin('gold', run.gold) + '<span>Already banked</span>' +
    (run.pending ? '<button data-action="close-modal" class="arpg-btn px-3 py-2">Resume battle</button>'
      : button(run.wave ? 'End run & summon chest' : 'Leave without refund', 'bank'));
}
