import { CLASSES } from '../data/classes';

import { MAX_PLAYER_LEVEL } from '../data/constants';

import { CURRENCIES } from '../data/currencies';

import { SHRINES, STRONGBOX_RARITY_META, STRONGBOX_TYPES } from '../data/mapEvents';

import { RARE_MODS } from '../data/rareMods';

import { AURAS, HOTBAR_KEYS, SKILLS } from '../data/skills';

import { UNIQUE_TIERS } from '../data/uniques';

import { LOOT_FILTERS, passesLootFilter } from '../engine/loot';

import { spawnFloater } from '../engine/update';

import { audio } from '../render/audio';

import { canvas, worldToScreen } from '../render/canvas';

import { LOOT_TIERS } from '../state/items';

import { getPlayerStats } from '../state/stats';

import { createDefaultDummyDps, runtime, state } from '../state/store';

import { openModal } from './modals/modalManager';



export function resetDummyDps() {
  runtime.dummyDps = createDefaultDummyDps();
  const el = document.getElementById('dummyDpsPopup');
  if (el) el.classList.add('hidden');
}

export function recomputeDummyDps() {
  const d = runtime.dummyDps;
  if (!d) return;
  if (!Array.isArray(d.hits)) d.hits = [];
  while (d.hits.length && (d.elapsed - d.hits[0].t) > 5.0 + 1e-6) {
    d.hits.shift();
  }
  let sum1s = 0, sum5s = 0;
  for (let i = 0; i < d.hits.length; i++) {
    const h = d.hits[i];
    const age = d.elapsed - h.t;
    sum5s += h.dmg;
    if (age <= 1.0 + 1e-6) sum1s += h.dmg;
  }
  const span5s = Math.min(5.0, Math.max(1.0, d.activeTime || 0));
  d.display = Math.round(sum1s);
  d.display5s = Math.round(sum5s / span5s);
}

export function updateDummyDpsPopup() {
  const el = document.getElementById('dummyDpsPopup');
  if (!el) return;
  const d = runtime.dummyDps;
  const dummy = runtime.mode === 'hideout' ? runtime.props.find(pr => pr.type === 'dummy') : null;
  if (!dummy || !d || !d.visible || runtime.modalOpen) {
    el.classList.add('hidden');
    return;
  }
  const sp = worldToScreen(dummy.x, dummy.y, 76);
  const cw = canvas.width || 1280, ch = canvas.height || 720;
  const px = Math.max(95, Math.min(cw - 95, sp.x));
  const py = Math.max(76, Math.min(ch - 24, sp.y));
  el.style.left = Math.round(px) + 'px';
  el.style.top = Math.round(py) + 'px';
  el.style.opacity = d.idleTimer > 2.5 ? String(Math.max(0, (3.0 - d.idleTimer) / 0.5).toFixed(2)) : '1';
  const dps1Txt = (d.display || 0).toLocaleString('en-US');
  const dps5Txt = (d.display5s || 0).toLocaleString('en-US');
  const cocBadge = d.cocCount > 0 ? `<span class="text-[9.5px] font-mono text-pink-300">• ${d.cocCount} CoC</span>` : '';
  el.innerHTML = `<div class="arpg-panel rounded-lg px-3 py-1.5 border border-amber-400/75 shadow-2xl min-w-[164px] bg-[#0b0e17]/95">
    <div class="flex items-center justify-between gap-2 text-[9.5px] font-bold uppercase tracking-wider text-amber-300 border-b border-amber-500/25 pb-0.5 mb-1">
      <span>🎯 Dummy DPS</span>${cocBadge}
    </div>
    <div class="grid grid-cols-2 gap-2.5 text-center">
      <div>
        <div class="text-[9px] uppercase text-slate-400 leading-none">1s DPS</div>
        <div class="text-xs font-mono font-bold text-amber-300 mt-0.5">${dps1Txt}</div>
      </div>
      <div>
        <div class="text-[9px] uppercase text-slate-400 leading-none">5s DPS</div>
        <div class="text-xs font-mono font-bold text-cyan-300 mt-0.5">${dps5Txt}</div>
      </div>
    </div>
  </div>`;
  el.classList.remove('hidden');
}

