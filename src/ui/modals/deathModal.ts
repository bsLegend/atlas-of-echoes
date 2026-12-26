import { PLAYER_DMG_TYPE_META } from '../../data/statsMeta';

import { runtime } from '../../state/store';
import { portalText } from '../../engine/openMap';

function damageTags(ev) {
  if (ev.isDot) return '<b class="text-amber-300">DoT</b>';
  const kind = ev.spell ? '<b class="text-violet-300">Spell</b>' : '<b class="text-sky-300">Attack</b>';
  const outcome = ev.block === 'full' ? '<b class="text-emerald-300">Blocked</b>'
    : ev.block === 'partial' ? '<b class="text-amber-300">Partially blocked</b>'
    : '<span class="text-slate-300">Unblocked</span>';
  return kind + ' · ' + outcome;
}

export function renderDeathModal() {
  const s = runtime.lastDeathSummary;
  const metaEl = document.getElementById('deathZoneMeta');
  const bodyEl = document.getElementById('deathSummaryBody');
  if (!bodyEl) return;
  // `place` is only set in the hideout. A death in a side area leaves the player in the map.
  const open = s?.openMap && runtime.openMap?.place ? runtime.openMap : null, inMap = !!s?.sideArea && runtime.mode === 'map';
  document.getElementById('deathPortals').textContent = inMap ? `${s.sideArea} is closed. No map portal was used.`
    : !s?.openMap ? '' : !open ? 'That was the last portal. The map is closed.'
    : portalText(open.portals) + (s.encounter ? ' · The encounter waits where you died' : '');
  document.getElementById('deathReenter').classList.toggle('hidden', !open);
  document.getElementById('deathContinue').textContent = inMap ? 'Continue in the map' : 'Continue in Hideout';
  if (!s) {
    if (metaEl) metaEl.textContent = '';
    bodyEl.innerHTML = '<div class="text-xs text-slate-400">No map death data recorded.</div>';
    return;
  }
  const xpTag = s.xpLossPct > 0 ? ` • <span class="text-rose-400 font-semibold">-${Math.round(s.xpLossPct * 100)}% XP (-${s.xpLost})</span>` : '';
  const depthsTag = s.sideArea ? ` • <span class="text-emerald-300 font-semibold">${s.sideArea} Closed</span>` : s.inBossRealm ? ' • <span class="text-purple-300 font-semibold">Realm Portal Closed</span>' : '';
  if (metaEl) {
    metaEl.innerHTML = `${s.zone} (${s.campaign ? '' : `T${s.mapTier} • `}Monster Lv.${s.monsterLevel})${s.campaign ? ' • <span class="text-sky-300">Your star waits on the chart. Retry it any time</span>' : ''}${xpTag}${depthsTag}`;
  }

  const killMeta = PLAYER_DMG_TYPE_META[s.killingDmgType] || PLAYER_DMG_TYPE_META.phys;
  const lh = s.lastHit || {};
  const lhMeta = PLAYER_DMG_TYPE_META[lh.dmgType] || killMeta;
  const total5s = Math.max(0, s.total5s || 0);
  const dps5s = total5s / 5;

  const poolParts = [`<span class="text-rose-300">${Math.round(lh.hpDmg || 0)} Life</span>`];
  if ((lh.esDmg || 0) >= 0.5) poolParts.push(`<span class="text-cyan-300">${Math.round(lh.esDmg)} ES</span>`);
  if ((lh.mpDmg || 0) >= 0.5) poolParts.push(`<span class="text-sky-300">${Math.round(lh.mpDmg)} Mana</span>`);

  const typeRows = Object.keys(PLAYER_DMG_TYPE_META)
    .map(k => ({ k, val: s.byType?.[k] || 0, meta: PLAYER_DMG_TYPE_META[k] }))
    .filter(r => r.val > 0)
    .sort((a, b) => b.val - a.val);

  const barSegments = total5s > 0
    ? typeRows.map(r => {
        const w = (r.val / total5s) * 100;
        return `<div style="width:${w.toFixed(2)}%;background:${r.meta.color}" title="${r.meta.label}: ${Math.round(r.val)} (${Math.round(w)}%)"></div>`;
      }).join('')
    : '';

  const breakdownHtml = typeRows.length
    ? typeRows.map(r => {
        const pct = total5s > 0 ? Math.round((r.val / total5s) * 100) : 0;
        return `<div class="flex items-center justify-between text-xs py-1 px-2 rounded bg-black/40 border border-slate-800/90">
          <div class="flex items-center gap-2">
            <span>${r.meta.icon}</span>
            <span class="font-semibold" style="color:${r.meta.color}">${r.meta.label}</span>
          </div>
          <div class="font-mono text-slate-200"><b>${Math.round(r.val)}</b> <span class="text-slate-400">(${pct}%)</span></div>
        </div>`;
      }).join('')
    : '<div class="text-xs text-slate-400">No damage events captured in the 5s window.</div>';

  const eventsHtml = (s.events || []).map((ev, index) => {
    const em = PLAYER_DMG_TYPE_META[ev.dmgType] || PLAYER_DMG_TYPE_META.phys;
    const agoStr = index === 0 ? 'Fatal' : ev.ago < 0.05 ? '&lt;0.1s' : `-${ev.ago.toFixed(1)}s`;
    return `<div class="flex items-center gap-2 text-[11px] py-1 px-2 rounded bg-black/45 border border-slate-800/80">
      <span class="font-mono text-[10px] w-11 shrink-0 ${index === 0 ? 'text-red-400 font-bold' : 'text-slate-400'}">${agoStr}</span>
      <div class="flex flex-1 items-center flex-wrap gap-x-2 gap-y-1 min-w-0">
        <span class="px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0" style="color:${em.color};background:${em.bg};border:1px solid ${em.border}">${em.icon} ${em.label}</span>
        <span>${damageTags(ev)}</span>
        <span class="text-slate-200 truncate">${ev.source}</span>
      </div>
      <span class="font-mono font-bold shrink-0 ${ev.totalTaken ? 'text-rose-300' : 'text-emerald-300'}">${-Math.round(ev.totalTaken)}</span>
    </div>`;
  }).join('');

  bodyEl.innerHTML = `
    <div class="rounded-xl p-3.5 border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3" style="background:${killMeta.bg};border-color:${killMeta.border}">
      <div>
        <div class="text-[10px] uppercase tracking-wider text-slate-300 font-bold">Killing Damage Type</div>
        <div class="text-lg font-arpg font-bold flex items-center gap-2 mt-0.5" style="color:${killMeta.color}">
          <span>${killMeta.icon}</span>
          <span>${killMeta.label} Damage</span>
        </div>
      </div>
      <div class="sm:text-right">
        <div class="text-[10px] uppercase tracking-wider text-slate-300 font-bold">Final Fatal Hit</div>
        <div class="text-base font-mono font-bold text-red-200">-${Math.round(lh.totalTaken || 0)} Dmg <span class="text-xs font-normal text-slate-300">(Raw ${Math.round(lh.rawDmg || 0)})</span></div>
      </div>
    </div>

    <div class="rounded-xl bg-black/55 border border-slate-700/80 p-3 space-y-1.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-[10.5px] uppercase tracking-wider font-bold text-amber-300">\uE101 Last Hit Details</span>
        <div class="text-xs">${damageTags(lh)}</div>
      </div>
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <div class="text-sm font-semibold text-slate-100">${lh.source || 'Unknown Source'}</div>
        <span class="px-2 py-0.5 rounded text-[11px] font-semibold" style="color:${lhMeta.color};background:${lhMeta.bg};border:1px solid ${lhMeta.border}">${lhMeta.icon} ${lhMeta.label}</span>
      </div>
      <div class="text-[11px] text-slate-300 font-mono">Taken: ${poolParts.join(' • ')} <span class="text-slate-400">(Hero Pool: ${s.playerMaxHp} HP${s.playerMaxEs > 0 ? ` / ${s.playerMaxEs} ES` : ''})</span></div>
    </div>

    <div class="rounded-xl bg-black/55 border border-slate-700/80 p-3 space-y-2">
      <div class="flex items-center justify-between gap-2 flex-wrap">
        <span class="text-[10.5px] uppercase tracking-wider font-bold text-rose-300">\uE126 Damage Taken (Last 5.0s)</span>
        <div class="font-mono text-xs text-slate-200"><b class="text-red-300 text-sm">${Math.round(total5s)}</b> Total • <span class="text-amber-300">${Math.round(dps5s)}/s</span> • ${s.hitCount5s || 0} Event${(s.hitCount5s||0)===1?'':'s'}</div>
      </div>
      ${barSegments ? `<div class="w-full h-2.5 rounded-full overflow-hidden flex bg-slate-900 border border-slate-800">${barSegments}</div>` : ''}
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">${breakdownHtml}</div>
    </div>

    <div class="rounded-xl bg-black/55 border border-slate-700/80 p-3 space-y-1.5">
      <div class="flex flex-wrap justify-between gap-1 text-[10.5px] uppercase tracking-wider font-bold text-slate-300">
        <span>\uE123 Incoming Damage Timeline (Last 5s)</span>
        <span class="text-emerald-300">${s.blocks5s || 0} blocked</span>
      </div>
      <div class="space-y-1 max-h-44 overflow-y-auto pr-1">${eventsHtml || '<div class="text-xs text-slate-500">None</div>'}</div>
    </div>
  `;
}
