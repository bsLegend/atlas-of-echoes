import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }
});
after(() => server.close());

function makeEl() {
  const classes = new Set();
  return {
    value: '',
    innerHTML: '',
    textContent: '',
    dataset: {},
    style: {},
    classList: {
      add(...names) { names.forEach(n => classes.add(n)); },
      remove(...names) { names.forEach(n => classes.delete(n)); },
      toggle(name, force) {
        const next = force === undefined ? !classes.has(name) : Boolean(force);
        if (next) classes.add(name);
        else classes.delete(name);
      },
      contains(name) { return classes.has(name); },
    },
    focus() {},
    blur() {},
    setAttribute() {},
    addEventListener() {},
    getContext() { return {}; },
    querySelectorAll() { return []; },
  };
}

const elements = new Map();
const getEl = id => {
  if (!elements.has(id)) elements.set(id, makeEl());
  return elements.get(id);
};

globalThis.document = {
  getElementById: id => getEl(id),
  createElement: () => makeEl(),
  querySelectorAll: () => [],
  addEventListener() {},
};
globalThis.window = { addEventListener() {} };

const load = path => server.ssrLoadModule('/src/' + path + '.ts');
const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { buyGem, changeActive, changeAura, changeSupport, collectMedium } = await load('state/gems');
const { openGemPicker, closeSupportPicker, chooseGem, editAura, gemTab, renderSkillsModal, setGemShopSearch, setSkillsTab } = await load('ui/modals/skillsModal');

function setupHero() {
  const hero = createNewSave('ranger');
  setState(hero);
  runtime.activeSkillsTab = 'loadout';
  runtime.inspectSkillSlot = 0;

  assert.equal(buyGem('active', 'fireball'), '');
  assert.equal(changeActive(0, hero.gemInventory.at(-1).id), '');
  hero.equippedGems.fireball.active.sockets = 3;
  hero.skillSockets.fireball = 3;

  assert.equal(buyGem('active', 'arc'), '');
  assert.equal(changeActive(1, hero.gemInventory.at(-1).id), '');
  hero.equippedGems.arc.active.sockets = 3;
  hero.skillSockets.arc = 3;

  assert.equal(buyGem('aura', 'grace'), '');
  assert.equal(changeAura(0, hero.gemInventory.at(-1).id), '');
  assert.equal(buyGem('aura', 'determination'), '');
  assert.equal(changeAura(1, hero.gemInventory.at(-1).id), '');
  return hero;
}

const renderedIds = elId => [...getEl(elId).innerHTML.matchAll(/data-id="([^"]+)"/g)].map(m => m[1]);

test('active gem weapon filter follows equipment across My Gems and both shops', async () => {
  const { setCompatibleWeaponOnly } = await load('ui/modals/skillsModal');
  const hero = setupHero();
  hero.equipped.weapon.weaponType = 'bow';
  buyGem('active', 'split_arrow');
  buyGem('active', 'fireball');
  openGemPicker('active', 0);
  assert.ok(renderedIds('supportPickerList').includes('fireball'));
  setCompatibleWeaponOnly(true);
  for (const tab of ['owned', 'buy']) {
    gemTab(tab);
    const ids = renderedIds('supportPickerList');
    assert.ok(ids.includes('split_arrow'));
    assert.ok(!ids.includes('fireball'));
  }
  closeSupportPicker();
  setSkillsTab('shop');
  gemTab('active');
  assert.ok(!renderedIds('gemShopList').includes('fireball'));
  hero.equipped.weapon.weaponType = 'wand_1h';
  setGemShopSearch('fireball');
  assert.ok(renderedIds('gemShopList').includes('fireball'));
  setGemShopSearch('');
  assert.ok(!renderedIds('gemShopList').includes('split_arrow'));
  setCompatibleWeaponOnly(false);
  assert.ok(renderedIds('gemShopList').includes('split_arrow'));
});

test('active skill support picker filters already-equipped supports in owned and shop tabs', () => {
  const hero = setupHero();
  assert.equal(buyGem('support', 'spell_echo'), '');
  const equippedEcho = hero.gemInventory.at(-1).id;
  assert.equal(buyGem('support', 'spell_echo'), '');
  assert.equal(buyGem('support', 'faster_casting'), '');

  runtime.inspectSkillSlot = 0;
  renderSkillsModal();
  const countBefore = Number(getEl('skillInspectorPanel').innerHTML.match(/Manage Supports \((\d+)\)/)?.[1]);
  assert.ok(countBefore > 0);

  assert.equal(changeSupport('fireball', 0, equippedEcho, 'support'), '');

  renderSkillsModal();
  const countAfter = Number(getEl('skillInspectorPanel').innerHTML.match(/Manage Supports \((\d+)\)/)?.[1]);
  assert.equal(countAfter, countBefore - 1);

  for (const slot of [-1, 0]) {
    openGemPicker('support', slot, 'fireball');
    const owned = renderedIds('supportPickerList');
    assert.ok(!owned.includes('spell_echo'));
    assert.ok(owned.includes('faster_casting'));

    gemTab('buy');
    const shop = renderedIds('supportPickerList');
    assert.ok(!shop.includes('spell_echo'));
    assert.ok(shop.includes('faster_casting'));
  }

  openGemPicker('support', -1, 'arc');
  assert.ok(renderedIds('supportPickerList').includes('spell_echo'));
  gemTab('buy');
  assert.ok(renderedIds('supportPickerList').includes('spell_echo'));
});

