import { STAT_META } from '../../data/statsMeta';
import { WEAPON_BASES, weapons } from '../../data/weapons';
import { filterRules, gearTargets, validGearRule, RULE_LIMIT, importFilter, exportFilter, type GearRule } from '../../data/lootFilter';
import { LOOT_FILTER_ORDER, LOOT_FILTERS, presetAllows } from '../../engine/loot';
import { state } from '../../state/store';
import { saveGame } from '../../state/save';
import { updateHUD } from '../hud';

const el = (id:string) => document.getElementById(id);
const search = () => el('filterSearch') as HTMLInputElement;
let category = 'All';
let previous: { overrides:Record<string,boolean>; gear:GearRule[]; active:string } | undefined;
let matches: ReturnType<typeof filterRules> = [];

const advanced = 'Bases & Mods';
const sharing = 'Import / Export';
const actions = {highlight:'★ Highlight', show:'Show', hide:'Hide'};
const tiers = ['Any tier','T1','T2 or better','T3 or better','T4 or better','T5 or better'];
const label = (stat:string) => stat === 'effect' ? 'Increased effect of small passives'
  : stat === 'hybridSpell' ? 'Increased Spell Damage and Maximum Mana' : STAT_META[stat]?.label || stat;
const value = (id:string) => (el(id) as HTMLSelectElement).value;
const actionButton = (arg:string, text:string, id = '', disabled = false) =>
  `<button class="arpg-btn" data-action="loot-filter" data-arg="${arg}" data-id="${id}" ${disabled ? 'disabled' : ''}>${text}</button>`;

const jewelTarget = () => value('gearTarget') === 'slot:jewel' || value('gearTarget').startsWith('jewel:');

function modRow() {
  const stats = [...gearTargets().get(value('gearTarget')).stats].sort((a,b) => label(a).localeCompare(label(b)));
  return `<div class="gear-row">
    <select aria-label="Item mod"><option value="">Any mods</option>${stats.map(s => `<option value="${s}">${label(s)}</option>`).join('')}</select>
    <select aria-label="Mod tier" disabled>${tiers.map((t,i) => `<option value="${i}">${t}</option>`).join('')}</select>
  </div>`;
}

export function changeGearCondition(select:HTMLSelectElement) {
  if (select.id === 'gearTarget') {
    el('gearConditions').innerHTML = modRow();
    (el('moreMods') as HTMLButtonElement).disabled = false;
  } else if (select.matches('#gearConditions select:first-child')) {
    const tier = select.nextElementSibling as HTMLSelectElement;
    tier.disabled = !select.value || jewelTarget();
    if (!select.value) tier.selectedIndex = 0;
  } else return;

  const stats = el('gearConditions').querySelectorAll<HTMLSelectElement>('select:first-child');
  const selected = new Set(Array.from(stats, s => s.value).filter(Boolean));
  for (const stat of stats) {
    for (const option of Array.from(stat.options)) {
      option.disabled = !option.selected && selected.has(option.value);
    }
  }
  const count = el('gearCount') as HTMLSelectElement;
  const previous = count.value;
  count.options.length = 1;
  for (let i = 1; i <= selected.size; i++) count.add(new Option('Count: '+i, String(i)));
  count.value = previous && Number(previous) <= selected.size ? previous : '';
  count.disabled = !selected.size;
}

