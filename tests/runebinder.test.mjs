import {test} from 'node:test';
import assert from 'node:assert/strict';
import {load,r,setup,enemy,castSkill,getPlayerStats} from './brandTotemFixture.mjs';

const {createNewSave,migrateSave}=await load('state/save');
const {setState}=await load('state/store');
const {passivePath,passiveRefund}=await load('engine/treeRefund');
const {brandInterval,updateBrands}=await load('engine/brands');
const {computeSkillCastParams}=await load('state/stats');
const {updateTotems,totemParams}=await load('engine/totems');
const {update}=await load('engine/update');
const {drawBrandsTotems}=await load('render/brandsTotems');
const storm='storm_brand';
const cast=(id=storm,x=300)=>{ r.skillCds[id]=0; return castSkill(id,x,200); };
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} expected ${b}`);
const attached=()=>r.brands.filter(b=>b.attachedEnemyId!=null);

test('Runebinder survives a connected passive path and save reload, doubles Storm hits and costs one totem',t=>{
  t.mock.method(Math,'random',()=>.5);
  const hero=setup();
  const root=createNewSave('duelist').allocatedNodes[0];
  hero.allocatedNodes=passivePath(new Set([root]),42343);
  const saved=migrateSave(JSON.parse(JSON.stringify(hero)));
  const removed=passiveRefund(new Set(saved.allocatedNodes),root,42343);
  assert.deepEqual([...removed],[42343]);
  const hits=[];
  for(const enabled of [false,true]){
    setup();
    setState({...saved,allocatedNodes:saved.allocatedNodes.filter(id=>enabled||!removed.has(id))});
    const st=getPlayerStats();
    assert.equal(st.keystones.has('runebinder'),enabled);
    assert.equal(st.maxBrands,3);
    assert.equal(st.maxBrandsPerEnemy,enabled?2:1);
    const params=computeSkillCastParams('fireball',st,['spell_totem'],1);
    assert.equal(totemParams('fireball',st,params).cap,enabled?0:1);
    const host=enemy();
    cast(); cast(); cast();
    updateBrands(.01);
    assert.equal(attached().length,enabled?2:1);
    hits.push(host.maxHp-host.hp);
  }
  assert.ok(hits[0]>0);
  close(hits[1],2*hits[0]);
});

test('Runebinder and Brand Equity stack on the training dummy, independently of the placement limit',t=>{
  t.mock.method(Math,'random',()=>.5);
  for(const nodes of [[],['Runebinder'],['Runebinder','Brand Equity']]){
    setup(nodes);
    r.mode='hideout';
    r.props=[{type:'dummy',x:300,y:200}];
    r.dummyDps.visible=false;
    cast(); cast(); cast();
    updateBrands(.01);
    assert.equal(attached().length,nodes.length+1);
    assert.equal(r.dummyDps.hits.length,nodes.length+1);
    updateBrands(.5);
    assert.equal(r.dummyDps.hits.length,2*(nodes.length+1));
  }
});

test('Spell Echo actually places two brands with one payment and unchanged activation period',()=>{
  const hero=setup(['Runebinder']);
  hero.skillSupports[storm]=['spell_echo'];
  const st=getPlayerStats(), plain=computeSkillCastParams(storm,st,[],1);
  const echoed=computeSkillCastParams(storm,st,['spell_echo'],1);
  assert.ok(echoed.stepCd<plain.stepCd);
  const host=enemy();
  r.player.mp=echoed.manaCost;
  cast();
  const after=r.player.mp;
  assert.equal(after,0);
  assert.equal(r.brands.length,1);
  updateBrands(.01);
  assert.equal(attached()[0].attachedEnemyId,host.id);
  for(let i=0;i<Math.ceil(echoed.stepCd*60)+1;i++) update(1/60);
  assert.equal(attached().length,2);
  assert.equal(r.pendingEchoCasts.length,0);
  assert.ok(r.player.mp>after && r.player.mp<echoed.manaCost);
  for(const b of attached()) close(b.activationTimer+(b.attachedMax-b.attachedRemaining),brandInterval(storm,st,[]));
});

test('Recall range is linear and temporary, and death returns brands to the latest anchor',()=>{
  setup([],{aoe:100,brandAttachmentRangePct:20});
  const first=enemy(300);
  cast();
  updateBrands(.01);
  first.x=850;
  updateBrands(.2);
  close(r.brands[0].x,850);
  first.dead=true;
  updateBrands(.01);
  const b=r.brands[0];
  close(b.x,300);
  const far=enemy(440);
  cast('brand_recall');
  updateBrands(.01);
  assert.equal(b.attachedEnemyId,far.id);
  assert.equal(b.recalledRangeBonusPct,0);
  far.dead=true;
  enemy(440);
  updateBrands(.01);
  assert.equal(b.attachedEnemyId,null);
  close(b.x,200);
  const near=enemy(415);
  updateBrands(.01);
  assert.equal(b.attachedEnemyId,near.id);
  close(b.attachedRemaining,b.attachedMax-.2);
});

test('either lifetime expiring removes the brand even when the other budget remains',()=>{
  setup([],{skillDurationPct:25,brandDurationPct:25});
  cast(); cast(storm,800);
  enemy();
  updateBrands(.01);
  const [a,b]=r.brands;
  close(a.attachedMax,7.5);
  close(b.detachedMax,9);
  updateBrands(7.5);
  assert.deepEqual(r.brands,[b]);
  updateBrands(1.49);
  assert.equal(r.brands.length,0);
});

test('chill affects placement and freeze blocks new casts while attached brands still activate',()=>{
  setup();
  const plain=getPlayerStats();
  r.hazards=[{type:'chill',x:200,y:200,r:100}];
  const chilled=getPlayerStats();
  assert.ok(computeSkillCastParams(storm,chilled,[],1).stepCd>computeSkillCastParams(storm,plain,[],1).stepCd);
  close(brandInterval(storm,chilled,[]),brandInterval(storm,plain,[]));
  const host=enemy();
  cast();
  updateBrands(.01);
  const hp=host.hp;
  r.player.freezeT=1;
  try {
    assert.equal(cast(),false);
    updateBrands(.5);
    assert.ok(host.hp<hp);
  } finally {r.player.freezeT=0;}
});

test('leech and reflection follow the brand caster, including totems',t=>{
  t.mock.method(Math,'random',()=>.5);
  for(const proxy of [false,true]){
    const hero=setup([],{leech:10});
    if(proxy) hero.skillSupports[storm]=['spell_totem'];
    const host=enemy();
    cast();
    if(proxy) updateTotems(.7);
    const owner=proxy?r.totems[0]:r.player;
    owner.hp=100;
    owner.es=0;
    updateBrands(.01);
    assert.ok(owner.hp>100);
    host.reflectPct=100;
    const before=owner.hp;
    updateBrands(.5);
    assert.ok(owner.hp<before);
    if(proxy) close(r.player.hp,500);
  }
});

test('player and totem brands compete for the same host and ground slots',()=>{
  const hero=setup(['Ancestral Bond','Runebinder']);
  hero.skillSupports[storm]=['spell_totem'];
  const host=enemy();
  cast('penance_brand');
  cast();
  updateTotems(.7);
  updateBrands(.01);
  assert.deepEqual(attached().map(b=>b.ownerTotemId),[undefined,r.totems[0].id]);
  cast('wintertide_brand');
  updateBrands(.01);
  assert.equal(attached().length,2);
  assert.equal(r.brands[2].attachedEnemyId,null);
  cast('armageddon_brand');
  assert.deepEqual(r.brands.map(b=>b.skillId),['penance_brand',storm,'armageddon_brand']);
  cast('brand_recall');
  assert.equal(host.penanceEnergy,0);
  assert.ok(r.brands.every(b=>b.anchorX===200 && b.attachedEnemyId===null));
});

test('same-host artwork separates in Canvas and projected overlays without moving combat origins',()=>{
  setup(['Runebinder','Brand Equity']);
  const host=enemy();
  const positions=[];
  const ctx={save(){},restore(){},translate(x){positions.push(x)},rotate(){},beginPath(){},
    arc(){},stroke(){},moveTo(){},lineTo(){},closePath(){}};
  for(let count=1;count<=3;count++){
    cast('wintertide_brand');
    updateBrands(.01);
    positions.length=0;
    drawBrandsTotems(ctx,null,getPlayerStats());
    assert.equal(new Set(positions).size,count);
    close(positions.reduce((a,b)=>a+b)/count,host.x);
    const projected=[];
    drawBrandsTotems(ctx,(x,y)=>{projected.push(x);return {x,y}});
    assert.deepEqual(projected,positions);
    assert.ok(r.brands.every(b=>b.x===host.x && b.y===host.y));
  }
});

test('Wintertide attachment and stage behavior across host death and Recall',()=>{
  setup(['Runebinder']);
  const first=enemy();
  cast('wintertide_brand'); cast('wintertide_brand'); cast('wintertide_brand');
  updateBrands(.01);
  assert.equal(attached().length,2);
  updateBrands(.5);
  const b=r.brands[0];
  assert.equal(b.winterStages,3);
  cast('brand_recall');
  assert.equal(b.winterStages,3);
  updateBrands(.01);
  assert.equal(b.winterStages,4);
  first.dead=true;
  updateBrands(.01);
  assert.ok(r.effects.some(f=>f.type==='gem_ground'));
  assert.equal(b.winterStages,0);
});
