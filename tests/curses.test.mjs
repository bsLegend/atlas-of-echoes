import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, getPlayerStats, castSkill, applyDamage } from './brandTotemFixture.mjs';

const { applyCurse:apply, getEnemyCurseModifiers:mods, updateEnemyCurses:tick,
  curseDotDamage, splitProjectile, markRange, CURSE_DEFS } = await load('engine/curses');
const { damagePlayer } = await load('engine/combat');
const { actionSpeed, tickEnemyAilments } = await load('engine/ailments');
const { computeSkillMetrics } = await load('ui/tooltip');
const { SKILLS } = await load('data/skills');
const close = (x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y);
const ids = e=>e.curses.map(c=>c.id);
const two = {curseLimit:2};
function fixed(fn, roll=0.5) {
  const rand = Math.random;
  try { Math.random = ()=>roll; return fn(); }
  finally { Math.random = rand; }
}

test('all 14 curses cast without a hit and the passive branch grants a second slot',()=>{
  for (const [id,d] of Object.entries(CURSE_DEFS)) {
    setup();
    const e = enemy();
    assert.equal(getPlayerStats().curseLimit,1);
    assert.ok(castSkill(id,300,200),id);
    assert.equal(e.hp,e.maxHp);
    assert.equal(e.curses[0].duration,d.kind==='hex'?9:Infinity);
    assert.equal(computeSkillMetrics(id).totalDps,0);
    assert.equal(SKILLS[id].mana,16);
  }
  setup(['Whispers of Doom','Curse Effect']);
  const st = getPlayerStats();
  assert.equal(st.curseLimit,2);
  assert.equal(st.curseEffectPct,5);
  close(computeSkillMetrics('despair').curseInfo.duration,9);
});

test('FIFO, refreshing in place, aura priority, immunity and Hexproof',()=>{
  setup();
  const e=enemy();
  apply(e,'despair',1,{});
  apply(e,'frostbite',1,{});
  assert.deepEqual(ids(e),['frostbite']);
  apply(e,'despair',1,two);
  tick(e,4);
  apply(e,'frostbite',20,two);
  close(e.curses[0].duration,9);
  close(mods(e).coldResDelta,36);
  apply(e,'enfeeble',20,two,true);
  assert.deepEqual(ids(e),['despair','enfeeble']);
  apply(e,'conductivity',20,two);
  apply(e,'flammability',20,two);
  assert.deepEqual(ids(e),['enfeeble','flammability']);
  e.hexproof=true;
  assert.equal(mods(e).fireResDelta,0);
  assert.equal(mods(e,{bypassHexproof:true}).fireResDelta,36);
  apply(e,'snipers_mark',20,two);
  assert.equal(mods(e).splitCount,4);
  e.curseImmune=true;
  assert.equal(apply(e,'poachers_mark',1,two),false);
  tick(e,10);
  assert.deepEqual(ids(e),['snipers_mark']);
});

test('one mark globally, elite priority, shared limit, range and boss scaling',()=>{
  setup();
  const a=enemy(), b=enemy(370);
  a.rarity='rare'; b.isBoss=true;
  apply(a,'despair',20,two);
  close(mods(a).chaosResDelta,25.5);
  castSkill('assassins_mark',300,200);
  assert.equal(mods(b).critChanceAdd,1);
  apply(b,'assassins_mark',20,two);
  apply(b,'flammability',20,two);
  close(mods(b).fireResDelta,36*0.67);
  close(mods(b).critChanceAdd,1.5);
  close(mods(b).critMultiAdd,49);
  apply(a,'poachers_mark',20,two);
  assert.deepEqual(ids(b),['flammability']);
  apply(a,'warlords_mark',20,{curseLimit:3});
  assert.deepEqual(ids(a),['despair','warlords_mark']);
  a.x=r.player.x+markRange+1;
  tick(a,0.1);
  assert.deepEqual(ids(a),['despair']);
});

