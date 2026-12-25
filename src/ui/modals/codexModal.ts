import { uniqueJewels, jewelEntries } from '../../data/jewels';
import { STAT_META } from '../../data/statsMeta';
import { identifyBase, uniqueOffhands, weapons } from '../../data/weapons';
import { JIQUANI_RANGES, WHISPERS_BASE, WHISPERS_IMPLICIT, WHISPERS_RANGES, SOLID_RIVER_RANGES, UNIQUE_RANGES, UNIQUE_IMPLICITS, UNIQUE_FLAVOR, UNIQUE_TIERS, UNIQUES } from '../../data/uniques';
import { attachUniqueArmorBase, normalizeItem, uniqueStats, uniqueRange, getDisplaySlotName, getItemIconHtml, isRingSlot } from '../../state/items';
import { saveGame } from '../../state/save';
import { state } from '../../state/store';
import { gearBases } from '../gearBases';
import { showTooltip } from '../tooltip';

const catalog = [...UNIQUES,...jewelEntries];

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
  { id: 'ring', label: 'Ring' },
  { id: 'jewel', label: 'Jewel' }
];

const CODEX_TABS = { unique:'Unique', gear:'Gear' };

let codexTab: keyof typeof CODEX_TABS = 'unique';
let codexFamilyFilter = 'all';
let codexTierFilter = 'all';
let codexSlotFilter = 'all';
let codexSearch = '';

function codexSummary(u: typeof catalog[number]) {
  if (u.slot==='jewel') return u.affixLines[0];
  const stats = Object.entries(uniqueStats(u, 1)).map(([key, value]) => {
    const meta = STAT_META[key];
    return `${value}${meta?.unit || ''} ${meta?.label || key}`;
  });
  return [...u.affixLines, ...(u.affixNotes || []), ...stats].join(' / ');
}

export function buildCodexPreviewItem(u: Record<string, any>) {
  const ilvl = Math.max(1, state?.level || 1);
  if (u.slot==='jewel') {
    const def = uniqueJewels[u.fx];
    const stats = {...def?.stats};
    for (const [stat,[,max]] of Object.entries(def?.ranges || {})) stats[stat]=max;
    return {...u,stats,ilvl,rarity:'unique',jewel:def?.base || 'Large',mods:[],implicits:[],
      baseName:def ? def.base+' Jewel' : 'Large Cluster Jewel', corrupted:def?.corrupted || !def,
      cluster:def ? undefined : {theme:'voices',count:10}, codexVoices:!def};
  }
  const stats = uniqueStats(u, ilvl);
  const rollRanges: Record<string, [number, number]> = {};
  Object.entries(stats).forEach(([k, v]) => {
    if (typeof v === 'number' && v > 0) {
      rollRanges[k] = uniqueRange(u.fx, v);
    }
  });
  if (u.fx === 'whispers_of_infinity') Object.assign(rollRanges, WHISPERS_RANGES);
  if (u.fx === 'jiquanis_potential') Object.assign(rollRanges, JIQUANI_RANGES);
  if (u.fx === 'solid_river') Object.assign(rollRanges, SOLID_RIVER_RANGES);
  Object.assign(rollRanges, UNIQUE_RANGES[u.fx]);
  if (rollRanges.localPhys) stats.localPhys = u.localPhys;
  const implicit = UNIQUE_IMPLICITS[u.fx];
  if (u.fx === 'lone_walkers_boots') {
    stats.eva = 425;
    stats.speed = 122;
    stats.auraEffAt4Auras = 22;
    rollRanges.eva = [350, 500];
    rollRanges.speed = [110, 135];
    rollRanges.auraEffAt4Auras = [15, 30];
  }
  const preview = {
    uid: `codex_${u.id}`,
    name: u.name,
    slot: u.slot,
    ...(u.slot === 'offhand' && uniqueOffhands[u.id] ? { offhandType: uniqueOffhands[u.id] } : {}),
    rarity: 'unique',
    utier: u.utier,
    ilvl,
    stats,
    rollRanges,
    fx: u.fx,
    ...(u.fx === 'whispers_of_infinity' ? WHISPERS_BASE : {}),
    ...(implicit && u.baseId ? { baseId: u.baseId } : {}),
    implicits: u.fx === 'whispers_of_infinity' ? [{...WHISPERS_IMPLICIT, val:WHISPERS_IMPLICIT.max}]
      : implicit ? [{...implicit, val:implicit.max}] : [],
    corrupted: false,
    bricked: false,
    mirrored: false,
    fractured: false,
    locked: false,
    foreseeing: null
  };
  if (u.slot === 'weapon') return normalizeItem(preview);
  attachUniqueArmorBase(preview);
  return preview;
}

export function showCodexUniqueTooltip(e: MouseEvent, uniqueId: string): void {
  const u = catalog.find(x => x.id === uniqueId);
  if (!u) return;
  const preview = buildCodexPreviewItem(u);
  if (u.slot!=='jewel') identifyBase(preview);
  showTooltip(e, preview, {
    compare: false,
    showRollRanges: true,
    isCodexPreview: true,
    hint: 'Droppable Unique • Divine Orb roll ranges'
  });
}

