import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const load = name => server.ssrLoadModule('/src/' + name + '.ts');
const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { createNewSave, migrateSave } = await load('state/save');
const { setState } = await load('state/store');
const { passesLootFilter, LOOT_FILTER_ORDER, stackNewPickups } = await load('engine/loot');
const { filterRules, filterKey } = await load('data/lootFilter');
const { on, off } = await load('events');

test('existing preset thresholds survive migration', () => {
  setState(migrateSave(createNewSave('ranger')));
  const allowed = entry => LOOT_FILTER_ORDER.filter(id => passesLootFilter(entry,id));
  const gear = (rarity,lootTier) => allowed({kind:'item',item:{rarity,lootTier}});
  assert.deepEqual(gear('normal',1), ['all']);
  assert.deepEqual(gear('magic',4), ['all','magic+','rare+']);
  for (let tier=1;tier<=5;tier++) {
    assert.deepEqual(gear('rare',tier),LOOT_FILTER_ORDER.slice(0,Math.min(6,tier+2)));
  }
  assert.deepEqual(allowed({kind:'currency',curId:'alchemy'}),['all','magic+','rare+','t0_currency']);
  assert.deepEqual(allowed({kind:'currency',curId:'chaos'}),['all','magic+','rare+','strict','t0_currency']);
  assert.deepEqual(allowed({kind:'item',item:{rarity:'unique',utier:0}}),LOOT_FILTER_ORDER);
});

test('each rule independently overrides its preset and survives a save round trip', () => {
  const hero = createNewSave('ranger');
  setState(hero);
  const rules = filterRules();
  assert.equal(new Set(rules.map(r=>r.key)).size,rules.length);
  const strict = Object.fromEntries(rules.map(r=>[r.key,!passesLootFilter(r.entry,'strict')]));
  hero.lootFilterOverrides = { strict, invalid:strict, all:{'currency:chaos':'false',unknown:true} };
  hero.lootFilter = 'strict';
  const restored = migrateSave(JSON.parse(JSON.stringify(hero)));
  setState(restored);
  assert.deepEqual(restored.lootFilterOverrides,{strict});
  for (const {entry,key} of rules) {
    assert.equal(passesLootFilter(entry),strict[key],key);
    assert.ok(passesLootFilter(entry,'all'));
  }
  const ring = slot => filterKey({kind:'item', item:{rarity:'rare',slot,lootTier:4}});
  assert.equal(ring('ring1'),ring('ring2'));
});

test('explicit hides override Codex highlights and suppress chase notices without deleting loot', () => {
  const hero = createNewSave('ranger');
  setState(hero);
  const {entry,key} = filterRules().find(r=>r.entry.item?.utier===3);
  hero.lootFilter = 't0_currency';
  assert.equal(passesLootFilter(entry),false);
  hero.highlightedUniqueFx = [entry.item.fx];
  assert.ok(passesLootFilter(entry));
  hero.lootFilterOverrides = {t0_currency:{[key]:false,'currency:mirror':false}};
  assert.equal(passesLootFilter(entry),false);
  const drops = [{kind:'currency',curId:'mirror',amt:1,t:0}];
  const announce = () => assert.fail('hidden chase announced');
  on('chase-drop',announce);
  try { stackNewPickups(drops); } finally { off('chase-drop',announce); }
  assert.equal(drops.length,1);
  delete hero.lootFilterOverrides.t0_currency;
  assert.ok(passesLootFilter(entry));
  assert.ok(passesLootFilter(drops[0]));
});
