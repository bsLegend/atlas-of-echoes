import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const load = name => server.ssrLoadModule('/src/' + name + '.ts');
const canvas = { getContext:()=>({}), style:{}, classList:{add(){},remove(){},contains:()=>false}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { createNewSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { makeItem, normalizeItem, uniqueAffixes } = await load('state/items');
const { canApplyOrbToItem, getHinekoraPreview, renderCraftBench, showHinekoraPreviewTooltip, applyForeseenSnapshot, applyOrbMutation } = await load('ui/modals/crafting');

test("Death's Opus keeps foreseen local rolls, implicit and DPS after reload", () => {
  const hero = createNewSave('ranger');
  setState(hero);
  const item = makeItem('weapon','unique',85,0,{uniqueId:'deaths_opus'});
  hero.inventory = [item];
  runtime.craftTarget = {loc:'inv',key:0};
  runtime.craftOpen = true;
  runtime.hinekoraSelectedOrb = 'volatile_vaal';
  item.foreseeing = {seed:2,previews:{}};
  showHinekoraPreviewTooltip();
  assert.match(canvas.innerHTML,/DESTROY this item/);
  assert.doesNotMatch(canvas.innerHTML,/FORESEEN OUTCOME/);
  item.foreseeing = {seed:1,previews:{}};
  const preview = getHinekoraPreview(item,'volatile_vaal');
  assert.equal(preview.volatileDestroyed,false);
  const result = preview.outcomeItem;
  assert.equal(item.mods[0].val,125);
  assert.equal(result.mods[0].val,119);
  assert.notEqual(result.totalDps,item.totalDps);
  assert.notEqual(result.implicits[0].val,item.implicits[0].val);
  renderCraftBench();
  assert.match(canvas.innerHTML.split('id="hinekoraWindow"')[1],/119% Increased Physical Damage/);
  showHinekoraPreviewTooltip();
  assert.match(canvas.innerHTML,/119% Increased Physical Damage/);
  applyForeseenSnapshot(item,result);
  item.foreseeing = null;
  const saved = normalizeItem(JSON.parse(JSON.stringify(item)));
  for (const key of ['mods','stats','implicits','totalDps','baseCrit','aps']) assert.deepEqual(saved[key],result[key]);
  assert.ok(!uniqueAffixes(saved).lines.includes('125% Increased Physical Damage'));
  runtime.hinekoraSelectedOrb = null;
});

test('unlocked Volatile Vaals also scale weapons with only local stats', t => {
  const item = makeItem('weapon','unique',85,0,{uniqueId:'paradoxica'});
  const before = item.totalDps;
  t.mock.method(Math,'random',()=>0.99);
  assert.equal(applyOrbMutation(item,'volatile_vaal').volatileDestroyed,false);
  assert.ok(normalizeItem(item).totalDps > before);
});

test('Foresight marks only the affected affix when switching orbs without spending the lock', () => {
  const hero = createNewSave('ranger');
  setState(hero);
  const item = makeItem('weapon','rare',85,0,{weaponType:'bow'});
  item.mods = item.mods.slice(0,4);
  item.foreseeing = {seed:123,previews:{}};
  hero.inventory = [item];
  runtime.craftTarget = {loc:'inv',key:0};
  runtime.craftOpen = true;
  for (const [orb,marker] of [['exalted','Added'],['annulment','Removed'],['fracturing','Changed']]) {
    runtime.hinekoraSelectedOrb = orb;
    renderCraftBench();
    const summary = canvas.innerHTML.split('id="hinekoraWindow"')[1];
    assert.deepEqual(summary.match(/foresight-\w+/g),['foresight-'+marker]);
    showHinekoraPreviewTooltip();
    assert.deepEqual(canvas.innerHTML.match(/foresight-\w+/g),['foresight-'+marker]);
    assert.equal(item.mods.length,4);
    assert.ok(item.foreseeing);
  }
  runtime.hinekoraSelectedOrb = null;
  renderCraftBench();
  assert.doesNotMatch(canvas.innerHTML,/foresight-/);
});

for (const bone of ['abyss_bone', 'ancient_bone']) {
  test(bone + ' previews one eligible removal and keeps Well of Souls choices hidden', () => {
    const hero = createNewSave('ranger');
    setState(hero);
    const item = makeItem('weapon', 'rare', 85, 0, {weaponType:'axe_2h'});
    item.mods[0].fractured = true;
    item.foreseeing = {seed:123, previews:{}};
    hero.inventory = [item];
    hero.currencies[bone] = 1;
    runtime.craftTarget = {loc:'inv', key:0};
    runtime.craftOpen = true;
    runtime.hinekoraSelectedOrb = bone;
    renderCraftBench();
    const summary = canvas.innerHTML.split('id="hinekoraWindow"')[1];
    assert.deepEqual(summary.match(/foresight-\w+/g), ['foresight-Removed']);
    showHinekoraPreviewTooltip();
    assert.deepEqual(canvas.innerHTML.match(/foresight-\w+/g), ['foresight-Removed']);
    const preview = getHinekoraPreview(item, bone).outcomeItem;
    const pending = preview.desecratedPending;
    assert.equal(pending.choices, undefined);
    assert.equal(pending.isAncient, bone === 'ancient_bone');
    assert.notEqual(pending.replacedIdx, 0);
    assert.equal(item.mods[pending.replacedIdx].stat, pending.replacedStat);
    assert.equal(item.mods.length, preview.mods.length + 1);
    assert.equal(hero.currencies[bone], 1);
    assert.equal(canApplyOrbToItem(preview, bone), false);
    assert.equal(canApplyOrbToItem({...item, mods:[item.mods[0]]}, bone), false);
    assert.equal(canApplyOrbToItem({...item, desecratedMod:item.mods[1]}, bone), false);
  });
}