export function recordDropFeed(entry) {
  if (!entry || !Array.isArray(runtime.dropFeed)) return;
  if (!passesLootFilter(entry)) return;
  let key, label, icon = '', color = '#cbd5e1', tier = 0, addAmt = 1;
  if (entry.kind === 'currency') {
    const cur = CURRENCIES[entry.curId];
    if (!cur) return;
    key = `cur:${entry.curId}`;
    icon = cur.icon || '';
    label = cur.name;
    color = cur.beam || cur.color || '#fbbf24';
    tier = cur.tier || 0;
    addAmt = Math.max(1, Math.round(entry.amt || 1));
  } else if (entry.kind === 'item' && entry.item) {
    const it = entry.item;
    if (it.rarity === 'unique') {
      const ut = UNIQUE_TIERS[it.utier ?? 2];
      key = `uniq:${it.name}`;
      icon = ut && ut.id === 0 ? '👑' : '✨';
      label = (ut && ut.id <= 1 ? `[T${ut.id}] ` : '') + it.name;
      color = ut ? ut.beam : '#fb923c';
      tier = ut && ut.id <= 1 ? 5 : 4;
    } else {
      const slotName = (it.slot || 'item').replace(/[0-9]+$/, '');
      const slotCap = slotName.charAt(0).toUpperCase() + slotName.slice(1);
      const rarCap = (it.rarity || 'normal').charAt(0).toUpperCase() + (it.rarity || 'normal').slice(1);
      const lt = it.lootTier || 1;
      const ltTag = lt >= 4 ? ` [T${lt}]` : '';
      key = `gear:${it.rarity || 'normal'}:${slotName}`;
      icon = it.rarity === 'rare' ? (lt >= 4 ? '🌟' : '◆') : it.rarity === 'magic' ? '◇' : '•';
      label = `${rarCap} ${slotCap}${ltTag}`;
      color = lt >= 4 ? LOOT_TIERS[lt].color : it.rarity === 'rare' ? '#facc15' : it.rarity === 'magic' ? '#60a5fa' : '#9ca3af';
      tier = lt >= 4 ? 3 : it.rarity === 'rare' ? 2 : it.rarity === 'magic' ? 1 : 0;
    }
  } else {
    return;
  }

  const baseTtl = tier >= 4 ? 10.0 : 6.5;
  const idx = runtime.dropFeed.findIndex(r => r.key === key);
  if (idx >= 0) {
    const row = runtime.dropFeed[idx];
    row.count += addAmt;
    row.streak += 1;
    row.ttl = baseTtl;
    row.maxTtl = baseTtl;
    // Move streaked drop to bottom (latest)
    runtime.dropFeed.splice(idx, 1);
    runtime.dropFeed.push(row);
  } else {
    runtime.dropFeed.push({
      key, kind: entry.kind, curId: entry.curId || null,
      icon, label, color, tier, count: addAmt, streak: 1,
      ttl: baseTtl, maxTtl: baseTtl
    });
    while (runtime.dropFeed.length > 6) {
      let evictIdx = runtime.dropFeed.findIndex(r => r.tier < 4);
      if (evictIdx < 0) evictIdx = 0;
      runtime.dropFeed.splice(evictIdx, 1);
    }
  }
  runtime._dropFeedDirty = true;
}

export function renderDropFeed() {
  const el = document.getElementById('dropFeed');
  if (!el) return;
  if (!runtime.dropFeed || !runtime.dropFeed.length) {
    if (el.innerHTML !== '') el.innerHTML = '';
    runtime._dropFeedDirty = false;
    return;
  }
  el.innerHTML = runtime.dropFeed.map(r => {
    const fade = r.ttl < 1.2 ? Math.max(0.12, r.ttl / 1.2) : 1;
    const isGold = r.curId === 'gold';
    const countTxt = isGold ? `+${r.count}` : (r.count > 1 ? `×${r.count}` : '');
    const streakGlow = r.streak >= 2 ? 'text-amber-200 font-extrabold' : 'text-slate-200 font-bold';
    return `<div class="drop-feed-row rounded px-2 py-0.5 text-[10.5px] flex items-center gap-1.5 shadow-md max-w-full" style="border-left-color:${r.color}; opacity:${fade.toFixed(2)}">
      <span class="shrink-0">${r.icon}</span>
      <span class="truncate font-medium" style="color:${r.color}">${r.label}</span>
      ${countTxt ? `<span class="shrink-0 font-mono text-[10px] ${streakGlow}">${countTxt}</span>` : ''}
    </div>`;
  }).join('');
  runtime._dropFeedDirty = false;
}

export function updateDropFeed(dt) {
  if (!Array.isArray(runtime.dropFeed) || !runtime.dropFeed.length) {
    if (runtime._dropFeedDirty) renderDropFeed();
    return;
  }
  let changed = !!runtime._dropFeedDirty;
  for (let i = runtime.dropFeed.length - 1; i >= 0; i--) {
    const r = runtime.dropFeed[i];
    const wasFading = r.ttl < 1.2;
    r.ttl -= dt;
    if (r.ttl <= 0) {
      runtime.dropFeed.splice(i, 1);
      changed = true;
    } else if (wasFading || r.ttl < 1.2) {
      changed = true;
    }
  }
  if (changed) renderDropFeed();
}