test('resistance, physical vulnerability and low life amplify only the intended hits',()=>{
  setup();
  function hit(id,elem,hp=100000) {
    const e=enemy();
    e.hp=hp;
    if(id) apply(e,id,20,{});
    fixed(()=>applyDamage(e,100,elem));
    return hp-e.hp;
  }
  close(hit('flammability','fire')/hit(null,'fire'),1.36);
  close(hit('vulnerability','phys')/hit(null,'phys'),1.3);
  close(hit('vulnerability','fire')/hit(null,'fire'),1);
  close(hit('punishment','phys',50000)/hit(null,'phys'),1.58);
  close(hit('punishment','phys',50001)/hit(null,'phys'),1);
});

test('Sniper splits toward distinct neighbors once with no recursive children',()=>{
  setup();
  const e=enemy();
  for(let i=0;i<5;i++) enemy(360,160+i*20);
  apply(e,'snipers_mark',20,{});
  const pr={x:300,y:200,vx:700,vy:0,hitSet:new Set([e.id]),dmg:100};
  fixed(()=>applyDamage(e,100,'phys',[],null,false,false,null,{projectile:true,projectileSource:pr}));
  assert.equal(r.projectiles.length,4);
  assert.equal(new Set(r.projectiles.map(p=>p.vy)).size,4);
  assert.ok(r.projectiles.every(p=>p.hasSplit && p.hitSet.has(e.id)));
  splitProjectile(r.projectiles[0],e,4);
  assert.equal(r.projectiles.length,4);
});

test('Temporal Chains slows actions and expiration without reducing DPS',()=>{
  setup();
  const e=enemy();
  apply(e,'temporal_chains',20,two);
  apply(e,'despair',20,two);
  close(actionSpeed(e),0.71);
  e.ailments={instances:[{type:'poison',magnitude:100,remaining:2}],scorchEffect:0,combustion:0};
  close(tickEnemyAilments(e,1.4,false),100*1.4*1.3*1.2);
  close(e.ailments.instances[0].remaining,1);
  tick(e,1.4);
  close(e.curses[0].duration,7.6);
  close(e.curses[1].duration,8);
});

test('Bane selects equipped Hexes in order and scales only from successful applications',()=>{
  const hero=setup(['Whispers of Doom']);
  hero.hotbar=['bane','assassins_mark','despair','frostbite','enfeeble'];
  const a=enemy(), immune=enemy(420), outside=enemy(436);
  immune.curseImmune=true;
  castSkill('bane',300,200);
  assert.deepEqual(ids(a),['despair','frostbite']);
  assert.equal(a.hp,a.maxHp);
  assert.equal(outside.bane,undefined);
  close(a.bane.dps,immune.bane.dps*1.7);
  close(a.bane.remaining,6);
  close(immune.bane.remaining,3);
  close(computeSkillMetrics('bane').totalDps,a.bane.dps);
  close(curseDotDamage(a,1,getPlayerStats(),[]),a.bane.dps*1.15*1.1);
});

test('Enfeeble reduces outgoing hits and Punishment only debilitates after a hit',()=>{
  setup();
  const e=enemy();
  apply(e,'enfeeble',20,two);
  apply(e,'punishment',20,two);
  close(mods(e).accuracyMult,0.8);
  fixed(()=>damagePlayer(100,false,{attacker:e,bypassMitigation:true}));
  close(r.player.hp,421);
  close(e.debilitatedT,2);
  close(mods(e).moveMult,0.8);
  close(mods(e).dmgDealtMult,0.79*0.9);
  tick(e,2);
  close(mods(e).dmgDealtMult,0.79);
});

