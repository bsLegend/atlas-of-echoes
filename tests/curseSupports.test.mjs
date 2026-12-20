import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, getPlayerStats, castSkill, applyDamage, killEnemy } from './brandTotemFixture.mjs';

const { applyCurse, getEnemyCurseModifiers:mods, updateEnemyCurses:tick, updateCurseSupports:step } = await load('engine/curses');
const { damagePlayer } = await load('engine/combat');
const { update } = await load('engine/update');
const { createGem } = await load('state/gems');
const { rebuildSpatial } = await load('engine/spatial');
const close = (x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y);
function link(keys,id='despair',level=1) {
  const h=setup();
  h.hotbar=[id];
  h.unlockedSkills[id]=1;
  h.skillSupports[id]=keys;
  h.skillSockets[id]=keys.length;
  h.equippedGems[id]={active:createGem('active',id),supports:keys.map(k=>createGem('support',k,level))};
  r.modalOpen=false;
  return getPlayerStats();
}
const hit=(e,opts={})=>applyDamage(e,10,'fire',[],'fireball',false,false,null,opts);

test('Hextouch only triggers on player hits and respects per-target cooldown and awakened level',()=>{
  for (const [key,level,effect,time,limit] of [['hextouch',1,0.65,4.5,1],['awakened_hextouch',4,0.8,5.4,1],['awakened_hextouch',5,0.8,5.4,2]]) {
    const st=link([key],'despair',level), a=enemy(), b=enemy();
    assert.equal(st.curseLimit,limit);
    assert.equal(castSkill('despair',300,200),false);
    for(const opts of [{isDot:true},{fromMinion:true},{fromTotemId:1}]) hit(a,opts);
    assert.ok(!a.curses?.length);
    hit(a);
    close(a.curses[0].effectMult,effect);
    tick(a,0.1);
    hit(a);
    hit(b);
    close(a.curses[0].duration,time-0.1);
    close(b.curses[0].duration,time);
  }
});

test('Mark On Hit pays mana and waits for cooldown across elite targets',()=>{
  const st=link(['mark_on_hit'],'assassins_mark'), a=enemy(), b=enemy();
  hit(a);
  assert.ok(!a.curses?.length);
  a.rarity='rare';
  b.isBoss=true;
  r.player.mp=31;
  hit(a);
  assert.ok(!a.curses?.length);
  r.player.mp=100;
  hit(a);
  close(r.player.mp,68);
  close(a.curses[0].effectMult,0.85*0.85);
  step(3.99,st);
  hit(b);
  assert.ok(!b.curses?.length);
  step(0.01,st);
  hit(b);
  close(b.curses[0].effectMult,0.85);
  assert.equal(a.curses.length,0);
});

test('Blasphemy variants reserve mana, apply aura scaling and linger on exit',()=>{
  for(const [key,cost,effect] of [['blasphemy',35,0.75],['awakened_blasphemy',32,0.825],['eldritch_blasphemy',33,0.75]]) {
    const st=link([key],'despair',5), e=enemy();
    assert.equal(st.reservedMpPct,cost);
    for(let i=0;i<50;i++) { step(0.1,st); tick(e,0.1,st); }
    close(e.curses[0].effectMult,effect);
    assert.equal(e.curses[0].duration,Infinity);
    assert.equal(mods(e).actionSpeedMult,key==='eldritch_blasphemy'?0.9:1);
    e.x=800;
    rebuildSpatial();
    for(let i=0;i<2;i++) { step(0.1,st); tick(e,0.1,st); }
    assert.equal(e.curses.length,0);
    if(key==='eldritch_blasphemy') close(mods(e).dmgDealtMult,0.9);
    tick(e,1,st);
    close(mods(e).dmgDealtMult,1);
  }
});

test('Doom Blast on eviction, expiration and death uses three shared charges',()=>{
  const st=link(['impending_doom']), a=enemy(), b=enemy(360);
  castSkill('despair',300,200);
  applyCurse(a,'frostbite',1,st);
  assert.ok(b.hp<b.maxHp);
  assert.equal(r.doomBlastCharges,2);
  tick(b,9,st);
  assert.equal(r.doomBlastCharges,1);
  applyCurse(a,'despair',1,st,false,9,['impending_doom']);
  killEnemy(a);
  assert.equal(r.doomBlastCharges,0);
  step(0.15,st);
  assert.equal(r.doomBlastCharges,1);
});

test('Hex Bloom spreads remaining time with a floor and respects range',()=>{
  link(['hex_bloom','hexpass']);
  const a=enemy();
  castSkill('despair',300,200);
  tick(a,9);
  const b=enemy(445), far=enemy(520);
  killEnemy(a);
  close(b.curses[0].duration,2.5);
  assert.ok(mods(b).cannotCrit);
  assert.ok(!far.curses?.length);
});

test('Cursed Ground is replaced and applies only while inside',()=>{
  const st=link(['cursed_ground']), a=enemy();
  castSkill('despair',300,200);
  assert.equal(a.curses[0].duration,Infinity);
  r.skillCds={};
  castSkill('despair',650,200);
  assert.equal(r.cursedGrounds.length,1);
  assert.equal(a.curses.length,0);
  const b=enemy(650);
  step(0.1,st);
  assert.ok(b.curses[0].ground);
  b.x=300;
  tick(b,0.1,st);
  assert.equal(b.curses.length,0);
});

