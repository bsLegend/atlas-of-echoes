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
const { makeItem } = await load('state/items');
const { renderCraftBench, showHinekoraPreviewTooltip } = await load('ui/modals/crafting');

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