export function toggleUniqueHighlight(id: string, button: HTMLElement) {
  const unique = catalog.find(u => u.id === id);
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

export function setCodexTab(tab: string): void {
  codexTab = tab === 'gear' ? 'gear' : 'unique';
  renderCodexModal();
  document.getElementById('codexGrid').scrollTop = 0;
  document.querySelector<HTMLElement>('#codexTabs [aria-pressed=true]')?.focus({ preventScroll:true });
}

export function setCodexFamilyFilter(family: string): void {
  codexFamilyFilter = family || 'all';
  renderCodexModal();
}

function matchesSlot(slot: string): boolean {
  return codexSlotFilter === 'all' || (codexSlotFilter === 'ring' ? isRingSlot(slot) : slot === codexSlotFilter);
}

function showCount(shown: number, total: number, noun: string, note: string) {
  const el = document.getElementById('codexSummary');
  if (el) el.innerHTML = `Browse all <b class="text-amber-200">${total}</b> ${noun} • Showing <b class="text-amber-200">${shown}</b> • ${note}`;
}

function renderGearTab(gridEl: HTMLElement, filterEl: HTMLElement | null): void {
  const familyShown = codexSlotFilter === 'weapon';
  if (filterEl) {
    const families = [['all','All Weapons'], ...Object.entries(weapons).map(([id,[name]]) => [id,name])];
    filterEl.innerHTML = familyShown ? families.map(([id,name]) =>
      `<button data-action="set-codex-family" data-arg="${id}" class="tl-tab ${codexFamilyFilter === id ? 'tl-tab-active' : ''} rounded px-2 py-0.5 text-[10.5px] font-semibold">${name}</button>`
    ).join('') : '';
  }
  const filtered = gearBases.filter(b => matchesSlot(b.item.slot) &&
    (!familyShown || codexFamilyFilter === 'all' || b.item.weaponType === codexFamilyFilter) &&
    [b.name, b.type, ...b.stats, ...b.implicits].join(' ').toLowerCase().includes(codexSearch));
  showCount(filtered.length, gearBases.length, 'item bases', 'iLvl shows the item levels a base drops at.');
  gridEl.innerHTML = filtered.map(b => `<div class="bg-black/60 border border-slate-700 rounded-lg p-2.5 flex items-start gap-2.5">
      ${getItemIconHtml(b.item, 'w-11 h-11')}
      <div class="min-w-0 flex-1 text-[10.5px] text-slate-300">
        <div class="flex items-center justify-between gap-1.5">
          <span class="text-[9px] uppercase tracking-wider text-slate-400">${b.type}</span>
          <span class="text-[10px] font-bold text-amber-200">iLvl ${b.minILvl}${b.maxILvl ? '–'+b.maxILvl : '+'}</span>
        </div>
        <div class="font-arpg font-bold text-xs text-slate-100">${b.name}</div>
        ${b.stats.map(line => `<div>${line}</div>`).join('')}
        <div class="mt-1 pt-1 border-t border-slate-800">${b.implicits.length
          ? b.implicits.map(line => `<div class="text-sky-200">Implicit: ${line}</div>`).join('')
          : '<div class="text-slate-500">No implicit</div>'}</div>
        <button data-action="base-modifier-index" data-arg="${b.id}" aria-haspopup="dialog" aria-label="Mod pool for ${b.name}" class="arpg-btn rounded px-2 py-0.5 mt-1.5 text-[10.5px] text-amber-200">\uE11B Mod Pool</button>
      </div>
    </div>`).join('') || '<div class="col-span-full text-xs text-slate-500 italic py-8 text-center">No item bases match the current filters.</div>';
}

export function initCodexInput(): void {
  document.getElementById('codexSearch')?.addEventListener('input', e => {
    codexSearch = ((e.target as HTMLInputElement).value || '').trim().toLowerCase();
    renderCodexModal();
  });
}

export function renderCodexModal(): void {
  const tierEl = document.getElementById('codexTierFilters');
  const slotEl = document.getElementById('codexSlotFilters');
  const gridEl = document.getElementById('codexGrid');
  if (!gridEl) return;

  const tabsEl = document.getElementById('codexTabs');
  if (tabsEl) {
    tabsEl.innerHTML = Object.entries(CODEX_TABS).map(([id,label]) =>
      `<button data-action="set-codex-tab" data-arg="${id}" aria-pressed="${codexTab === id}" class="tl-tab ${codexTab === id ? 'tl-tab-active' : ''} rounded px-4 py-1.5 text-xs font-bold">${label}</button>`
    ).join('');
  }

  if (tierEl && codexTab === 'unique') {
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

  if (codexTab === 'gear') return renderGearTab(gridEl, tierEl);

  const q = codexSearch;
  const filtered = catalog.filter(u => {
    if (codexTierFilter !== 'all' && String(u.utier) !== codexTierFilter) return false;
    if (!matchesSlot(u.slot)) return false;
    if (q) {
      const offType = u.slot === 'offhand' ? uniqueOffhands[u.id] : null;
      const slotName = getDisplaySlotName(u.slot);
      const flavor = (u.fx && UNIQUE_FLAVOR[u.fx]) || '';
      const hay = `${u.name} ${slotName} ${offType || ''} ${codexSummary(u)} ${flavor}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => (a.utier - b.utier) || a.name.localeCompare(b.name));

  showCount(filtered.length, catalog.length, 'droppable Uniques', 'Highlighted Uniques appear unless explicitly hidden in the loot filter.');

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
          <div class="text-[10px] text-slate-300 truncate">${codexSummary(u)}</div>
        </div>
      </div>`;
    }).join('')
    : '<div class="col-span-full text-xs text-slate-500 italic py-8 text-center">No Unique items match the current filters.</div>';
}
