import { STAT_META } from '../../data/statsMeta';
import { uniqueAffixes } from '../../state/items';
import { gemArt } from '../gemArt';
import { energyBudget } from '../../data/energy';
import { cocTiming } from '../../engine/castOnCrit';
import { leagueBadgeHtml } from '../../render/leagueArt';
import { ATLAS_MAX_POINTS } from '../../data/atlasTree';

import { CLASSES } from '../../data/classes';

import { CURRENCIES } from '../../data/currencies';

import { BOSS_REALMS } from '../../data/leagues';

import { SHRINES } from '../../data/mapEvents';

import { PACTSPIRITS } from '../../data/pactspirits';

import { MASTERY_POOLS, PASSIVE_NODES, getMasteryEffect } from '../../data/passiveTree';

import { AURAS, SKILLS } from '../../data/skills';

import { ELEM_LIST, ELEM_META } from '../../data/statsMeta';

import { ACTIVATION_MEDIUMS, SUPPORT_GEMS } from '../../data/supports';

import { EQUIP_SLOTS, MAGES_LEGACIES, getMagebloodSummary } from '../../data/uniques';

import { LOOT_FILTERS } from '../../engine/loot';

import { getPetBonuses } from '../../engine/pactspirits';

import { getActiveAtlasNodes, getDeathXpLossPct, getExpectedAtlasPoints } from '../../state/save';

import { MAX_DODGE, armorReduction, getPlayerStats } from '../../state/stats';

import { runtime, state } from '../../state/store';
import { formatPlaytime } from '../playtime';

import { ensureTracker } from '../../state/tracker';

import { computeSkillMetrics, curseSummary } from '../tooltip';



