import { CURRENCIES } from '../../data/currencies';
import { EXP_MOD_IDS, SYNDICATE_SEQUENCES } from '../../data/leagues';
import { STAT_META } from '../../data/statsMeta';
import { EQUIP_SLOTS } from '../../data/uniques';
import {
  applySequenceMod,
  chooseOutlawBountyOrder,
  enterCentralVault,
  isSequenceEligibleSlot,
  rerollSequenceValue
} from '../../engine/leagues/outlaw';
import { getItemIconHtml } from '../../state/items';
import { runtime, state } from '../../state/store';

let activeTab: 'sequence' | 'vault' = 'sequence';
let selectedItemUid: string | null = null;
let selectedModCurId = 'base_mod';
let useTokenBoost = false;
let selectedVaultTier = 1;
let showSequenceIndex = false;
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

function getInstalledSequence(it: any) {
  return (it?.implicits || []).find((x: any) => x && x.sequence) || null;
}

function getSeqBadgeHtml(it: any) {
  const seq = getInstalledSequence(it);
  if (!seq) return '<span class="text-[10px] text-slate-500 italic">No Sequence Installed</span>';
  return `<span class="text-[10px] font-bold text-amber-300">⚡ [${String(seq.tier || 'basic').toUpperCase()}] +${seq.val}${seq.unit || ''} ${seq.label || STAT_META[seq.stat]?.short || seq.stat}</span>`;
}