export function triggerDivineAlert(text = '✦ DIVINE ORB DROPPED! ✦', cls = 'text-amber-100') {
  const fl = document.getElementById('divineFlash');
  fl.classList.add('active'); setTimeout(()=>fl.classList.remove('active'), 650);
  showLootBanner(text, cls);
}

export function showLootBanner(text, colorCls) {
  const wrap = document.getElementById('lootBanner');
  document.getElementById('lootBannerInner').innerHTML = `<div class="font-arpg font-bold text-base tracking-wider ${colorCls}">${text}</div>`;
  wrap.classList.remove('hidden'); clearTimeout(wrap._t);
  wrap._t = setTimeout(()=>wrap.classList.add('hidden'), 2800);
}

export function updateTargetBar() {
  const wrap = document.getElementById('targetBarWrap');
  const e = runtime.targetEnemy;
  if (!e || e.dead) { wrap.classList.add('hidden'); return; }
  wrap.classList.remove('hidden');
  const card = document.getElementById('targetBarCard');
  card.className = `arpg-panel rounded-lg px-4 py-2 border-2 ${e.isBoss?'border-orange-500':e.rarity==='rare'?'border-yellow-400':'border-blue-400'}`;
  document.getElementById('targetName').textContent = e.name;
  document.getElementById('targetMeta').textContent = `Lv.${runtime.monsterLevel} • ${Math.ceil(e.hp)}/${Math.ceil(e.maxHp)}`;
  document.getElementById('targetHpFill').style.width = `${Math.max(0, (e.hp/e.maxHp)*100)}%`;
  document.getElementById('targetEsFill').style.width = e.maxEs > 0 ? `${Math.max(0, (e.es/e.maxEs)*100)}%` : '0%';
  document.getElementById('targetMods').innerHTML = (e.mods||[]).map(m =>
    `<span class="px-1.5 py-0.5 rounded bg-black/75 border text-[10px] font-semibold" style="color:${m.color};border-color:${m.color}66">${m.name}</span>`
  ).join('');
}

export function toggleHudDrawer(which) {
  const cur = document.getElementById('currencyDrawer');
  const menu = document.getElementById('tlMenuDrawer');
  if (which === 'currency') {
    if (menu) menu.classList.add('hidden');
    if (cur) cur.classList.toggle('hidden');
  } else if (which === 'menu') {
    if (cur) cur.classList.add('hidden');
    if (menu) menu.classList.toggle('hidden');
  } else {
    if (cur) cur.classList.add('hidden');
    if (menu) menu.classList.add('hidden');
  }
}

