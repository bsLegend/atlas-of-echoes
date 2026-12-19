import { identifyBase, uniqueOffhands, uniqueWeapons } from '../../data/weapons';
import { UNIQUE_FLAVOR, UNIQUE_TIERS, UNIQUES } from '../../data/uniques';
import { getDisplaySlotName, getItemIconHtml, isRingSlot } from '../../state/items';
import { saveGame } from '../../state/save';
import { state } from '../../state/store';
import { showTooltip } from '../tooltip';

const FIXED_UNIQUE_STAT_KEYS = [
  'crit', 'critMulti', 'speed', 'atkSpd', 'leech', 'dmgPct',
  'physDmgPct', 'fireDmgPct', 'coldDmgPct', 'lightDmgPct', 'chaosDmgPct',
  'convPhysToFire', 'convPhysToCold', 'convPhysToLight',
  'convLightToCold', 'convLightToFire', 'convColdToFire', 'convElemToChaos',
  'hpPct', 'aoe', 'res', 'iiq', 'iir', 'cdr', 'skillLvl', 'manaCost', 'physDr',
  'dotMulti', 'extraProj', 'projChain', 'projFork', 'explodePct', 'resEff',
  'hpRegen', 'mpRegen', 'lifeOnKill', 'manaOnKill', 'esOnKill',
  'maxEnd', 'maxFrenzy', 'maxPower', 'chargeDurPct',
  'endOnHit', 'endOnKill', 'frenzyOnKill', 'frenzyOnHit', 'frenzyOnShatter',
  'powerOnCrit', 'powerOnKill', 'auraEffAt4Auras',
  'bowDamage', 'bowCrit', 'bowMulti', 'projectileDamage', 'projectileSpeed', 'pierce', 'block'
];

const TIER_FILTERS = [
  { id: 'all', label: 'All Tiers' },
  { id: '0', label: 'T0 Chase' },
  { id: '1', label: 'T1' },
  { id: '2', label: 'T2' },
  { id: '3', label: 'T3' }
];

const SLOT_FILTERS = [
  { id: 'all', label: 'All Slots' },
  { id: 'weapon', label: 'Weapon' },
  { id: 'offhand', label: 'Offhand' },
  { id: 'helm', label: 'Helm' },
  { id: 'chest', label: 'Chest' },
  { id: 'gloves', label: 'Gloves' },
  { id: 'boots', label: 'Boots' },
  { id: 'belt', label: 'Belt' },
  { id: 'amulet', label: 'Amulet' },
  { id: 'ring', label: 'Ring' }
];

let codexTierFilter = 'all';
let codexSlotFilter = 'all';
let codexSearch = '';

export function buildCodexPreviewItem(u: Record<string, any>) {
  const ilvl = Math.max(1, state?.level || 1);
  const sc = 1 + (ilvl - 1) * 0.14;
  const stats: Record<string, any> = {};
  if (u.dmg) stats.dmg = Math.round(u.dmg * sc);
  if (u.hp) stats.hp = Math.round(u.hp * sc);
  if (u.mp) stats.mp = Math.round(u.mp * sc);
  if (u.es) stats.es = Math.round(u.es * sc);
  if (u.armor) stats.armor = Math.round(u.armor * sc);
  if (u.eva) stats.eva = Math.round(u.eva * sc);
  FIXED_UNIQUE_STAT_KEYS.forEach(k => {
    if (u[k]) stats[k] = u[k];
  });
  const rollRanges: Record<string, [number, number]> = {};
  Object.entries(stats).forEach(([k, v]) => {
    if (typeof v === 'number' && v > 0) {
      rollRanges[k] = [Math.max(1, Math.round(v * 0.80)), Math.max(v + 1, Math.round(v * 1.22))];
    }
  });
  if (u.fx === 'lone_walkers_boots') {
    stats.eva = 425;
    stats.speed = 122;
    stats.auraEffAt4Auras = 22;
    rollRanges.eva = [350, 500];
    rollRanges.speed = [110, 135];
    rollRanges.auraEffAt4Auras = [15, 30];
  }
  return {
    uid: `codex_${u.id}`,
    name: u.name,
    slot: u.slot,
    weaponType: u.slot === 'weapon' ? uniqueWeapons[u.id] || 'sword_1h' : undefined,
    ...(u.slot === 'offhand' && uniqueOffhands[u.id] ? { offhandType: uniqueOffhands[u.id] } : {}),
    rarity: 'unique',
    utier: u.utier,
    ilvl,
    stats,
    rollRanges,
    fx: u.fx,
    affix: u.affix,
    implicits: [],
    corrupted: false,
    bricked: false,
    mirrored: false,
    fractured: false,
    locked: false,
    foreseeing: null
  };
}

export function showCodexUniqueTooltip(e: MouseEvent, uniqueId: string): void {
  const u = UNIQUES.find(x => x.id === uniqueId);
  if (!u) return;
  const preview = buildCodexPreviewItem(u);
  identifyBase(preview);
  showTooltip(e, preview, {
    compare: false,
    showRollRanges: true,
    isCodexPreview: true,
    hint: 'Droppable Unique • Roll ranges shown at your current level'
  });
}