test('Hextoad launches every 0.9s and impacts with stacking, expiring Withered',()=>{
  link(['hextoad']);
  const a=enemy();
  castSkill('despair',300,200);
  for(let i=1;i<=65;i++) {
    update(1/30);
    if(i===26) assert.ok(!r.effects.some(f=>f.type==='burstingToad'));
    if(i===27 || i===54) assert.ok(r.effects.some(f=>f.type==='burstingToad'));
  }
  assert.ok(a.hp<a.maxHp);
  assert.equal(a.withered.length,2);
  tick(a,2);
  assert.equal(a.withered.length,0);
});

test('Hexpass bypasses Hexproof and prevents guaranteed enemy crits only while active',()=>{
  link(['hexpass']);
  const a=enemy();
  a.hexproof=true;
  castSkill('despair',300,200);
  close(mods(a,getPlayerStats()).chaosResDelta,15);
  const attack=()=>{
    r.player.hp=500;
    r.player.es=r.player.recentHitTimer=0;
    damagePlayer(100,false,{attacker:a,extraMobCrit:100});
    return 500-r.player.hp;
  };
  const old=Math.random;
  try {
    Math.random=()=>0.8;
    const normal=attack();
    tick(a,10);
    assert.ok(attack()>normal);
  } finally { Math.random=old; }
});

test('Eldritch requires five uninterrupted seconds and preserves the full exit grace period',()=>{
  const st=link(['eldritch_blasphemy']), e=enemy();
  function frames(n) {
    for(let i=0;i<n;i++) { step(1/30,st); tick(e,1/30,st); }
  }
  frames(149);
  assert.equal(mods(e).dmgDealtMult,1);
  r.player.x=800;
  frames(5);
  assert.equal(e.curses.length,1);
  r.player.x=200;
  frames(149);
  assert.equal(mods(e).dmgDealtMult,1);
  frames(1);
  close(mods(e).dmgDealtMult,0.9);
  r.player.x=800;
  frames(6);
  assert.equal(e.curses.length,0);
  frames(25);
  assert.equal(mods(e).dmgDealtMult,1);
});

test('Void Manipulation modifies triggered Chaos spells and requires a damage source on Hexes',async()=>{
  const { isSupportCompatible }=await load('data/supports');
  const { SKILLS }=await load('data/skills');
  const { CURSE_BLASTS }=await load('data/curses');
  const { computeSkillDamageBreakdown }=await load('state/stats');
  const st=link(['impending_doom','void_manipulation']);
  assert.ok(!isSupportCompatible(SKILLS.despair,'void_manipulation',[]));
  for (const [id,skill] of Object.entries(CURSE_BLASTS)) {
    assert.ok(isSupportCompatible(SKILLS.despair,'void_manipulation',[id==='doom_blast'?'impending_doom':'hextoad']));
    st.gear.fireFlat=20;
    const damage=keys=>computeSkillDamageBreakdown(id,st,keys,1,{skill}).dmgMap;
    const base=damage([]), boosted=damage(['void_manipulation']);
    close(boosted.chaos,base.chaos*1.35);
    assert.ok(base.fire>0);
    close(boosted.fire,0);
  }
});

test('drop-only supports use Ritual champions and endgame bosses',async()=>{
  const { dropCurseSupport }=await load('engine/loot');
  const { buyGem }=await load('state/gems');
  setup();
  const old=Math.random;
  try {
    // RITUAL_EXCEPTIONAL_SUPPORTS total weight is 119:
    // hextoad [0,12/119), hexpass [12/119,24/119), ..., eldritch_blasphemy [105/119,114/119), empower [114/119,1)
    for(const [id,roll,pickRoll,ritual] of [
      ['hextoad',0.01,0.01,true],
      ['hexpass',0.03,0.15,true],
      ['eldritch_blasphemy',0.02,0.90,true],
      ['awakened_blasphemy',0.01,0,false],
      ['awakened_hextouch',0.03,0,false]
    ]) {
      assert.ok(buyGem('support',id));
      let first=true;
      Math.random=()=>{ if (first) { first=false; return roll; } return pickRoll; };
      r.mapTier=13;
      dropCurseSupport({isBoss:true,x:100,y:100},1);
      assert.equal(r.groundLoot.length,0);
      r.mapTier=14;
      const e=ritual ? {ritualWaveId:1,isLeagueBoss:true} : {isBoss:true};
      dropCurseSupport({...e,x:100,y:100},1);
      assert.equal(r.groundLoot.pop().gem.gemId,id);
    }
    // Non-Ritual endgame bosses never drop eldritch_blasphemy (0.005 -> awakened_blasphemy, 0.045 -> none).
    r.mapTier=14;
    Math.random=()=>0.005;
    dropCurseSupport({isBoss:true,x:100,y:100},1);
    assert.equal(r.groundLoot.pop().gem.gemId,'awakened_blasphemy');
    Math.random=()=>0.045;
    dropCurseSupport({isBoss:true,x:100,y:100},1);
    assert.equal(r.groundLoot.length,0);
  } finally { Math.random=old; }
});
