import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { endgame } from './endgameHero.mjs';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const load = name => server.ssrLoadModule('/src/' + name + '.ts');
const canvas = { getContext:()=>({}), style:{}, classList:{add(){},remove(){},contains:()=>false}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { createNewSave: freshSave } = await load('state/save');
const createNewSave = id => endgame(freshSave(id));
const { runtime, setState } = await load('state/store');
const { makeItem, normalizeItem, uniqueAffixes } = await load('state/items');
const { canApplyOrbToItem, getHinekoraPreview, renderCraftBench, showHinekoraPreviewTooltip, applyForeseenSnapshot, applyOrbMutation } = await load('ui/modals/crafting');

test('Divine preserves base stats, implicits and sequences even with an old preview',t=>{
  const item=makeItem('offhand','normal',85,0,{offhandType:'quiver'});
  item.implicits.push({stat:'seqMorePhys',sequence:true,sequenceTier:'T1',min:5,max:20,val:8});
  normalizeItem(item);
  const {baseStat,implicits}=structuredClone(item);
  assert.equal(applyOrbMutation(item,'divine').ok,false);
  item.rarity='magic';
  item.mods.push({stat:'accuracy',kind:'suffix',min:1,max:50,val:1});
  normalizeItem(item);
  t.mock.method(Math,'random',()=>.999);
  assert.ok(applyOrbMutation(item,'divine').ok);
  assert.equal(item.mods[0].val,50);
  assert.deepEqual(item.baseStat,baseStat);
  assert.deepEqual(item.implicits,implicits);
  const stale=structuredClone(item);
  stale.baseStat.val++;
  stale.implicits[1].val++;
  item.foreseeing={seed:42,previews:{divine:{outcomeItem:stale}}};
  const preview=getHinekoraPreview(item,'divine');
  assert.ok(applyForeseenSnapshot(item,preview.outcomeItem));
  assert.deepEqual(item.baseStat,baseStat);
  assert.deepEqual(item.implicits,implicits);
});

test('fractures survive Divine, both Mist halves, and stale Foresight results',t=>{
  const item=makeItem('ring1','rare',85);
  item.mods[0].fractured=true;
  item.mods[1].fractured=true;
  normalizeItem(item);
  const locked=structuredClone(item.mods.slice(0,2));
  const check=it=>assert.deepEqual(it.mods.filter(m=>m.fractured),locked);
  t.mock.method(Math,'random',()=>.999);
  for (const orb of ['divine','reflecting_mist','scouring','chaos','annulment','abyss_bone','ancient_bone','vaal']) {
    const copy=structuredClone(item);
    const result=applyOrbMutation(copy,orb);
    assert.ok(result.ok,orb);
    check(copy);
    if (orb==='reflecting_mist') check(result.reflectedTwin);
  }
  const stale=structuredClone(item);
  stale.mods[0].val++;
  item.foreseeing={seed:42,previews:{divine:{outcomeItem:stale}}};
  assert.equal(applyForeseenSnapshot(item,stale),false);
  check(item);
  const preview=getHinekoraPreview(item,'divine');
  check(preview.outcomeItem);
  applyForeseenSnapshot(item,preview.outcomeItem);
  check(item);
});

test('Divine keeps both endpoints of fractured weapon damage and rerolls unlocked stats',t=>{
  const item=makeItem('weapon','rare',85,0,{weaponType:'bow'});
  item.mods=[
    {stat:'physAttack',kind:'prefix',min:1,max:50,val:10,damageMax:35,fractured:true},
    {stat:'accuracy',kind:'suffix',min:1,max:50,val:1}
  ];
  normalizeItem(item);
  const locked=structuredClone(item.mods[0]);
  t.mock.method(Math,'random',()=>.999);
  assert.ok(applyOrbMutation(item,'divine').ok);
  assert.deepEqual(item.mods[0],locked);
  assert.equal(item.mods[1].val,50);
  item.mods.pop();
  item.implicits=[{stat:'crit',min:1,max:4,val:2}];
  assert.equal(canApplyOrbToItem(item,'divine'),false);
});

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
  const item = makeItem('weapon','unique',85,0,{uniqueId:'wind_bow_reach'});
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
