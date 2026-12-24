import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, getPlayerStats, applyDamage, castSkill } from './brandTotemFixture.mjs';

const { SKILLS } = await load('data/skills');
const { SUPPORT_GEMS, isSupportCompatible, getCompatibleSupports } = await load('data/supports');
const { summonWisps, updateWisps, wispDamage } = await load('engine/sacredWisps');
const { buildHudBuffs } = await load('ui/hud');
const { computeSkillMetrics } = await load('ui/tooltip');
const { update } = await load('engine/update');
const gem = SUPPORT_GEMS.sacred_wisps;
const supps = ['sacred_wisps'];

function hero(id='kinetic_blast',gear={},nodes=[]) {
  const save = setup(nodes,gear);
  save.hotbar[0] = id;
  save.unlockedSkills[id] = 1;
  save.skillSockets[id] = 5;
  save.skillSupports[id] = [...supps];
  r.player.sacredWisps = [];
  return save;
}
const hit = (target,id='kinetic_blast',opts={}) => applyDamage(target,50,'phys',supps,id,true,false,{phys:50},opts);
const wisps = () => r.player.sacredWisps;
const echoes = () => r.projectiles.filter(p=>p.proxyHit?.fromWisp);

test('the gem supports the wand attacks and nothing else',()=>{
  const usable = Object.values(SKILLS).filter(sk=>isSupportCompatible(sk,'sacred_wisps')).map(sk=>sk.id).sort();
  assert.deepEqual(usable,['kinetic_blast','kinetic_blast_of_clustering','power_siphon','power_siphon_of_the_archmage']);
  assert.ok(getCompatibleSupports(SKILLS.power_siphon).includes(gem));
  assert.ok(!isSupportCompatible(SKILLS.kinetic_blast,'sacred_wisps',['ballista_totem']));
  assert.equal(gem.manaCostMult,1.2);
  assert.ok(!gem.dropOnly);
});

test('damage improves from 60% to 51% less with the supported skill level',()=>{
  assert.ok(Math.abs(wispDamage(gem,1)-.4)<1e-9);
  assert.ok(Math.abs(wispDamage(gem,20)-.49)<.001);
});

test('hits summon wisps up to the limit, including bonuses from two wands',()=>{
  for (const [bonus,count] of [[0,2],[1,3],[2,4]]) {
    hero('kinetic_blast',{maxSacredWispsBonus:bonus,summonedSacredWispsBonus:bonus});
    const target = enemy();
    hit(target);
    assert.equal(wisps().length,count);
    hit(target);
    assert.equal(wisps().length,count);
    for (const w of wisps()) {
      const d = Math.hypot(w.x-r.player.x,w.y-r.player.y);
      assert.ok(d>=38-1e-9 && d<=52+1e-9);
    }
    assert.equal(new Set(wisps().map(w=>w.id)).size,count);
  }
});

test('a larger summon count cannot exceed the limit and more limit fills over several hits',()=>{
  hero('kinetic_blast',{summonedSacredWispsBonus:3});
  hit(enemy());
  assert.equal(wisps().length,2);
  hero('kinetic_blast',{maxSacredWispsBonus:2});
  const target = enemy();
  hit(target);
  assert.equal(wisps().length,2);
  hit(target);
  assert.equal(wisps().length,4);
});

test('renewal resets the duration but never the attack time, and wisps expire after 8s',()=>{
  hero();
  const target = enemy();
  hit(target);
  for (const w of wisps()) w.attackCd = .7;
  updateWisps(5,getPlayerStats());
  assert.ok(wisps().every(w=>Math.abs(w.life-3)<1e-9));
  for (const w of wisps()) w.attackCd = .7;
  hit(target);
  assert.ok(wisps().every(w=>w.life===8 && w.attackCd===.7));
  updateWisps(7.99,getPlayerStats());
  assert.equal(wisps().length,2);
  updateWisps(.02,getPlayerStats());
  assert.equal(wisps().length,0);
});

test('totems, wisp hits, unsupported hits and other weapons summon nothing',()=>{
  const save = hero();
  const target = enemy();
  hit(target,'kinetic_blast',{fromTotemId:1});
  hit(target,'kinetic_blast',{fromWisp:true});
  applyDamage(target,50,'phys',[],'kinetic_blast',true,false,{phys:50});
  assert.equal(wisps().length,0);
  save.equipped.weapon.weaponType = 'dagger';
  summonWisps('kinetic_blast',[gem],supps,1,getPlayerStats());
  assert.equal(wisps().length,0);
});