export function updateHUD() {
  const c = state.currencies;
  document.getElementById('hudGold').textContent = String(c.gold || 0);
  document.getElementById('hudTransmute').textContent = String(c.transmute || 0);
  document.getElementById('hudAlchemy').textContent = String(c.alchemy || 0);
  const hudScouring = document.getElementById('hudScouring');
  if (hudScouring) hudScouring.textContent = String(c.scouring || 0);
  document.getElementById('hudChaos').textContent = String(c.chaos || 0);
  document.getElementById('hudExalted').textContent = String(c.exalted || 0);
  document.getElementById('hudDivine').textContent = String(c.divine || 0);
  const hudVaal = document.getElementById('hudVaal');
  if (hudVaal) hudVaal.textContent = String(c.vaal || 0);
  const hudFracturing = document.getElementById('hudFracturing');
  if (hudFracturing) hudFracturing.textContent = String(c.fracturing || 0);
  const hudRefMist = document.getElementById('hudReflectingMist');
  if (hudRefMist) hudRefMist.textContent = String(c.reflecting_mist || 0);
  const hudVolVaal = document.getElementById('hudVolatileVaal');
  if (hudVolVaal) hudVolVaal.textContent = String(c.volatile_vaal || 0);
  const hudHinekora = document.getElementById('hudHinekora');
  if (hudHinekora) hudHinekora.textContent = String(c.hinekora || 0);
  const hudMirror = document.getElementById('hudMirror');
  if (hudMirror) hudMirror.textContent = String(c.mirror || 0);
  document.getElementById('hudGem').textContent = String(c.uncut_gem || 0);
  document.getElementById('hudJewelL').textContent = String(c.jeweller_lesser || 0);
  document.getElementById('hudJewelG').textContent = String(c.jeweller_greater || 0);
  document.getElementById('hudJewelP').textContent = String(c.jeweller_perfect || 0);
  document.getElementById('hudBreach').textContent = String(c.breach_splinter || 0);
  document.getElementById('hudAbyss').textContent = String(c.abyss_eye || 0);
  const hudBones = document.getElementById('hudBones');
  if (hudBones) hudBones.textContent = String(c.abyss_bone || 0);
  const hudAncBones = document.getElementById('hudAncientBones');
  if (hudAncBones) hudAncBones.textContent = String(c.ancient_bone || 0);
  const hudOmen = document.getElementById('hudAbyssOmen');
  if (hudOmen) hudOmen.textContent = String(c.abyss_omen || 0);
  const hudLegion = document.getElementById('hudLegion');
  if (hudLegion) hudLegion.textContent = String(c.legion_splinter || 0);
  const hudExpArt = document.getElementById('hudExpArtifact');
  if (hudExpArt) hudExpArt.textContent = String(c.expedition_artifact || 0);
  const hudExpCoin = document.getElementById('hudExpCoin');
  if (hudExpCoin) hudExpCoin.textContent = String(c.expedition_coin || 0);
  const hudTCoin = document.getElementById('hudTowerCoin');
  if (hudTCoin) hudTCoin.textContent = String(c.tower_coin || 0);
  const hudTTok = document.getElementById('hudTowerToken');
  if (hudTTok) hudTTok.textContent = String(c.tower_token || 0);
  const hudVKey = document.getElementById('hudVaultKey');
  if (hudVKey) hudVKey.textContent = String(c.vault_keycard || 0);
  const hudBMod = document.getElementById('hudBaseMod');
  if (hudBMod) hudBMod.textContent = String(c.base_mod || 0);
  const hudCoC = document.getElementById('hudCoC');
  if (hudCoC) hudCoC.textContent = String(c.coc_gem || 0);
  const xpPctTxt = state.level >= MAX_PLAYER_LEVEL ? 'MAX' : `${((state.xp / Math.max(1, state.nextXp)) * 100).toFixed(1)}% XP`;
  document.getElementById('charInfoText').textContent = `Lv.${state.level} ${CLASSES[state.classId].name} • ${xpPctTxt}`;
  const lf = LOOT_FILTERS[state.lootFilter] || LOOT_FILTERS.all;
  const lfBtn = document.getElementById('btnLootFilter');
  if (lfBtn) {
    lfBtn.textContent = `🔍 ${lf.label}`;
    lfBtn.title = `Loot Filter: ${lf.desc} (Click to cycle)`;
    lfBtn.className = `arpg-btn rounded py-1 font-semibold ${lf.cls}`;
  }
  document.getElementById('btnMagnet').textContent = state.magnet !== false ? '🧲 ON' : '🧲 OFF';

  const skBadge = document.getElementById('unspentSkillsBadge');
  if ((c.uncut_gem || 0) > 0) { skBadge.classList.remove('hidden'); skBadge.textContent = `${c.uncut_gem} 💠 [K]`; skBadge.onclick = ()=>openModal('skills'); }
  else skBadge.classList.add('hidden');
  const ptBadge = document.getElementById('unspentPtsBadge');
  if (state.unspentPts > 0) { ptBadge.classList.remove('hidden'); ptBadge.textContent = `${state.unspentPts} Pt [P]`; ptBadge.onclick = ()=>openModal('tree'); }
  else ptBadge.classList.add('hidden');

  const tribBtn = document.getElementById('ritualTributeBtn');
  if (tribBtn) {
    if (runtime.mode === 'map' && runtime.ritual && (runtime.ritual.completed > 0 || runtime.ritual.tribute > 0)) {
      tribBtn.classList.remove('hidden');
      document.getElementById('hudTribute').textContent = String(runtime.ritual.tribute);
    } else tribBtn.classList.add('hidden');
  }

  const barEl = document.getElementById('skillBar');
  if (barEl) {
    barEl.innerHTML = Array.from({ length: 6 }, (_, i) => {
      const sid = state.hotbar?.[i] || null;
      const keyLabel = HOTBAR_KEYS[i] || '';
      const isSpaceSlot = i === 5;
      if (!sid || !SKILLS[sid]) {
        return `<button data-action="open-skills-slot" data-idx="${i}" class="tl-skill-btn relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-xs text-slate-500 ${isSpaceSlot ? 'border-cyan-400/55' : ''}"><span>+</span><span class="absolute -bottom-1 left-1/2 -translate-x-1/2 text-[8.5px] bg-black/95 border ${isSpaceSlot ? 'border-cyan-500/50 text-cyan-300' : 'border-slate-700'} px-1 rounded font-mono">${keyLabel}</span></button>`;
      }
      const sk = SKILLS[sid], auto = runtime.autoCast[sid];
      const hasCoC = (state.skillSupports[sid] || []).includes('coc');
      const isMov = !!sk.tags?.includes('Movement');
      const borderCls = auto
        ? 'border-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.45)]'
        : (isSpaceSlot || isMov) ? 'border-cyan-400/75' : '';
      return `<button data-hotbar-slot="${i}" data-action="cast-skill" data-id="${sid}" data-context="toggle-autocast" data-tip="skill" data-sid="${sid}" class="tl-skill-btn relative w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-lg ${borderCls}">
        <span>${sk.icon}</span>
        <span class="skill-cd-overlay hidden" data-cd-overlay="${i}"></span>
        <span class="skill-cd-text hidden" data-cd-text="${i}"></span>
        <span class="absolute -bottom-1 left-1/2 -translate-x-1/2 z-10 text-[8.5px] bg-black/95 border ${isSpaceSlot || isMov ? 'border-cyan-500/50 text-cyan-300' : 'border-amber-500/40 text-amber-200'} px-1 rounded font-mono">${keyLabel}</span>
        ${hasCoC ? '<span class="absolute -top-1 -right-1 z-10 text-[8px] bg-rose-600 px-1 rounded text-white font-bold">CoC</span>' : ''}
        ${auto ? '<span class="absolute -top-1 -left-1 z-10 text-[7.5px] bg-emerald-600 px-1 rounded text-white font-bold">A</span>' : ''}
      </button>`;
    }).join('');
  }
}

