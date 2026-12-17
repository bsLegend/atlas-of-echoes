import { CURRENCIES } from '../../data/currencies';

import { AURAS, COC_SPELLS, DASH_SKILLS, SKILLS } from '../../data/skills';

import { SUPPORT_GEMS } from '../../data/supports';

import { getSkillSockets } from '../../engine/combat';

import { audio } from '../../render/audio';

import { saveGame } from '../../state/save';

import { getEffectiveAuraRes, getPlayerStats } from '../../state/stats';

import { runtime, state } from '../../state/store';

import { updateHUD } from '../hud';

import { computeSkillMetrics } from '../tooltip';



export function toggleAutoCast(sid) {
  if (!sid) return false;
  runtime.autoCast[sid] = !runtime.autoCast[sid];
  if (state) {
    if (!state.autoCast || typeof state.autoCast !== 'object') state.autoCast = {};
    if (runtime.autoCast[sid]) state.autoCast[sid] = true;
    else delete state.autoCast[sid];
  }
  updateHUD();
  if (runtime.modalOpen === 'skills') renderSkillsModal();
  saveGame();
  return !!runtime.autoCast[sid];
}

export function getUsedCoCCount(excludeSid = null, excludeSlot = -1) {
  let used = 0;
  Object.entries(state.skillSupports || {}).forEach(([sid, arr]) => {
    if (!Array.isArray(arr)) return;
    const maxSock = getSkillSockets(sid);
    arr.slice(0, maxSock).forEach((gid, si) => {
      if (gid === 'coc' && !(sid === excludeSid && si === excludeSlot)) used++;
    });
  });
  return used;
}

export function setSkillsTab(tab) {
  runtime.activeSkillsTab = (tab === 'library' || tab === 'auras') ? tab : 'loadout';
  ['loadout', 'library', 'auras'].forEach(t => {
    const view = document.getElementById('skillsTab-' + t);
    const btn = document.getElementById('skillsTabBtn-' + t);
    if (view) view.classList.toggle('hidden', runtime.activeSkillsTab !== t);
    if (btn) {
      btn.classList.toggle('tl-tab-active', runtime.activeSkillsTab === t);
    }
  });
  renderSkillsModal();
}

export function selectInspectSkill(slotOrDash) {
  runtime.inspectSkillSlot = (slotOrDash === 'dash') ? 'dash' : Math.max(0, Math.min(4, Number(slotOrDash) || 0));
  renderSkillsModal();
}

export function setSkillLibFilter(f) {
  runtime.skillLibFilter = (f === 'class' || f === 'unlocked') ? f : 'all';
  ['all', 'class', 'unlocked'].forEach(k => {
    const btn = document.getElementById('skillLibFilter-' + k);
    if (btn) btn.classList.toggle('tl-tab-active', runtime.skillLibFilter === k);
  });
  renderSkillsModal();
}

export function equipSkillToSelectedSlot(sid) {
  if (!state.unlockedSkills?.[sid]) return;
  const idx = (typeof runtime.inspectSkillSlot === 'number') ? runtime.inspectSkillSlot : 0;
  state.hotbar[idx] = sid;
  runtime.activeSkillsTab = 'loadout';
  updateHUD();
  setSkillsTab('loadout');
  saveGame();
}

