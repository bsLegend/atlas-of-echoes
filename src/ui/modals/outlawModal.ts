import { CURRENCIES } from '../../data/currencies';
import { EXP_MOD_IDS } from '../../data/leagues';
import { STAT_META } from '../../data/statsMeta';
import { EQUIP_SLOTS } from '../../data/uniques';
import {
  applySequenceMod,
  chooseOutlawBountyOrder,
  enterCentralVault,
  isSequenceEligibleSlot,
  rollHotStreakCurrency,
  rollHotStreakGear
} from '../../engine/leagues/outlaw';
import { getLeagueBonuses } from '../../engine/leagues/shared';
import { getItemIconHtml } from '../../state/items';
import { runtime, state } from '../../state/store';

let activeTab: 'sequence' | 'hotstreak' | 'vault' = 'sequence';
let selectedItemUid: string | null = null;
let selectedModCurId = 'base_mod';
let useTokenBoost = false;
let hsDoubleDown = false;
let brickConfirmUid: string | null = null;
let selectedVaultTier = 1;
let feedbackBanner: { ok: boolean; msg: string } | null = null;

function collectAllPlayerItems() {
  const out: Array<{ item: any; sourceLabel: string; slot: string }> = [];
  for (const s of EQUIP_SLOTS) {
    const it = state.equipped?.[s];
    if (it) out.push({ item: it, sourceLabel: `EQ • ${s.toUpperCase()}`, slot: it.slot });
  }
  (state.inventory || []).forEach((it, idx) => {
    if (it) out.push({ item: it, sourceLabel: `BAG #${idx + 1}`, slot: it.slot });
  });
  return out;
}

function getSeqBadgeHtml(it: any) {
  const seq = (it?.implicits || []).find((x: any) => x && x.sequence);
  if (!seq) return '<span class="text-[10px] text-slate-500 italic">No Sequence Installed</span>';
  return `<span class="text-[10px] font-bold text-amber-300">⚡ [${String(seq.tier || 'basic').toUpperCase()}] +${seq.val}${seq.unit || ''} ${seq.label || STAT_META[seq.stat]?.short || seq.stat}</span>`;
}

export function setOutlawTab(tab: string) {
  if (tab === 'sequence' || tab === 'hotstreak' || tab === 'vault') {
    activeTab = tab;
    brickConfirmUid = null;
    feedbackBanner = null;
    renderOutlawModal();
  }
}

export function selectOutlawItem(uid: string) {
  selectedItemUid = uid || null;
  brickConfirmUid = null;
  renderOutlawModal();
}

export function selectOutlawMod(curId: string) {
  selectedModCurId = curId || 'base_mod';
  renderOutlawModal();
}

export function toggleOutlawTokenBoost() {
  useTokenBoost = !useTokenBoost;
  renderOutlawModal();
}

export function toggleOutlawDoubleDown() {
  hsDoubleDown = !hsDoubleDown;
  renderOutlawModal();
}

export function selectOutlawVaultTier(tier: number) {
  const maxUnlocked = Math.max(1, Math.min(5, state.outlaw?.maxVaultTier || 1));
  selectedVaultTier = Math.max(1, Math.min(maxUnlocked, Math.floor(tier || 1)));
  renderOutlawModal();
}

export function executeOutlawApplySequence() {
  if (!selectedItemUid) return;
  const res = applySequenceMod(selectedItemUid, selectedModCurId, useTokenBoost);
  feedbackBanner = { ok: res.ok, msg: res.msg };
  renderOutlawModal();
}

export function executeOutlawHotStreakCurrency(betType: string) {
  const bet = (betType === 'divine' || betType === 'exp_mod') ? betType : 'exalted';
  const res = rollHotStreakCurrency(bet, hsDoubleDown);
  feedbackBanner = { ok: !!res.won, msg: res.msg };
  renderOutlawModal();
}

