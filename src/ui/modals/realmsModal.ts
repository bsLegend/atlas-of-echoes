import { canEnterSimulacrum } from '../../engine/leagues/delirium';
import { CURRENCIES } from '../../data/currencies';
import { BOSS_REALMS, SIMULACRUM } from '../../data/leagues';
import { computeBossRealmHp, getBossRealmTierInfo, type BossRealmId } from '../../engine/leagues/bossRealms';
import { runtime, state } from '../../state/store';

function fmtHp(n: number): string {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Math.round(n));
}

export function renderRealmsModal(): void {
  if (!state) return;
  const bannerEl = document.getElementById('realmsTierBanner');
  const gridEl = document.getElementById('realmsGrid');
  if (!gridEl) return;

  const { tier, baseMlvl, bossMlvl } = getBossRealmTierInfo();
  const inHideout = runtime.mode === 'hideout';

  if (bannerEl) {
    bannerEl.innerHTML = inHideout
      ? `<div class="bg-black/50 border border-purple-500/35 rounded-lg px-3.5 py-2 flex items-center justify-between flex-wrap gap-2 text-xs">
          <span class="text-slate-200 font-semibold">Boss Domain Scaling: <b class="text-amber-300">Tier ${tier}</b> <span class="text-slate-400">(Highest Unlocked)</span></span>
          <span class="font-mono text-cyan-200">Chamber Lv. <b>${baseMlvl}</b> • Boss Lv. <b class="text-rose-300">${bossMlvl}</b> • +45% IIQ / +65% IIR</span>
        </div>`
      : `<div class="bg-amber-950/60 border border-amber-400/60 rounded-lg px-3.5 py-2 text-xs font-semibold text-amber-200">
          \uE103 Return to Hideout to enter a realm.
        </div>`;
  }

  gridEl.innerHTML = [...Object.values(BOSS_REALMS), SIMULACRUM].map(r => {
    const cur = CURRENCIES[r.currencyId];
    const owned = state.currencies?.[r.currencyId] || 0;
    const hasEnough = owned >= r.cost;
    const arena = r.id === 'simulacrum';
    const canEnter = arena ? canEnterSimulacrum() : inHideout && hasEnough;
    const missing = r.cost - owned;
    const label = !inHideout ? '\uE103 Hideout Required'
      : !hasEnough ? `Need ${missing} More ${cur.name}${missing === 1 ? '' : 's'}`
      : `${r.icon} ${arena ? 'Enter ' + r.name : 'Open ' + r.shortName} (${r.cost} ${cur.icon} ${cur.name}s)`;
    let details: string;
    if (arena) {
      details = `<div><span class="text-slate-400">Wave Bosses:</span> <b class="text-amber-200">Omniphobia &amp; Kosis</b></div>
        <div class="font-mono text-[10.5px] text-cyan-300">Best wave: <b>${state.delirium?.maxSimulacrumWave || 0} / 15</b></div>`;
    } else {
      const { hp, es } = computeBossRealmHp(state.level || 1, tier, r.id as BossRealmId);
      details = `<div>
            <span class="text-slate-400">Domain Boss:</span>
            <b class="text-amber-200 ml-1">${r.bossName}</b>
            <span class="text-[10.5px] text-slate-400 ml-1">(${r.bossSubtitle})</span>
          </div>
          <div class="font-mono text-[10.5px] text-rose-300">HP: <b>${fmtHp(hp)}</b> <span class="text-cyan-300">+ ${fmtHp(es)} ES</span></div>`;
    }
    return `<div class="bg-black/55 border rounded-xl p-4 flex flex-col justify-between gap-3" style="border-color:${r.color}66">
      <div class="space-y-2">
        <div class="flex items-start justify-between flex-wrap gap-2">
          <div class="flex-1">
            <div class="text-[10px] uppercase tracking-wider font-bold" style="color:${r.color}">${r.icon} ${r.shortName}</div>
            <h3 class="font-arpg text-lg font-bold text-slate-100 leading-tight">${r.name}</h3>
          </div>
          <span class="shrink-0 whitespace-nowrap px-2 py-0.5 rounded bg-black/75 border text-[10.5px] font-mono font-bold ${hasEnough ? 'text-emerald-300 border-emerald-500/50' : 'text-rose-300 border-rose-500/50'}">
            ${cur?.icon || ''} ${owned} / ${r.cost}
          </span>
        </div>
        <div class="text-xs bg-black/45 border border-slate-800 rounded-lg px-2.5 py-1.5 space-y-0.5">
          ${details}
        </div>
        <p class="text-xs text-slate-300 leading-relaxed">${r.desc}</p>
        <div class="text-[11px] text-cyan-200/90 bg-cyan-950/25 border border-cyan-500/25 rounded-lg px-2.5 py-1.5 leading-snug">
          <b class="text-cyan-300">Rewards:</b> ${r.dropSummary}
        </div>
      </div>
      <button
        type="button"
        data-action="${arena ? 'enter-simulacrum' : 'enter-boss-realm'}"
        data-id="${r.id}"
        ${canEnter ? '' : 'disabled'}
        class="w-full arpg-btn rounded-lg py-2 text-xs font-bold tracking-wide transition ${canEnter ? 'text-amber-200 border-amber-400/70 hover:brightness-110' : 'opacity-45 cursor-not-allowed text-slate-400 border-slate-700'}"
      >
        ${label}
      </button>
    </div>`;
  }).join('');
}
