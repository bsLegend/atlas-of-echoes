import { ARMOR_BASES } from '../../data/armorBases';
import { bases as jewels, sizes, themes } from '../../data/jewels';
import { combinedStats, covers, DEFENSE_NAMES, gearTargets, placeRule, RULE_LIMIT, ruleTargets, shadowedBy, validGearRule, type GearRule } from '../../data/lootFilter';
import { tagsForStats, type ModTag } from '../../data/modTags';
import { STAT_META } from '../../data/statsMeta';
import { isTwoHanded, WEAPON_BASES, weapons } from '../../data/weapons';
import { itemIcon } from '../../state/items';
import { gearBases } from '../gearBases';

type Action = GearRule['action'];
type Step = 'type' | 'base' | 'mods';
const actions: Record<Action, { icon:string; name:string; hint:string }> = {
  highlight:{ icon:'★', name:'Highlight', hint:'Show with a golden label' },
  show:{ icon:'✓', name:'Show', hint:'Always show' },
  hide:{ icon:'✕', name:'Hide', hint:'Never show' }
};
const tiers = ['Any','T1','T2+','T3+','T4+','T5+'];

/** The rule being built. `editing` is the index of the saved rule it replaces. */
let draft: { targets:string[]; mods:GearRule['mods']; count?:number; editing?:number };
let step: Step, type = '', lastView = '';

export function resetGear() {
  draft = { targets:[], mods:[] };
  step = 'type';
  type = lastView = '';
}
resetGear();

const weaponTypes = Object.keys(weapons);
const everything = ['any','slot:weapon','slot:offhand','slot:jewel'];
const groups: [string, string[]][] = [
  ['One-handed', weaponTypes.filter(t => !isTwoHanded(t)).map(t => 'type:'+t)],
  ['Two-handed', weaponTypes.filter(isTwoHanded).map(t => 'type:'+t)],
  ['Off-hand', ['offhand:shield','offhand:focus','offhand:quiver']],
  ['Armor', ['slot:helm','slot:chest','slot:gloves','slot:boots']],
  ['Jewelry', ['slot:amulet','slot:ring','slot:belt']],
  ['Jewels', [...jewels,...sizes].map(j => 'jewel:'+j)],
  ['Everything', everything]
];

/** The bases of an item type, split into short sections. Empty for types with a single base. */
function sections(id:string): [string, string[]][] {
  const [kind,key] = id.split(':');
  if (kind === 'type') {
    const family = WEAPON_BASES.filter(b => b.weaponType === key);
    const pick = (attack:boolean) => family.filter(b => !!b.cannotRollCaster === attack).map(b => 'base:'+b.id);
    return pick(true).length ? [['Caster bases',pick(false)],['Attack bases',pick(true)]] : [['Bases',pick(false)]];
  }
  if (kind === 'jewel') {
    const ids = Object.keys(themes).filter(k => themes[k].size === key).map(k => 'cluster:'+k);
    return ids.length ? [['Passive types',ids]] : [];
  }
  const slot = id === 'offhand:shield' ? 'offhand' : kind === 'slot' && key !== 'offhand' ? key : '';
  return Object.entries(DEFENSE_NAMES).flatMap(([defense,name]): [string,string[]][] => {
    const ids = ARMOR_BASES.filter(b => b.slot === slot && b.defenseBase === defense).map(b => 'base:'+b.id);
    return ids.length ? [[name,[`armor:${slot}:${defense}`,...ids]]] : [];
  });
}

const typeOf = (id:string) => groups.flatMap(([,ids]) => ids).find(t => !everything.includes(t) && covers(t,id) && sections(t).length) || '';
const name = (id:string) => gearTargets().get(id).name;
const shortName = (id:string) => name(id).replace(/^Any (?!gear)/,'').replace(' Cluster Jewel',' Cluster');
const label = (stat:string) => stat === 'effect' ? 'Increased effect of small passives'
  : stat === 'hybridSpell' ? 'Increased Spell Damage and Maximum Mana' : (STAT_META[stat]?.label || stat).replace(/^to /,'');
const onlyJewels = (ids:string[]) => ids.length > 0 && ids.every(id => covers('slot:jewel',id));
const names = (rule:GearRule) => ruleTargets(rule).map(name).join(', ');
const details = new Map(gearBases.map(b => [b.id, b]));
const detail = (id:string) => details.get(id.startsWith('cluster:') ? 'cluster_'+id.slice(8) : id.replace('base:',''));

