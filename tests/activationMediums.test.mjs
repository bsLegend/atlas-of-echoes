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
const { createNewSave, migrateSave } = await load('state/save');
const { runtime, setState } = await load('state/store');
const { socketMedium } = await load('state/mediums');
const { rollExpeditionMedium, rollExpeditionMediumCard } = await load('engine/leagues/expedition');
const { getLeagueBonuses, onLeagueEnemyKilled } = await load('engine/leagues/shared');
const { ATLAS_NODE_MAP } = await load('data/atlasTree');
const { updateActivationMediums: tick } = await load('engine/activationMediums');
const { castSkill } = await load('engine/combat');
const { computeSkillCastParams, getPlayerStats } = await load('state/stats');
const { rebuildSpatial } = await load('engine/spatial');
const close = (x,y) => assert.ok(Math.abs(x-y)<1e-8, x+' != '+y);
const roll = (type, tier=0.92, value=0) => {
  const values = [0,tier,type];
  return rollExpeditionMedium('boss',0,()=>values.shift() ?? value);
};

test('Expedition source thresholds, Atlas links, cap and tier boundaries',()=>{
  setState(createNewSave('ranger'));
  const ids = Object.keys(ATLAS_NODE_MAP).filter(k=>ATLAS_NODE_MAP[k].mod?.activationMediumDropMod);
  assert.equal(ids.length,3);
  let prev = 'c_ex_ek2_not';
  ids.forEach((id,i)=>{
    assert.ok(ATLAS_NODE_MAP[id].links.includes(prev));
    close(getLeagueBonuses([],ids.slice(0,i+1)).activationMediumDropMod,[.08,.16,.30][i]);
    prev = id;
  });
  for (const [source,base] of Object.entries({runic:.00032,chest:.001,boss:.01})) {
    assert.equal(rollExpeditionMedium(source,0,()=>base),null);
    assert.ok(rollExpeditionMedium(source,.3,()=>base*1.29999));
    assert.equal(rollExpeditionMedium(source,1,()=>base*1.30),null);
    assert.equal(rollExpeditionMediumCard(source,0,()=>base*5),null);
    assert.ok(rollExpeditionMediumCard(source,.3,()=>base*5*1.29999));
    assert.equal(rollExpeditionMediumCard(source,1,()=>base*5*1.30),null);
  }
  for (const [r,t,low,high] of [
    [0,3,[1.1,2,10,8,4,5,.8,.40],[1.5,2,12,12,6,5,.8,.50]],
    [.65,2,[.6,2,14,14,7,10,.7,.60],[1,2,16,18,9,10,.7,.70]],
    [.92,1,[.3,3,18,20,10,15,.6,.80],[.5,3,21,26,12,15,.6,.85]]
  ]) {
    for (const [v,expected] of [[0,low],[.99999,high]]) {
      const a=roll(0,r,v), b=roll(.5,r,v), c=roll(.9,r,v);
      assert.equal(a.tier,t);
      assert.deepEqual([a.triggerInterval,a.moveDmgPerStep,a.moveDmgCap,b.stillMoreDmg,b.stillDmgReduction,b.stillAtkSpeed,c.baseCooldown,c.castSpeedToCdr],expected);
    }
  }
});

const p = runtime.player;
function setup(sid,gem) {
  const hero = createNewSave(sid === 'split_arrow' ? 'ranger' : 'elementalist');
  hero.hotbar = [sid,sid];
  hero.unlockedSkills[sid] = 1;
  hero.ownedActivationMediums = [gem];
  setState(hero);
  assert.ok(socketMedium(sid,gem.uid));
  Object.assign(runtime,{mode:'map',grid:new Uint8Array(1),skillCds:{},projectiles:[],enemies:[{x:0,y:300},{x:200,y:0}]});
  Object.assign(p,{hp:100,mp:0,x:0,y:0});
  rebuildSpatial();
  tick(.1);
  assert.equal(runtime.projectiles.length,0);
  assert.equal(runtime.skillCds[sid],undefined);
  p.mp = 100;
  return hero;
}