export function toggleUniqueHighlight(id: string, button: HTMLElement) {
  const unique = UNIQUES.find(u => u.id === id);
  if (!unique) return;
  const highlights = state.highlightedUniqueFx;
  const active = !highlights.includes(unique.fx);
  if (active) highlights.push(unique.fx);
  else highlights.splice(highlights.indexOf(unique.fx), 1);
  button.setAttribute('aria-pressed', String(active));
  button.textContent = active ? '★ Highlighted' : '☆ Highlight';
  saveGame();
}

export function setCodexTierFilter(tier: string): void {
  codexTierFilter = tier || 'all';
  renderCodexModal();
}

export function setCodexSlotFilter(slot: string): void {
  codexSlotFilter = slot || 'all';
  renderCodexModal();
}

export function initCodexInput(): void {
  document.getElementById('codexSearch')?.addEventListener('input', e => {
    codexSearch = ((e.target as HTMLInputElement).value || '').trim().toLowerCase();
    renderCodexModal();
  });
}

export function renderCodexModal(): void {
  const totalEl = document.getElementById('codexTotalCount');
  const showEl = document.getElementById('codexShowingCount');
  const tierEl = document.getElementById('codexTierFilters');
  const slotEl = document.getElementById('codexSlotFilters');
  const gridEl = document.getElementById('codexGrid');
  if (!gridEl) return;

  if (tierEl) {
    tierEl.innerHTML = TIER_FILTERS.map(f => {
      const active = codexTierFilter === f.id;
      return `<button data-action="set-codex-tier" data-arg="${f.id}" class="tl-tab ${active ? 'tl-tab-active' : ''} rounded px-2.5 py-1 text-[11px] font-bold">${f.label}</button>`;
    }).join('');
  }

  if (slotEl) {
    slotEl.innerHTML = SLOT_FILTERS.map(f => {
      const active = codexSlotFilter === f.id;
      return `<button data-action="set-codex-slot" data-arg="${f.id}" class="tl-tab ${active ? 'tl-tab-active' : ''} rounded px-2 py-0.5 text-[10.5px] font-semibold">${f.label}</button>`;
    }).join('');
  }

  const q = codexSearch;
  const filtered = UNIQUES.filter(u => {
    if (codexTierFilter !== 'all' && String(u.utier) !== codexTierFilter) return false;
    if (codexSlotFilter !== 'all') {
      if (codexSlotFilter === 'ring') {
        if (!isRingSlot(u.slot)) return false;
      } else if (u.slot !== codexSlotFilter) {
        return false;
      }
    }
    if (q) {
      const offType = u.slot === 'offhand' ? uniqueOffhands[u.id] : null;
      const slotName = getDisplaySlotName(u.slot);
      const flavor = (u.fx && UNIQUE_FLAVOR[u.fx]) || '';
      const hay = `${u.name} ${slotName} ${offType || ''} ${u.affix || ''} ${flavor}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => (a.utier - b.utier) || a.name.localeCompare(b.name));

  if (totalEl) totalEl.textContent = String(UNIQUES.length);
  if (showEl) showEl.textContent = String(filtered.length);

  gridEl.innerHTML = filtered.length
    ? filtered.map(u => {
      const preview = buildCodexPreviewItem(u);
      const ut = UNIQUE_TIERS[u.utier ?? 2];
      const active = state.highlightedUniqueFx.includes(u.fx);
      const offType = u.slot === 'offhand' ? uniqueOffhands[u.id] : null;
      const slotLabel = offType === 'quiver' ? 'Quiver' : getDisplaySlotName(u.slot);
      return `<div data-tip="item-codex" data-uid="${u.id}" class="bg-black/60 border rounded-lg p-2.5 flex items-center gap-2.5 hover:brightness-115 transition rarity-unique ${u.utier === 0 ? 'border-yellow-400/75' : ''}">
        ${getItemIconHtml(preview, 'w-11 h-11')}
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-1.5">
            <span class="text-[9px] uppercase tracking-wider text-slate-400">${slotLabel}</span>
            <button data-action="highlight-unique" data-id="${u.id}" aria-pressed="${active}" class="arpg-btn rounded px-1 text-[10px] text-amber-200">${active ? '★ Highlighted' : '☆ Highlight'}</button>
            <span class="text-[9px] font-bold px-1.5 py-0.5 rounded utier-${ut.id}">T${ut.id}</span>
          </div>
          <div class="font-arpg font-bold text-xs text-orange-300 truncate">${u.name}</div>
          <div class="text-[10px] text-slate-300 truncate">${u.affix || ''}</div>
        </div>
      </div>`;
    }).join('')
    : '<div class="col-span-full text-xs text-slate-500 italic py-8 text-center">No Unique items match the current filters.</div>';
}