export function executeOutlawHotStreakGear() {
  if (!selectedItemUid) return;
  const confirmed = brickConfirmUid === selectedItemUid;
  const res = rollHotStreakGear(selectedItemUid, confirmed);
  if (res.needsConfirm) {
    brickConfirmUid = selectedItemUid;
    feedbackBanner = { ok: false, msg: res.msg };
  } else {
    brickConfirmUid = null;
    feedbackBanner = { ok: !!res.won, msg: res.msg };
  }
  renderOutlawModal();
}

export function executeEnterCentralVault() {
  enterCentralVault(selectedVaultTier);
}

export function handleChooseOutlawBounty(effectId: string) {
  const cid = runtime.outlawPendingConvoyId;
  if (cid != null) chooseOutlawBountyOrder(cid, effectId);
}

export function renderOutlawModal() {
  if (!state) return;
  const c = state.currencies || {};
  const maxVault = Math.max(1, Math.min(5, state.outlaw?.maxVaultTier || 1));
  if (selectedVaultTier > maxVault) selectedVaultTier = maxVault;

  const curBar = document.getElementById('outlawCurrencyRibbon');
  if (curBar) {
    const keys = ['tower_coin', 'tower_token', 'vault_keycard', 'base_mod', ...EXP_MOD_IDS];
    curBar.innerHTML = keys.map(k => {
      const m = CURRENCIES[k];
      return `<div class="px-2 py-1 rounded bg-black/60 border border-amber-500/25 flex items-center gap-1.5 text-[11px]">
        <span>${m.icon}</span>
        <span class="text-slate-300">${m.name}:</span>
        <b class="font-mono" style="color:${m.color}">${c[k] || 0}</b>
      </div>`;
    }).join('');
  }

  ['sequence', 'hotstreak', 'vault'].forEach(t => {
    const btn = document.getElementById(`outlawTabBtn-${t}`);
    if (btn) btn.className = `tl-tab ${activeTab === t ? 'tl-tab-active' : ''} rounded-lg px-4 py-1.5 text-xs font-bold tracking-wide`;
  });

  const body = document.getElementById('outlawModalBody');
  if (!body) return;

  const bannerHtml = feedbackBanner
    ? `<div class="p-2.5 rounded-lg border text-xs font-bold mb-3 ${feedbackBanner.ok ? 'bg-emerald-950/60 border-emerald-400/60 text-emerald-200' : 'bg-rose-950/60 border-rose-400/60 text-rose-200'}">${feedbackBanner.msg}</div>`
    : '';

  const lb = getLeagueBonuses();

  if (activeTab === 'sequence') {
    const allItems = collectAllPlayerItems().filter(x =>
      isSequenceEligibleSlot(x.slot) && x.item.rarity !== 'unique' && !x.item.corrupted && !x.item.bricked
    );
    if (!selectedItemUid || !allItems.some(x => x.item.uid === selectedItemUid)) {
      selectedItemUid = allItems[0]?.item.uid || null;
    }
    const sel = allItems.find(x => x.item.uid === selectedItemUid)?.item || null;
    const modChoices = ['base_mod', ...EXP_MOD_IDS];
    if (!modChoices.includes(selectedModCurId)) selectedModCurId = 'base_mod';
    const hasChip = (c[selectedModCurId] || 0) >= 1;
    const hasTok = !useTokenBoost || (c.tower_token || 0) >= 2;
    const canApply = !!(sel && hasChip && hasTok);

    body.innerHTML = `${bannerHtml}
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div class="lg:col-span-6 space-y-2">
          <div class="text-xs font-bold text-amber-200 uppercase tracking-wider">1. Select Weapon or Offhand (Non-Unique, Uncorrupted)</div>
          <div class="space-y-1.5 max-h-80 overflow-y-auto pr-1">
            ${allItems.length ? allItems.map(x => {
              const it = x.item;
              const isSel = it.uid === selectedItemUid;
              return `<button data-action="outlaw-pick-item" data-id="${it.uid}" class="w-full text-left p-2 rounded-lg border transition flex items-center gap-2.5 ${isSel ? 'bg-amber-950/50 border-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.25)]' : 'bg-black/55 border-slate-700/70 hover:border-amber-500/50'}">
                <div class="w-9 h-9 rounded bg-black/80 border border-slate-700 flex items-center justify-center shrink-0">${getItemIconHtml(it)}</div>
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-bold truncate rarity-${it.rarity}">${it.name}</span>
                    <span class="text-[9.5px] font-mono text-slate-400 shrink-0">${x.sourceLabel}</span>
                  </div>
                  <div class="truncate mt-0.5">${getSeqBadgeHtml(it)}</div>
                </div>
              </button>`;
            }).join('') : '<div class="text-xs text-slate-400 p-4 rounded bg-black/40 border border-slate-800">No eligible non-Unique uncorrupted Weapons or Offhands equipped or in Bag.</div>'}
          </div>
        </div>
        <div class="lg:col-span-6 space-y-3 bg-black/45 border border-amber-500/25 rounded-xl p-3.5">
          <div class="text-xs font-bold text-amber-200 uppercase tracking-wider">2. Select Syndicate Sequence Module</div>
          <div class="grid grid-cols-1 gap-1.5">
            ${modChoices.map(cid => {
              const m = CURRENCIES[cid];
              const isSel = selectedModCurId === cid;
              const cnt = c[cid] || 0;
              return `<button data-action="outlaw-pick-mod" data-id="${cid}" class="w-full text-left p-2 rounded-lg border flex items-center justify-between gap-2 ${isSel ? 'bg-amber-950/45 border-amber-400' : 'bg-black/55 border-slate-800 hover:border-slate-600'}">
                <div class="min-w-0">
                  <div class="text-xs font-bold" style="color:${m.color}">${m.icon} ${m.name}</div>
                  <div class="text-[10px] text-slate-400 truncate">${m.desc || ''}</div>
                </div>
                <span class="font-mono text-xs font-bold ${cnt > 0 ? 'text-emerald-300' : 'text-rose-400'}">×${cnt}</span>
              </button>`;
            }).join('')}
          </div>
          <div class="pt-1 flex items-center justify-between gap-2 border-t border-slate-800">
            <button data-action="outlaw-toggle-boost" class="arpg-btn rounded px-3 py-1.5 text-xs font-bold ${useTokenBoost ? 'border-amber-400 text-amber-200 bg-amber-950/60' : 'text-slate-300'}">
              ${useTokenBoost ? '☑' : '☐'} Spend 2× 🎫 TOWER Token for Max-Roll Calibration
            </button>
          </div>
          ${sel ? `<div class="p-2.5 rounded bg-black/65 border border-slate-700/80 text-xs space-y-1">
            <div class="text-slate-300">Target: <b class="text-amber-200">${sel.name}</b></div>
            <div>Current: ${getSeqBadgeHtml(sel)}</div>
            <div class="text-[10px] text-slate-400">Replaces any existing Sequence. Does NOT corrupt the item.</div>
          </div>` : ''}
          <button data-action="outlaw-apply-seq" ${canApply ? '' : 'disabled'} class="w-full arpg-btn rounded-lg py-2 text-xs font-bold tracking-wider uppercase border-amber-400/75 text-amber-200">
            ⚡ Install Syndicate Sequence
          </button>
        </div>
      </div>`;
  } else if (activeTab === 'hotstreak') {
    const bonusPct = Math.round((lb.outlawHotStreakChance || 0) * 100);
    const curOdds = Math.min(75, 44 + (hsDoubleDown ? 5 : 0) + bonusPct);
    const gearOdds = Math.min(76, 52 + bonusPct);
    const allGear = collectAllPlayerItems().filter(x =>
      x.item.rarity !== 'unique' && !x.item.corrupted && !x.item.bricked
    );
    if (!selectedItemUid || !allGear.some(x => x.item.uid === selectedItemUid)) {
      selectedItemUid = allGear[0]?.item.uid || null;
    }
    const gSel = allGear.find(x => x.item.uid === selectedItemUid)?.item || null;
    const isConfirming = !!(gSel && brickConfirmUid === gSel.uid);
    const mult = hsDoubleDown ? 2 : 1;

    body.innerHTML = `${bannerHtml}
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div class="bg-black/45 border border-amber-500/30 rounded-xl p-3.5 space-y-3">
          <div class="flex items-center justify-between">
            <div class="text-xs font-bold text-amber-200 uppercase tracking-wider">🔥 Currency Overclock</div>
            <span class="text-[11px] font-mono text-emerald-300">Success Odds: ${curOdds}%</span>
          </div>
          <button data-action="outlaw-hs-double" class="w-full arpg-btn rounded px-3 py-1.5 text-xs font-bold ${hsDoubleDown ? 'border-rose-400 text-rose-200 bg-rose-950/50' : 'text-slate-300'}">
            ${hsDoubleDown ? '☑ DOUBLE DOWN ACTIVE (2× Cost & Payout, +5% Odds)' : '☐ Enable Double Down (2× Wager & Jackpot)'}
          </button>
          <div class="space-y-2">
            ${[
              { id:'exalted', label:'♦️ Exalted Orb Overclock', cost: 4 * mult, reward:`${2 * mult}× Exalted Orbs` },
              { id:'exp_mod', label:'🔮 Experimental R&D Mod Overclock', cost: 5 * mult, reward:`${hsDoubleDown ? 3 : 2}× Experimental Mod` },
              { id:'divine',  label:'✦ Divine Orb Overclock', cost: 8 * mult, reward:`${hsDoubleDown ? 3 : 2}× Divine Orbs` }
            ].map(o => {
              const can = (c.tower_coin || 0) >= o.cost;
              return `<div class="p-2.5 rounded-lg bg-black/60 border border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <div class="text-xs font-bold text-amber-100">${o.label}</div>
                  <div class="text-[10.5px] text-slate-400">Win: <b class="text-emerald-300">${o.reward}</b> • Fail: Salvage TOWER Tokens</div>
                </div>
                <button data-action="outlaw-hs-cur" data-id="${o.id}" ${can ? '' : 'disabled'} class="arpg-btn rounded px-3 py-1.5 text-xs font-bold text-amber-300 shrink-0">
                  Wager ${o.cost} 🪙
                </button>
              </div>`;
            }).join('')}
          </div>
        </div>

        <div class="bg-black/45 border border-rose-500/35 rounded-xl p-3.5 space-y-2.5">
          <div class="flex items-center justify-between">
            <div class="text-xs font-bold text-rose-300 uppercase tracking-wider">⚡ Gear Overclock (6 🪙)</div>
            <span class="text-[11px] font-mono text-amber-300">Win ${gearOdds}% / Brick ${100 - gearOdds}%</span>
          </div>
          <p class="text-[11px] text-slate-400">Overclocks a non-Unique uncorrupted item (+22–38% affix boost &amp; +1 Tier, locks item) — OR <b class="text-rose-400">BRICKS</b> it permanently on overheat!</p>
          <div class="space-y-1 max-h-48 overflow-y-auto pr-1">
            ${allGear.length ? allGear.map(x => {
              const it = x.item;
              const isSel = it.uid === selectedItemUid;
              return `<button data-action="outlaw-pick-item" data-id="${it.uid}" class="w-full text-left p-1.5 rounded border flex items-center justify-between gap-2 ${isSel ? 'bg-rose-950/45 border-rose-400' : 'bg-black/55 border-slate-800'}">
                <span class="text-xs font-bold truncate rarity-${it.rarity}">${it.name}</span>
                <span class="text-[9.5px] font-mono text-slate-400 shrink-0">${x.sourceLabel}</span>
              </button>`;
            }).join('') : '<div class="text-xs text-slate-500 p-3">No eligible uncorrupted gear.</div>'}
          </div>
          <button data-action="outlaw-hs-gear" ${gSel && (c.tower_coin || 0) >= 6 ? '' : 'disabled'} class="w-full arpg-btn rounded-lg py-2 text-xs font-bold uppercase ${isConfirming ? 'border-rose-400 bg-rose-950/70 text-rose-200 animate-pulse' : 'border-amber-400/75 text-amber-200'}">
            ${isConfirming ? `⚠️ CLICK TO CONFIRM OVERCLOCK (${gSel?.name})` : `🔥 Overclock Gear (6 🪙)`}
          </button>
        </div>
      </div>`;
  } else {
    const canBreach = (c.vault_keycard || 0) >= 1;
    body.innerHTML = `${bannerHtml}
      <div class="bg-black/50 border border-amber-500/35 rounded-xl p-4 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-arpg text-base font-bold text-amber-300">🏦 TOWER Co. Central Vault (5-Chamber Subrealm)</h3>
            <p class="text-xs text-slate-300 mt-0.5">Spend 1× 🪪 Vault Keycard to raid 5 heavily guarded Syndicate chambers ending with Director Thorne. Clearing a tier unlocks the next (up to Vault Tier 5).</p>
          </div>
          <div class="text-right">
            <div class="text-[10px] text-slate-400 uppercase">Vault Keycards</div>
            <div class="text-lg font-mono font-bold text-sky-300">🪪 ${c.vault_keycard || 0}</div>
          </div>
        </div>
        <div class="grid grid-cols-5 gap-2">
          ${[1, 2, 3, 4, 5].map(t => {
            const unlocked = t <= maxVault;
            const isSel = selectedVaultTier === t;
            return `<button data-action="outlaw-vault-tier" data-idx="${t}" ${unlocked ? '' : 'disabled'} class="p-2.5 rounded-lg border text-center transition ${isSel ? 'bg-amber-950/60 border-amber-400 text-amber-200' : unlocked ? 'bg-black/60 border-slate-700 text-slate-200 hover:border-amber-500/50' : 'bg-black/30 border-slate-800/60 text-slate-600'}">
              <div class="font-bold text-xs">Vault T${t}</div>
              <div class="text-[10px] mt-0.5">${unlocked ? `+${60 + t * 20}% IIQ` : '🔒 Locked'}</div>
            </button>`;
          }).join('')}
        </div>
        <div class="p-3 rounded-lg bg-amber-950/20 border border-amber-500/25 text-xs text-slate-300 flex flex-wrap justify-between gap-2">
          <span>• 4 Vault Contraband Safes guaranteed + Boss Director Hoard</span>
          <span>• Guaranteed 2× Experimental R&amp;D Mods &amp; High T0 Unique odds</span>
        </div>
        <button data-action="outlaw-vault-enter" ${canBreach ? '' : 'disabled'} class="w-full arpg-btn rounded-lg py-2.5 text-sm font-bold tracking-wider uppercase border-amber-400 text-amber-200">
          ${canBreach ? `🏦 BREACH CENTRAL VAULT TIER ${selectedVaultTier} (1× 🪪)` : '🪪 Requires 1× Vault Keycard (Drop from Carjack Enforcers/Chests)'}
        </button>
      </div>`;
  }
}

export function renderOutlawBountyModal() {
  const wrap = document.getElementById('outlawBountyChoices');
  if (!wrap) return;
  const choices = Array.isArray(runtime.outlawPendingChoices) ? runtime.outlawPendingChoices : [];
  wrap.innerHTML = choices.map(eff => `
    <button data-action="outlaw-choose-bounty" data-id="${eff.id}" class="text-left p-4 rounded-xl bg-black/75 border-2 border-amber-500/45 hover:border-amber-300 transition flex flex-col justify-between gap-2">
      <div>
        <div class="text-xl mb-1">${eff.icon}</div>
        <div class="font-arpg font-bold text-sm" style="color:${eff.color}">${eff.name}</div>
        <p class="text-xs text-slate-300 mt-1.5 leading-relaxed">${eff.desc}</p>
      </div>
      <div class="text-[11px] font-bold text-amber-300 uppercase tracking-wider pt-2 border-t border-slate-800">Launch Carjack Convoy →</div>
    </button>
  `).join('');
}