function renderSequenceIndexOverlayHtml() {
  if (!showSequenceIndex) return '';
  const sections: Array<{ key: string; title: string; color: string }> = [
    { key: 'basic',    title: '💾 Basic Sequences (Base Mod Chip)',         color: '#cbd5e1' },
    { key: 'warlock',  title: '🔮 Warlock Sequences (Warlock R&D Mod)',     color: '#c084fc' },
    { key: 'vanguard', title: '⚔️ Vanguard Sequences (Vanguard R&D Mod)',   color: '#f87171' },
    { key: 'sniper',   title: '🎯 Sniper Sequences (Sniper R&D Mod)',       color: '#4ade80' },
    { key: 'tank',     title: '🛡️ Tank Sequences (Tank R&D Mod)',           color: '#60a5fa' }
  ];
  return `
    <div class="fixed inset-0 z-[70] bg-black/80 flex items-center justify-center p-4">
      <div class="arpg-panel rounded-xl max-w-3xl w-full max-h-[84vh] flex flex-col p-4 border-amber-400/60 shadow-2xl">
        <div class="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-amber-500/25">
          <div>
            <h3 class="font-arpg text-base font-bold text-amber-300">📖 SYNDICATE SEQUENCE INDEX (WEAPONS &amp; OFFHANDS)</h3>
            <p class="text-[11px] text-slate-400">All rollable Sequence implicits grouped by R&amp;D module tier. Only 1 Sequence may exist per item at a time.</p>
          </div>
          <button data-action="outlaw-close-index" class="arpg-btn rounded px-3 py-1 text-xs font-bold text-slate-200">✕ Close</button>
        </div>
        <div class="overflow-y-auto pr-1 space-y-3">
          ${sections.map(sec => {
            const list = SYNDICATE_SEQUENCES[sec.key] || [];
            return `<div class="bg-black/50 border border-slate-800 rounded-lg p-2.5">
              <div class="text-xs font-bold uppercase tracking-wider mb-2" style="color:${sec.color}">${sec.title}</div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                ${list.map(s => `<div class="px-2 py-1.5 rounded bg-black/65 border border-slate-800/90 flex items-center justify-between gap-2 text-[11px]">
                  <span class="text-slate-200 truncate">+<b style="color:${sec.color}">${s.min}${s.min !== s.max ? `–${s.max}` : ''}${s.unit || ''}</b> ${s.label}</span>
                  <span class="text-[9.5px] font-mono text-slate-500 shrink-0">${s.weight}w</span>
                </div>`).join('')}
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>`;
}

export function setOutlawTab(tab: string) {
  if (tab === 'sequence' || tab === 'vault') {
    activeTab = tab;
    feedbackBanner = null;
    showSequenceIndex = false;
    renderOutlawModal();
  }
}

export function selectOutlawItem(uid: string) {
  selectedItemUid = uid || null;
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

export function toggleOutlawSequenceIndex() {
  showSequenceIndex = !showSequenceIndex;
  renderOutlawModal();
}

export function closeOutlawSequenceIndex() {
  showSequenceIndex = false;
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

export function executeOutlawRerollSequence() {
  if (!selectedItemUid) return;
  const res = rerollSequenceValue(selectedItemUid);
  feedbackBanner = { ok: res.ok, msg: res.msg };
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

  ['sequence', 'vault'].forEach(t => {
    const btn = document.getElementById(`outlawTabBtn-${t}`);
    if (btn) btn.className = `tl-tab ${activeTab === t ? 'tl-tab-active' : ''} rounded-lg px-4 py-1.5 text-xs font-bold tracking-wide`;
  });

  const body = document.getElementById('outlawModalBody');
  if (!body) return;

  const bannerHtml = feedbackBanner
    ? `<div class="p-2.5 rounded-lg border text-xs font-bold mb-3 ${feedbackBanner.ok ? 'bg-emerald-950/60 border-emerald-400/60 text-emerald-200' : 'bg-rose-950/60 border-rose-400/60 text-rose-200'}">${feedbackBanner.msg}</div>`
    : '';

  if (activeTab === 'sequence') {
    const allItems = collectAllPlayerItems().filter(x =>
      isSequenceEligibleSlot(x.slot) && x.item.rarity !== 'unique' && !x.item.corrupted && !x.item.bricked && !x.item.mirrored
    );
    if (!selectedItemUid || !allItems.some(x => x.item.uid === selectedItemUid)) {
      selectedItemUid = allItems[0]?.item.uid || null;
    }
    const sel = allItems.find(x => x.item.uid === selectedItemUid)?.item || null;
    const selSeq = sel ? getInstalledSequence(sel) : null;
    const modChoices = ['base_mod', ...EXP_MOD_IDS];
    if (!modChoices.includes(selectedModCurId)) selectedModCurId = 'base_mod';
    const hasChip = (c[selectedModCurId] || 0) >= 1;
    const hasTok = !useTokenBoost || (c.tower_token || 0) >= 2;
    const canApply = !!(sel && hasChip && hasTok);
    const canReroll = !!(sel && selSeq && (c.tower_coin || 0) >= 6);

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
          <div class="flex items-center justify-between gap-2">
            <div class="text-xs font-bold text-amber-200 uppercase tracking-wider">2. Select Syndicate Sequence Module</div>
            <button data-action="outlaw-toggle-index" class="arpg-btn rounded px-2.5 py-0.5 text-[10.5px] font-bold text-sky-200 border-sky-400/50">📖 Index</button>
          </div>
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
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button data-action="outlaw-apply-seq" ${canApply ? '' : 'disabled'} class="arpg-btn rounded-lg py-2 text-xs font-bold tracking-wider uppercase border-amber-400/75 text-amber-200">
              ⚡ Install Sequence
            </button>
            <button data-action="outlaw-reroll-seq" ${canReroll ? '' : 'disabled'} class="arpg-btn rounded-lg py-2 text-xs font-bold tracking-wider uppercase border-sky-400/60 text-sky-200">
              🪙 Reroll Values (6 🪙)
            </button>
          </div>
        </div>
      </div>
      ${renderSequenceIndexOverlayHtml()}`;
  } else {
    const canBreach = (c.vault_keycard || 0) >= 1;
    body.innerHTML = `${bannerHtml}
      <div class="bg-black/50 border border-amber-500/35 rounded-xl p-4 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-arpg text-base font-bold text-amber-300">🏦 TOWER Co. Central Vault (5-Chamber Subrealm)</h3>
            <p class="text-xs text-slate-300 mt-0.5">Spend 1× 🪪 Vault Keycard to raid 5 heavily guarded Syndicate chambers ending with Director Thorne. Vault Keycards never drop inside the Vault.</p>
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
          <span>• 5 Vault Contraband Safes + Director Thorne Hoard</span>
          <span>• Guaranteed Experimental R&amp;D Mod &amp; High T0 Unique odds</span>
        </div>
        <button data-action="outlaw-vault-enter" ${canBreach ? '' : 'disabled'} class="w-full arpg-btn rounded-lg py-2.5 text-sm font-bold tracking-wider uppercase border-amber-400 text-amber-200">
          ${canBreach ? `🏦 BREACH CENTRAL VAULT TIER ${selectedVaultTier} (1× 🪪)` : '🪪 Requires 1× Vault Keycard (Rare Drop from Map Carjacks)'}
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