const button = (arg:string, id:string|number, text:string, cls = '', attrs = '') =>
  `<button data-action="loot-filter" data-arg="g-${arg}" data-id="${id}" class="${cls}" ${attrs}>${text}</button>`;

function icon(id:string) {
  if (id === 'any') return '<span class="gf-icon"><span>\uE12C</span></span>';
  const slotOf = [id,...gearTargets().get(id).within].find(t => t.startsWith('slot:')).slice(5);
  const find = (kind:string) => [id,...gearTargets().get(id).within].find(t => t.startsWith(kind+':'))?.split(':')[1];
  const art = id === 'slot:jewel' ? { jewel:'Prismatic' }
    : { slot:slotOf, weaponType:find('type'), offhandType:find('offhand'), jewel:find('jewel') };
  const { src, fallback } = itemIcon(art as any);
  return `<span class="gf-icon"><img src="${src}" alt="" data-img-fallback="next"><span style="display:none">${fallback}</span></span>`;
}

const decidedBy = (id:string, rules:GearRule[]) => rules.findIndex(r => !r.mods.length && ruleTargets(r).some(t => covers(t,id)));

/** One icon per kind of item, so three helmets share one. */
function icons(ids:string[]) {
  const kinds = [...new Set(ids.map(icon))];
  return `<span class="gf-icons">${kinds.slice(0,3).join('')}${kinds.length > 3 ? `<small>+${kinds.length-3}</small>` : ''}</span>`;
}

/** Icons for the rules on this tile, or a faded one when a broader rule decides it. */
function badges(id:string, rules:GearRule[], exact:boolean) {
  const own = rules.filter(r => ruleTargets(r).some(t => exact ? t === id : covers(id,t)));
  if (own.length) return Object.keys(actions).map((a:Action) => {
    const count = own.filter(r => r.action === a).length;
    return count ? `<i class="gf-badge gf-${a}" title="${count} ${actions[a].name} rule${count > 1 ? 's' : ''}">${actions[a].icon}${count > 1 ? count : ''}</i>` : '';
  }).join('');
  const i = decidedBy(id,rules);
  return i < 0 ? '' : `<i class="gf-badge gf-inherited gf-${rules[i].action}" title="From rule ${i+1}: ${actions[rules[i].action].name} ${names(rules[i])}">${actions[rules[i].action].icon}</i>`;
}

function tile(id:string, rules:GearRule[], exact = true) {
  const info = detail(id);
  const defense = /^(?:armor:\w+:|base:\w+?_)(str|dex|int)(?:_\d)?$/.exec(id)?.[1];
  const decided = rules[decidedBy(id,rules)]?.action;
  const more = !exact && sections(id).length;
  const sub = !info || id.startsWith('cluster:') ? '' :
    `<small>iLvl ${info.minILvl}${info.maxILvl ? '–'+info.maxILvl : '+'}</small><small>${info.stats[0].replace('Physical Damage:','Phys').replace('Energy Shield:','ES').replace(':','')}</small>`;
  const text = !exact ? shortName(id) : id.startsWith('armor:') ? 'Any '+DEFENSE_NAMES[defense]
    : id.startsWith('cluster:') ? themes[id.slice(8)].label : name(id);
  const inside = more ? draft.targets.filter(t => covers(id,t)).length : 0;
  const chosen = inside > 0 || draft.targets.includes(id);
  return button(more ? 'open' : 'pick', id, `${icon(id)}<span class="gf-name">${text}${sub}${inside ? `<small>${inside} selected</small>` : ''}</span>
    <span class="gf-badges">${badges(id,rules,exact)}</span>${more ? '<span class="gf-more" aria-hidden="true">›</span>' : ''}`,
    `gf-tile ${defense ? 'gf-'+defense : ''} ${decided ? 'gf-is-'+decided : ''}`,
    `aria-pressed="${chosen}" title="${[name(id),...(info ? [...info.stats,...info.implicits] : [])].join('\n')}"`);
}

const section = (title:string, body:string, cls = '') => `<div class="gf-group ${cls}"><h4>${title}</h4><div class="gf-tiles">${body}</div></div>`;

function typeView(rules:GearRule[]) {
  return groups.map(([title,ids]) => section(title, ids.map(id => tile(id,rules,ids === everything)).join(''),'gf-types')).join('')
    + '<p>Rules cover Normal, Magic and Rare gear. Uniques have their own tab, but All jewels without mods also covers unique jewels.</p>';
}