export function renderSkillsModal() {
  const c = state.currencies;
  const activeTab = runtime.activeSkillsTab || 'loadout';
  ['loadout', 'library', 'auras'].forEach(t => {
    const view = document.getElementById('skillsTab-' + t);
    const btn = document.getElementById('skillsTabBtn-' + t);
    if (view) view.classList.toggle('hidden', activeTab !== t);
    if (btn) btn.classList.toggle('tl-tab-active', activeTab === t);
  });

  document.getElementById('modalSkillPts').textContent = String(c.uncut_gem || 0);
  const jewelEl = document.getElementById('modalJewelInfo');
  if (jewelEl) jewelEl.textContent = `⚪${c.jeweller_lesser||0} / 🔵${c.jeweller_greater||0} / 💎${c.jeweller_perfect||0}`;
  const cocEl = document.getElementById('modalCoCCount');
  if (cocEl) cocEl.textContent = `${getUsedCoCCount()}/${c.coc_gem||0}`;

  const keys = ['RMB','Q','W','E','R'];
  const unlockedList = Object.keys(state.unlockedSkills || {});
  const ownedCoC = c.coc_gem || 0;
  const inspectSlot = (runtime.inspectSkillSlot === 'dash' || (typeof runtime.inspectSkillSlot === 'number' && runtime.inspectSkillSlot >= 0 && runtime.inspectSkillSlot < 5))
    ? runtime.inspectSkillSlot : 0;

  // 1) Compact 6-Card Hotbar + Space Dash Strip
  const dash = DASH_SKILLS[state.dashSkill] || DASH_SKILLS.flame_dash;
  const dashLvl = (state.dashLevels && state.dashLevels[dash.id]) || 1;
  const slotCardsHtml = state.hotbar.map((sid, idx) => {
    const isSel = inspectSlot === idx;
    const sk = sid ? SKILLS[sid] : null;
    const maxSock = sid ? getSkillSockets(sid) : 0;
    const supps = sid ? (state.skillSupports[sid] || []).slice(0, maxSock) : [];
    const m = sid ? computeSkillMetrics(sid) : null;
    const pips = sid ? Array.from({length: 5}, (_, pi) => {
      if (pi >= maxSock) return `<span class="w-2 h-2 rounded-full border border-slate-700 bg-black/60 inline-block"></span>`;
      const gid = supps[pi];
      const gCol = gid && SUPPORT_GEMS[gid] ? SUPPORT_GEMS[gid].color : '#334155';
      return `<span class="w-2 h-2 rounded-full inline-block border" style="background:${gid?gCol:'#0f172a'};border-color:${gid?gCol:'#475569'}"></span>`;
    }).join('') : '';
    return `<button data-action="select-inspect-skill" data-arg="${idx}" ${sid ? `data-tip="skill" data-sid="${sid}"` : ''} class="text-left rounded-xl p-2.5 border transition flex flex-col justify-between min-h-[96px] ${isSel ? 'bg-cyan-950/55 border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.28)]' : 'bg-black/55 border-slate-700/80 hover:border-amber-400/60'}">
      <div class="flex items-center justify-between text-[10px] font-mono">
        <span class="px-1.5 py-0.5 rounded bg-black/80 text-amber-300 font-bold">${keys[idx]}</span>
        ${m ? `<span class="text-cyan-300 font-bold">Lv.${m.skLvl}</span>` : '<span class="text-slate-500">Empty</span>'}
      </div>
      <div class="my-1 flex items-center gap-1.5">
        <span class="text-lg">${sk ? sk.icon : '＋'}</span>
        <span class="text-xs font-bold truncate ${sk?'text-amber-100':'text-slate-500'}">${sk ? sk.name : 'Assign Skill'}</span>
      </div>
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-1">${pips}</div>
        ${m ? `<span class="text-[9.5px] font-mono text-emerald-300">${Math.round(m.totalDps)} DPS</span>` : ''}
      </div>
    </button>`;
  }).join('');

  const dashSelected = inspectSlot === 'dash';
  const dashCardHtml = `<button data-action="select-inspect-skill" data-arg="dash" data-tip="dash" data-did="${dash.id}" class="text-left rounded-xl p-2.5 border transition flex flex-col justify-between min-h-[96px] ${dashSelected ? 'bg-cyan-950/55 border-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.28)]' : 'bg-black/55 border-slate-700/80 hover:border-cyan-400/60'}">
    <div class="flex items-center justify-between text-[10px] font-mono">
      <span class="px-1.5 py-0.5 rounded bg-black/80 text-cyan-300 font-bold">SPACE</span>
      <span class="text-amber-300 font-bold">Lv.${dashLvl}</span>
    </div>
    <div class="my-1 flex items-center gap-1.5">
      <span class="text-lg">${dash.icon}</span>
      <span class="text-xs font-bold truncate text-cyan-100">${dash.name}</span>
    </div>
    <div class="text-[9.5px] font-mono text-cyan-300/80">Movement Skill</div>
  </button>`;

  const hotbarGridEl = document.getElementById('hotbarConfigGrid');
  if (hotbarGridEl) hotbarGridEl.innerHTML = slotCardsHtml + dashCardHtml;

  // 2) Focused Skill Inspector Panel vs Space Dash Panel
  const inspEl = document.getElementById('skillInspectorPanel');
  const dashWrapEl = document.getElementById('dashSelectorWrap');
  if (inspectSlot === 'dash') {
    if (inspEl) inspEl.classList.add('hidden');
    if (dashWrapEl) dashWrapEl.classList.remove('hidden');
  } else {
    if (dashWrapEl) dashWrapEl.classList.add('hidden');
    if (inspEl) {
      inspEl.classList.remove('hidden');
      const sid = state.hotbar[inspectSlot];
      const sk = sid ? SKILLS[sid] : null;
      const m = sid ? computeSkillMetrics(sid) : null;
      const maxSock = sid ? getSkillSockets(sid) : 0;
      const supps = sid ? (state.skillSupports[sid] || []).slice(0, maxSock) : [];
      const hasCoC = sid && supps.includes('coc');
      const cocSpell = (state.cocTriggers && state.cocTriggers[sid]) || 'ice_nova';
      const nextOrb = maxSock < 3 ? 'jeweller_lesser' : maxSock === 3 ? 'jeweller_greater' : 'jeweller_perfect';
      const nextOrbInfo = CURRENCIES[nextOrb];
      const canAddSock = sid && maxSock < 5 && (c[nextOrb] || 0) > 0;
      const isAuto = sid && !!runtime.autoCast[sid];

      inspEl.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
        <div class="md:col-span-5 space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5">
              <div class="w-12 h-12 rounded-xl bg-black/80 border border-amber-400/60 flex items-center justify-center text-2xl">${sk ? sk.icon : '＋'}</div>
              <div>
                <div class="text-[10px] font-mono text-amber-300 uppercase">Hotbar Slot: ${keys[inspectSlot]}</div>
                <div class="font-arpg font-bold text-base text-amber-100">${sk ? sk.name : 'Empty Slot'}</div>
              </div>
            </div>
            ${sid ? `<span class="px-2 py-0.5 rounded bg-cyan-950/70 border border-cyan-400/50 text-xs font-mono text-cyan-200 font-bold">Lv.${m.skLvl}</span>` : ''}
          </div>
          <div>
            <label class="text-[10px] uppercase tracking-wider text-slate-400 block mb-1">Equip / Swap Skill in ${keys[inspectSlot]}:</label>
            <select data-change="bind-hotbar" data-slot="${inspectSlot}" class="w-full bg-black border border-amber-500/40 rounded-lg px-2.5 py-1.5 text-xs text-amber-100">
              <option value="">-- Empty Slot --</option>
              ${unlockedList.map(u => `<option value="${u}" ${sid===u?'selected':''}>${SKILLS[u].icon} ${SKILLS[u].name} (Lv.${state.unlockedSkills[u]||1})</option>`).join('')}
            </select>
          </div>
          ${sid ? `
            <div class="text-xs text-slate-300 leading-snug">${sk.desc}</div>
            <div class="grid grid-cols-3 gap-1.5 text-center text-[10.5px] font-mono bg-black/55 rounded-lg p-2 border border-slate-700/70">
              <div><div class="text-slate-400 text-[9px]">EST. DPS</div><b class="text-emerald-300">${Math.round(m.totalDps)}</b></div>
              <div><div class="text-slate-400 text-[9px]">CRIT</div><b class="text-amber-300">${m.critChance}%</b></div>
              <div><div class="text-slate-400 text-[9px]">MANA / CD</div><b class="text-cyan-300">${m.manaCost} / ${m.effectiveCd.toFixed(2)}s</b></div>
            </div>
            <div class="flex gap-2">
              <button data-action="unlock-level-skill" data-id="${sid}" ${(c.uncut_gem||0)<getSkillGemCost(state.unlockedSkills[sid]||1)?'disabled':''} class="flex-1 arpg-btn rounded-lg py-1.5 text-xs font-bold text-cyan-200">⬆ Level Up (${getSkillGemCost(state.unlockedSkills[sid]||1)} 💠 Gem${getSkillGemCost(state.unlockedSkills[sid]||1)>1?'s':''})</button>
              <button data-action="toggle-autocast" data-id="${sid}" class="arpg-btn rounded-lg px-3 py-1.5 text-xs font-bold ${isAuto?'text-emerald-300 border-emerald-400':'text-slate-300'}">${isAuto?'AUTO: ON':'AUTO: OFF'}</button>
            </div>` : '<div class="text-xs text-slate-400 italic py-2">Choose any unlocked skill from the dropdown above, or unlock new ones in the Skill Library tab.</div>'}
        </div>

        <div class="md:col-span-7 space-y-2.5">
          <div class="flex items-center justify-between flex-wrap gap-2">
            <span class="text-xs font-bold uppercase tracking-wider text-cyan-200">Support Link Chain (${sid ? `${maxSock}/5 Sockets` : '0/5'})</span>
            ${sid && maxSock < 5 ? `
              <button data-action="add-skill-socket" data-id="${sid}" ${canAddSock?'':'disabled'} class="arpg-btn rounded-lg px-3 py-1 text-[11px] font-bold text-amber-200" title="Expand support sockets with Jeweller's Orb">
                + Add Socket (${maxSock}→${maxSock+1}) • 1 ${nextOrbInfo.icon}
              </button>` : (sid ? `<span class="px-2 py-0.5 rounded bg-emerald-950/60 border border-emerald-400/50 text-[10px] font-bold text-emerald-300">✦ 6-Link Maxed</span>` : '')}
          </div>
          ${sid ? `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${Array.from({length: 5}, (_, si) => {
              if (si >= maxSock) {
                return `<div class="rounded-lg border border-dashed border-slate-800 bg-black/35 p-2 flex items-center justify-between text-[11px] text-slate-500">
                  <span>🔒 Locked Socket #${si+1}</span>
                  <span class="text-[9.5px]">${si < 3 ? '⚪ Lesser' : si === 3 ? '🔵 Greater' : '💎 Perfect'}</span>
                </div>`;
              }
              const gid = supps[si] || '';
              const gem = gid ? SUPPORT_GEMS[gid] : null;
              const spareCoC = Math.max(0, ownedCoC - getUsedCoCCount(sid, si));
              return `<div ${gem ? `data-tip="support" data-gid="${gid}" data-sid="${sid}"` : ''} class="rounded-lg border p-2 flex flex-col gap-1 bg-[#101626]" style="border-color:${gem ? gem.color + '88' : 'rgba(56,189,248,0.28)'}">
                <div class="flex items-center justify-between text-[10px]">
                  <span class="font-bold" style="color:${gem ? gem.color : '#94a3b8'}">${gem ? `● ${gem.short} — ${gem.name}` : `○ Support Socket #${si+1}`}</span>
                </div>
                <select data-change="set-support" data-sid="${sid}" data-idx="${si}" class="w-full bg-black border border-slate-700 rounded px-1.5 py-1 text-[11px] text-cyan-100">
                  <option value="">-- Empty Socket --</option>
                  ${Object.values(SUPPORT_GEMS).map(g => {
                    if (g.id === 'coc') {
                      const isHere = supps[si] === 'coc';
                      const avail = isHere || spareCoC > 0;
                      return `<option value="coc" ${isHere?'selected':''} ${avail?'':'disabled'}>${avail ? `⚡ CoC: ${g.name} (${spareCoC} free)` : '🔒 CoC (T0 Drop Needed)'}</option>`;
                    }
                    return `<option value="${g.id}" ${supps[si]===g.id?'selected':''}>${g.short}: ${g.name}</option>`;
                  }).join('')}
                </select>
              </div>`;
            }).join('')}
          </div>` : ''}
          ${hasCoC ? `
            <div class="p-2.5 rounded-xl bg-rose-950/45 border border-rose-500/60 flex items-center justify-between flex-wrap gap-2">
              <div class="text-xs font-bold text-rose-200">⚡ Cast on Crit Trigger Spell:</div>
              <select data-change="set-coc-spell" data-sid="${sid}" class="bg-black border border-rose-400/60 rounded-lg px-2.5 py-1 text-xs text-amber-200">
                ${COC_SPELLS.map(sp => `<option value="${sp.id}" ${cocSpell===sp.id?'selected':''}>${sp.icon} ${sp.name}</option>`).join('')}
              </select>
            </div>` : ''}
        </div>
      </div>`;
    }
  }

  // Space Dash 5-Card Selector (shown when inspecting SPACE slot)
  const dashSelEl = document.getElementById('dashSelector');
  if (dashSelEl) {
    dashSelEl.innerHTML = Object.values(DASH_SKILLS).map(d => {
      const dLvl = (state.dashLevels && state.dashLevels[d.id]) || 1;
      const sel = state.dashSkill === d.id;
      return `<div data-tip="dash" data-did="${d.id}" class="rounded-xl border p-2.5 flex flex-col justify-between gap-2 ${sel ? 'border-cyan-400 bg-cyan-950/40' : 'border-slate-700 bg-black/55'}">
        <div>
          <div class="flex items-center justify-between text-xs font-bold">
            <span class="text-cyan-200">${d.icon} ${d.name}</span>
            <span class="text-amber-300 font-mono">Lv.${dLvl}</span>
          </div>
          <p class="text-[10px] text-slate-400 mt-1">${d.desc}</p>
        </div>
        <div class="flex gap-1">
          <button data-action="equip-dash-skill" data-id="${d.id}" class="flex-1 arpg-btn rounded py-1 text-[10.5px] font-bold ${sel?'text-emerald-300 border-emerald-400':'text-slate-200'}">${sel?'✓ Equipped':'Equip'}</button>
          <button data-action="level-dash-skill" data-id="${d.id}" ${(c.uncut_gem||0)<getSkillGemCost(dLvl)?'disabled':''} class="arpg-btn rounded px-2 py-1 text-[10.5px] font-bold text-cyan-300">⬆ ${getSkillGemCost(dLvl)}💠</button>
        </div>
      </div>`;
    }).join('');
  }

  // 3) Passive Buffs / Auras Tab
  const st = getPlayerStats();
  const resEl = document.getElementById('auraReserveSummary');
  if (resEl) resEl.textContent = `Reserved: ${st.reservedMpPct}% / 90% Max Mana (${st.effectiveMaxMp} Free Mana${st.resEff?` • +${st.resEff}% Eff`:''})`;
  const resBar = document.getElementById('auraReserveBar');
  if (resBar) resBar.style.width = `${Math.min(100, (st.reservedMpPct / 90) * 100)}%`;
  const auraEl = document.getElementById('auraGrid');
  if (auraEl) {
    auraEl.innerHTML = Object.values(AURAS).map(au => {
      const lvl = (state.unlockedAuras && state.unlockedAuras[au.id]) || 0;
      const active = (state.activeAuras || []).includes(au.id);
      const effRes = getEffectiveAuraRes(au, st.resEff);
      const canToggle = lvl > 0 && (active || st.reservedMpPct + effRes <= 90);
      return `<div class="bg-black/60 border rounded-xl p-2.5 flex flex-col justify-between ${active ? 'border-purple-400 shadow-lg bg-purple-950/20' : lvl ? 'border-slate-700' : 'border-slate-800/80'}">
        <div>
          <div class="flex justify-between items-center text-xs font-bold">
            <span style="color:${au.color}">${au.icon} ${au.name}</span>
            <span class="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-950/70 text-purple-200">${effRes}% MP</span>
          </div>
          <div class="text-[10.5px] text-slate-300 my-1.5">${au.desc}${lvl ? ` <b class="text-cyan-300">(Lv.${lvl} • ${lvl>1?`+${(lvl-1)*10}% eff`:'Base'})</b>` : ''}</div>
        </div>
        <div class="flex gap-1.5 mt-1">
          ${lvl > 0 ? `<button data-action="toggle-aura" data-id="${au.id}" ${canToggle?'':'disabled'} class="flex-1 arpg-btn rounded-lg py-1 text-[11px] font-bold ${active?'text-emerald-300 border-emerald-400':'text-slate-300'}">${active?'✓ ACTIVE':'OFF'}</button>` : ''}
          <button data-action="unlock-level-aura" data-id="${au.id}" ${(c.uncut_gem||0)<getSkillGemCost(lvl)?'disabled':''} class="flex-1 arpg-btn rounded-lg py-1 text-[11px] font-semibold text-cyan-300">${lvl?`⬆ Level (${getSkillGemCost(lvl)}💠)`:`✦ Unlock (${getSkillGemCost(0)}💠)`}</button>
        </div>
      </div>`;
    }).join('');
  }

  // 4) Filterable 17-Skill Library Tab
  const filter = runtime.skillLibFilter || 'all';
  ['all', 'class', 'unlocked'].forEach(k => {
    const fBtn = document.getElementById('skillLibFilter-' + k);
    if (fBtn) fBtn.classList.toggle('tl-tab-active', filter === k);
  });
  const libSkills = Object.values(SKILLS).filter(sk => {
    if (filter === 'class') return sk.cls === state.classId;
    if (filter === 'unlocked') return !!state.unlockedSkills[sk.id];
    return true;
  });
  const targetSlotName = typeof inspectSlot === 'number' ? keys[inspectSlot] : 'RMB';
  document.getElementById('skillLibraryGrid').innerHTML = libSkills.map(sk => {
    const lvl = state.unlockedSkills[sk.id] || 0;
    const rec = sk.cls === state.classId;
    const equippedIdx = state.hotbar.indexOf(sk.id);
    return `<div data-tip="skill" data-sid="${sk.id}" class="bg-black/55 border rounded-xl p-2.5 flex flex-col justify-between ${lvl?'border-cyan-500/50':'border-slate-800'} hover:border-amber-400/70 transition">
      <div>
        <div class="flex justify-between items-center gap-1">
          <span class="font-bold text-xs text-amber-200">${sk.icon} ${sk.name} ${rec?'<span class="text-amber-400">★</span>':''}</span>
          ${lvl ? `<span class="text-[10px] text-cyan-300 font-mono font-bold">Lv.${lvl}</span>` : '<span class="text-[9.5px] text-slate-500">Locked</span>'}
        </div>
        <p class="text-[10.5px] text-slate-400 my-1.5 leading-snug">${sk.desc}</p>
      </div>
      <div class="flex gap-1.5 mt-1">
        <button data-action="unlock-level-skill" data-id="${sk.id}" ${(c.uncut_gem||0)<getSkillGemCost(lvl)?'disabled':''} class="flex-1 arpg-btn rounded-lg py-1 text-[11px] font-semibold ${lvl?'text-emerald-300':'text-cyan-300'}">
          ${lvl ? `⬆ Level (${getSkillGemCost(lvl)}💠)` : `✦ Unlock (${getSkillGemCost(0)}💠)`}
        </button>
        ${lvl ? `<button data-action="equip-skill-slot" data-id="${sk.id}" class="arpg-btn rounded-lg px-2.5 py-1 text-[10.5px] font-bold text-amber-200">${equippedIdx >= 0 ? keys[equippedIdx] : `→ ${targetSlotName}`}</button>` : ''}
      </div>
    </div>`;
  }).join('');

  const refEl = document.getElementById('supportRefStrip');
  if (refEl) {
    refEl.innerHTML = Object.values(SUPPORT_GEMS).map(g => `
      <span data-tip="support" data-gid="${g.id}" class="px-2 py-0.5 rounded bg-black/75 border text-[10px] font-semibold cursor-help hover:brightness-125" style="color:${g.color};border-color:${g.color}66">
        ${g.short}: ${g.name}
      </span>`).join('');
  }
}

export function getSkillGemCost(curLvl = 0) {
  const lvl = Math.max(0, Math.floor(curLvl || 0));
  if (lvl < 20) return 1;
  if (lvl < 50) return 10;
  return 100;
}

export function unlockOrLevelSkill(sid) {
  const curLvl = state.unlockedSkills[sid] || 0;
  const cost = getSkillGemCost(curLvl);
  if ((state.currencies.uncut_gem || 0) < cost) return false;
  state.currencies.uncut_gem -= cost;
  if (!state.unlockedSkills[sid]) {
    state.unlockedSkills[sid] = 1;
    state.skillSupports[sid] = [];
    state.skillSockets[sid] = 1;
    const emptyIdx = state.hotbar.indexOf(null);
    if (emptyIdx !== -1) state.hotbar[emptyIdx] = sid;
  } else state.unlockedSkills[sid]++;
  audio.playDrop(3);
  updateHUD(); renderSkillsModal(); saveGame();
  return true;
}

export function addSkillSocket(sid) {
  const cur = getSkillSockets(sid);
  if (cur >= 5) return;
  const orb = cur < 3 ? 'jeweller_lesser' : cur === 3 ? 'jeweller_greater' : 'jeweller_perfect';
  if ((state.currencies[orb] || 0) <= 0) return;
  state.currencies[orb]--;
  state.skillSockets[sid] = cur + 1;
  audio.playDrop(CURRENCIES[orb].tier);
  updateHUD(); renderSkillsModal(); saveGame();
}

export function unlockOrLevelAura(aid) {
  const curLvl = (state.unlockedAuras && state.unlockedAuras[aid]) || 0;
  const cost = getSkillGemCost(curLvl);
  if ((state.currencies.uncut_gem || 0) < cost) return false;
  state.currencies.uncut_gem -= cost;
  if (!state.unlockedAuras) state.unlockedAuras = {};
  if (!state.activeAuras) state.activeAuras = [];
  if (!state.unlockedAuras[aid]) {
    state.unlockedAuras[aid] = 1;
    const st = getPlayerStats();
    if (st.reservedMpPct + getEffectiveAuraRes(AURAS[aid], st.resEff) <= 90) state.activeAuras.push(aid);
  } else {
    state.unlockedAuras[aid]++;
  }
  audio.playAuraToggle(true);
  updateHUD(); renderSkillsModal(); saveGame();
  return true;
}

export function toggleAura(aid) {
  if (!state.unlockedAuras?.[aid]) return;
  if (!state.activeAuras) state.activeAuras = [];
  const idx = state.activeAuras.indexOf(aid);
  if (idx >= 0) {
    state.activeAuras.splice(idx, 1);
    audio.playAuraToggle(false);
  } else {
    const st = getPlayerStats();
    if (st.reservedMpPct + getEffectiveAuraRes(AURAS[aid], st.resEff) > 90) return;
    state.activeAuras.push(aid);
    audio.playAuraToggle(true);
  }
  const newSt = getPlayerStats();
  runtime.player.mp = Math.min(runtime.player.mp, newSt.effectiveMaxMp);
  updateHUD(); renderSkillsModal(); saveGame();
}

export function levelDashSkill(dashId) {
  if (!state.dashLevels) state.dashLevels = {};
  const curLvl = state.dashLevels[dashId] || 1;
  const cost = getSkillGemCost(curLvl);
  if ((state.currencies.uncut_gem || 0) < cost) return false;
  state.currencies.uncut_gem -= cost;
  state.dashLevels[dashId] = curLvl + 1;
  audio.playDrop(3);
  updateHUD(); renderSkillsModal(); saveGame();
  return true;
}

export function bindHotbar(idx, sid) { state.hotbar[idx] = sid || null; updateHUD(); renderSkillsModal(); saveGame(); }

export function setSupport(sid, slotIdx, val) {
  if (!state.skillSupports[sid]) state.skillSupports[sid] = [];
  if (val === 'coc' && getUsedCoCCount(sid, slotIdx) >= (state.currencies.coc_gem || 0)) {
    renderSkillsModal(); return;
  }
  if (val && state.skillSupports[sid].some((g, i) => g === val && i !== slotIdx)) {
    renderSkillsModal(); return;
  }
  if (val) state.skillSupports[sid][slotIdx] = val;
  else state.skillSupports[sid][slotIdx] = '';
  if (val === 'coc' && !state.cocTriggers[sid]) state.cocTriggers[sid] = 'ice_nova';
  updateHUD(); renderSkillsModal(); saveGame();
}

export function setCoCSpell(sid, spellId) {
  if (!state.cocTriggers) state.cocTriggers = {};
  state.cocTriggers[sid] = spellId;
  saveGame();
}