test('Alchemist grants charges once per cooldown and produces separate elemental ground',()=>{
  setup();
  const e=enemy();
  apply(e,'alchemists_mark',20,{});
  r.player.flasks={hp:0,mp:0};
  r.player.alchemistCd=0;
  fixed(()=>{
    applyDamage(e,100,'fire',[],null,false,false,null,{});
    applyDamage(e,100,'fire',[],null,false,false,null,{});
  },0);
  assert.deepEqual(r.player.flasks,{hp:2,mp:2});
  const ground=r.effects.find(f=>f.type==='markGround');
  assert.equal(ground.life,4);
  close(ground.dmg,0.4*e.ailments.instances.find(i=>i.type==='ignite').magnitude);
  close(curseDotDamage(e,1,{},[ground]),ground.dmg);
  e.x+=100;
  close(curseDotDamage(e,1,{},[ground]),0);
});

test('attack rewards, Warlord stun and kill charges stay specific to each Mark',async()=>{
  const {killEnemy} = await load('engine/combat');
  const {tickLeech} = await load('engine/ascendancyEffects');
  for(const [id,charge] of [['poachers_mark','frenzy'],['warlords_mark','end'],['assassins_mark','power']]) {
    setup();
    const e=enemy(), p=r.player;
    p.mp=p.hp=10;
    apply(e,id,20,{});
    if (charge==='frenzy') {
      fixed(()=>applyDamage(e,100,'phys',[],'cleave'));
      close(p.hp,25);
      tickLeech(1,getPlayerStats());
      close(p.hp,25+(e.maxHp-e.hp)*getPlayerStats().leech/100);
      close(p.mp,18);
      close(e.maxHp-e.hp,135*1.2);
    }
    if (charge==='end') {
      fixed(()=>applyDamage(e,100,'phys',[],'cleave'),0.3);
      close(e.stunT,0.7);
      close(p.warlordT,3);
      tickLeech(1,getPlayerStats());
      assert.ok(p.mp>10 && p.hp>10);
      p.warlordT=0;
    }
    fixed(()=>killEnemy(e),0.9);
    assert.equal(p.charges[charge],1);
    assert.equal(e.curses.length,0);
    if (charge==='power') {
      close(p.hp,45);
      close(p.mp,30);
    }
  }
});

test('live simulation ticks Bane without hits and clears expired curses',async()=>{
  const {update}=await load('engine/update');
  const h=setup();
  h.hotbar=['bane','despair'];
  r.modalOpen=false;
  const e=enemy();
  castSkill('bane',300,200);
  const dps=e.bane.dps;
  tick(e,8.98);
  update(1/30);
  close(e.maxHp-e.hp,dps*1.15*1.10/30);
  assert.deepEqual(e.curses,[]);
  assert.equal(e.ailments,undefined);
});

test('each active gem has a distinct sigil and intact descriptions',()=>{
  const gems=[...Object.keys(CURSE_DEFS),'bane'].map(id=>SKILLS[id]);
  assert.equal(new Set(gems.map(g=>g.icon)).size,15);
  for(const g of gems) assert.doesNotMatch(g.icon+g.desc,/\?/);
});

test('Bane keeps refreshed Hexes together while respecting aura priority',()=>{
  const h=setup(['Whispers of Doom']);
  h.hotbar=['bane','despair','frostbite'];
  const a=enemy(), b=enemy();
  apply(a,'despair',1,two);
  apply(a,'punishment',1,two);
  apply(b,'punishment',1,two,true);
  castSkill('bane',300,200);
  assert.deepEqual(ids(a),['despair','frostbite']);
  assert.deepEqual(ids(b),['punishment','despair']);
  assert.equal(a.bane.hexCount,2);
  assert.equal(b.bane.hexCount,1);
});

test('Marks prioritize eligible elites near the cursor and fall back to the nearest target',()=>{
  setup();
  const near=enemy(300), rare=enemy(340), boss=enemy(410), far=enemy(430);
  rare.rarity='rare';
  boss.isBoss=boss.curseImmune=true;
  far.isBoss=true;
  castSkill('snipers_mark',300,200);
  assert.equal(mods(rare).mark,'snipers_mark');
  castSkill('poachers_mark',50,200);
  assert.equal(mods(near).mark,'poachers_mark');
  assert.equal(mods(rare).mark,'');
});