test('each ready wisp rolls 25%, or 50% near a rare or unique enemy',t=>{
  let roll = .3;
  const random = t.mock.method(Math,'random',()=>roll);
  hero();
  const target = enemy();
  hit(target);
  function fire() {
    r.projectiles = [];
    r.skillCds = {};
    for (const w of wisps()) w.attackCd = 0;
    castSkill('kinetic_blast',400,200);
    return echoes().length;
  }
  assert.equal(fire(),0);
  roll = .24;
  assert.equal(fire(),2);
  roll = .3;
  target.rarity = 'rare';
  assert.equal(fire(),2);
  roll = .5;
  assert.equal(fire(),0);
  roll = .3;
  target.x = 200+430;
  assert.equal(fire(),0);
  random.mock.restore();
});

test('echoes start at the wisp, use its damage, wait an attack and never chain into more wisps',t=>{
  t.mock.method(Math,'random',()=>.2);
  hero();
  hit(enemy());
  castSkill('kinetic_blast',500,200);
  const own = r.projectiles.filter(p=>!p.proxyHit);
  assert.equal(own.length,1);
  assert.equal(echoes().length,2);
  for (const shot of echoes()) {
    assert.ok(Math.abs(shot.dmg/own[0].dmg-.4)<1e-6);
    assert.ok(shot.isTriggered);
    assert.ok(wisps().some(w=>w.x===shot.x && w.y===shot.y));
  }
  const cd = r.skillCds.kinetic_blast;
  assert.ok(cd>0);
  assert.ok(wisps().every(w=>w.attackCd===cd));
  // A second attack before the wisps recover gets no echo.
  r.skillCds = {};
  castSkill('kinetic_blast',500,200);
  assert.equal(echoes().length,2);
  // Another skill never uses these wisps.
  for (const w of wisps()) w.attackCd = 0;
  castSkill('power_siphon',500,200);
  assert.equal(echoes().length,2);
});

test('wisps are ready again for every attack held at the full attack rate',t=>{
  t.mock.method(Math,'random',()=>.2);
  const save = hero();
  const target = enemy(480,200);
  target.hp = target.maxHp = 1e12;
  hit(target);
  r.player.hp = r.player.maxHp = r.player.mp = 1e9;
  let casts = 0, shots = 0;
  save.skillKeys[0] = 'KeyQ';
  r.keys = {KeyQ:true};
  r.modalOpen = false;
  for (let i=0;i<150;i++) {
    r.projectiles = [];
    r.mouse.wx = 480; r.mouse.wy = 200;
    r.player.mp = 1e9;
    for (const w of wisps()) w.life = 8;
    const before = r.skillCds.kinetic_blast || 0;
    update(1/30);
    if (r.skillCds.kinetic_blast>before) { casts++; shots += echoes().length; }
  }
  r.keys = {};
  assert.ok(casts>=4,'casts '+casts);
  assert.equal(shots,casts*2);
});

test('Power Siphon without a target and Ancestral Bond give no echoes',t=>{
  t.mock.method(Math,'random',()=>.1);
  hero('power_siphon');
  const st = getPlayerStats();
  summonWisps('power_siphon',[gem],supps,1,st);
  castSkill('power_siphon',400,200);
  assert.equal(r.projectiles.length,0);
  assert.ok(wisps().every(w=>w.attackCd===0));
  enemy();
  r.skillCds = {};
  castSkill('power_siphon',400,200);
  assert.equal(echoes().length,2);

  hero('kinetic_blast',{},['Ancestral Bond']);
  assert.ok(getPlayerStats().keystones.has('ancestral_bond'));
  hit(enemy());
  castSkill('kinetic_blast',400,200);
  assert.equal(echoes().length,0);
  assert.equal(computeSkillMetrics('kinetic_blast',supps).totalDps,computeSkillMetrics('kinetic_blast',[]).totalDps);
});

test('the HUD counts wisps and the preview includes their average damage',()=>{
  hero();
  hit(enemy());
  const buff = buildHudBuffs(r.player,getPlayerStats()).find(b=>b.key==='Sacred Wisps');
  assert.equal(buff.stacks,'2/2');
  const plain = computeSkillMetrics('kinetic_blast',[]), linked = computeSkillMetrics('kinetic_blast',supps);
  assert.ok(Math.abs(linked.totalDps/plain.totalDps-(1+2*.25*.4))<1e-6);
});
