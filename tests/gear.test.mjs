import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(()=>server.close());
const load = name => server.ssrLoadModule('/src/'+name+'.ts');
const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { makeItem, hasItemTag } = await load('state/items');
const { affixPool } = await load('data/affixes');
const { weapons, starters, fitsOffhand, weaponError } = await load('data/weapons');
const { SKILLS } = await load('data/skills');
const { createNewSave, migrateSave } = await load('state/save');
const { setState } = await load('state/store');
const { getPlayerStats, computeSkillCastParams } = await load('state/stats');
const { renderItemCardHtml } = await load('ui/tooltip');
const { applyOrbMutation, getHinekoraPreview, applyForeseenSnapshot } = await load('ui/modals/crafting');
const { rollDrop, rollCurrency } = await load('engine/dropRoll');
const { castSkill } = await load('engine/combat');
const weapon = weaponType=>makeItem('weapon','normal',1,0,{weaponType});
const off = offhandType=>makeItem('offhand','normal',1,0,{offhandType});

function check(it) {
  const cap = {rare:3,magic:1,normal:0}[it.rarity];
  assert.ok(it.prefixes.length<=cap && it.suffixes.length<=cap);
  assert.equal(it.mods.length,it.prefixes.length+it.suffixes.length);
  assert.equal(new Set(it.mods.map(m=>m.affixId)).size,it.mods.length);
  if (cap) assert.ok(it.mods.length >= (cap===3 ? 4 : 1));
  for (const m of it.mods) {
    const def = affixPool(it).find(a=>a.stat===m.statKey && a.kind===m.kind);
    const tier = def.tiers.find(t=>t.tier===m.tier);
    assert.ok(tier.minILvl<=it.itemLevel);
    assert.deepEqual([m.min,m.max],[tier.min,tier.max]);
    assert.ok(m.value>=m.min && m.value<=m.max && m.value===m.val);
  }
}

test('every equipment pool respects level gates, caps and families through crafting',()=>{
  const bases = [
    ...Object.keys(weapons).map(weaponType=>['weapon',{weaponType}]),
    ...['quiver','focus','shield'].map(offhandType=>['offhand',{offhandType}]),
    ...['helm','boots','chest','gloves','ring1','ring2','belt','amulet'].map(s=>[s,{}])
  ];
  for (const [slot,opts] of bases) for (const level of [1,19,20,39,40,49,50,59,60,77,78,100]) {
    const item = makeItem(slot,'normal',level,0,opts);
    for (const a of affixPool(item)) {
      if (a.stat==='moveSpeed') assert.equal(slot,'boots');
      if (a.stat.startsWith('bow')) assert.equal(opts.offhandType,'quiver');
      a.tiers.forEach((t,i,tiers)=>{
        assert.ok(t.min<=t.max);
        if (i) assert.ok(t.min>tiers[i-1].max && t.weight<tiers[i-1].weight);
      });
    }
    check(item);
    for (const orb of ['transmute','scouring','alchemy','chaos']) {
      assert.ok(applyOrbMutation(item,orb).ok);
      check(item);
    }
    for (let i=item.mods.length;i<6;i++) {
      assert.ok(applyOrbMutation(item,'exalted').ok);
      assert.equal(item.mods.length,i+1);
    }
    assert.equal(applyOrbMutation(item,'exalted').ok,false);
    const signature = ()=>[...item.mods,...item.implicits].map(m=>[m.affixId,m.kind,m.tier,m.min,m.max]);
    const before = signature();
    assert.ok(applyOrbMutation(item,'divine').ok);
    assert.deepEqual(signature(),before);
    check(item);
    for (const rarity of ['magic','rare']) check(makeItem(slot,rarity,level,0,{...opts,rarityBonus:100}));
  }
});