function updateOverrealmHUD() {
  const run = runtime.overrealm;
  const panel = document.getElementById('overrealmHud');
  if (panel.hidden !== !run) panel.hidden = !run;
  if (!run) return;
  const set = (id: string, value: string) => {
    const el = document.getElementById(id);
    if (el.textContent !== value) el.textContent = value;
  };
  const filled = run.progress >= run.target;
  const door = run.advanceChance ? `${run.advanceChance}% to advance` : 'Face the Doorkeeper';
  set('overrealmFloor', `Floor ${run.floor}/4 · ${run.phase === 'hunt' ? run.disturbance || 'Containment' : 'Doorkeeper'}`);
  const petBonus = run.dropMult > 1 ? `${run.dropMult}× loot · ` : '';
  set('overrealmTime', petBonus + (run.phase === 'hunt' ? `${Math.ceil(run.seconds)}s · [T] Return` : '[T] Return'));
  document.getElementById('overrealmFill').style.width = `${100 * run.progress / run.target}%`;
  set('overrealmGoal', run.phase === 'cleared' ? '[F] Return to map with loot'
    : run.phase === 'keeper' ? 'Defeat the Doorkeeper · Dodge the seals'
    : filled ? `[F] Open now · ${door}`
    : `Kill to contain · ${run.progress}/${run.target} · ${door}`);
  set('overrealmShadows', run.shadows
    ? `Bottled Shadows ×${run.shadows}  ·  +${run.iiq}% IIQ  ·  +${run.iir}% IIR  ·  ${run.echo}% duplicate`
    : 'Hunt the blue ◆ Shadow Bearers for Bottled Shadows');
}

