import { after, test } from 'node:test';
import assert from 'node:assert/strict';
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
const { buyGem, changeActive, changeAura, changeSupport } = await load('state/gems');
const { openGemPicker, closeSupportPicker, gemTab, renderSkillsModal, setSkillsTab } = await load('ui/modals/skillsModal');

function setupHero() {
  const hero = createNewSave('ranger');
  hero.currencies.uncut_gem = 50;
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

test('top-level Gem Shop tab still shows all support and aura support gems', () => {
  const hero = setupHero();
  assert.equal(buyGem('support', 'spell_echo'), '');
  assert.equal(changeSupport('fireball', 0, hero.gemInventory.at(-1).id, 'support'), '');
  assert.equal(buyGem('auraSupport', 'amplification'), '');
  assert.equal(changeSupport('grace', 0, hero.gemInventory.at(-1).id, 'auraSupport'), '');

  closeSupportPicker();
  setSkillsTab('shop');
  gemTab('support');
  assert.ok(renderedIds('gemShopList').includes('spell_echo'));

  gemTab('auraSupport');
  assert.ok(renderedIds('gemShopList').includes('amplification'));
});