test('Regal preserves Magic rolls, adds one legal affix and matches its preview',()=>{
  const hero = createNewSave('ranger');
  delete hero.currencies.regal;
  assert.equal(migrateSave(hero).currencies.regal,0);
  for (const level of [1,50,85]) {
    const item = makeItem('ring','magic',level);
    const before = structuredClone(item);
    for (const invalid of [{rarity:'normal'},{rarity:'rare'},{rarity:'unique'},{corrupted:true},{mirrored:true}])
      assert.equal(applyOrbMutation({...item,...invalid},'regal').ok,false);
    assert.ok(applyOrbMutation(item,'regal').ok);
    assert.equal(item.rarity,'rare');
    assert.deepEqual(item.implicits,before.implicits);
    assert.deepEqual(item.mods.slice(0,-1),before.mods);
    assert.equal(item.mods.length,before.mods.length+1);
    assert.equal(new Set(item.mods.map(m=>m.affixId)).size,item.mods.length);
    before.foreseeing = {seed:123,previews:{}};
    const preview = getHinekoraPreview(before,'regal');
    applyForeseenSnapshot(before,preview.outcomeItem);
    assert.deepEqual(before.mods,preview.outcomeItem.mods);
    assert.equal(before.prefixes.length+before.suffixes.length,before.mods.length);
  }
});

test('currency weights and bonus rolls preserve the requested scarcity',async t=>{
  const { balanceBonusOrb } = await load('data/currencies');
  let sample, call, common;
  t.mock.method(Math,'random',()=>call++ === 0 ? sample : common);
  const counts = {};
  for (let i=0;i<24000;i++) {
    sample=(i+0.5)/24000;
    common=((i%3)+0.5)/3;
    call=0;
    const {curId}=rollCurrency(1);
    counts[curId]=(counts[curId]||0)+1;
  }
  for (const [id,weight] of Object.entries({regal:36,alchemy:36,chaos:31/6,exalted:28/3,vaal:8/5}))
    assert.ok(Math.abs(counts[id]-weight*100)<=1,id);
  for (const [id,factor] of Object.entries({chaos:6,exalted:3,vaal:5})) {
    common=0;
    let kept=0;
    for (let i=0;i<60;i++) {
      call=0;
      sample=(i+0.5)/60;
      if (balanceBonusOrb(id)===id) kept++;
    }
    assert.equal(kept,60/factor);
  }
  assert.equal(balanceBonusOrb('volatile_vaal'),'volatile_vaal');
});

test('level bonuses and fixed unique ranges',t=>{
  t.mock.method(Math,'random',()=>0.999);
  for (const [rarity,bonus] of Object.entries({normal:0,magic:1,rare:2,boss:2})) {
    const {item} = rollDrop({level:76,rarityBonus:1,dropMult:1,pb:{},opts:{rarity}});
    assert.equal(item.itemLevel,76+bonus);
  }
  const u = makeItem('weapon','unique',80);
  const ranges = structuredClone(u.rollRanges);
  applyOrbMutation(u,'divine');
  for (const [k,[,max]] of Object.entries(ranges)) assert.equal(u.stats[k],max);
  assert.deepEqual(u.rollRanges,ranges);
});

test('class starters, dual wield, hidden tags and invalid casts',()=>{
  for (const cls of Object.keys(starters)) {
    const hero = createNewSave(cls);
    for (const id of hero.hotbar.filter(Boolean)) assert.equal(weaponError(SKILLS[id],hero.equipped),'');
  }
  for (const w of Object.keys(weapons)) {
    const two = w==='bow' || w.endsWith('_2h');
    assert.ok(hasItemTag(weapon(w),two ? 'two_hand_weapon' : 'one_hand_weapon'));
    assert.equal(fitsOffhand('ranger',weapon(w),off('quiver')),w==='bow');
    assert.equal(fitsOffhand('witch',weapon(w),off('focus')),!two);
  }
  assert.deepEqual(off('quiver').tags,[]);
  assert.ok(hasItemTag(off('focus'),'shield'));
  for (const [cls,type] of Object.entries({berserker:'axe_1h',ranger:'dagger',assassin:'claw',druid:'claw',elementalist:'wand_1h',witch:'wand_1h'}))
    assert.ok(fitsOffhand(cls,weapon(type),weapon(type)));
  const h = createNewSave('berserker');
  setState(h);
  assert.equal(castSkill('split_arrow',0,0,true),false);
  h.equipped.offhand = weapon('axe_1h');
  const st = getPlayerStats();
  assert.ok(st.dual);
  const speed = dual=>computeSkillCastParams('cleave',{...st,dual}).effSpdMult;
  assert.equal(speed(true),speed(false)*1.1);
  h.equipped = {weapon:weapon('bow')};
  assert.equal(castSkill('leap_slam',0,0,true),false);
  assert.equal(castSkill('fireball',0,0,true),false);
});