function baseView(rules:GearRule[]) {
  return '<p class="gf-hint">Select as many bases as you like, also from other item types.</p>' + section('All', tile(type,rules)) + sections(type).map(([title,ids]) =>
    section(title, ids.map(id => tile(id,rules)).join(''))).join('');
}

function searchView(rules:GearRule[], terms:string[]) {
  const found = [...gearTargets()].filter(([,t]) => terms.every(term => t.name.toLowerCase().includes(term))).map(([id]) => id);
  return found.length ? section(`${found.length} found`, found.map(id => tile(id,rules)).join(''))
    : '<p class="gf-empty">No base has that name.</p>';
}

const notables = new Set(Object.values(themes).flatMap(t => Object.keys(t.notables)));
// The first matching group wins.
const modGroups: [string, ModTag[]][] = [
  ['Attributes',['attribute']], ['Resistances',['resistance']], ['Skill levels',['gem']], ['Critical strikes',['crit']],
  ['Damage',['damage']], ['Speed',['speed']], ['Life and mana',['life','mana']], ['Defenses',['defense']]
];
function modGroup(stat:string) {
  if (notables.has(stat)) return 'Notables';
  const tags = tagsForStats(stat);
  return modGroups.find(([,wanted]) => wanted.some(t => tags.includes(t)))?.[0] || 'Other';
}

const modLimit = () => onlyJewels(draft.targets) ? 4 : 6;

/** Selected targets that can never roll enough of the picked mods. */
function impossible() {
  const needed = draft.count ?? draft.mods.length;
  return draft.targets.filter(id => draft.mods.filter(m => gearTargets().get(id).stats.has(m.stat)).length < needed);
}

function modView(terms:string[]) {
  const picked = new Set(draft.mods.map(m => m.stat));
  const full = picked.size >= modLimit();
  const { targets } = draft;
  const rollable = (stat:string) => targets.filter(id => gearTargets().get(id).stats.has(stat));
  const stats = [...combinedStats(targets)].filter(s => terms.every(t => label(s).toLowerCase().includes(t)))
    .sort((a,b) => label(a).localeCompare(label(b)));
  const chosen = draft.mods.map(m => `<div class="gf-mod"><strong>${label(m.stat)}</strong>
    ${onlyJewels(targets) ? '' : `<span class="gf-seg" role="group" aria-label="Tier of ${label(m.stat)}">${tiers.map((t,i) =>
      button('tier', i+':'+m.stat, t, '', `aria-pressed="${m.maxTier === i}" title="${i ? i === 1 ? 'Only the best tier' : `Tier ${i} or better` : 'Any tier'}"`)).join('')}</span>`}
    ${button('mod',m.stat,'✕','gf-x',`aria-label="Remove ${label(m.stat)}"`)}</div>`).join('');
  const need = draft.mods.length < 2 ? '' : `<div class="gf-mod"><span>How many of these must an item have?</span>
    <span class="gf-seg" role="group" aria-label="Required mods">${draft.mods.map((_,i) => {
      const last = i === draft.mods.length-1;
      return button('count', last ? '' : i+1, last ? 'All' : 'At least '+(i+1), '', `aria-pressed="${(draft.count ?? '') === (last ? '' : i+1)}"`);
    }).join('')}</span></div>`;
  const partial = stats.some(s => rollable(s).length < targets.length);
  const chip = (s:string) => {
    const on = rollable(s);
    const some = on.length < targets.length;
    return button('mod', s, label(s) + (some ? ` <small>${on.length} of ${targets.length}</small>` : ''), some ? 'gf-partial' : '',
      `aria-pressed="${picked.has(s)}" ${some ? `title="Only on ${on.map(name).join(', ')}"` : ''} ${full && !picked.has(s) ? 'disabled' : ''}`);
  };
  return `<div class="gf-group gf-picked"><h4>Required mods · ${picked.size} / ${modLimit()}</h4>${chosen + need || '<p>None. The rule matches with any mods. Pick mods below to narrow it down. T1 is the best tier.</p>'}</div>`
    + (partial ? `<p class="gf-hint">You selected ${targets.length} item types or bases. A dashed mod can only roll on some of them.</p>` : '')
    + ['Notables',...modGroups.map(([title]) => title),'Other'].map(title => {
      const own = stats.filter(s => modGroup(s) === title);
      return own.length ? `<div class="gf-group"><h4>${title}</h4><div class="gf-chips">${own.map(chip).join('')}</div></div>` : '';
    }).join('') + (stats.length ? '' : '<p class="gf-empty">No mod has that name.</p>');
}