test('aura support picker filters already-equipped supports in owned and shop tabs', () => {
  const hero = setupHero();
  assert.equal(buyGem('auraSupport', 'amplification'), '');
  const equippedAmp = hero.gemInventory.at(-1).id;
  assert.equal(buyGem('auraSupport', 'amplification'), '');
  assert.equal(buyGem('auraSupport', 'restrain'), '');

  assert.equal(changeSupport('grace', 0, equippedAmp, 'auraSupport'), '');

  for (const slot of [1, 0]) {
    openGemPicker('auraSupport', slot, 'grace');
    const owned = renderedIds('supportPickerList');
    assert.ok(!owned.includes('amplification'));
    assert.ok(owned.includes('restrain'));

    gemTab('buy');
    const shop = renderedIds('supportPickerList');
    assert.ok(!shop.includes('amplification'));
    assert.ok(shop.includes('restrain'));
    assert.ok(shop.includes('conversion'));
  }

  openGemPicker('auraSupport', 0, 'determination');
  assert.ok(renderedIds('supportPickerList').includes('amplification'));
  gemTab('buy');
  assert.ok(renderedIds('supportPickerList').includes('amplification'));
});

test('top-level Gem Shop tab shows purchasable supports and excludes drop-only gems', () => {
  const hero = setupHero();
  assert.equal(buyGem('support', 'spell_echo'), '');
  assert.equal(changeSupport('fireball', 0, hero.gemInventory.at(-1).id, 'support'), '');
  assert.equal(buyGem('auraSupport', 'amplification'), '');
  assert.equal(changeSupport('grace', 0, hero.gemInventory.at(-1).id, 'auraSupport'), '');

  closeSupportPicker();
  setSkillsTab('shop');
  gemTab('support');
  assert.ok(renderedIds('gemShopList').includes('spell_echo'));
  for (const id of ['empower','annihilation','crystalfall','fissure','void_shockwave','greater_multistrike','greater_chain','greater_fork','cull_the_weak']) {
    assert.ok(!renderedIds('gemShopList').includes(id), id);
  }
  assert.ok(renderedIds('gemShopList').includes('archmage'));

  gemTab('auraSupport');
  assert.ok(renderedIds('gemShopList').includes('amplification'));
});

test('Gem Shop search bar filters active, support, and aura gems and supports clearing', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="gemShopSearch"') && html.includes('data-input="gem-shop-search"'));
  assert.ok(html.includes('id="gemShopSearchClear"') && html.includes('data-action="clear-gem-shop-search"'));

  setupHero();
  closeSupportPicker();
  setSkillsTab('shop');
  gemTab('active');
  const allActive = renderedIds('gemShopList');
  assert.ok(allActive.includes('winter_orb') && allActive.includes('fireball'));

  // Active search by name
  setGemShopSearch('winter');
  const winterIds = renderedIds('gemShopList');
  assert.ok(winterIds.includes('winter_orb'));
  assert.ok(!winterIds.includes('fireball'));
  assert.equal(getEl('gemShopSearchClear').classList.contains('hidden'), false);

  // Active search by tag
  setGemShopSearch('channelling');
  assert.ok(renderedIds('gemShopList').includes('winter_orb'));
  assert.ok(!renderedIds('gemShopList').includes('fireball'));

  // Empty result
  setGemShopSearch('zzzzzz');
  assert.equal(renderedIds('gemShopList').length, 0);
  assert.ok(getEl('gemShopList').innerHTML.includes('No matching gems.'));

  // Support search by short code & tag
  gemTab('support');
  setGemShopSearch('gmp');
  assert.ok(renderedIds('gemShopList').includes('gmp'));
  setGemShopSearch('projectile');
  assert.ok(renderedIds('gemShopList').includes('gmp'));

  // Aura search
  gemTab('aura');
  setGemShopSearch('grace');
  const auraIds = renderedIds('gemShopList');
  assert.ok(auraIds.includes('grace'));
  assert.ok(!auraIds.includes('determination'));

  // Clear restores full list and hides clear button
  gemTab('active');
  setGemShopSearch('');
  assert.equal(getEl('gemShopSearch').value, '');
  assert.equal(getEl('gemShopSearchClear').classList.contains('hidden'), true);
  assert.deepEqual(renderedIds('gemShopList'), allActive);
});