test('migration strips legacy flags and rejects incompatible, duplicate and invalid links',()=>{
  const gem = roll(.9);
  const hero = setup('fireball',gem);
  Object.assign(hero.unlockedSkills,{arc:1,cleave:1,winter_orb:1,righteous_fire:1});
  assert.equal(socketMedium('arc',gem.uid),false);
  assert.ok(socketMedium('fireball',null));
  for (const id of ['cleave','winter_orb','righteous_fire']) assert.equal(socketMedium(id,gem.uid),false);
  hero.autoCast = {fireball:true};
  hero.autoAttack = true;
  hero.activationMediumUid = {fireball:gem.uid,arc:gem.uid,cleave:gem.uid};
  hero.ownedActivationMediums.push({...gem,uid:'bad',castSpeedToCdr:100});
  const save = migrateSave(JSON.parse(JSON.stringify(hero)));
  assert.deepEqual(save.ownedActivationMediums,[gem]);
  assert.deepEqual(save.activationMediumUid,{fireball:gem.uid});
  assert.ok(!('autoCast' in save || 'autoAttack' in save));
});

test('Rhythm targets nearest, charges movement once, caps bonus and penalizes manual use',t=>{
  t.mock.method(Math,'random',()=>.5);
  setup('fireball',roll(0,0));
  p.x=160;
  tick(.01);
  const shot=runtime.projectiles[0];
  assert.equal(shot.vy,0);
  assert.equal(p.mp,95);
  runtime.skillCds.fireball=0;
  castSkill('fireball',200,0);
  close(runtime.projectiles[1].dmg,shot.dmg*.2/1.08);
  p.x=-160;
  runtime.skillCds.fireball=0;
  tick(1);
  assert.equal(runtime.projectiles.length,2);
  tick(.1);
  close(runtime.projectiles[2].dmg,shot.dmg*1.1/1.08);
  runtime.skillCds.fireball=0;
  tick(1.1);
  close(runtime.projectiles[3].dmg,shot.dmg/1.08);
});

test('Still Attack requires stationary time and ends stance on movement',()=>{
  const hero = setup('split_arrow',roll(.5));
  // Compare the stance multiplier with identical weapon rolls.
  for (const e of ['phys','fire','cold','light','chaos']) {
    hero.equipped.weapon[e+'Max'] = hero.equipped.weapon[e+'Min'];
  }
  p.x++;
  tick(.1);
  tick(.09);
  assert.equal(p.mp,100);
  tick(.02);
  assert.equal(p.mp,95);
  assert.equal(runtime.resoluteReduction,10);
  const damage=runtime.projectiles[0].dmg;
  p.x++;
  tick(.01);
  assert.equal(runtime.resoluteReduction,0);
  runtime.skillCds.split_arrow=0;
  runtime.projectiles=[];
  castSkill('split_arrow',200,0);
  close(damage,runtime.projectiles[0].dmg*1.2);
});

test('Wind Rhythm converts speed on spell and trigger, casts while moving and respects range',t=>{
  t.mock.method(Math,'random',()=>.5);
  setup('fireball',roll(.9));
  const stats={...getPlayerStats(),atkSpd:0,castSpeedBonus:50,cdrMult:1};
  const params=computeSkillCastParams('fireball',stats);
  close(params.windCooldown,.6/1.4);
  close(params.effectiveCd,.75/1.5/1.4);
  runtime.enemies[0].dead=true;
  p.x=-401;
  tick(.1);
  assert.equal(p.mp,100);
  p.x=-400;
  tick(.1);
  assert.equal(p.mp,95);
  runtime.skillCds.fireball=0;
  castSkill('fireball',200,0);
  close(runtime.projectiles[1].dmg,runtime.projectiles[0].dmg*.2);
});

test('only Runic Expedition kills produce the jackpot outside the boss and chest paths', t=>{
  setState(createNewSave('ranger'));
  const { groundLoot } = runtime;
  groundLoot.length=0;
  canvas.classList={add(){},remove(){}};
  t.mock.method(Math,'random',()=>0);
  const mob={x:100,y:100,expeditionId:1,isExpedition:true};
  onLeagueEnemyKilled({...mob,isExpedition:false,isRunic:true});
  onLeagueEnemyKilled(mob);
  assert.ok(!groundLoot.some(l=>l.kind==='medium'));
  assert.ok(!groundLoot.some(l=>l.kind==='card' && l.cardId==='mechanism'));
  onLeagueEnemyKilled({...mob,isRunic:true});
  const drops=groundLoot.filter(l=>l.kind==='medium');
  const cardDrops=groundLoot.filter(l=>l.kind==='card' && l.cardId==='mechanism');
  assert.equal(drops.length,1);
  assert.equal(drops[0].label,'[T3] Activation Medium: Rhythm');
  assert.equal(cardDrops.length,1);
  clearTimeout(canvas._t);
});