function drawGear(list:HTMLElement, rules:GearRule[]) {
  const targets = gearTargets();
  const options = (prefix:string) => [...targets].filter(([key]) => key.startsWith(prefix))
    .map(([key,t]) => `<option value="${key}">${t.name}</option>`).join('');
  list.innerHTML = `<section><header><h3 class="font-arpg">New gear rule</h3></header>
    <div class="gear-editor">
      <div class="gear-row">
        <select id="gearTarget" aria-label="Equipment, jewel, weapon family or base">
          <optgroup label="Equipment">${options('any')}${options('slot:')}</optgroup>
          <optgroup label="Jewels">${options('jewel:')}</optgroup>
          <optgroup label="Weapon families">${options('type:')}</optgroup>
          ${Object.keys(weapons).map(type => `<optgroup label="${weapons[type][0]} bases">${WEAPON_BASES.filter(b => b.weaponType === type)
            .map(b => `<option value="base:${b.id}">${targets.get('base:'+b.id).name}</option>`).join('')}</optgroup>`).join('')}
        </select>
        <select id="gearAction" aria-label="Rule action">${Object.entries(actions).map(([id,name]) => `<option value="${id}">${name}</option>`).join('')}</select>
      </div>
      <div id="gearConditions"></div>
      <div class="gear-row"><button id="moreMods" class="arpg-btn" data-action="loot-filter" data-arg="more">+ Add another mod</button>
        <select id="gearCount" aria-label="Minimum matching mods" disabled><option value="">Count: All</option></select>
      </div>
      <p>Count sets the minimum number of selected mods that must meet their tier requirements. Choose All to require every selected mod.</p>
      ${actionButton('add',rules.length >= RULE_LIMIT ? 'Rule limit reached' : 'Add rule at top','',rules.length >= RULE_LIMIT)}
      <p>Jewel mods have one tier. All jewels with Any mods includes unique jewels. Other uniques use the Uniques tab.</p>
    </div></section>
    <section><header><h3 class="font-arpg">Priority</h3>First match wins. Other drops use the regular filter.</header>
    ${rules.map((r,i) => `<div class="gear-priority">
      <span><strong class="gear-${r.action}">${i+1}. ${actions[r.action]}</strong> · ${targets.get(r.target).name}${r.mods.length ? ' &middot; Count: '+(r.count ?? 'All') : ''}
      ${r.mods.map(m => `<br>${label(m.stat)} · ${tiers[m.maxTier]}`).join('')}</span>
      ${actionButton('up','Up',String(i),!i)}${actionButton('down','Down',String(i),i === rules.length-1)}
      ${actionButton('remove','Remove',String(i))}</div>`).join('') ||
      '<p class="p-3">No rules yet. Try hiding Any Bow, then add a highlight for a Spine Bow with T1 Increased Weapon Physical Damage.</p>'}
    </section>`;
  el('gearConditions').innerHTML = modRow();
}

function drawSharing(list:HTMLElement, preset:string) {
  list.innerHTML = `<section><header><h3 class="font-arpg">Export active preset</h3>${actionButton('select','Select all')}</header>
    <div class="gear-editor">Copy this code to share your preset, including base and mod rules. Codex stars stay with your character.
    <textarea id="filterExport" aria-label="Export code" readonly></textarea></div></section>
    <section><header><h3 class="font-arpg">Import preset</h3>${actionButton('import','Import')}</header>
    <div class="gear-editor">Import replaces and activates the preset named in the code. You can undo this change.
    <textarea id="filterImport" aria-label="Import code" placeholder="Paste filter code here…" spellcheck="false"></textarea>
    <p id="filterError" role="alert" class="text-red-300"></p></div></section>`;
  (el('filterExport') as HTMLTextAreaElement).value = exportFilter(preset,state.lootFilterOverrides?.[preset],state.lootGearRules?.[preset]);
}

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

// Generic gear tiles edit the fallback even when a priority rule covers the whole slot.
function enabled(entry, key:string) {
  return state.lootFilterOverrides?.[state.lootFilter]?.[key] ?? presetAllows(entry,state.lootFilter);
}