export function updateBarsHUD() {
  updateOverrealmHUD();
  const p = runtime.player, st = getPlayerStats();
  document.getElementById('hpOrbFill').style.height = `${Math.max(0, (p.hp/p.maxHp)*100)}%`;
  document.getElementById('hpText').textContent = String(Math.ceil(p.hp));
  const llEl = document.getElementById('lowLifeVignette');
  if (llEl) {
    const vitalPct = (st.keystones.has('ci') && p.maxEs > 0)
      ? (p.es / Math.max(1, p.maxEs))
      : (p.hp / Math.max(1, p.maxHp));
    if (vitalPct <= 0.35) {
      llEl.classList.add('active');
      llEl.classList.toggle('critical', vitalPct <= 0.18);
      llEl.style.opacity = String(Math.min(1, 0.32 + ((0.35 - vitalPct) / 0.35) * 0.68).toFixed(2));
    } else {
      llEl.classList.remove('active', 'critical');
      llEl.style.opacity = '0';
    }
  }
  const esEl = document.getElementById('esText');
  if (p.maxEs > 0) { esEl.classList.remove('hidden'); esEl.textContent = `${Math.ceil(p.es)} ES`; document.getElementById('esOrbRing').style.borderColor = 'rgba(34,211,238,0.75)'; }
  else { esEl.classList.add('hidden'); document.getElementById('esOrbRing').style.borderColor = 'rgba(34,211,238,0)'; }
  const mpResPct = st.reservedMpPct || 0;
  document.getElementById('mpOrbFill').style.height = `${Math.max(0, Math.min(100 - mpResPct, (p.mp/Math.max(1, p.maxMp))*100))}%`;
  const resOrb = document.getElementById('mpOrbReserved');
  if (resOrb) resOrb.style.height = `${mpResPct}%`;
  document.getElementById('mpText').textContent = `${Math.ceil(p.mp)}/${st.effectiveMaxMp}`;
  document.getElementById('xpBarFill').style.width = state.level >= MAX_PLAYER_LEVEL ? '100%' : `${Math.min(100, (state.xp / Math.max(1, state.nextXp)) * 100)}%`;
  const xpPctHud = state.level >= MAX_PLAYER_LEVEL ? 'MAX' : `${((state.xp / Math.max(1, state.nextXp)) * 100).toFixed(1)}% XP`;
  const charInfoEl = document.getElementById('charInfoText');
  if (charInfoEl) charInfoEl.textContent = `Lv.${state.level} ${CLASSES[state.classId].name} • ${xpPctHud}`;
  document.getElementById('flaskHpCharges').textContent = `${p.flasks.hp}/5`;
  document.getElementById('flaskMpCharges').textContent = `${p.flasks.mp}/5`;

  for (let i = 0; i < 6; i++) {
    const ov = document.querySelector(`[data-cd-overlay="${i}"]`) as HTMLElement | null;
    const txt = document.querySelector(`[data-cd-text="${i}"]`) as HTMLElement | null;
    if (!ov || !txt) continue;
    const sid = state.hotbar?.[i];
    const sk = sid ? SKILLS[sid] : null;
    if (!sk) {
      ov.classList.add('hidden');
      txt.classList.add('hidden');
      continue;
    }
    const isMov = !!sk.tags?.includes('Movement');
    const skillRem = runtime.skillCds?.[sid] || 0;
    const skillMax = runtime.skillCdMax?.[sid] || sk.cd || 1;
    const gcdRem = isMov ? (runtime.movementGlobalCooldown || 0) : 0;
    const gcdMax = isMov ? (runtime.movementGlobalCooldownMax || 1) : 1;
    const rem = Math.max(skillRem, gcdRem);
    if (rem > 0.02) {
      const usingGcd = isMov && gcdRem > 0 && gcdRem >= skillRem;
      const maxCd = Math.max(0.05, usingGcd ? gcdMax : skillMax);
      const deg = Math.min(360, Math.max(0, (rem / maxCd) * 360));
      ov.style.setProperty('--cd-deg', `${deg.toFixed(1)}deg`);
      ov.classList.toggle('skill-cd-gcd', usingGcd);
      ov.classList.remove('hidden');
      txt.textContent = rem >= 1 ? rem.toFixed(1) : rem.toFixed(1);
      txt.classList.remove('hidden');
    } else {
      ov.classList.add('hidden');
      ov.classList.remove('skill-cd-gcd');
      txt.classList.add('hidden');
    }
  }

  // Buffs (Auras, Headhunter, Shrine, Elemental Overload, Winter Orb, Pride)
  const buffs = [];
  (Array.from(st.activeAuras || []) as string[]).forEach(aid => {
    const au = AURAS[aid];
    if (!au) return;
    const isGranted = st.grantedAuraId === aid;
    const effLvl = st.effectiveAuraLevels?.[aid] || 1;
    const badgeCls = isGranted
      ? 'bg-amber-950/90 border-amber-400/80'
      : 'bg-purple-950/90 border-purple-400/60';
    const titleAttr = isGranted ? `title="Granted Lv.${effLvl} by Lone Walker's Boots (0% Mana Reservation)"` : '';
    buffs.push(`<span ${titleAttr} class="px-1.5 py-0.5 rounded border text-[10px] font-semibold ${badgeCls}" style="color:${au.color}">${isGranted ? '👢' : ''}${au.icon} ${au.name}${isGranted ? ` Lv.${effLvl}` : ''}</span>`);
  });
  if ((runtime.winterOrbStages || 0) > 0 && (runtime.winterOrbTimer || 0) > 0) {
    buffs.push(`<span class="px-2 py-0.5 rounded bg-sky-950/90 border border-sky-400 text-[10px] text-sky-200 font-bold">❄️ Winter Orb ${runtime.winterOrbStages}/10 (${Math.ceil(runtime.winterOrbTimer)}s)</span>`);
  }
  if ((runtime.prideActiveTimer || 0) > 0) {
    buffs.push(`<span class="px-2 py-0.5 rounded bg-red-950/90 border border-red-400 text-[10px] text-red-200 font-bold">👑 Pride ${Math.ceil(runtime.prideActiveTimer)}s</span>`);
  }
  if (Array.isArray(runtime.consecratedZones) && runtime.consecratedZones.some(cz => Math.hypot(p.x - cz.x, p.y - cz.y) <= cz.r)) {
    buffs.push(`<span class="px-2 py-0.5 rounded bg-yellow-950/90 border border-yellow-400 text-[10px] text-yellow-200 font-bold">✨ Consecrated (+4% Regen)</span>`);
  }
  if (p.hhBuffs.length) {
    const hhTip = p.hhBuffs.map(b => `${b.name} (${Math.ceil(b.timer)}s)`).join(' • ');
    buffs.push(`<span title="${hhTip}" class="px-2 py-0.5 rounded bg-orange-950/90 border border-orange-400 text-[10px] text-orange-200 font-bold">💀 HH ${p.hhBuffs.length}/${RARE_MODS.length}</span>`);
  }
  if (st.uniques.has('eternity') && p.eternityBuffs) {
    const eb = p.eternityBuffs;
    if (eb.reign > 0) buffs.push(`<span title="Eternal Reign: +${eb.reign*10}% More Dmg & +${eb.reign*5}% Size (${Math.ceil(eb.reignT||0)}s)" class="px-2 py-0.5 rounded bg-fuchsia-950/90 border border-fuchsia-400 text-[10px] text-fuchsia-200 font-bold">👑 Reign ${eb.reign}/10 ${Math.ceil(eb.reignT||0)}s</span>`);
    if (eb.morale > 0) buffs.push(`<span title="Eternal Morale: +${eb.morale*2}% Dmg, +${(eb.morale*0.5).toFixed(1)}% Speed, +${(eb.morale*0.2).toFixed(1)}% CDR (${Math.ceil(eb.moraleT||0)}s)" class="px-2 py-0.5 rounded bg-amber-950/90 border border-amber-400/75 text-[10px] text-amber-200 font-bold">∞ Morale ${eb.morale} ${Math.ceil(eb.moraleT||0)}s</span>`);
    if (eb.nightmare > 0) buffs.push(`<span title="Eternal Nightmare: +${(eb.nightmare*0.15).toFixed(1)}% Crit, +${eb.nightmare}% Crit Multi, +${(eb.nightmare*0.5).toFixed(1)}% DoT (${Math.ceil(eb.nightmareT||0)}s)" class="px-2 py-0.5 rounded bg-purple-950/90 border border-purple-400/75 text-[10px] text-purple-200 font-bold">🌙 Night ${eb.nightmare} ${Math.ceil(eb.nightmareT||0)}s</span>`);
    if (eb.shadow > 0) buffs.push(`<span title="Eternal Shadow: +${(eb.shadow*0.5).toFixed(1)}% AoE, +${Math.round(eb.shadow*0.6)} Move Speed (${Math.ceil(eb.shadowT||0)}s)" class="px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-400/75 text-[10px] text-cyan-200 font-bold">💨 Shadow ${eb.shadow} ${Math.ceil(eb.shadowT||0)}s</span>`);
    if (eb.guard > 0) buffs.push(`<span title="Eternal Guard: +${(eb.guard*0.4).toFixed(1)}% Armor/Eva/ES/Life/Mana (${Math.ceil(eb.guardT||0)}s)" class="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/75 text-[10px] text-emerald-200 font-bold">🛡️ Guard ${eb.guard} ${Math.ceil(eb.guardT||0)}s</span>`);
  }
  if (st.effEnd > 0) buffs.push(`<span class="px-2 py-0.5 rounded bg-red-950/90 border border-red-400/75 text-[10px] text-red-200 font-bold">🔴 End ${st.effEnd}/${st.maxEnd} ${st.uniques.has('ralakesh')?'MAX':Math.ceil(p.charges?.endT||0)+'s'}</span>`);
  if (st.effFrenzy > 0) buffs.push(`<span class="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/75 text-[10px] text-emerald-200 font-bold">🟢 Frenzy ${st.effFrenzy}/${st.maxFrenzy} ${st.uniques.has('ralakesh')?'MAX':Math.ceil(p.charges?.frenzyT||0)+'s'}</span>`);
  if (st.effPower > 0) buffs.push(`<span class="px-2 py-0.5 rounded bg-sky-950/90 border border-sky-400/75 text-[10px] text-sky-200 font-bold">🔵 Power ${st.effPower}/${st.maxPower} ${st.uniques.has('ralakesh')?'MAX':Math.ceil(p.charges?.powerT||0)+'s'}</span>`);
  if (p.buffShrine > 0) buffs.push(`<span class="px-2 py-0.5 rounded bg-cyan-950/90 border border-cyan-400 text-[10px] text-cyan-200 font-bold">⚡ Shrine ${Math.ceil(p.buffShrine)}s</span>`);
  Object.values(runtime.activeShrines || {}).forEach((sb: any) => {
    const sDef = SHRINES[sb.id];
    if (!sDef || sb.t <= 0) return;
    buffs.push(`<span title="${sDef.name}: ${sDef.playerDesc}" class="px-2 py-0.5 rounded bg-slate-950/90 border text-[10px] font-bold" style="border-color:${sDef.color};color:${sDef.color}">${sDef.icon} ${sDef.name.replace(' Shrine', '')} ${Math.ceil(sb.t)}s</span>`);
  });
  if ((p.freezeT || 0) > 0) {
    buffs.push(`<span class="px-2 py-0.5 rounded bg-sky-950/95 border border-sky-300 text-[10px] text-sky-200 font-bold">❄️ FROZEN ${p.freezeT.toFixed(1)}s</span>`);
  }
  if (p.eoTimer > 0) buffs.push(`<span class="px-2 py-0.5 rounded bg-amber-950/90 border border-amber-400 text-[10px] text-amber-200 font-bold">🔥 EO ${Math.ceil(p.eoTimer)}s</span>`);
  if ((p.momentumStacks || 0) > 0 && (p.momentumTimer || 0) > 0) {
    buffs.push(`<span title="Momentum: +${p.momentumStacks * 6}% Move Speed & +${p.momentumStacks * 5}% More Damage" class="px-2 py-0.5 rounded bg-teal-950/90 border border-teal-400 text-[10px] text-teal-200 font-bold">💨 Momentum ×${p.momentumStacks} (${p.momentumTimer.toFixed(1)}s)</span>`);
  }
  if ((p.phaseDashT || 0) > 0) {
    buffs.push(`<span title="Phase Dash: +25% Movement Speed" class="px-2 py-0.5 rounded bg-emerald-950/90 border border-emerald-400 text-[10px] text-emerald-200 font-bold">💨 Phasing ${p.phaseDashT.toFixed(1)}s</span>`);
  }
  document.getElementById('buffBar').innerHTML = buffs.join('');

  const sbPrompt = document.getElementById('strongboxPrompt');
  if (sbPrompt) {
    const nearBox = runtime.mode === 'map'
      ? (runtime.strongboxes || []).find(b => b.state === 'closed' && Math.hypot(b.x - p.x, b.y - p.y) <= 130)
      : null;
    if (nearBox) {
      const tMeta = STRONGBOX_TYPES[nearBox.boxType] || { icon: '📦', name: 'Strongbox' };
      const rMeta = STRONGBOX_RARITY_META[nearBox.rarity] || STRONGBOX_RARITY_META.normal;
      const canAlch = nearBox.rarity === 'normal' && (state.currencies?.alchemy || 0) >= 1;
      const canChaos = (nearBox.rarity === 'rare' || nearBox.rarity === 'magic') && (state.currencies?.chaos || 0) >= 1;
      sbPrompt.innerHTML = `<div class="arpg-panel rounded-lg px-3 py-1.5 border flex items-center gap-2 text-xs shadow-xl" style="border-color:${rMeta.border}">
        <span class="font-bold" style="color:${rMeta.color}">${tMeta.icon} ${rMeta.label} ${tMeta.name}</span>
        <button data-action="open-strongbox" data-id="${nearBox.id}" class="arpg-btn rounded px-2 py-0.5 text-[11px] font-bold text-amber-200 border-amber-400/70">[E] Open</button>
        ${canAlch ? `<button data-action="craft-strongbox" data-id="${nearBox.id}" data-orb="alchemy" class="arpg-btn rounded px-2 py-0.5 text-[11px] font-bold text-orange-300 border-orange-400/60">🟠 Alch (${state.currencies.alchemy})</button>` : ''}
        ${canChaos ? `<button data-action="craft-strongbox" data-id="${nearBox.id}" data-orb="chaos" class="arpg-btn rounded px-2 py-0.5 text-[11px] font-bold text-yellow-300 border-yellow-400/60">🟡 Chaos (${state.currencies.chaos})</button>` : ''}
      </div>`;
      sbPrompt.classList.remove('hidden');
    } else {
      sbPrompt.classList.add('hidden');
    }
  }
}

export function useFlask(type) {
  const p = runtime.player; if (p.flasks[type] <= 0) return;
  p.flasks[type]--;
  const mbBoost = getPlayerStats().uniques.has('mageblood') ? 1.25 : 1.0;
  if (type === 'hp') { p.hp = Math.min(p.maxHp, p.hp + p.maxHp*0.45*mbBoost); spawnFloater(p.x, p.y-24, '+LIFE', '#4ade80', false); }
  else { p.mp = Math.min(p.maxMp, p.mp + p.maxMp*0.5*mbBoost); spawnFloater(p.x, p.y-24, '+MANA', '#60a5fa', false); }
  audio.playDash();
}