export function statsEscHtml(v) {
  return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function statRow(label, value, sub = '', valClass = 'text-slate-100') {
  return `<div class="flex items-start justify-between gap-2 py-1 px-2 rounded bg-black/45 border border-slate-800/85 text-[11px]">
    <div class="min-w-0">
      <div class="text-slate-300 font-medium">${label}</div>
      ${sub ? `<div class="text-[9.5px] text-slate-400 leading-tight mt-0.5">${sub}</div>` : ''}
    </div>
    <div class="font-mono font-bold text-right shrink-0 ${valClass}">${value}</div>
  </div>`;
}

export function statCard(title, icon, accentClass, rowsHtml, subtitle = '') {
  return `<div class="rounded-xl bg-black/55 border border-slate-700/80 p-3 space-y-2">
    <div class="flex items-center justify-between gap-2 border-b border-slate-800/90 pb-1.5">
      <div class="text-xs font-bold tracking-wide uppercase ${accentClass}">${icon} ${title}</div>
      ${subtitle ? `<div class="text-[10px] text-slate-400 font-mono">${subtitle}</div>` : ''}
    </div>
    <div class="space-y-1">${rowsHtml}</div>
  </div>`;
}

export function setStatsTab(tab) {
  runtime.activeStatsTab = (tab === 'defense' || tab === 'other' || tab === 'tracker') ? tab : 'offence';
  renderStatsModal();
}

export function selectStatsSkill(skillId) {
  if (skillId && SKILLS[skillId]) {
    runtime.inspectStatsSkillId = skillId;
    renderStatsModal();
  }
}

export function renderStatsModal() {
  const modalEl = document.getElementById('modal-stats');
  if (!modalEl) return;
  const st = getPlayerStats();
  const p = runtime.player;
  const cls = CLASSES[state.classId] || CLASSES.marauder;
  const tab = (runtime.activeStatsTab === 'defense' || runtime.activeStatsTab === 'other' || runtime.activeStatsTab === 'tracker') ? runtime.activeStatsTab : 'offence';
  runtime.activeStatsTab = tab;

  const refLvl = runtime.mode === 'map' ? (runtime.monsterLevel || state.level || 1) : (state.level || 1);
  const hotbarIds = (state.hotbar || []).filter(sid => sid && SKILLS[sid]);
  if (!runtime.inspectStatsSkillId || !SKILLS[runtime.inspectStatsSkillId] || (hotbarIds.length && !hotbarIds.includes(runtime.inspectStatsSkillId))) {
    runtime.inspectStatsSkillId = hotbarIds[0] || cls.starter || Object.keys(SKILLS)[0];
  }
  const activeSkillId = runtime.inspectStatsSkillId;
  const primaryMetrics = activeSkillId ? computeSkillMetrics(activeSkillId) : null;

  const titleEl = document.getElementById('statsModalTitle');
  const metaEl = document.getElementById('statsModalMeta');
  if (titleEl) titleEl.innerHTML = `\uE126 CHARACTER SHEET <span class="text-sm font-sans font-semibold ml-1" style="color:${cls.color}">${cls.icon} ${statsEscHtml(cls.name)}</span>`;
  if (metaEl) {
    const xpPct = state.nextXp > 0 ? Math.min(100, Math.round(((state.xp || 0) / state.nextXp) * 100)) : 100;
    const zoneLabel = runtime.mode === 'map' ? `${runtime.inAbyssDepths ? 'Abyssal Depths' : runtime.bossRealm ? runtime.bossRealm.name : (runtime.biome?.name || 'Map')} (T${runtime.mapTier || 1} • Monster Lv.${refLvl})` : 'Sanctuary Hideout';
    metaEl.textContent = `Level ${state.level} (${xpPct}% XP) • ${zoneLabel} • ${state.allocatedNodes?.length || 0} Passives`;
    const clock = document.createElement('span');
    clock.dataset.playtime = '';
    clock.textContent = formatPlaytime(state.playedMs);
    metaEl.append(' • Time played ', clock);
  }

  ['offence', 'defense', 'other', 'tracker'].forEach(t => {
    const btn = document.getElementById('statsTabBtn-' + t);
    if (btn) btn.className = `tl-tab ${t === tab ? 'tl-tab-active' : ''} rounded-lg px-4 py-1.5 text-xs font-bold tracking-wide`;
  });

  const curHp = Math.max(0, Math.round(p.hp ?? st.maxHp));
  const curEs = Math.max(0, Math.round(p.es ?? st.maxEs));
  const maxDodge = st.maxDodge ?? MAX_DODGE;
  const effDodge = Math.max(0, Math.min(maxDodge, st.dodge || 0));
  const evaChance = st.eva > 0 ? Math.min(60, (st.eva / (st.eva + 320 + refLvl * 18)) * 100) : 0;
  const armorPdr = armorReduction(st.armor);
  const effRes = Math.max(-200, Math.min(...Object.values(st.elementRes) as number[]));

  const ribbonEl = document.getElementById('statsVitalRibbon');
  if (ribbonEl) {
    const energy = energyBudget(state);
    ribbonEl.innerHTML = `
      <div class="rounded-lg bg-black/55 border border-rose-500/35 px-3 py-2">
        <div class="text-[9.5px] uppercase tracking-wider text-slate-400 font-bold">Vitality Pool</div>
        <div class="font-mono text-xs font-bold text-rose-300 mt-0.5">${curHp} / ${st.maxHp} Life${st.maxEs > 0 ? ` <span class="text-cyan-300">+ ${curEs} / ${st.maxEs} ES</span>` : ''}</div>
      </div>
      <div class="rounded-lg bg-black/55 border border-amber-500/35 px-3 py-2">
        <div class="text-[9.5px] uppercase tracking-wider text-slate-400 font-bold">${primaryMetrics ? statsEscHtml(primaryMetrics.sk.name) + (primaryMetrics.curseInfo && !primaryMetrics.bane ? '' : primaryMetrics.vortex ? ' DPS (10 blades)' : ' DPS') : 'Base Damage'}</div>
        <div class="font-mono text-xs font-bold text-amber-300 mt-0.5">${primaryMetrics?.curseInfo ? (primaryMetrics.bane ? Math.round(primaryMetrics.totalDps)+' Chaos DPS' : 'Curse limit '+st.curseLimit) : primaryMetrics ? `${Math.round(primaryMetrics.totalDps).toLocaleString()} DPS <span class="text-slate-400 font-normal">(${Math.round(primaryMetrics.avgHit)} hit)</span>` : `${st.dmg} Base`}</div>
      </div>
      <div class="rounded-lg bg-black/55 border border-emerald-500/35 px-3 py-2">
        <div class="text-[9.5px] uppercase tracking-wider text-slate-400 font-bold">Mitigation & Avoid</div>
        <div class="font-mono text-xs font-bold text-emerald-300 mt-0.5">${effRes}% Res • ${effDodge}% Dodge • ${Math.round(evaChance)}% Eva • ${Math.round(armorPdr)}% Arm</div>
      </div>
      <div class="rounded-lg bg-black/55 border border-sky-500/35 px-3 py-2">
        <div class="text-[9.5px] uppercase tracking-wider text-slate-400 font-bold">Energy</div>
        <div class="font-mono text-xs font-bold text-sky-300 mt-0.5">${energy.free} / ${energy.maximum} free <span class="text-slate-400 font-normal">(${energy.reserved} reserved)</span></div>
      </div>
    `;
  }

  const ctx = { st, p, cls, refLvl, hotbarIds, activeSkillId, primaryMetrics, effDodge, evaChance, armorPdr, effRes };
  const bodyEl = document.getElementById('statsModalBody');
  if (!bodyEl) return;
  if (tab === 'defense') bodyEl.innerHTML = renderStatsDefenseTab(ctx);
  else if (tab === 'other') bodyEl.innerHTML = renderStatsOtherTab(ctx);
  else if (tab === 'tracker') bodyEl.innerHTML = renderStatsTrackerTab();
  else bodyEl.innerHTML = renderStatsOffenceTab(ctx);
}

export function renderStatsOffenceTab({ st, p, hotbarIds, activeSkillId, primaryMetrics }) {
  const skillButtonsHtml = hotbarIds.length
    ? hotbarIds.map(sid => {
        const sk = SKILLS[sid];
        if (!sk) return '';
        const isSel = sid === activeSkillId;
        return `<button data-action="select-stats-skill" data-id="${sid}" class="arpg-btn rounded-lg px-2.5 py-1 text-[11px] font-semibold flex items-center gap-1.5 ${isSel ? 'ring-1 ring-amber-400 text-amber-200 border-amber-400/80' : 'text-slate-300'}">${gemArt(sk.id,sk.color)} ${statsEscHtml(sk.name)}</button>`;
      }).join('')
    : '<span class="text-xs text-slate-500 italic">No active skills slotted on hotbar.</span>';

  let activeSkillHtml = '<div class="text-xs text-slate-400 italic">Select a skill to inspect combat calculations.</div>';
  if (primaryMetrics) {
    const m = primaryMetrics;
    const activeElems = ELEM_LIST.filter(k => (m.dmgMap?.[k] || 0) > 0.01).sort((a, b) => (m.shares[b] || 0) - (m.shares[a] || 0));
    const barHtml = activeElems.length
      ? `<div class="h-2.5 rounded-full overflow-hidden flex bg-slate-950 border border-slate-700/80">${activeElems.map(k => `<div style="width:${m.shares[k].toFixed(2)}%;background:${ELEM_META[k].color}" title="${ELEM_META[k].name}: ${Math.round(m.shares[k])}%"></div>`).join('')}</div>`
      : '';
    const elemRows = activeElems.map(k => `
      <div class="flex items-center justify-between text-[11px] py-0.5 px-2 rounded bg-black/40 border border-slate-800/80">
        <span style="color:${ELEM_META[k].color}" class="font-semibold">${ELEM_META[k].icon} ${ELEM_META[k].name}</span>
        <span class="font-mono text-slate-200">${Math.round(m.dmgMap[k])} <span class="text-slate-400">(${Math.round(m.shares[k])}%)</span></span>
      </div>`).join('');
    const suppBadges = (m.supps.length || m.medium)
      ? [
          ...m.supps.map(gid => {
            const g = SUPPORT_GEMS[gid];
            return g ? `<span class="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-semibold" style="color:${g.color}">${statsEscHtml(g.short)} ${statsEscHtml(g.name)}</span>` : '';
          }),
          ...(m.medium ? [`<span class="px-1.5 py-0.5 rounded bg-slate-900 border border-amber-500/50 text-[10px] font-semibold text-amber-200">[T${m.medium.tier}] ${statsEscHtml(ACTIVATION_MEDIUMS[m.medium.mediumId].name)}</span>`] : [])
        ].join('')
      : '<span class="text-[10.5px] text-slate-500">No Support Gems linked</span>';
    const convText = m.appliedConversions?.length
      ? m.appliedConversions.map(c => `${ELEM_META[c.from]?.name || c.from} → ${ELEM_META[c.to]?.name || c.to} ${c.pct}%`).join(' • ')
      : '';
    const extraText = m.appliedExtras?.length
      ? m.appliedExtras.map(c => `${c.from === 'all' ? 'All' : ELEM_META[c.from]?.name || c.from} → ${ELEM_META[c.to]?.name || c.to} +${c.pct}%`).join(' • ')
      : '';

    activeSkillHtml = m.curseInfo ? curseSummary(m) + `<div class="mt-2 text-sm text-slate-300">${m.sk.desc}</div><div class="mt-2">${suppBadges}</div>` : `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div class="space-y-1">
          ${statRow('Skill Level', `${m.skLvl}${m.bonusLvl ? ` (${m.rawLvl} + ${m.bonusLvl})` : ''}`, `${m.sk.kind === 'spell' ? 'Spell' : 'Attack'} • Added Damage Effectiveness ${Math.round((m.sk.addedDmgEff ?? m.sk.dmg ?? 0) * 100)}%`, 'text-cyan-300')}
          ${statRow(m.vortex ? 'Sustained DPS (10 blades)' : 'Estimated Total DPS', `${Math.round(m.totalDps).toLocaleString()} DPS`, m.vortex ? m.vortex.maxRate.toFixed(2) + ' hits/s at 10 blades' : m.sk.type === 'proj' ? `Up to ${Math.min(m.projCount, 3)} shotgun/multi-hit factor + CoC` : 'Continuous cast/attack output', 'text-amber-300')}
          ${m.vortex ? statRow('Blades', m.vortex.blades + ' / 10', m.vortex.rate.toFixed(2) + ' hits/s, ' + m.vortex.duration.toFixed(1) + 's duration', 'text-violet-200') : statRow('Single-Hit DPS', `${Math.round(m.singleDps).toLocaleString()} DPS`, `Avg Crit-weighted Hit: ${Math.round(m.avgHit)}`, 'text-amber-200')}
          ${statRow('Hit Damage Range', `${m.dmgMin} – ${m.dmgMax}`, `Base hit before crit (${m.effectiveElem.toUpperCase()} dominant)`, 'text-slate-100')}
          ${statRow('Attack / Cast Rate', `${m.castsPerSec.toFixed(2)} /s`, `${m.timingLabel}: ${(m.effectiveCd * 1000).toFixed(0)} ms`, 'text-sky-300')}
          ${statRow('Skill Crit & Cost', `${m.critChance}% (${m.critMulti}%)`, `Resource Cost: ${m.manaCost} ${st.skillsCostEs ? 'Energy Shield' : st.keystones.has('blood_magic') ? 'Life' : 'Mana'}`, 'text-yellow-300')}
          ${m.projCount > 1 || m.sk.type === 'proj' ? statRow('Projectiles & AoE', `${m.projCount} Proj${m.aoeRadius ? ` • ${m.aoeRadius}px` : ''}`, `Chain +${st.projChain} • Fork +${st.projFork}`, 'text-lime-300') : (m.aoeRadius ? statRow('Area Radius', `${m.aoeRadius} px`, `+${st.aoe}% Area of Effect`, 'text-lime-300') : '')}
          ${m.hasCoC ? statRow('Cast on Crit Trigger', `${statsEscHtml(m.cocOrder)}`, `${m.cocProcsPerSec.toFixed(2)} procs/s (${m.cocIcdMs}ms ICD) → +${Math.round(m.cocEstDps).toLocaleString()} DPS`, 'text-rose-300') : ''}
        </div>
        <div class="rounded-lg bg-black/45 border border-slate-800/90 p-2.5 space-y-2">
          <div class="text-[10.5px] uppercase tracking-wider font-bold text-amber-200">Damage Composition</div>
          ${barHtml}
          <div class="space-y-1">${elemRows || '<div class="text-xs text-slate-500">No hit damage.</div>'}</div>
          ${convText ? `<div class="text-[10px] text-amber-300 font-mono">Converted: ${convText}</div>` : ''}
          ${extraText ? `<div class="text-[10px] text-orange-300 font-mono">Extra: ${extraText}</div>` : ''}
          ${m.brutalityBlocked ? '<div class="text-[10px] text-rose-400 font-semibold">\uE114 Brutality Support suppresses non-Physical damage.</div>' : ''}
          <div class="pt-1 border-t border-slate-800/80">
            <div class="text-[10px] uppercase tracking-wider text-slate-400 mb-1">Linked Supports (${m.supps.length})</div>
            <div class="flex flex-wrap gap-1">${suppBadges}</div>
          </div>
        </div>
      </div>`;
  }

  const elemDamageRows = ELEM_LIST.map(k => {
    const meta = ELEM_META[k];
    const specPct = st[k + 'DmgPct'] || 0;
    const totPct = (st.dmgPct || 0) + specPct;
    return statRow(
      `${meta.icon} ${meta.name} Hit Scaling`,
      `${st.dmgByElem?.[k] ?? st.dmg} Base`,
      `${specPct >= 0 ? '+' : ''}${specPct}% ${meta.name} + ${st.dmgPct >= 0 ? '+' : ''}${st.dmgPct}% Global = ${totPct >= 0 ? '+' : ''}${totPct}% Total Inc`,
      'text-slate-100'
    );
  }).join('');

  const moreMods = [];
  if (st.effFrenzy > 0 && st.frenzyDamage) moreMods.push(`Frenzy Charges (${st.effFrenzy}×${st.frenzyDamage}% = +${st.effFrenzy * st.frenzyDamage}% More)`);
  if (st.keystones.has('glass_cannon')) moreMods.push('Glass Cannon (+38% More Dmg)');
  if (st.keystones.has('rt')) moreMods.push('Resolute Technique (+25% More Attack Dmg)');
  if (st.eoActive) moreMods.push('Elemental Overload Active (40% more elemental damage for skills that crit in the last 8s)');
  if (st.keystones.has('trinity')) moreMods.push(`Resonance Trinity (${(p.trinityTimer || 0) > 0 ? '+32% More ACTIVE' : 'Inactive'})`);
  if (st.keystones.has('pain_attunement')) {
    const llThresh = st.masteryFlags?.has('life_low55') ? 0.55 : 0.35;
    const isLL = (p.hp || 0) < (p.maxHp || 1) * llThresh;
    moreMods.push(`Pain Attunement Spells (${isLL ? '+40% More ACTIVE' : `Needs <${Math.round(llThresh * 100)}% HP`})`);
  }
  if (st.masteryFlags?.has('elem_more_12')) moreMods.push('Elemental Mastery (+12% More Elem)');
  if (st.masteryFlags?.has('phys_more_15')) moreMods.push('Physical Mastery (+15% More Phys)');
  if (st.masteryFlags?.has('chaos_more_14')) moreMods.push('Chaos Mastery (+14% More Chaos & Always Poison)');
  if (st.uniques.has('quill')) moreMods.push('Quill Rain (30% Less Damage)');
  if (st.uniques.has('nimis')) moreMods.push('Nimis (+35% More Projectile)');
  if (st.uniques.has('facebreaker')) moreMods.push('Facebreaker (+35% More Physical Melee)');
  if (st.heraldMoreDmg) moreMods.push(`Herald of the Hive (+${Math.round(st.heraldMoreDmg*100)}% More)`);
  if (st.squireActive) moreMods.push('The Squire (+25% More)');
  if (st.uniques.has('voidforge')) moreMods.push('Voidforge (+35% More Random Element on Attacks)');
  if (st.uniques.has('omni')) moreMods.push(st.omni + ' Omniscience (+' + Number(st.omniMore.toFixed(1)) + '% More Elemental)');
  if (st.uniques.has('original_sin')) moreMods.push('Original Sin (+15% More Chaos Hit)');
  if (st.uniques.has('ryslatha')) moreMods.push("Ryslatha's Coil (Attacks roll +30% More or 20% Less)");
  if (st.uniques.has('drillneck')) moreMods.push('Drillneck (+15% More Piercing Bow)');
  if (st.uniques.has('eternity') && (p.eternityBuffs?.reign || 0) > 0) moreMods.push(`Eternal Reign (+${p.eternityBuffs.reign * 10}% More)`);
  if ((st.moreSpellDmg || 0) > 0) moreMods.push(`Zealotry (+${st.moreSpellDmg}% More Spell Dmg)`);
  if ((st.moreDot || 0) > 0) moreMods.push(`Damage over Time (+${st.moreDot}% More DoT)`);

  const convList = [
    ['Physical → Fire', st.conv?.physToFire],
    ['Physical → Cold', st.conv?.physToCold],
    ['Physical → Lightning', st.conv?.physToLight],
    ['Lightning → Cold', st.conv?.lightToCold],
    ['Lightning → Fire', st.conv?.lightToFire],
    ['Cold → Fire', st.conv?.coldToFire],
    ['Elemental → Chaos', st.conv?.elemToChaos]
  ].filter(([, v]) => (v || 0) > 0);
  const convRows = convList.map(([lbl, v]) => statRow(lbl, `${v}%`, 'One-way PoE conversion pipeline (Phys→Light→Cold→Fire→Chaos)', 'text-amber-300')).join('');

  const critNotes = [];
  if (st.keystones.has('rt')) critNotes.push('Resolute Technique (Never Crits)');
  else if (st.powerCrit > 0) critNotes.push(`+${st.effPower * 50}% Inc from ${st.effPower} Power Charges`);
  if (st.keystones.has('eo')) critNotes.push('Elemental Overload locks Crit Multi to 100%');
  else if (st.uniques.has('ungil_harmony')) critNotes.push("Ungil's Harmony: Critical Strikes deal no extra Damage");
  else if (st.uniques.has('maligaro')) critNotes.push("Maligaro's Virtuosity locks Crit Multi to 300%");

  return `
    <div class="rounded-xl bg-black/55 border border-amber-500/35 p-3 space-y-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div class="text-xs font-bold uppercase tracking-wider text-amber-300">\uE119 Active Skill Breakdown</div>
        <div class="flex flex-wrap gap-1.5">${skillButtonsHtml}</div>
      </div>
      ${activeSkillHtml}
    </div>
    ${statCard('Attributes', '◆', 'text-amber-300', `
      <div class="grid grid-cols-1 md:grid-cols-3 gap-1.5">
        ${statRow('Strength', st.str, '+2 maximum life per point', 'text-rose-300')}
        ${statRow('Dexterity', st.dex, '+5 accuracy per point and 2% increased evasion per 10 points', 'text-emerald-300')}
        ${statRow('Intelligence', st.int, '+2 maximum mana per point and 2% increased maximum energy shield per 10 points', 'text-sky-300')}
      </div>
    `)}
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
      ${statCard('Global & Typed Base Damage', '\uE101', 'text-amber-300', `
        ${st.weapon ? statRow('Weapon Physical Damage', st.weapon.physMin+' &ndash; '+st.weapon.physMax, st.weapon.baseAps.toFixed(2)+' APS, '+st.weapon.baseCrit.toFixed(2)+'% base crit', 'text-slate-100') : ''}
        ${statRow('Class & Global Flat Damage', `${Math.round(st.rawFlatDmg || 0)}`, 'Before % Increased & More multipliers', 'text-slate-100')}
        ${statRow('Effective Global Base Hit', `${st.dmg}`, `${st.dmgPct >= 0 ? '+' : ''}${st.dmgPct}% Increased Global Damage`, 'text-amber-300')}
        ${elemDamageRows}
        ${statRow('Active More Multipliers', `${moreMods.length}`, moreMods.length ? moreMods.join(' • ') : 'None active', moreMods.length ? 'text-emerald-300' : 'text-slate-400')}
      `)}
      ${statCard('Critical, Speed & Skill Modifiers', '\uE102', 'text-yellow-300', `
        ${statRow('Accuracy Rating', st.accuracy, 'Includes +5 per point of Dexterity')}
        ${statRow('Critical Strike Chance', `${+(st.crit*st.critChanceMult).toFixed(1)}%`, (critNotes[0] || 'Hard cap 98%') + ((st.spellCritPct || 0) > 0 ? ` • +${st.spellCritPct}% Spell Crit` : ''), st.keystones.has('rt') ? 'text-slate-400' : 'text-yellow-300')}
        ${statRow('Critical Strike Multiplier', `${st.critMulti}%`, critNotes[1] || 'Base 175% + gear/passives', 'text-yellow-200')}
        ${statRow('Attack & Cast Speed', `${st.atkSpd >= 0 ? '+' : ''}${st.atkSpd}% (×${st.spdMult.toFixed(2)})`, st.effFrenzy > 0 ? `Includes +${st.effFrenzy * st.frenzySpeed}% from Frenzy Charges` : 'Scales cooldowns & animation rate', 'text-sky-300')}
        ${statRow('Cooldown Recovery', `+${st.cdr || 0}% (×${st.cdrMult.toFixed(2)})`, `CoC ICD: ${cocTiming(st.cdrMult).ms.toFixed(2)} ms • Dash & skills`, 'text-rose-300')}
        ${statRow('All Active Skill Levels', `+${st.skillLvl}`, 'Gem levels scale spell base damage, attack effectiveness and skill costs', 'text-cyan-300')}
        ${statRow('Area of Effect', `${st.aoe >= 0 ? '+' : ''}${st.aoe}%`, 'Applies to Slams, Novas, Consecrate & AoE skills', 'text-lime-300')}
        ${statRow('DoT Multiplier', `+${st.dotMulti}%`, (st.moreDot || 0) > 0 ? `Damage over Time +${st.moreDot}% More DoT active` : 'Scales Ignite, Bleed, Poison & Burning trails', 'text-fuchsia-300')}
        ${statRow('Skill Effect Duration', `+${st.skillDurationPct || 0}%`, 'Scales Winter Orb, Ground & DoT durations', 'text-lime-200')}
        ${st.gear.physAsExtraCold ? statRow('Physical as Extra Cold', `+${st.gear.physAsExtraCold}%`, 'Gear and passives', 'text-sky-300') : ''}
        ${st.gear.physAsExtraLight ? statRow('Physical as Extra Lightning', `+${st.gear.physAsExtraLight}%`, 'Gear', 'text-yellow-200') : ''}
        ${(st.physAsExtraFire || 0)+(st.gear.physAsExtraFire || 0) > 0 ? statRow('Physical as Extra Fire', `+${(st.physAsExtraFire || 0)+(st.gear.physAsExtraFire || 0)}%`, 'Herald of Ash / Gear (applied at Physical stage before conversion)', 'text-orange-300') : ''}
        ${statRow('Enemy Explode on Kill', `${st.explodePct + st.physicalExplosion + st.deathWalk}%`, st.keystones.has('obliterate_key') ? '+18% Obliteration keystone active' : 'Corpse explosion % of monster Max Life', 'text-purple-300')}
      `)}
    </div>
    ${statCard('Projectiles, Conversion & Combat Mechanics', '\uE116', 'text-cyan-300', `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">
        ${statRow('Extra Projectiles', `+${st.extraProj}`, 'Added to projectile & orb skills', 'text-lime-300')}
        ${statRow('Projectile Chain / Fork', `Chain +${st.projChain} / Fork +${st.projFork}`, 'Bounce & split after hitting targets', 'text-lime-200')}
        ${statRow('Increased Shock Effect', (st.shockEffectMod+st.nonDamagingAilmentEffect)+'%', 'Shock scales with damage against the target threshold. Effects below 5% are discarded. Cap 50%.', 'text-yellow-300')}
        ${statRow('Penetration & Special Hits', [
          st.masteryFlags?.has('elem_invert') ? '25% Ignore Elem Res' : null,
          st.masteryFlags?.has('phys_ignore_arm') ? 'Ignore Enemy Armor' : null,
          st.keystones.has('twin_cast') ? '35% Twin Cast' : null,
          st.keystones.has('point_blank') ? 'Point Blank (+40% Close / −20% Far)' : null,
          st.keystones.has('avatar_fire') ? 'Avatar of Fire (100%→Fire)' : null
        ].filter(Boolean).join(', ') || 'Standard', 'Special passive & keystone hit rules', 'text-cyan-200')}
        ${convRows || statRow('Damage Conversion', 'None', 'No Phys/Elem conversion modifiers active', 'text-slate-400')}
      </div>
    `)}
  `;
}

export function renderStatsDefenseTab({ st, p, refLvl, armorPdr, evaChance, effDodge, effRes }) {
  const maxDodge = st.maxDodge ?? MAX_DODGE;
  const rawDodge = st.rawDodge ?? st.dodge ?? 0;
  const maxRes = st.maxRes || 75;
  const rawMaxRes = st.rawMaxRes ?? maxRes;
  const maxResNote = st.uniques?.has('loreweave')
    ? `Locked at 78% by Loreweave (Raw ${rawMaxRes}%)`
    : rawMaxRes > 90
    ? `Raw ${rawMaxRes}% (Hard Cap 90%)`
    : 'Base 75% (Hard Cap 90%)';
  const lowest = Object.keys(st.elementRes).sort((a,b) =>
    st.elementRes[a]-st.elementRes[b] || st.rawElementRes[a]-st.rawElementRes[b])[0];
  const rawRes = st.rawElementRes[lowest];
  const lowestCap = st.maxElementRes[lowest];
  const caps = Object.values(st.maxElementRes) as number[];
  const capLabel = Math.min(...caps) === Math.max(...caps)
    ? `${caps[0]}%` : `${Math.min(...caps)}% to ${Math.max(...caps)}%`;
  const overcap = rawRes - lowestCap;
  const overcapLabel = overcap >= 0 ? `<span class="text-emerald-300">(+${overcap}% Overcap)</span>` : `<span class="text-rose-400">(${overcap}% below ${lowestCap}% cap)</span>`;
  const elemDr = st.elemDr || 0;
  const combinedElemMit = (1 - (1 - effRes / 100) * (1 - elemDr / 100) * (1 - st.evasionDr / 100)) * 100;

  const combPdrRef = Math.min(st.maxPhysDr, armorPdr + st.physDr + st.jadeDr);
  const lucky = st.uniques.has('svallin');
  const luckyBlock = (chance:number) => lucky ? 100 * (1 - (1 - chance/100)**2) : chance;
  const blockChance = luckyBlock(st.blockChance), spellBlockChance = luckyBlock(st.spellBlockChance);
  const blockNote = (chance:number, cap = 65) => lucky ? 'Lucky, rolled twice at '+chance+'% ('+cap+'% cap)' : st.asc.turtleCharm ? 'Blocked hits deal 15% damage' : 'Blocked hits deal no damage';
  const combinedAvoid = (1 - (1 - effDodge / 100) * (1 - evaChance / 100) * (1 - blockChance / 100 * (st.asc.turtleCharm ? 0.85 : 1))) * 100;

  const momActive = st.manaShare > 0;
  const momPool = momActive ? Math.min(st.effectiveMaxMp, Math.round(st.maxHp * st.manaShare / (1 - st.manaShare))) : 0;
  const shieldPool = st.keystones.has('eldritch_battery') ? 0 : st.maxEs;
  const rawEhp = st.maxHp + shieldPool + momPool;
  const physEhp = Math.round(rawEhp / Math.max(0.10, 1 - combPdrRef / 100));
  const elemEhp = Math.round(rawEhp / Math.max(0.05, 1 - Math.min(95, combinedElemMit) / 100));

  const baseRegenPct = 1.5 + (st.lifeRegenPct || 0);
  const hpRegenRate = (st.maxHp || 0) * (baseRegenPct / 100) + (st.hpRegen || 0);
  const effectiveLifeRegen = (st.keystones.has('vaal_pact') || st.keystones.has('zealots_oath')) ? 0 : hpRegenRate;
  const esRechargeRate = (st.maxEs || 0) * 0.18 * (st.esRechargeMult || 1);
  const esRechargeDelay = st.esRechargeDelay;
  const esExtraRegen = st.absorption*4 + (st.keystones.has('zealots_oath') && st.maxEs > 0 ? hpRegenRate + 8 : 0) + (st.maxEs > 0 && st.masteryFlags?.has('es_regen_3') ? st.maxEs * 0.03 : 0);
  const mbFlaskMult = (1+(st.gear.flaskRecovery || 0)/100)*(st.asc.sacredFlow ? 1.2 : 1);

  const resElements = [
    { key:'fire', name: 'Fire Resistance', icon: '\uE107', color: 'text-orange-300' },
    { key:'cold', name: 'Cold Resistance', icon: '\uE10C', color: 'text-sky-300' },
    { key:'light', name: 'Lightning Resistance', icon: '\uE102', color: 'text-yellow-300' },
    { name: 'Chaos Resistance', icon: '\uE109', color: 'text-purple-300', isChaos: true }
  ];

  const armorNotes = [];
  if (st.keystones.has('iron_reflexes')) armorNotes.push('Iron Reflexes converted Evasion → Armor');
  if (st.keystones.has('acrobatics')) armorNotes.push('Acrobatics −30% Armor');
  if (!armorNotes.length) armorNotes.push(`+${st.armorPct || 0}% Increased Armor`);

  const evaNotes = [];
  if (st.keystones.has('iron_reflexes')) evaNotes.push('Iron Reflexes sets Evasion to 0');
  else evaNotes.push(`+${st.evaPct || 0}% Increased Evasion`);

  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
      ${statCard('Resistances', '\uE105', 'text-emerald-300', `
        ${statRow('Lowest Elemental Resistance', `${effRes}% / ${lowestCap}%`, `Uncapped ${rawRes}% ${overcapLabel}${st.elemWeakPenalty ? ` • <span class="text-rose-400">Map −${st.elemWeakPenalty}% Elem Weak</span>` : ''}`, effRes >= lowestCap ? 'text-emerald-300' : 'text-amber-300')}
        ${st.permanentResPenalty ? statRow('Permanent Penalty', `−${st.permanentResPenalty}%`, `${state.campaign.complete ? 'Total for beating the campaign. It never grows again' : 'Total at this level'}. Taken from all four resistances before the caps`, 'text-rose-300') : ''}
        ${resElements.map(el => statRow(
          `${el.icon} ${el.name}`,
          el.isChaos && st.keystones.has('ci') ? '100% (CI)' : `${el.isChaos ? st.chaosRes : st.elementRes[el.key]}% <span class="text-slate-400 text-[10px]">(Max ${el.isChaos ? st.maxChaosRes : st.maxElementRes[el.key]}%)</span>`,
          el.isChaos && st.keystones.has('ci') ? 'Chaos Inoculation sets Max Life to 1' : el.isChaos && st.asc.ravenousDoubt ? 'Ravenous Doubt grants +25% and raises the cap by 5%' : el.isChaos ? 'Chaos mitigation' : `Uncapped ${st.rawElementRes[el.key]}%`,
          el.color
        )).join('')}
        ${statRow('Maximum Elemental Resistances', capLabel, maxResNote, 'text-cyan-300')}
        ${statRow('Combined Elem Mitigation', `${combinedElemMit.toFixed(1)}%`, `${effRes}% Res + ${elemDr}% Elemental DR${st.evasionDr ? ` + ${st.evasionDr.toFixed(1)}% from Evasion` : ''}`, 'text-emerald-200')}
      `, `Lowest ${effRes}%`)}

      ${statCard('Armor & Physical Mitigation', '\uE125', 'text-slate-200', `
        ${statRow('Armor Rating', `${st.armor}`, armorNotes.join(' • '), 'text-slate-100')}
        ${statRow('Physical DR from Armor', `${armorPdr.toFixed(1)}%`, 'Physical hits of any size • 15,000 Armor gives 90%', 'text-amber-200')}
        ${statRow('Additional Flat Physical DR', `${st.physDr + st.jadeDr}%`, `Gear/Passives + ${st.jadeDr}% Jade + ${st.enduranceDr}% from ${st.effEnd} Endurance Charges`, 'text-emerald-300')}
        ${statRow('Total Physical DR', `${combPdrRef.toFixed(1)}%`, `Armor + Flat Phys DR (Hard Cap ${st.maxPhysDr}%)`, 'text-amber-300')}
      `, `Armor ${st.armor}`)}

      ${statCard('Avoidance: Dodge, Evasion & Block', '\uE10E', 'text-sky-300', `
        ${statRow('Dodge Chance', `${effDodge}%`, rawDodge > maxDodge ? `Raw ${rawDodge}% (Hard Cap ${maxDodge}% vs hits)` : `Avoids incoming hits completely (not DoT • Hard Cap ${maxDodge}%)`, 'text-sky-300')}
        ${statRow('Evasion Rating', `${st.eva}`, evaNotes.join(' • '), 'text-emerald-300')}
        ${statRow(`Estimated Evade Chance (Lv.${refLvl})`, `${evaChance.toFixed(1)}%`, `Formula: eva / (eva + 320 + 18×Lv.${refLvl}), Cap 60%`, 'text-emerald-200')}
        ${statRow('Attack Block Chance', blockChance.toFixed(2)+'%', blockNote(st.blockChance), blockChance > 0 ? 'text-yellow-300' : 'text-slate-400')}
        ${statRow('Spell Block Chance', spellBlockChance.toFixed(2)+'%', blockNote(st.spellBlockChance,st.maxSpellBlock), spellBlockChance > 0 ? 'text-yellow-300' : 'text-slate-400')}
        ${statRow('Combined Attack Avoidance', `${combinedAvoid.toFixed(1)}%`, 'Chance for an attack to deal 0 damage', 'text-cyan-300')}
      `, `${effDodge}% Dodge`)}

      ${statCard('Pools & Effective Hit Pool (EHP)', '\uE133', 'text-rose-300', `
        ${statRow('Maximum Life', `${Math.max(0, Math.round(p.hp ?? st.maxHp))} / ${st.maxHp}`, st.keystones.has('ci') ? 'Locked to 1 by Chaos Inoculation' : `Base ${st.baseHp} • ${st.hpPct >= 0 ? '+' : ''}${st.hpPct}% Inc Max Life`, 'text-rose-300')}
        ${statRow('Maximum Energy Shield', `${Math.max(0, Math.round(p.es ?? st.maxEs))} / ${st.maxEs}`, [
          `Base ${st.baseEs} • +${st.esPct}% Inc`,
          st.keystones.has('eldritch_battery') ? 'Eldritch Battery (Protects Mana casting)' : null,
          st.keystones.has('acrobatics') ? 'Acrobatics −30% ES' : null
        ].filter(Boolean).join(' • '), 'text-cyan-300')}
        ${statRow('Mind Over Matter (Mana Pool)', `${st.effectiveMaxMp} / ${st.maxMp} Unreserved`, momActive ? `Active at ${Math.round(st.manaShare*100)}% of damage taken from Mana before Life` : 'Inactive (Allocate MoM or equip Cloak of Defiance)', momActive ? 'text-sky-300' : 'text-slate-400')}
        ${statRow('Raw Hit Pool', `${rawEhp}`, `Life${shieldPool > 0 ? ' + ES' : ''}${momPool > 0 ? ' + MoM Buffer' : ''}`, 'text-slate-100')}
        ${statRow('Mitigated EHP (Phys / Elem)', `${physEhp} / ${elemEhp}`, `After ${combPdrRef.toFixed(0)}% Phys DR / ${combinedElemMit.toFixed(0)}% Elem Mit`, 'text-amber-300')}
      `)}
    </div>

    ${statCard('Recovery, Leech, Flasks & Immunities', '\uE129', 'text-emerald-300', `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">
        ${statRow('Life Regeneration', `${effectiveLifeRegen.toFixed(1)} /s`, st.keystones.has('vaal_pact') ? 'Disabled by Vaal Pact' : st.keystones.has('zealots_oath') ? `Redirected to ES by Zealot's Oath (${hpRegenRate.toFixed(1)}/s)` : `${baseRegenPct.toFixed(1)}% Max Life${(st.lifeRegenPct || 0) > 0 ? ' (incl. Vitality)' : ''} + ${st.hpRegen} flat/s`, 'text-emerald-300')}
        ${statRow('ES Recharge & Regen', `${esRechargeRate.toFixed(1)} /s (${esRechargeDelay.toFixed(1)}s delay)`, `${esExtraRegen > 0 ? `+ ${esExtraRegen.toFixed(1)}/s continuous ES regen • ` : ''}Recharge Mult ×${(st.esRechargeMult || 1).toFixed(2)}`, 'text-cyan-300')}
        ${statRow('Life Leech', `${st.leech}% of Hit`, `${(st.keystones.has('vaal_pact') || st.uniques.has('acuity')) ? 'Instant / Boosted Leech (55% cap factor)' : 'Standard Leech rate (22% per hit factor)'}`, 'text-rose-300')}
        ${statRow('Recovery on Kill', `+${st.lifeOnKill} HP / +${st.esOnKill} ES / +${st.manaOnKill} MP`, 'Triggered per monster slain', 'text-emerald-200')}
        ${statRow('Life & Mana Flasks', `${Math.round(st.maxHp * 0.45 * mbFlaskMult)} HP / ${Math.round(st.effectiveMaxMp * 0.50 * mbFlaskMult)} MP`, `${p.flasks?.hp ?? 0} HP / ${p.flasks?.mp ?? 0} MP charges${st.uniques.has('mageblood') ? ' (Mageblood Auto <45%)' : ''}`, 'text-amber-200')}
        ${statRow('Ailment Immunities', [
          st.purityImmune ? 'Chill & Bleed Immune (Purity)' : null,
          (st.masteryFlags?.has('prot_immune_slow')) ? 'Slow/Hinder Immune' : null,
          st.uniques.has('abyssus') ? '\uE114 Abyssus +40% Physical Hit Damage Taken' : null,
          st.uniques.has('defiance_dest') ? 'Defiance: +15% Missing HP Pre-Hit' : null,
          st.uniques.has('aegis') ? 'Aegis recovers 2% of Armor as ES on block or hit (10% Max ES cap)' : null
        ].filter(Boolean).join(' • ') || 'Multi-Hit Grace (50% DR within 0.14s)', 'Active defensive special rules', 'text-cyan-200')}
      </div>
    `)}
  `;
}

export function renderStatsOtherTab({ st, p, cls }) {
  const baseClsSpd = cls.speed || 240;
  const spdRatio = Math.round((st.speed / baseClsSpd) * 100);
  const hindered = !st.masteryFlags?.has('prot_immune_slow') && (p.hinderT || 0) > 0;
  const movSkillIds = Array.from(new Set((state.hotbar || []).filter(sid => sid && SKILLS[sid]?.tags?.includes('Movement')))) as string[];
  const primaryMovId = movSkillIds[0] || (state.hotbar?.[5] && SKILLS[state.hotbar[5]] ? state.hotbar[5] : null);
  const movObj = primaryMovId ? SKILLS[primaryMovId] : null;
  const movMetrics = primaryMovId ? computeSkillMetrics(primaryMovId) : null;
  const movLvl = movMetrics ? movMetrics.skLvl : 1;
  const movCd = movMetrics ? movMetrics.effectiveCd : 0;
  const lf = (state.lootFilterOverrides?.[state.lootFilter] || state.lootGearRules?.[state.lootFilter]?.length) ? { label: LOOT_FILTERS[state.lootFilter].label + '*', desc: 'Custom ground loot visibility' } : (typeof LOOT_FILTERS !== 'undefined' && LOOT_FILTERS[state.lootFilter]) || { label: 'ALL', desc: '' };
  const deathLossPct = typeof getDeathXpLossPct === 'function' ? Math.round(getDeathXpLossPct(state.level) * 100) : 0;

  const mpRegenRate = st.mpRegenMult * (10 + (st.maxMp || 0) * 0.045 + (st.mpRegen || 0) + ((p.siphonBuffT || 0) > 0 ? 18 : 0));
  const reservedMp = Math.max(0, st.maxMp - st.effectiveMaxMp);
  const activeAuraIds = Array.from(st.activeAuras || []) as string[];
  const aurasText = activeAuraIds.length
    ? activeAuraIds.map(aid => {
        const au = AURAS[aid] || SKILLS[aid];
        if (!au) return aid;
        const lvl = st.effectiveAuraLevels?.[aid] || (state.unlockedAuras && state.unlockedAuras[aid]) || 1;
        const isGranted = st.grantedAuraId === aid;
        const cost = st.auraCosts[aid];
        return `${isGranted ? '\uE136' : ''}${gemArt(au.id,au.color,'aura')} ${statsEscHtml(au.name)} Lv.${lvl} (${cost.mana}% MP + ${cost.life}% life${isGranted ? ' Lone Walker' : au.grantedBy ? ' '+statsEscHtml(au.grantedBy) : ''})`;
      }).join(' • ')
    : 'No Auras active';

  const chargeDur = 10 * (1 + (st.chargeDurPct || 0) / 100);
  const hasRalakesh = st.uniques.has('ralakesh');

  const pb: Record<string, any> = typeof getPetBonuses === 'function' ? getPetBonuses() : {};
  const mapIiq = runtime.mode === 'map' ? (runtime.mapStats?.iiq || 0) : 0;
  const mapIir = runtime.mode === 'map' ? (runtime.mapStats?.iir || 0) : 0;
  const equippedPets = [...(state.equippedLeaguePets || []), ...(state.equippedStandardPets || [])].filter(Boolean);
  const activePetIdx = Math.max(0, Math.min(2, Math.floor(Number(state.activePactspiritLoadout) || 0)));
  const activePetLoadoutName = state.pactspiritLoadouts?.[activePetIdx]?.name || `Loadout ${activePetIdx + 1}`;
  const petNames = equippedPets.length
    ? equippedPets.map(pid => {
        const pet = PACTSPIRITS[pid];
        const rank = state.petsOwned?.[pid]?.constellation ?? 0;
        return pet ? `${statsEscHtml(pet.name)} (C${rank})` : pid;
      }).join(' • ')
    : 'None equipped';

  const keystoneItems = Array.from(st.keystones || []).map(kid => {
    const node = PASSIVE_NODES.find(n => n?.type === 'keystone' && n.stats?.keystone === kid);
    const label = node ? `${node.name}: ${node.desc}` : kid;
    return `<div class="text-[10.5px] text-amber-200 bg-black/40 border border-amber-500/25 rounded px-2 py-1">★ ${statsEscHtml(label)}</div>`;
  });

  const allocSet = new Set((state.allocatedNodes || []).map(Number));
  const masteryItems = Object.entries(state.allocatedMasteries || {}).map(([nidStr, effId]) => {
    const nid = Number(nidStr);
    const node = Number.isInteger(nid) ? PASSIVE_NODES[nid] : null;
    if (!node || !allocSet.has(nid)) return '';
    const pool = MASTERY_POOLS[node.masteryCat];
    const eff = getMasteryEffect(node.masteryCat, effId);
    if (!eff) return '';
    return `<div class="text-[10.5px] text-fuchsia-200 bg-black/40 border border-fuchsia-500/25 rounded px-2 py-1">${pool?.icon || '✦'} <b>${statsEscHtml(pool?.name || node.masteryCat)}:</b> ${statsEscHtml(eff.desc)}</div>`;
  }).filter(Boolean);

  const uniqueItems = EQUIP_SLOTS.map(s => state.equipped?.[s]).filter(it => it && !it.bricked && it.fx).map(it => {
    const extra = [...uniqueAffixes(it).lines];
    if (!extra.length) {
      for (const [key, value] of Object.entries(it.stats || {})) {
        const meta = STAT_META[key];
        extra.push(`${value}${meta?.unit || ''} ${meta?.label || key}`);
      }
    }
    if (it.fx === 'mageblood' && typeof getMagebloodSummary === 'function') {
      const mb = getMagebloodSummary(it);
      extra.push(mb.legacies.map(id => MAGES_LEGACIES[id]?.name || id).join(', '));
    }
    return `<div class="text-[10.5px] text-orange-200 bg-black/40 border border-orange-500/25 rounded px-2 py-1"><b>${statsEscHtml(it.name)}</b>${extra.map(line => `<div class="text-slate-300">${statsEscHtml(line)}</div>`).join('')}</div>`;
  });

  const tempBuffs = [];
  if (p.buffShrine > 0) tempBuffs.push(`Shrine Buff (${p.buffShrine.toFixed(1)}s)`);
  if (p.windBurstT > 0) tempBuffs.push(`Wind Burst (${p.windBurstT.toFixed(1)}s)`);
  if ((p.momentumStacks || 0) > 0 && (p.momentumTimer || 0) > 0) tempBuffs.push(`Momentum ×${p.momentumStacks} (+${p.momentumStacks * 5}% Speed, +${p.momentumStacks * 4}% More Dmg, ${p.momentumTimer.toFixed(1)}s)`);
  if ((p.phaseDashT || 0) > 0) tempBuffs.push(`Phasing (+${Math.round(p.phaseSpeed*100)}% Speed, ${p.phaseDashT.toFixed(1)}s)`);
  if (p.eoTimer > 0 && st.keystones.has('eo')) tempBuffs.push(`Elemental Overload (${p.eoTimer.toFixed(1)}s)`);
  if (p.trinityTimer > 0 && st.keystones.has('trinity')) tempBuffs.push(`Trinity (${p.trinityTimer.toFixed(1)}s)`);
  if (p.soulCharges > 0) tempBuffs.push(`Soul Charges ×${p.soulCharges}`);
  if (p.soulHarvStacks > 0) tempBuffs.push(`Soul Harvest ×${p.soulHarvStacks}`);
  if (p.consecratedActive || st.sulphurGround) tempBuffs.push('Consecrated Ground (+20% Dmg & Regen)');
  if ((runtime.winterOrbStages || 0) > 0 && (runtime.winterOrbTimer || 0) > 0) tempBuffs.push(`Winter Orb ${runtime.winterOrbStages}/8 (${runtime.winterOrbTimer.toFixed(1)}s)`);
  if (Array.isArray(runtime.consecratedZones) && runtime.consecratedZones.some(cz => Math.hypot((p.x || 0) - cz.x, (p.y || 0) - cz.y) <= cz.r)) tempBuffs.push('Zealotry Consecrated Ground (+4% Regen)');
  if (Array.isArray(p.hhBuffs) && p.hhBuffs.length) tempBuffs.push(`Headhunter Mods ×${p.hhBuffs.length}`);
  Object.values(runtime.activeShrines || {}).forEach((sb: any) => {
    const sDef = SHRINES[sb.id];
    if (sDef && sb.t > 0) tempBuffs.push(`${sDef.icon} ${sDef.name} (${sb.t.toFixed(1)}s)`);
  });

  const xpPct = state.nextXp > 0 ? Math.min(100, ((state.xp || 0) / state.nextXp) * 100) : 100;
  const activeAtlasNodes = getActiveAtlasNodes(state);
  const earnedAtlasPts = getExpectedAtlasPoints(state);
  const activeAtlasIdx = Math.max(0, Math.min(2, Math.floor(Number(state.activeAtlasLoadout) || 0)));
  const allocatedAtlasCount = Math.max(0, activeAtlasNodes.length - 1);
  const unspentAtlasPts = Math.max(0, earnedAtlasPts - allocatedAtlasCount);

  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
      ${statCard('Movement & Utility', '\uE136', 'text-cyan-300', `
        ${statRow('Movement Speed', `${st.speed} (${spdRatio}%)`, hindered ? `Base ${baseClsSpd} • \uE114 Hindered −30% Speed` : `Class Base ${baseClsSpd}`, hindered ? 'text-rose-300' : 'text-cyan-300')}
        ${statRow('Movement / Travel Skill', movObj ? `${gemArt(movObj.id,movObj.color)} ${statsEscHtml(movObj.name)} Lv.${movLvl}` : 'None Slotted', movObj ? `${movMetrics.timingLabel} ${movCd.toFixed(2)}s • Range ${movObj.range} px${movObj.type.startsWith("dash_") ? " &bull; Shared movement timer" : ""}` : 'Assign a Movement skill to any hotbar slot (e.g., SPACE)', movObj ? 'text-sky-300' : 'text-slate-400')}
        ${statRow('Loot Magnet & Filter', `${state.magnet !== false ? 'Magnet ON' : 'Magnet OFF'} • ${lf.label}`, lf.desc || 'Filter controls visible ground loot', 'text-emerald-300')}
        ${statRow('Map Death XP Penalty', `${deathLossPct}%`, state.level <= 45 ? 'Protected at Lv. 45 & below' : 'Lost on Atlas Map deaths (0% in Hideout)', deathLossPct > 0 ? 'text-amber-300' : 'text-emerald-300')}
      `)}

      ${statCard('Mana, Auras & Reservation', '\uE10B', 'text-blue-300', `
        ${statRow('Maximum & Unreserved Mana', `${st.effectiveMaxMp} / ${st.maxMp}`, `Base ${st.baseMp} • +${st.mpPct || 0}% Inc • ${reservedMp} Reserved (${st.reservedMpPct}%)`, 'text-blue-300')}
        ${statRow('Mana Reservation Efficiency', `+${st.resEff}%`, `Reservation Cap 90% • Aura Effect ×${(st.auraEffMult || 1).toFixed(2)}`, 'text-purple-300')}
        ${statRow('Mana Regeneration', `${mpRegenRate.toFixed(1)} /s`, `10 + 4.5% Max Mana + ${st.mpRegen} flat/s`, 'text-sky-300')}
        ${statRow('Skill Mana Cost Mod', `${st.manaCost >= 0 ? '+' : ''}${st.manaCost}`, 'Flat mana added/subtracted before Inspiration (−30%)', 'text-slate-200')}
        ${statRow(`Active Auras (${activeAuraIds.length})`, `${activeAuraIds.length} On`, aurasText, 'text-cyan-200')}
      `)}

      ${statCard('Charges & Generation', '\uE113', 'text-amber-300', `
        ${statRow('\uE138 Endurance Charges', `${st.effEnd} / ${st.maxEnd}`, st.uniques.has('arn_anguish') && !hasRalakesh ? '+3% Double Damage chance per charge' : `+4% Phys DR & +4% Elem DR per charge • On Hit ${st.endOnHit}% / Kill ${st.endOnKill}%`, 'text-red-300')}
        ${statRow('\uE139 Frenzy Charges', `${st.effFrenzy} / ${st.maxFrenzy}`, st.uniques.has('olesya_delight') && !hasRalakesh ? `+${st.frenzySpeed}% Atk Speed & +8% More DoT per charge` : `+${st.frenzySpeed}% Atk Speed & +${st.frenzyDamage}% More Dmg each • Kill ${st.frenzyOnKill}% / Hit ${st.frenzyOnHit}% / Shatter ${st.frenzyOnShatter}%`, 'text-emerald-300')}
        ${statRow('\uE13A Power Charges', `${st.effPower} / ${st.maxPower}`, st.uniques.has('graven_secret') && !hasRalakesh ? '+3% Elem DR and +4 ES/s per charge' : `+50% Inc Crit Chance per charge • On Crit ${st.powerOnCrit}% / Kill ${st.powerOnKill}%`, 'text-sky-300')}
        ${hasRalakesh && st.uniques.has('arn_anguish') ? statRow('\uE138 Brutal Charges', `${st.brutal} / ${st.maxEnd}`, '+3% Double Damage chance per generated Endurance Charge', 'text-red-300') : ''}
        ${hasRalakesh && st.uniques.has('olesya_delight') ? statRow('\uE139 Affliction Charges', `${st.affliction} / ${st.maxFrenzy}`, '+8% More DoT per generated Frenzy Charge', 'text-emerald-300') : ''}
        ${hasRalakesh && st.uniques.has('graven_secret') ? statRow('\uE13A Absorption Charges', `${st.absorption} / ${st.maxPower}`, '+3% Elem DR and +4 ES/s per generated Power Charge', 'text-sky-300') : ''}
        ${statRow('Charge Duration & Ralakesh', `${chargeDur.toFixed(1)}s (+${st.chargeDurPct}%)`, hasRalakesh ? "Ralakesh's Impatience: Always count as Max Charges" : 'Base 10.0s duration before expiry', hasRalakesh ? 'text-amber-300' : 'text-slate-200')}
      `)}

      ${statCard('Loot, Magic Find & Progression', '\uE113', 'text-amber-200', `
        ${statRow('Item Quantity (IIQ)', `+${st.iiq}%`, `Includes +${pb.iiq || 0}% Pets${mapIiq ? ` • +${mapIiq}% Map IIQ` : ''}`, 'text-amber-300')}
        ${statRow('Item Rarity (IIR)', `+${st.iir}%`, `Includes +${pb.iir || 0}% Pets${mapIir ? ` • +${mapIir}% Map IIR` : ''}`, 'text-amber-200')}
        ${statRow(`Equipped Pactspirits (${equippedPets.length}/6)`, `+${Math.round((pb.rollBonus || 0) * 100)}% Bonus Rolls`, `${statsEscHtml(activePetLoadoutName)} • ${petNames}`, 'text-pink-300')}
        ${statRow('Experience & Tree Points', `Lv.${state.level} (${xpPct.toFixed(1)}%)`, `${(state.xp || 0).toLocaleString()} / ${(state.nextXp || 0).toLocaleString()} XP • ${state.allocatedNodes?.length || 0} Nodes (${state.unspentPts || 0} Unspent)`, 'text-slate-100')}
        ${statRow('Atlas Progression', `${earnedAtlasPts} / ${ATLAS_MAX_POINTS} Pts`, `Loadout ${activeAtlasIdx + 1} (${allocatedAtlasCount} Allocated, ${unspentAtlasPts} Unspent) • Highest T${state.maxTierUnlocked || 1} • ${state.atlasMapsCompleted || 0} Maps Done`, 'text-fuchsia-300')}
      `)}
    </div>

    ${statCard('Active Keystones, Masteries, Uniques & Buffs', '\uE100', 'text-amber-300', `
      <div class="space-y-1.5">
        ${tempBuffs.length ? `<div class="text-[10.5px] text-emerald-200 bg-emerald-950/35 border border-emerald-500/35 rounded px-2 py-1"><b>Temporary Buffs:</b> ${tempBuffs.join(' • ')}</div>` : ''}
        ${keystoneItems.length ? keystoneItems.join('') : '<div class="text-[11px] text-slate-500">No Keystones active.</div>'}
        ${masteryItems.length ? masteryItems.join('') : '<div class="text-[11px] text-slate-500">No Passive Masteries allocated.</div>'}
        ${uniqueItems.length ? uniqueItems.join('') : '<div class="text-[11px] text-slate-500">No Unique item effects equipped.</div>'}
      </div>
    `)}
  `;
}

export function renderStatsTrackerTab() {
  const tr = ensureTracker();
  if (!tr) return '';
  const ls = state?.leagueStats || {};
  const lr = tr.leagueRuns;

  const totalKills = tr.kills.total || 0;
  const totalBossKills = (tr.kills.mapBoss || 0) + (tr.kills.leagueBoss || 0) + (tr.kills.realmBoss || 0);
  const totalDeaths = tr.deaths.total || 0;
  const kdText = totalDeaths > 0 ? `${(totalKills / totalDeaths).toFixed(1)} K/D` : 'Deathless';

  const leagueList = [
    {
      key: 'breach' as const,
      icon: '\uE13B',
      name: 'Breach',
      color: 'text-purple-300',
      sub: `Completed: ${lr.breach.completed.toLocaleString()} • Hands: ${(ls.breachHands || 0).toLocaleString()} • Kills: ${(ls.breachKills || 0).toLocaleString()} • Bosses: ${(ls.breachBosses || 0).toLocaleString()}`
    },
    {
      key: 'abyss' as const,
      icon: '\uE139',
      name: 'Abyss',
      color: 'text-emerald-300',
      sub: `Completed: ${lr.abyss.completed.toLocaleString()} • Troves/Chests: ${(ls.abyssTroves || 0).toLocaleString()} • Depths: ${(ls.abyssDepths || 0).toLocaleString()} • Liches: ${(ls.abyssLiches || 0).toLocaleString()}`
    },
    {
      key: 'ritual' as const,
      icon: '\uE106',
      name: 'Blood Ritual',
      color: 'text-rose-300',
      sub: `Completed: ${lr.ritual.completed.toLocaleString()} • Tribute: ${(ls.ritualTotalTribute || 0).toLocaleString()} • Purchases: ${(ls.ritualPurchases || 0).toLocaleString()}`
    },
    {
      key: 'legion' as const,
      icon: '\uE101',
      name: 'Timeless Legion',
      color: 'text-amber-300',
      sub: `Completed: ${lr.legion.completed.toLocaleString()} • Hoards: ${(ls.legionHoards || 0).toLocaleString()} • Generals: ${(ls.legionGenerals || 0).toLocaleString()} • Kills: ${(ls.legionKills || 0).toLocaleString()}`
    },
    {
      key: 'expedition' as const,
      icon: '\uE124',
      name: 'Expedition',
      color: 'text-sky-300',
      sub: `Completed: ${lr.expedition.completed.toLocaleString()} • Chests: ${(ls.expeditionChests || 0).toLocaleString()} • Remnants: ${(ls.expeditionRemnants || 0).toLocaleString()} • Olroth: ${(ls.expeditionBosses || 0).toLocaleString()}`
    },
    {
      key: 'afterlight' as const,
      icon: '\uE117',
      name: 'Afterlight Vigil',
      color: 'text-teal-300',
      sub: `Completed: ${lr.afterlight.completed.toLocaleString()} • Nobles: ${(ls.afterlightNobles || 0).toLocaleString()} • Goldens: ${(ls.afterlightGoldens || 0).toLocaleString()} • Bosses: ${(ls.afterlightBosses || 0).toLocaleString()}`
    },
    {
      key: 'overrealm' as const,
      icon: '\uE11E',
      name: 'Overrealm',
      color: 'text-indigo-300',
      sub: `${lr.overrealm.completed.toLocaleString()} completed • ${(ls.overrealmContained || 0).toLocaleString()} floors • ${(ls.overrealmShadows || 0).toLocaleString()} shadows • ${(ls.overrealmKeepers || 0).toLocaleString()} Doorkeepers`
    },
    {
      key: 'outlaw' as const,
      icon: '\uE108',
      name: 'Outlaw Carjack',
      color: 'text-yellow-300',
      sub: `Completed: ${lr.outlaw.completed.toLocaleString()} • Chests: ${(ls.outlawChests || 0).toLocaleString()} • Vaults Cleared: ${(ls.outlawVaultsCleared || 0).toLocaleString()}`
    }
  ];

  const totalLeagueStarted = leagueList.reduce((acc, item) => acc + (lr[item.key]?.started || 0), 0);
  const totalLeagueCompleted = leagueList.reduce((acc, item) => acc + (lr[item.key]?.completed || 0), 0);

  const realms = Object.values(BOSS_REALMS);
  const totalRealmBossKills = realms.reduce((acc, r) => acc + (tr.realmBossKills[r.id] || 0), 0);
  const totalRealmBossRuns = realms.reduce((acc, r) => acc + (tr.realmBossRuns[r.id] || 0), 0);

  const realmRowsHtml = realms.map(r => {
    const kills = tr.realmBossKills[r.id] || 0;
    const runs = tr.realmBossRuns[r.id] || 0;
    const clearRate = runs > 0 ? ` • ${Math.round((kills / runs) * 100)}% Clear` : '';
    return `<div class="rounded-lg bg-black/45 border border-slate-800/85 px-2.5 py-2 flex items-center justify-between gap-2">
      <div class="min-w-0">
        <div class="text-[11px] font-bold text-slate-100 truncate">${leagueBadgeHtml(r.id, r.icon)} ${statsEscHtml(r.bossName)}</div>
        <div class="text-[9.5px] text-slate-400 truncate">${statsEscHtml(r.name)} • ${statsEscHtml(r.bossSubtitle)}</div>
      </div>
      <div class="text-right shrink-0">
        <div class="font-mono text-xs font-bold" style="color:${r.color}">${kills.toLocaleString()} Killed</div>
        <div class="font-mono text-[9.5px] text-slate-400">${runs.toLocaleString()} Entered${clearRate}</div>
      </div>
    </div>`;
  }).join('');

  const allCurIds = Object.keys(CURRENCIES);
  const coreIds = ['gold', 'transmute', 'augmentation', 'alteration', 'essence', 'alchemy', 'regal', 'scouring', 'chaos', 'vaal', 'exalted', 'divine', 'annulment', 'fracturing', 'reflecting_mist', 'volatile_vaal', 'hinekora', 'mirror', 'energy_core'];
  const knownSet = new Set(coreIds);
  const leagueBaseIds = [
    'breach_splinter', 'abyss_eye', 'abyss_bone', 'ancient_bone', 'abyss_omen',
    'legion_splinter', 'expedition_artifact', 'expedition_coin',
    'tower_coin', 'tower_token', 'vault_keycard', 'base_mod',
    'exp_mod_warlock', 'exp_mod_vanguard', 'exp_mod_sniper', 'exp_mod_tank'
  ];
  leagueBaseIds.forEach(id => knownSet.add(id));
  const extraIds = allCurIds.filter(id => !knownSet.has(id));
  const leagueCurIds = [...leagueBaseIds, ...extraIds];

  const currencyMap = CURRENCIES as Record<string, { id: string; name: string; icon: string; color: string }>;
  const curGroups = [
    { title: 'Core & Crafting Orbs', ids: coreIds.filter(id => !!currencyMap[id]) },
    { title: 'League & Syndicate Currencies', ids: leagueCurIds.filter(id => !!currencyMap[id]) }
  ];

  let totalNonGoldDrops = 0;
  let uniqueCurFound = 0;
  allCurIds.forEach(cid => {
    const cnt = tr.currencyDrops[cid] || 0;
    if (cnt > 0) uniqueCurFound++;
    if (cid !== 'gold') totalNonGoldDrops += cnt;
  });

  const renderCurGroup = (title: string, ids: string[]) => {
    const tiles = ids.map(cid => {
      const cur = currencyMap[cid];
      const cnt = tr.currencyDrops[cid] || 0;
      const hasAny = cnt > 0;
      return `<div class="flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-black/45 border ${hasAny ? 'border-slate-700/90' : 'border-slate-800/70 opacity-60'} text-[11px]">
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="shrink-0">${cur.icon}</span>
          <span class="truncate font-medium" style="color:${hasAny ? cur.color : '#94a3b8'}">${statsEscHtml(cur.name)}</span>
        </div>
        <span class="font-mono font-bold shrink-0 ${hasAny ? 'text-slate-100' : 'text-slate-500'}">${cnt.toLocaleString()}</span>
      </div>`;
    }).join('');
    return `<div class="space-y-1.5">
      <div class="text-[10px] uppercase tracking-wider font-bold text-slate-400">${title}</div>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5">${tiles}</div>
    </div>`;
  };

  return `
    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
      <div class="rounded-lg bg-black/55 border border-amber-500/35 px-3 py-2">
        <div class="text-[9.5px] uppercase tracking-wider text-slate-400 font-bold">Total Kills</div>
        <div class="font-mono text-xs font-bold text-amber-300 mt-0.5">${totalKills.toLocaleString()} <span class="text-slate-400 font-normal">(${totalBossKills.toLocaleString()} Bosses)</span></div>
      </div>
      <div class="rounded-lg bg-black/55 border border-rose-500/35 px-3 py-2">
        <div class="text-[9.5px] uppercase tracking-wider text-slate-400 font-bold">Total Deaths</div>
        <div class="font-mono text-xs font-bold ${totalDeaths > 0 ? 'text-rose-300' : 'text-emerald-300'} mt-0.5">${totalDeaths.toLocaleString()} <span class="text-slate-400 font-normal">(${kdText})</span></div>
      </div>
      <div class="rounded-lg bg-black/55 border border-fuchsia-500/35 px-3 py-2">
        <div class="text-[9.5px] uppercase tracking-wider text-slate-400 font-bold">Map Mechanics Run</div>
        <div class="font-mono text-xs font-bold text-fuchsia-300 mt-0.5">${totalLeagueStarted.toLocaleString()} Run <span class="text-slate-400 font-normal">(${totalLeagueCompleted.toLocaleString()} Done)</span></div>
      </div>
      <div class="rounded-lg bg-black/55 border border-purple-500/35 px-3 py-2">
        <div class="text-[9.5px] uppercase tracking-wider text-slate-400 font-bold">Realm Altar Bosses</div>
        <div class="font-mono text-xs font-bold text-purple-300 mt-0.5">${totalRealmBossKills.toLocaleString()} Slain <span class="text-slate-400 font-normal">(${totalRealmBossRuns.toLocaleString()} Portals)</span></div>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
      ${statCard('Combat Record — Kills & Deaths', '\uE109', 'text-rose-300', `
        ${statRow('Total Monsters Slain', totalKills.toLocaleString(), 'Lifetime kills across Maps, Subrealms & Boss Realms', 'text-amber-300')}
        ${statRow('Normal / Magic / Rare Breakdown', `${(tr.kills.normal || 0).toLocaleString()} / ${(tr.kills.magic || 0).toLocaleString()} / ${(tr.kills.rare || 0).toLocaleString()}`, 'Non-boss monster kills by rarity', 'text-slate-200')}
        ${statRow('Map Bosses Slain', (tr.kills.mapBoss || 0).toLocaleString(), `${(state.atlasMapsCompleted || 0).toLocaleString()} Atlas Maps Completed`, 'text-amber-200')}
        ${statRow('League & Subrealm Bosses', (tr.kills.leagueBoss || 0).toLocaleString(), 'Breachlords, Liches, Olroth, Old Ones, Vault Bosses & Exiles', 'text-fuchsia-300')}
        ${statRow('Realm Altar Bosses', (tr.kills.realmBoss || 0).toLocaleString(), 'Pinnacle bosses slain inside Realm Altar domains', 'text-purple-300')}
        ${statRow('Total Deaths', totalDeaths.toLocaleString(), totalDeaths === 0 ? 'Deathless character so far!' : 'All player deaths across zones', totalDeaths > 0 ? 'text-rose-300' : 'text-emerald-300')}
        ${statRow('Deaths by Zone', `${tr.deaths.maps} Map • ${tr.deaths.bossRealms} Realm • ${tr.deaths.abyssDepths} Depths • ${tr.deaths.outlawVault} Vault • ${tr.deaths.overrealm} Overrealm`, 'Atlas Maps / Realm Altar / Abyssal Depths / Central Vault / Overrealm', 'text-slate-300')}
      `, `${totalKills.toLocaleString()} Kills`)}

      ${statCard('Realm Altar — Boss Kills', '\uE10A', 'text-purple-300', `
        <div class="space-y-1.5">${realmRowsHtml}</div>
        ${statRow('Total Realm Altar Boss Kills', `${totalRealmBossKills.toLocaleString()} / ${totalRealmBossRuns.toLocaleString()} Portals`, 'Slain vs Domain Portals Entered', 'text-purple-200')}
      `, `${totalRealmBossKills.toLocaleString()} Slain`)}
    </div>

    ${statCard('Map League Mechanics Run', '\uE10A', 'text-fuchsia-300', `
      <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">
        ${leagueList.map(item => statRow(
          `${leagueBadgeHtml(item.key, item.icon)} ${item.name}`,
          `${lr[item.key].started.toLocaleString()} Run`,
          item.sub,
          item.color
        )).join('')}
        ${statRow(
          '\uE110 Map Events',
          `${(tr.mapEvents.shrines + tr.mapEvents.strongboxes).toLocaleString()} Total`,
          `Shrines Claimed: ${tr.mapEvents.shrines.toLocaleString()} • Strongboxes Unlocked: ${tr.mapEvents.strongboxes.toLocaleString()}`,
          'text-cyan-300'
        )}
      </div>
    `, `${totalLeagueStarted.toLocaleString()} Run • ${totalLeagueCompleted.toLocaleString()} Done`)}

    ${statCard('All Currency Drops', '\uE108', 'text-amber-300', `
      <div class="space-y-3">
        ${curGroups.map(g => renderCurGroup(g.title, g.ids)).join('')}
      </div>
    `, `${totalNonGoldDrops.toLocaleString()} Orbs & Frags • ${uniqueCurFound}/${allCurIds.length} Types`)}
  `;
}
