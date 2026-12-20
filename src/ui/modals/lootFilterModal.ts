import { filterRules } from '../../data/lootFilter';
import { LOOT_FILTER_ORDER, LOOT_FILTERS, passesLootFilter, presetAllows } from '../../engine/loot';
import { state } from '../../state/store';
import { saveGame } from '../../state/save';
import { updateHUD } from '../hud';

const el = (id:string) => document.getElementById(id);
const search = () => el('filterSearch') as HTMLInputElement;
let category = 'All';
let previous: Record<string,boolean> | undefined;
let matches: ReturnType<typeof filterRules> = [];

export function openLootFilter() {
  previous = undefined;
  category = 'All';
  search().value = '';
  renderFilterList();
  search().focus();
}

function tab(action:string, id:string, label:string, selected:boolean, color = '') {
  return `<button data-action="loot-filter" data-arg="${action}" data-id="${id}"
    class="tl-tab ${selected ? 'tl-tab-active' : ''} ${color}" aria-pressed="${selected}">${label}</button>`;
}

export function renderFilterList() {
  draw(false);
}

function draw(keepPosition:boolean) {
  const list = el('filterList');
  const top = keepPosition ? list.scrollTop : 0;
  const preset = state.lootFilter;
  const custom = state.lootFilterOverrides || {};
  const rules = filterRules();
  const terms = search().value.trim().toLowerCase().split(/\s+/);
  matches = rules.filter(r => (category === 'All' || r.category === category)
    && terms.every(t => [r.category, r.group, r.name, r.entry.item?.slot, 'q' + (r.entry.item?.lootTier ?? '')].join(' ').toLowerCase().includes(t)));
  el('filterPresets').innerHTML = LOOT_FILTER_ORDER.map(id => {
    const f = LOOT_FILTERS[id];
    return tab('preset', id, f.label + (custom[id] ? ' *' : ''), id === preset, f.cls);
  }).join('');
  const categories = ['All', ...new Set(rules.map(r => r.category))];
  el('filterTabs').innerHTML = categories.map(c => tab('category', c, c, category === c)).join('');
  const count = matches.filter(r => passesLootFilter(r.entry)).length;
  el('filterSummary').textContent = `${custom[preset] ? 'Customized' : 'Default'} · ${count} / ${matches.length} enabled`;
  const panel = el('modal-lootFilter');
  panel.querySelector<HTMLButtonElement>('[data-arg="undo"]').disabled = !previous;
  panel.querySelector<HTMLButtonElement>('[data-arg="reset"]').disabled = !custom[preset];
  for (const action of ['show','hide']) {
    const button = panel.querySelector<HTMLButtonElement>(`[data-arg="${action}"]`);
    button.disabled = !matches.length;
    button.textContent = (action === 'show' ? 'Show ' : 'Hide ') + (terms[0] ? 'matches' : category.toLowerCase());
  }
  const groups = new Map<string, typeof matches>();
  for (const rule of matches) {
    if (!groups.has(rule.group)) groups.set(rule.group, []);
    groups.get(rule.group).push(rule);
  }
  list.innerHTML = [...groups].map(([group, entries]) => {
    const shown = entries.filter(r => passesLootFilter(r.entry)).length;
    return `<section><header><h3 class="font-arpg">${group}</h3><span>${shown} / ${entries.length}</span>
      <button class="arpg-btn" data-action="loot-filter" data-arg="group" data-id="${group}" aria-label="${shown ? 'Hide' : 'Show'} ${group}">${shown ? 'Hide' : 'Show'}</button>
      </header><div class="filter-grid">${entries.map(({key, name, entry}) => {
        const on = passesLootFilter(entry);
        const star = entry.item?.fx && state.highlightedUniqueFx.includes(entry.item.fx);
        return `<button data-action="loot-filter" data-arg="toggle" data-id="${key}" aria-label="${group} · ${name}" aria-pressed="${on}">
          <span aria-hidden="true">${on ? '✓' : '–'}</span>${star ? '★ ' : ''}${name}</button>`;
      }).join('')}</div></section>`;
  }).join('') || '<p class="text-center text-slate-400 py-8">No matching drops. Try another name or category.</p>';
  list.scrollTop = top;
}

export function editLootFilter(button:HTMLElement) {
  const { arg, id } = button.dataset;
  const preset = state.lootFilter;
  const custom = state.lootFilterOverrides ??= {};
  if (arg === 'category') {
    category = id;
    search().value = '';
  } else if (arg === 'preset') {
    if (preset !== id) previous = undefined;
    state.lootFilter = id;
  } else if (arg === 'undo' && previous) {
    if (Object.keys(previous).length) custom[preset] = previous;
    else delete custom[preset];
    previous = undefined;
  } else if (arg === 'reset') {
    previous = custom[preset];
    delete custom[preset];
  } else if (['toggle','show','hide','group'].includes(arg)) {
    previous = { ...custom[preset] };
    const rules = custom[preset] ??= {};
    const targets = matches.filter(r => arg === 'toggle' ? r.key === id : arg === 'group' ? r.group === id : true);
    const show = arg === 'show' || (arg !== 'hide' && !targets.some(r => passesLootFilter(r.entry)));
    for (const {key, entry} of targets) {
      if (show === presetAllows(entry, preset)) delete rules[key];
      else rules[key] = show;
    }
    if (!Object.keys(rules).length) delete custom[preset];
  }
  if (arg !== 'category') {
    updateHUD();
    saveGame();
  }
  draw(arg !== 'category');
  const replacement = button.isConnected ? button : Array.from(el('modal-lootFilter').querySelectorAll<HTMLElement>('[data-arg]'))
    .find(b => b.dataset.arg === arg && b.dataset.id === id);
  replacement?.focus({ preventScroll:true });
}
