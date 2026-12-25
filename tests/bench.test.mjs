import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r } from './brandTotemFixture.mjs';

const { makeItem, normalizeItem, rebuildItemStats } = await load('state/items');
const { benchRecipes } = await load('data/bench');
const { applyBenchCraft } = await load('state/bench');
const { applyOrbMutation, getHinekoraPreview, craftItem, confirmVaalCraft } = await load('ui/modals/crafting');
const { renderAffixGroups } = await load('ui/tooltip');

function gear(rarity='rare',slot='boots',opts={}) {
  setup();
  const it = makeItem(slot,'normal',85,0,opts);
  it.rarity = rarity;
  return it;
}
const wallet = () => ({transmute:8,alchemy:8,chaos:8,divine:8,scouring:1});
function add(it,kind,...stats) {
  for (const stat of stats) it.mods.push({stat,kind,val:12,min:10,max:20});
  rebuildItemStats(it);
}

test('normal upgrades, duplicate tiers and spending, save round trip and targeted removal',()=>{
  const it = gear('normal'), w = wallet();
  const before = it.stats.hp || 0;
  assert.ok(applyBenchCraft(it,w,'hp-3'));
  assert.equal(it.rarity,'magic');
  assert.equal(w.chaos,6);
  assert.equal(it.stats.hp,before+it.mods[0].val);
  const copy = normalizeItem(JSON.parse(JSON.stringify(it)));
  assert.match(renderAffixGroups(copy).explicitHtml,/bench-crafted.*Crafted/s);
  assert.ok(!applyBenchCraft(copy,w,'fireRes-5'));
  assert.ok(!applyBenchCraft(copy,w,'hp-4'));
  assert.equal(w.transmute,8);
  assert.ok(applyBenchCraft(copy,w,'remove-hp'));
  assert.equal(w.scouring,0);
  assert.equal(copy.stats.hp || 0,before);
  assert.ok(!applyBenchCraft(copy,w,'remove-hp'));
});

test('each side has its own cap and duplicate stat families conflict across tiers',()=>{
  for (const rarity of ['magic','rare']) {
    const it = gear(rarity), w = wallet();
    add(it,'prefix',...(rarity==='magic'?['mp']:['mp','es','armor']));
    assert.ok(!applyBenchCraft(it,w,'hp-5'));
    add(it,'suffix',...(rarity==='magic'?['str']:['str','dex','int']));
    assert.ok(!applyBenchCraft(it,w,'fireRes-5'));
    assert.equal(w.transmute,8);
  }
  const it = gear('rare','gloves');
  add(it,'prefix','convPhysToLight');
  assert.ok(!applyBenchCraft(it,wallet(),'convPhysToCold-2'));
  assert.ok(!applyBenchCraft(it,wallet(),'convPhysToLight-2'));
});

test('multimod occupies a suffix, counts itself and leaves other crafts after annulment',t=>{
  const it = gear(), w = wallet();
  assert.ok(applyBenchCraft(it,w,'multimod'));
  assert.equal(w.divine,6);
  assert.equal(it.suffixes.length,1);
  assert.ok(applyBenchCraft(it,w,'hp-5'));
  assert.ok(applyBenchCraft(it,w,'fireRes-5'));
  assert.ok(!applyBenchCraft(it,w,'mp-5'));
  t.mock.method(Math,'random',()=>0);
  applyOrbMutation(it,'annulment');
  assert.deepEqual(it.mods.map(m=>m.stat),['hp','fireRes']);
  assert.ok(!applyBenchCraft(it,w,'mp-5'));
  assert.ok(applyBenchCraft(it,w,'remove-hp'));
  assert.deepEqual(it.mods.map(m=>m.stat),['fireRes']);
});

for (const [lock,kind,stat] of [['lockPrefixes','prefix','hp'],['lockSuffixes','suffix','fireRes']]) {
  test(lock+' redirects annulment, survives Divine and protects across rerolls',t=>{
    const it = gear(), w = wallet();
    add(it,kind,stat);
    assert.ok(applyBenchCraft(it,w,lock));
    assert.equal(w.divine,6);
    assert.notEqual(it.mods[1].kind,kind);
    assert.ok(!(lock in it.stats));
    t.mock.method(Math,'random',()=>0);
    for (const orb of ['divine','scouring','chaos','annulment','abyss_bone']) {
      const copy=structuredClone(it);
      if (orb==='divine') {
        assert.equal(applyOrbMutation(copy,orb).ok,false);
        add(copy,kind==='prefix'?'suffix':'prefix',kind==='prefix'?'coldRes':'armor');
      }
      assert.ok(applyOrbMutation(copy,orb).ok);
      if (orb==='divine') assert.equal(copy.mods[2].val,10);
      assert.equal(copy.mods[0].stat,stat);
      assert.equal(copy.mods[0].val,12);
      assert.equal(copy.mods.some(m=>m.stat===lock),orb==='divine');
      assert.ok(!copy.fractured);
    }
    it.foreseeing={seed:1};
    assert.deepEqual(getHinekoraPreview(it,'annulment').outcomeItem.mods.map(m=>m.stat),[stat]);
  });
}

test('invalid attempts spend nothing and weapon rolls retain both endpoints',()=>{
  const it = gear('rare','weapon',{weaponType:'bow'}), w = wallet();
  for (const extra of [{corrupted:true},{mirrored:true},{bricked:true},{rarity:'unique'},{foreseeing:{}},{desecratedPending:{}}])
    assert.ok(!applyBenchCraft({...it,...extra},w,'multimod'));
  assert.equal(w.divine,8);
  assert.ok(!applyBenchCraft(it,{divine:1},'multimod'));
  assert.ok(!applyBenchCraft(it,w,'hp-5'));
  assert.ok(!benchRecipes({...it,itemLevel:1}).some(r=>r.id==='physAttack-3'));
  assert.ok(applyBenchCraft(it,w,'physAttack-3'));
  assert.ok(it.mods[0].damageMax>it.mods[0].val);
});

test('corrupting an item with an unrevealed bone exits crafting',()=>{
  const hero=setup();
  const item=makeItem('boots','rare',85);
  hero.inventory=[item];
  hero.currencies.abyss_bone=hero.currencies.vaal=1;
  r.craftTarget={loc:'inv',key:0};
  r.craftOpen=true;
  assert.ok(craftItem('abyss_bone'));
  assert.ok(item.desecratedPending);
  assert.ok(r.craftOpen);
  assert.ok(confirmVaalCraft());
  assert.ok(item.corrupted);
  assert.equal(r.craftOpen,false);
  assert.equal(r.craftTarget,null);
});