const modText = (m:GearRule['mods'][number], jewel:boolean) =>
  `<span class="gf-chip">${jewel || !m.maxTier ? '' : `<b>${tiers[m.maxTier]}</b> `}${label(m.stat)}</span>`;
const needText = (mods:GearRule['mods'], count?:number) => mods.length < 2 ? '' :
  `<small>Needs ${!count || count >= mods.length ? 'all of' : `at least ${count} of`}</small>`;

function builder(rules:GearRule[]) {
  const { targets, mods, count, editing } = draft;
  const edited = rules[editing]?.action;
  const never = impossible();
  const warning = never.length ? `<div class="gf-never gf-warn">⚠ Never matches ${never.map(name).join(', ')}, which cannot roll ${draft.count ? 'enough' : 'all'} of these mods.</div>` : '';
  const full = editing === undefined && rules.length >= RULE_LIMIT;
  const text = !targets.length ? '<span>Pick one or more items above, then choose what happens to them.</span>'
    : `${icons(targets)}<div class="gf-draft">${editing === undefined ? '' : `<strong>Rule ${editing+1}</strong> `}${targets.map(id =>
        button('pick',id,`${name(id)} <span aria-hidden="true">✕</span>`,'gf-target',`aria-label="Deselect ${name(id)}"`)).join('')}
      <div>${mods.length ? needText(mods,count)+mods.map(m => modText(m,onlyJewels(targets))).join('') : '<small>With any mods</small>'}</div></div>`;
  return `${warning}<div class="gf-build">${text}<div class="gf-actions">
    ${targets.length || editing !== undefined ? button('cancel','',editing === undefined ? 'Clear' : 'Cancel','arpg-btn') : ''}
    ${targets.length && step !== 'mods' ? button('step','mods',mods.length ? 'Change mods' : '+ Require mods','arpg-btn') : ''}
    ${Object.entries(actions).map(([a,{icon,name,hint}]) =>
      button('save', a, `${icon} ${name}`, `gf-act gf-${a}`, `title="${full ? 'Rule limit reached' : hint}" ${edited ? `aria-pressed="${edited === a}"` : ''} ${targets.length && !full ? '' : 'disabled'}`)).join('')}
    </div></div>`;
}

function ruleCard(rule:GearRule, i:number, rules:GearRule[]) {
  const { icon:sign, name:verb } = actions[rule.action];
  const blocker = shadowedBy(rules,i);
  const about = `rule ${i+1}, ${verb} ${names(rule)}`;
  const targets = ruleTargets(rule);
  return `<li class="gf-rule gf-is-${rule.action} ${blocker < 0 ? '' : 'gf-dead'}" ${draft.editing === i ? 'aria-current="true"' : ''}>
    ${button('edit', i, `<b class="gf-num">${i+1}</b>${icons(targets)}<span class="gf-name"><em class="gf-${rule.action}">${sign} ${verb}</em>
      ${targets.map(id => `<strong>${name(id)}</strong>`).join('')}${needText(rule.mods,rule.count)}${rule.mods.map(m => modText(m,onlyJewels(targets))).join('')}
      ${blocker < 0 ? '' : `<small class="gf-warn">⚠ No effect. Rule ${blocker+1} already decides these items.</small>`}</span>`, 'gf-open', `aria-label="Edit ${about}"`)}
    <span class="gf-tools">${button('up',i,'▲','',`aria-label="Move up ${about}" title="Higher priority" ${i ? '' : 'disabled'}`)}
      ${button('down',i,'▼','',`aria-label="Move down ${about}" title="Lower priority" ${i === rules.length-1 ? 'disabled' : ''}`)}
      ${button('remove',i,'✕','gf-x',`aria-label="Remove ${about}" title="Remove"`)}</span></li>`;
}

export function gearSearchHint() {
  return step === 'mods' ? 'Search mods…' : 'Search all bases…';
}