test('support and aura support gems have no level labels or Uncut level-up button', () => {
  const hero = setupHero();
  closeSupportPicker();
  setSkillsTab('shop');

  gemTab('active');
  assert.ok(getEl('gemShopList').innerHTML.includes('Lv.'));
  assert.ok(getEl('gemShopList').innerHTML.includes('Buy · Free'));
  assert.ok(!getEl('gemShopList').innerHTML.includes('Uncut'));
  gemTab('aura');
  assert.ok(getEl('gemShopList').innerHTML.includes('Lv.'));
  gemTab('support');
  assert.ok(!getEl('gemShopList').innerHTML.includes('Lv.'));
  gemTab('auraSupport');
  assert.ok(!getEl('gemShopList').innerHTML.includes('Lv.'));
  assert.ok(getEl('gemShopList').innerHTML.includes('20%'));
  assert.ok(getEl('gemShopList').innerHTML.includes('25%'));
  assert.ok(getEl('gemShopList').innerHTML.includes('100%'));

  assert.equal(buyGem('auraSupport', 'amplification'), '');
  assert.equal(changeSupport('grace', 0, hero.gemInventory.at(-1).id, 'auraSupport'), '');

  setSkillsTab('auras');
  const auraHtml = getEl('auraGrid').innerHTML;
  assert.ok(auraHtml.includes('Aura Amplification'));
  assert.ok(auraHtml.includes('20%'));
  assert.ok(!auraHtml.includes('Aura Amplification Lv.'));
  assert.ok(!auraHtml.includes('level-aura-support'));
  assert.ok(!auraHtml.includes('Uncut'));

  editAura('level-aura-support', 'amplification', 0);
  assert.ok(!('uncut_gem' in hero.currencies));
});

test('curse picker enforces mutually exclusive modes and Mark-only triggers',()=>{
  const hero=setupHero();
  for(const key of ['hextouch','blasphemy','impending_doom','hex_bloom','cursed_ground','mark_on_hit']) buyGem('support',key);
  buyGem('active','despair');
  changeActive(0,hero.gemInventory.at(-1).id);
  changeSupport('despair',0,hero.gemInventory.find(g=>g.gemId==='blasphemy').id);
  openGemPicker('support',1,'despair');
  for(const key of ['hextouch','impending_doom','hex_bloom','cursed_ground','mark_on_hit']) assert.ok(!renderedIds('supportPickerList').includes(key));
  closeSupportPicker();
  openGemPicker('support',0,'despair');
  assert.ok(renderedIds('supportPickerList').includes('hextouch'));
  closeSupportPicker();
  buyGem('active','assassins_mark');
  changeActive(1,hero.gemInventory.at(-1).id);
  openGemPicker('support',0,'assassins_mark');
  assert.deepEqual(renderedIds('supportPickerList'),['mark_on_hit']);
  closeSupportPicker();
});

test('activation mediums equip inside support sockets without the old separate panel', () => {
  const hero = setupHero();
  const medA = { uid:'med_ui_a', mediumId:'rhythm', tier:2, triggerInterval:0.8, moveDmgPerStep:2, moveDmgCap:14 };
  const medB = { uid:'med_ui_b', mediumId:'wind_rhythm', tier:1, baseCooldown:0.6, castSpeedToCdr:0.8 };
  assert.equal(collectMedium(medA), '');
  assert.equal(collectMedium(medB), '');

  runtime.inspectSkillSlot = 0;
  renderSkillsModal();
  const inspector = getEl('skillInspectorPanel').innerHTML;
  assert.ok(!inspector.includes('medium-list'));
  assert.ok(!inspector.includes('select-medium'));

  openGemPicker('support', 0, 'fireball');
  assert.ok(renderedIds('supportPickerList').includes('rhythm'));
  assert.ok(renderedIds('supportPickerList').includes('wind_rhythm'));
  gemTab('buy');
  assert.ok(!renderedIds('supportPickerList').includes('rhythm'));
  gemTab('owned');

  const idxA = hero.gemInventory.findIndex(g => g.id === medA.uid);
  chooseGem('rhythm', idxA);
  assert.equal(hero.equippedGems.fireball.supports[0].kind, 'medium');
  assert.equal(hero.equippedGems.fireball.supports[0].id, medA.uid);
  assert.ok(getEl('skillInspectorPanel').innerHTML.includes('[T2] Rhythm'));

  // Socket 1 must hide all mediums because a skill allows only 1 Activation Medium.
  openGemPicker('support', 1, 'fireball');
  assert.ok(!renderedIds('supportPickerList').includes('wind_rhythm'));
  closeSupportPicker();

  // Changing socket 0 offers the other medium to swap in.
  openGemPicker('support', 0, 'fireball');
  assert.ok(renderedIds('supportPickerList').includes('wind_rhythm'));
  closeSupportPicker();
});
