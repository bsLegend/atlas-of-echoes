import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { endgame } from './endgameHero.mjs';

const server = await createServer({
  configFile:false, server:{middlewareMode:true,hmr:false,ws:false}, optimizeDeps:{noDiscovery:true}
});
after(()=>server.close());
const load = name => server.ssrLoadModule('/src/'+name+'.ts');

const canvas = { getContext:()=>({}), style:{}, addEventListener(){} };
globalThis.document = {getElementById:()=>canvas,createElement:()=>canvas,addEventListener(){}};
globalThis.window = {addEventListener(){}};
const { createNewSave: freshSave, migrateSave } = await load('state/save');
const createNewSave = id => endgame(freshSave(id));
const { runtime, setState } = await load('state/store');
const { changeSupport, collectMedium, grantGemXp, buyGem, createGem, effectiveSkillLevel } = await load('state/gems');
const { ascCombat } = await load('engine/ascendancyEffects');
const { socketMedium } = await load('state/mediums');
const { makeItem } = await load('state/items');
const { SKILLS } = await load('data/skills');
const { acceptsMedium } = await load('data/supports');
const { rollExpeditionMedium, rollExpeditionMediumCard } = await load('engine/leagues/expedition');
const { getLeagueBonuses, onLeagueEnemyKilled } = await load('engine/leagues/shared');
const { ATLAS_NODE_MAP } = await load('data/atlasTree');
const { updateActivationMediums: tick } = await load('engine/activationMediums');
const { update } = await load('engine/update');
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
function setup(sid,gem,classId = sid === 'split_arrow' ? 'ranger' : 'witch') {
  const hero = createNewSave(classId);
  hero.hotbar = [sid,sid];
  hero.unlockedSkills[sid] = 1;
  hero.skillSockets[sid] = 5;
  hero.equippedGems[sid] ??= {active:createGem('active',sid),supports:[]};
  hero.ownedActivationMediums = [];
  setState(hero);
  assert.equal(collectMedium(gem),'');
  assert.equal(changeSupport(sid,0,gem.uid),'');
  assert.equal(hero.equippedGems[sid].supports[0].kind,'medium');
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

test('legacy Infernal Flame cannot bypass Rhythm mana costs',()=>{
  const sid = 'ethereal_knives';
  const hero = setup(sid,roll(0,.65),'witch');
  hero.ascendancyId = 'infernalist';
  hero.allocatedAscendancyNodes = ['infernalist_origin','infernalist_pyromanticPact_path','infernalist_pyromanticPact'];
  p.mp = 0;
  const st = getPlayerStats();
  const links = hero.skillSupports[sid];
  const cost = computeSkillCastParams(sid,st,links,effectiveSkillLevel(sid,st,links)).manaCost;
  assert.ok(cost > 0 && cost < st.effectiveMaxMp);
  tick(.1);
  assert.equal(runtime.projectiles.length,0);
  assert.equal(ascCombat().flame,0);
  assert.equal(p.mp,0);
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
  close(params.effectiveCd,.6/1.5/1.4);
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
  canvas.classList={add(){},remove(){},toggle(){},contains:()=>false};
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

test('mediums occupy support sockets, enforce max 1, reject totems/movement and never gain XP',()=>{
  const gemA = { ...roll(0,0), uid:'med_a' };
  const gemB = { ...roll(.9,0), uid:'med_b' };
  const hero = setup('fireball', gemA);
  hero.equippedGems.fireball.active.sockets = 5;
  hero.skillSockets.fireball = 5;
  assert.equal(collectMedium(gemB),'');
  assert.match(changeSupport('fireball',1,gemB.uid), /Only one Activation Medium/);
  assert.equal(changeSupport('fireball',0,gemB.uid),'');
  assert.equal(hero.equippedGems.fireball.supports[0].id,'med_b');
  assert.equal(hero.activationMediumUid.fireball,'med_b');
  assert.ok(hero.gemInventory.some(g=>g.kind==='medium' && g.id==='med_a'));

  assert.equal(buyGem('support','spell_totem'),'');
  const totemId = hero.gemInventory.at(-1).id;
  assert.match(changeSupport('fireball',1,totemId), /Incompatible/);
  assert.equal(changeSupport('fireball',0,null),'');
  assert.equal(changeSupport('fireball',0,totemId),'');
  assert.match(changeSupport('fireball',1,'med_b'), /Incompatible/);

  grantGemXp(hero, 1e9);
  assert.equal(changeSupport('fireball',0,null),'');
  assert.equal(changeSupport('fireball',0,'med_b'),'');
  grantGemXp(hero, 1e9);
  assert.equal(hero.equippedGems.fireball.supports[0].level, gemB.tier);
  assert.equal(hero.equippedGems.fireball.supports[0].xp, undefined);

  // Migration keeps 1 medium per skill and returns overflow or full-socket legacy links to gemInventory.
  hero.equippedGems.fireball.supports[1] = { kind:'medium', id:'med_a', gemId:'rhythm', level:3 };
  const migrated = migrateSave(JSON.parse(JSON.stringify(hero)));
  assert.equal(migrated.equippedGems.fireball.supports.filter(g=>g?.kind==='medium').length,1);
  assert.ok(migrated.gemInventory.some(g=>g.kind==='medium' && g.id==='med_a'));

  const legacyFull = createNewSave('duelist');
  delete legacyFull.equippedGems;
  legacyFull.hotbar = ['fireball',null,null,null,null,null];
  legacyFull.unlockedSkills.fireball = 1;
  legacyFull.skillSockets.fireball = 1;
  legacyFull.skillSupports.fireball = ['spell_echo'];
  legacyFull.ownedActivationMediums = [gemB];
  legacyFull.activationMediumUid = { fireball:'med_b' };
  const legacySaved = migrateSave(JSON.parse(JSON.stringify(legacyFull)));
  assert.equal(legacySaved.equippedGems.fireball.supports[0].gemId,'spell_echo');
  assert.equal(legacySaved.activationMediumUid.fireball,undefined);
  assert.ok(legacySaved.gemInventory.some(g=>g.kind==='medium' && g.id==='med_b'));

  for (const id of ['flame_dash','frostblink','leap_slam','blink_arrow','flicker','flicker_leap']) {
    for (const mid of ['rhythm','still_attack','wind_rhythm']) {
      assert.equal(acceptsMedium(SKILLS[id], mid), false, `${id} should reject ${mid}`);
    }
  }
});

test('rolling_magma, molten_strike range gating and consecrated_nova stationary trigger work cleanly',()=>{
  const runScenario = (sid, mid, dist, cls='duelist', weaponType='wand_1h') => {
    const hero = createNewSave(cls);
    hero.equipped.weapon = makeItem('weapon','rare',50,0,{weaponType});
    hero.hotbar = [sid,null,null,null,null,null];
    hero.unlockedSkills[sid] = 1;
    hero.skillSockets[sid] = 5;
    hero.equippedGems = { [sid]: { active: { id:'act_' + sid, kind:'active', gemId:sid, level:1, sockets:5 }, supports: [] } };
    hero.ownedActivationMediums = [];
    setState(hero);
    const gem = { uid:'m1', mediumId:mid, tier:1, triggerInterval:0.3, moveDmgPerStep:3, moveDmgCap:20, stillMoreDmg:20, stillDmgReduction:10, stillAtkSpeed:15, baseCooldown:0.6, castSpeedToCdr:0.8 };
    assert.equal(collectMedium(gem),'');
    assert.equal(changeSupport(sid,0,gem.uid),'');
    const enemy = { id:1, x:400+dist, y:400, r:18, hp:1e6, maxHp:1e6, es:0, maxEs:0, speed:0, dmg:0, dead:false, mods:[], type:'vanguard' };
    Object.assign(runtime, {
      mode:'map', paused:false, modalOpen:null, mapW:40, mapH:40, grid:new Uint8Array(1600).fill(1), explored:new Uint8Array(1600),
      skillCds:{}, skillCdMax:{}, skillCharges:{}, skillChargeMax:{}, skillChargeUseLock:{},
      movementGlobalCooldown:0, projectiles:[], effects:[], brands:[], brandMeteors:[], totems:[],
      enemies:[enemy], pendingEchoCasts:[], enemyProjs:[], props:[], groundLoot:[], floaters:[], particles:[],
      leagues:{breaches:[],abysses:[],rituals:[],legions:[],expeditions:[],afterlights:[],outlaws:[]},
      strongboxes:[], shrines:[], mapStats:{iiq:0,iir:0,turbo:0}
    });
    Object.assign(runtime.player, { hp:5000, maxHp:5000, mp:500, maxMp:500, effectiveMaxMp:500, x:400, y:400, freezeT:0, bvBlades:[], charges:{end:0,frenzy:0,power:0}, attackDeadlines:{}, buffs:[] });
    for (let f = 0; f < 90; f++) { try { update(1/60); } catch {} }
    return { dealt: Math.round(1e6 - enemy.hp), moved: Math.hypot(runtime.player.x - 400, runtime.player.y - 400), cd: runtime.skillCds[sid], resolute: runtime.resoluteReduction };
  };

  assert.ok(runScenario('rolling_magma','rhythm',240).dealt > 0);
  assert.ok(runScenario('rolling_magma','wind_rhythm',240).dealt > 0);
  const msFar = runScenario('molten_strike','rhythm',240,'berserker','sword_1h');
  assert.equal(msFar.dealt, 0);
  assert.equal(msFar.cd, undefined, 'molten_strike must not trigger when enemy is out of melee reach');
  assert.ok(runScenario('molten_strike','rhythm',80,'berserker','sword_1h').dealt > 0);
  const cn = runScenario('consecrated_nova','still_attack',120,'templar','mace_1h');
  assert.ok(cn.dealt > 0);
  assert.equal(cn.moved, 0);
  assert.equal(cn.resolute, 10);
});