function draw(keepPosition:boolean) {
  const list = el('filterList');
  const top = keepPosition ? list.scrollTop : 0;
  const preset = state.lootFilter;
  const custom = state.lootFilterOverrides || {};
  const gear = state.lootGearRules?.[preset] || [];
  const customized = (id:string) => custom[id] || state.lootGearRules?.[id]?.length;
  const rules = filterRules();
  const terms = search().value.trim().toLowerCase().split(/\s+/);
  matches = rules.filter(r => (category === 'All' || r.category === category)
    && terms.every(t => [r.category, r.group, r.name, r.entry.item?.slot, 'q' + (r.entry.item?.lootTier ?? '')].join(' ').toLowerCase().includes(t)));
  el('filterPresets').innerHTML = LOOT_FILTER_ORDER.map(id => {
    const f = LOOT_FILTERS[id];
    return tab('preset', id, f.label + (customized(id) ? ' *' : ''), id === preset, f.cls);
  }).join('');
  const categories = ['All', ...new Set(rules.map(r => r.category)), advanced, sharing];
  el('filterTabs').innerHTML = categories.map(c => tab('category', c, c, category === c)).join('');
  const count = matches.filter(r => enabled(r.entry,r.key)).length;
  el('filterSummary').textContent = `${customized(preset) ? 'Customized' : 'Default'} · ${count} / ${matches.length} enabled${gear.length ? ' · '+gear.length+' priority rules' : ''}`;
  const panel = el('modal-lootFilter');
  panel.querySelector<HTMLButtonElement>('[data-arg="undo"]').disabled = !previous;
  panel.querySelector<HTMLButtonElement>('[data-arg="reset"]').disabled = !customized(preset);
  const special = category === advanced || category === sharing;
  search().parentElement.classList.toggle('hidden',special);
  if (special) {
    el('filterSummary').textContent = LOOT_FILTERS[preset].label + ' · ' + gear.length + ' gear rules';
    if (category === advanced) drawGear(list,gear);
    else drawSharing(list,preset);
    list.scrollTop = top;
    return;
  }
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
    const shown = entries.filter(r => enabled(r.entry,r.key)).length;
    return `<section><header><h3 class="font-arpg">${group}</h3><span>${shown} / ${entries.length}</span>
      <button class="arpg-btn" data-action="loot-filter" data-arg="group" data-id="${group}" aria-label="${shown ? 'Hide' : 'Show'} ${group}">${shown ? 'Hide' : 'Show'}</button>
      </header><div class="filter-grid">${entries.map(({key, name, entry}) => {
        const on = enabled(entry,key);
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
  const gear = state.lootGearRules ??= {};
  const snapshot = (key:string) => ({overrides:{...custom[key]},gear:[...gear[key] || []], active:preset});
  if (arg === 'select') {
    (el('filterExport') as HTMLTextAreaElement).select();
    return;
  } else if (arg === 'import') {
    const data = importFilter(value('filterImport'), LOOT_FILTER_ORDER);
    if (!data) {
      el('filterError').textContent = 'Invalid or unsupported filter code. Nothing changed.';
      return;
    }
    previous = snapshot(data.preset);
    state.lootFilter = data.preset;
    custom[data.preset] = data.overrides;
    gear[data.preset] = data.gear;
    category = advanced;
  } else if (arg === 'more') {
    const rows = el('gearConditions');
    rows.insertAdjacentHTML('beforeend',modRow());
    (button as HTMLButtonElement).disabled = rows.childElementCount >= (jewelTarget() ? 4 : 6);
    const stat = rows.lastElementChild.querySelector('select');
    changeGearCondition(stat);
    stat.focus();
    return;
  } else if (arg === 'add') {
    const mods = Array.from(el('gearConditions').children).map(row => ({
      stat:row.querySelector('select').value, maxTier:Number(row.querySelector<HTMLSelectElement>('select:last-child').value)
    })).filter(m => m.stat);
    const rule:GearRule = {action:value('gearAction') as GearRule['action'],target:value('gearTarget'),mods};
    if (value('gearCount')) rule.count = Number(value('gearCount'));
    if (!validGearRule(rule) || gear[preset]?.length >= RULE_LIMIT) return;
    previous = snapshot(preset);
    (gear[preset] ??= []).unshift(rule);
  } else if (['remove','up','down'].includes(arg)) {
    previous = snapshot(preset);
    const [rule] = gear[preset].splice(Number(id),1);
    if (arg !== 'remove') gear[preset].splice(Number(id)+(arg === 'up' ? -1 : 1),0,rule);
  } else if (arg === 'category') {
    category = id;
    search().value = '';
  } else if (arg === 'preset') {
    if (preset !== id) previous = undefined;
    state.lootFilter = id;
  } else if (arg === 'undo' && previous) {
    custom[preset] = previous.overrides;
    gear[preset] = previous.gear;
    state.lootFilter = previous.active;
    previous = undefined;
  } else if (arg === 'reset') {
    previous = snapshot(preset);
    delete custom[preset];
    delete gear[preset];
  } else if (['toggle','show','hide','group'].includes(arg)) {
    previous = snapshot(preset);
    const rules = custom[preset] ??= {};
    const targets = matches.filter(r => arg === 'toggle' ? r.key === id : arg === 'group' ? r.group === id : true);
    const show = arg === 'show' || (arg !== 'hide' && !targets.some(r => enabled(r.entry,r.key)));
    for (const {key, entry} of targets) {
      if (show === presetAllows(entry, preset)) delete rules[key];
      else rules[key] = show;
    }
  }
  if (arg !== 'category') {
    for (const key of [preset,state.lootFilter]) {
      if (!gear[key]?.length) delete gear[key];
      if (!Object.keys(custom[key] || {}).length) delete custom[key];
    }
    updateHUD();
    saveGame();
  }
  draw(!['category','import','add'].includes(arg));
  const replacement = button.isConnected ? button : Array.from(el('modal-lootFilter').querySelectorAll<HTMLElement>('[data-arg]'))
    .find(b => b.dataset.arg === arg && b.dataset.id === id);
  replacement?.focus({ preventScroll:true });
}