test('legacy migration preserves rolls through reload and inspection hides internal tags',()=>{
  const hero = createNewSave('berserker');
  hero.equipped.weapon = {slot:'weapon',rarity:'magic',name:'Blade',ilvl:51,stats:{dmg:5,crit:4},
    mods:[{stat:'crit',val:4}],baseStat:{stat:'dmg',val:5,min:3,max:7}};
  hero.equipped.offhand = {slot:'offhand',rarity:'normal',stats:{es:10}};
  const save = migrateSave(JSON.parse(JSON.stringify(migrateSave(hero))));
  const {weapon:w,offhand:o} = save.equipped;
  assert.equal(w.weaponType,'sword_1h');
  assert.equal(o.offhandType,'shield');
  assert.equal(w.itemLevel,51);
  assert.equal(w.mods[0].tier,3);
  assert.equal(w.mods[0].value,4);
  const item = makeItem('offhand','rare',85,0,{offhandType:'focus'});
  const basic = renderItemCardHtml(item);
  assert.doesNotMatch(basic,/Item Level:|PREFIX|SUFFIX/);
  const card = renderItemCardHtml(item,{showRollRanges:true});
  assert.match(card,/Item Level: 85/);
  assert.match(card,/IMPLICIT.*PREFIX.*SUFFIX/s);
  for (const label of ['IMPLICIT','PREFIX','SUFFIX']) assert.equal(card.split(label).length,2);
  assert.doesNotMatch(card,/Shield &bull; Offhand/i);
});

test('legacy caster keeps the blade and receives only one usable fallback',()=>{
  const hero = createNewSave('elementalist');
  const blade = hero.equipped.weapon;
  delete blade.weaponType;
  const save = migrateSave(JSON.parse(JSON.stringify(migrateSave(hero))));
  assert.equal(save.equipped.weapon.weaponType,'sword_1h');
  assert.equal(save.inventory.filter(it=>it.weaponType==='wand_1h').length,1);
});

test('one elemental suffix only mitigates its own damage type',async()=>{
  const {mitigateElements} = await load('engine/ascendancyEffects');
  const hero = createNewSave('ranger');
  hero.equipped = {helm:{stats:{fireRes:42}}};
  setState(hero);
  const st = getPlayerStats();
  assert.equal(st.elementRes.fire,st.elementRes.cold+42);
  assert.equal(st.elementRes.cold,st.chaosRes);
  assert.ok(mitigateElements('fire',false,st)<mitigateElements('cold',false,st));
});

test('highest rolls stay gated with extreme rarity and show gold T1 badges',t=>{
  t.mock.method(Math,'random',()=>0.99999);
  const low = makeItem('boots','rare',19,0,{rarityBonus:100});
  assert.ok(low.mods.every(m=>m.tier===5));
  const high = makeItem('boots','rare',78,0,{rarityBonus:100});
  assert.ok(high.mods.every(m=>m.tier===1));
  assert.match(renderItemCardHtml(high,{showRollRanges:true}),/#f7e1a0.*T1/);
  const fire = affixPool(high).find(a=>a.stat==='fireRes');
  assert.deepEqual(fire.tiers.map(t=>[t.minILvl,t.min,t.max]),[[1,10,15],[20,16,22],[40,23,29],[60,30,36],[78,37,42]]);
});