export function drawGear(list:HTMLElement, rules:GearRule[], terms:string[], preset:string) {
  const words = terms.filter(Boolean);
  const view = [step,type,step === 'mods' ? '' : words.join(' ')].join('|');
  const scroll = (cls:string) => list.querySelector(cls)?.scrollTop || 0;
  const top = view === lastView ? scroll('.gf-view') : 0, rulesTop = scroll('.gf-list');
  lastView = view;
  const pickedHeight = () => list.querySelector('.gf-picked')?.clientHeight || 0;
  const before = pickedHeight();
  const steps: [Step,string,boolean][] = [
    ['type','Item type',true], ['base',type ? shortName(type)+' bases' : 'Base',!!type], ['mods','Mods (optional)',draft.targets.length > 0]
  ];
  list.innerHTML = `<div class="gf-main">
      <div class="gf-steps">${steps.map(([id,text,open],i) =>
        button('step',id,`<b>${i+1}</b> ${text}`,'',`aria-pressed="${step === id}" ${open ? '' : 'disabled'}`)).join('')}</div>
      <div class="gf-view">${step === 'mods' ? modView(words) : words.length ? searchView(rules,words) : step === 'base' ? baseView(rules) : typeView(rules)}</div>
      ${builder(rules)}
    </div>
    <aside class="gf-rules" aria-label="Active rules"><div class="gf-head"><h3 class="font-arpg">Active rules · ${rules.length}</h3>
      <small>The first matching rule wins. Click a rule to edit it.</small></div>
      <ol class="gf-list">${rules.map(ruleCard).join('') || '<li class="gf-empty">No rules yet.<br>Pick a base and press Highlight, Show or Hide.</li>'}</ol>
      <small class="gf-foot">All other drops follow the ${preset} preset.</small></aside>`;
  // Keep the mod under the cursor in place when a picked mod adds a row above it.
  list.querySelector('.gf-view').scrollTop = top && step === 'mods' ? top + pickedHeight() - before : top;
  list.querySelector('.gf-list').scrollTop = rulesTop;
}

/** Handle a click in the tab. Returns the new rules when they changed. */
export function editGear(arg:string, id:string, rules:GearRule[]): GearRule[] | undefined {
  const i = Number(id);
  switch (arg) {
    case 'g-step': step = id as Step; break;
    case 'g-open':
      type = id;
      step = 'base';
      break;
    case 'g-pick': {
      // A broader choice replaces the narrower ones inside it, and the other way round.
      draft.targets = draft.targets.includes(id) ? draft.targets.filter(t => t !== id)
        : [...draft.targets.filter(t => !covers(id,t) && !covers(t,id)),id];
      const stats = combinedStats(draft.targets), jewels = onlyJewels(draft.targets);
      draft.mods = draft.mods.filter(m => stats.has(m.stat)).slice(0,modLimit()).map(m => jewels ? {...m,maxTier:0} : m);
      if (!draft.targets.length && step === 'mods') step = type ? 'base' : 'type';
      break;
    }
    case 'g-mod':
      if (draft.mods.some(m => m.stat === id)) draft.mods = draft.mods.filter(m => m.stat !== id);
      else if (draft.mods.length < modLimit()) draft.mods = [...draft.mods,{stat:id,maxTier:0}];
      break;
    case 'g-tier': {
      const stat = id.slice(2);
      draft.mods = draft.mods.map(m => m.stat === stat ? {...m,maxTier:Number(id[0])} : m);
      break;
    }
    case 'g-count': draft.count = i || undefined; break;
    case 'g-edit': {
      const { mods, count } = rules[i];
      draft = { targets:ruleTargets(rules[i]), mods, count, editing:i };
      type = typeOf(draft.targets[0]);
      step = mods.length ? 'mods' : type ? 'base' : 'type';
      break;
    }
    case 'g-cancel':
      draft = { targets:[], mods:[] };
      step = type ? 'base' : 'type';
      break;
    case 'g-save': {
      const [target,...also] = draft.targets;
      const rule: GearRule = { action:id as Action, target, mods:draft.mods };
      if (also.length) rule.also = also;
      if (draft.count < draft.mods.length) rule.count = draft.count;
      const { editing } = draft;
      if (!validGearRule(rule) || (editing === undefined && rules.length >= RULE_LIMIT)) return;
      // Stay on the same bases page, ready for the next rule.
      draft = { targets:[], mods:[] };
      step = type ? 'base' : 'type';
      return editing === undefined ? placeRule(rules,rule) : rules.map((r,n) => n === editing ? rule : r);
    }
    case 'g-remove': case 'g-up': case 'g-down': {
      delete draft.editing;
      const next = [...rules];
      const [rule] = next.splice(i,1);
      if (arg !== 'g-remove') next.splice(i+(arg === 'g-up' ? -1 : 1),0,rule);
      return next;
    }
  }
  if (draft.count >= draft.mods.length) delete draft.count;
}
