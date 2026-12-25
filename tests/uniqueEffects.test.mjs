import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { load, setup, r, enemy, castSkill, applyDamage, getPlayerStats } from './brandTotemFixture.mjs';

const { UNIQUES } = await load('data/uniques');
const { UNIQUE_EFFECTS:FX, HIT_TAKEN_AS, UNIQUE_STAT_CHANGES } = await load('data/uniqueEffects');
const { damagePlayer } = await load('engine/combat');
const { tickUniqueEffects } = await load('engine/uniqueEffects');
const { triggerHitCurses } = await load('engine/curses');
const { update } = await load('engine/update');
const { simulation } = await load('engine/clock');
const { mark, recent, resetPassiveEvents, spendMana } = await load('engine/passiveEvents');
const { rebuildSpatial } = await load('engine/spatial');
const { spread } = await load('engine/ailments');
const { computeSkillMetrics } = await load('ui/tooltip');
// Some uniques use an effect name that differs from their id. Tests may use either.
const byId = Object.fromEntries([...UNIQUES.map(u=>[u.fx,u]),...UNIQUES.map(u=>[u.id,u])]);

// Extra stats go on a slot that the measured unique does not use.
let spareSlot = 'belt';

beforeEach(t=>{
  t.mock?.method(Math,'random',()=>.5);
});

function wait(seconds) {
  for (let left=seconds*1000;left>0;left-=30) simulation.advance(30,()=>{},()=>false);
}

// Stats stay empty unless a test needs the rolled ones, so only the unique effect is measured.
function item(id, stats={}) {
  const u = byId[id];
  return {uid:id,id,name:u.name,slot:u.slot,rarity:'unique',fx:u.fx,stats};
}

// Measures without the item, with it and after removing it. Returns the first two results.
function compare(id, measure, stats={}) {
  const u = byId[id];
  spareSlot = u.slot==='belt' ? 'amulet' : 'belt';
  const run = wear => {
    const hero = setup();
    resetPassiveEvents();
    Object.assign(r.player,{uniqueCooldowns:{},recentHitTimer:0,es:0,maxEs:0,esDelay:0,hinderT:0,freezeT:0,stunT:0,bleedT:0,rfActive:false});
    r.floaters = []; r.monsterLevel = 1;
    if (wear) hero.equipped[u.slot] = item(id,stats);
    if (wear==='removed') { getPlayerStats(); hero.equipped[u.slot] = null; }
    return measure(hero);
  };
  const without = run(false), worn = run(true), removed = run('removed');
  assert.deepEqual(removed,without,id+' leaves something behind after removal');
  return [without,worn];
}

const near = (a,b,msg) => assert.ok(Math.abs(a-b)<1e-6*Math.max(1,Math.abs(b)),(msg||'')+a+' vs '+b);
const stat = key => () => getPlayerStats()[key];
const critical = (e,opts={}) => applyDamage(e,100,'phys',[],null,false,opts.triggered||false,null,opts);
function slots(hero, ids) {
  hero.auraSlots = [...ids]; hero.activeAuras = [...ids];
  for (const id of ids) hero.unlockedAuras[id] = 1;
}

test('Gruthkul\'s Pelt stops manual, triggered and totem spells but keeps attacks and auras',()=>{
  const cast = (id,triggered=false,opts={}) => compare('gruthkul_pelt',hero=>{
    if (id==='cleave') hero.equipped.weapon = {id:'axe',slot:'weapon',weaponType:'axe_2h',handedness:'2h',rarity:'rare',stats:{}};
    const mp = r.player.mp;
    const cast = !!castSkill(id,300,200,triggered,triggered?{x:200,y:200}:null,1,opts);
    return {cast,mana:mp-r.player.mp};
  });
  for (const args of [['fireball'],['fireball',true],['fireball',true,{fromTotemId:1,keepSupps:true,supps:['spell_totem']}]]) {
    const [without,worn] = cast(...args);
    assert.equal(without.cast,true);
    assert.deepEqual(worn,{cast:false,mana:0});
  }
  const [totem,noTotem] = compare('gruthkul_pelt',hero=>{
    hero.skillSockets.fireball = 5; hero.skillSupports.fireball = ['spell_totem'];
    castSkill('fireball',300,200);
    return r.totems.length;
  });
  assert.deepEqual([totem,noTotem],[1,0]);
  assert.equal(cast('cleave')[1].cast,true);
  const [,auras] = compare('gruthkul_pelt',hero=>{ slots(hero,['anger']); return getPlayerStats().activeAuras.has('anger'); });
  assert.equal(auras,true);
  const [curse,noCurse] = compare('gruthkul_pelt',hero=>{
    hero.hotbar[0] = 'despair'; hero.skillSockets.despair = 5; hero.skillSupports.despair = ['hextouch'];
    const e = enemy(); triggerHitCurses(e,getPlayerStats());
    return e.curses?.length || 0;
  });
  assert.deepEqual([curse,noCurse],[1,0]);
  const [burning,quenched] = compare('gruthkul_pelt',()=>{ r.player.rfActive = true; update(.01); return r.player.rfActive; });
  assert.deepEqual([burning,quenched],[true,false]);
});

test('Skirmish and Tukohama\'s Fortress each add one totem',()=>{
  for (const id of ['skirmish','tukohama_fort']) {
    const [a,b] = compare(id,stat('maxTotems'));
    assert.equal(b,a+1);
  }
});

test('Tukohama\'s Fortress spends life instead of mana',()=>{
  const [a,b] = compare('tukohama_fort',()=>{
    const {hp,mp} = r.player;
    castSkill('fireball',300,200);
    return {life:hp-r.player.hp,mana:mp-r.player.mp};
  });
  assert.ok(a.mana>0 && a.life===0);
  assert.ok(b.life>0 && b.mana===0);
});

test('Geofri\'s Crest adds one gem level and Windscream one curse',()=>{
  const [level,raised] = compare('geofri_crest',()=>computeSkillMetrics('fireball').skLvl);
  assert.equal(raised,level+1);
  const [curses,more] = compare('windscream',stat('curseLimit'));
  assert.equal(more,curses+1);
});

test('Hyperboreus raises hits, not damage over time, against chilled enemies only',()=>{
  const hit = (chill,opts={}) => compare('hyperboreus',()=>{
    const e = enemy();
    if (chill) spread(e,[{type:'chill',magnitude:.1,remaining:5,maxDuration:5}]);
    applyDamage(e,100,'phys',[],null,false,false,null,opts);
    return e.maxHp-e.hp;
  });
  setup();
  const shared = 100+getPlayerStats().dmgPct+getPlayerStats().physDmgPct;
  const [a,b] = hit(true);
  near(b/a,1+FX.hyperboreusChilledDamage/shared);
  for (const [x,y] of [hit(false),hit(true,{isDot:true})]) assert.equal(x,y);
});

test('The Surrender recovers 250 life on a block and no longer names Reckoning',()=>{
  const [a,b] = compare('surrender',hero=>{
    hero.equipped.belt = {id:'b',slot:'belt',rarity:'rare',stats:{block:75}};
    r.player.maxHp = 1000; r.player.hp = 100;
    const random = Math.random; Math.random = ()=>.2;
    try { damagePlayer(50); } finally { Math.random = random; }
    return r.player.hp;
  });
  assert.equal(b-a,250);
  assert.ok(!byId.surrender.affixLines.join().includes('Reckoning'));
});

test('Fractal Thoughts scales with final strength and dexterity',()=>{
  const [a,b] = compare('fractal_thoughts',hero=>{
    hero.equipped.belt = {id:'b',slot:'belt',rarity:'rare',stats:{str:100,dex:60}};
    const {str,dex,elemDmgPct,fireDmgPct,physDmgPct,critMulti} = getPlayerStats();
    return {str,dex,elemDmgPct,fireDmgPct,physDmgPct,critMulti};
  });
  assert.equal(b.elemDmgPct-a.elemDmgPct,Math.floor(a.str/10));
  assert.equal(b.fireDmgPct-a.fireDmgPct,Math.floor(a.str/10));
  assert.equal(b.critMulti-a.critMulti,2*Math.floor(a.dex/10));
  assert.equal(b.physDmgPct,a.physDmgPct);
});

test('Eternal Damnation turns half of chaos resistance into elemental reduction',()=>{
  const measure = chaosRes => compare('eternal_dam',hero=>{
    hero.equipped.belt = {id:'b',slot:'belt',rarity:'rare',stats:{chaosRes}};
    const st = getPlayerStats();
    return {elemDr:st.elemDr,chaosRes:st.chaosRes};
  });
  const [a,b] = measure(40);
  assert.ok(b.chaosRes>0);
  near(b.elemDr-a.elemDr,b.chaosRes/2);
  const [c,d] = measure(-200);
  assert.equal(c.elemDr,d.elemDr);
});

test('Gluttony removes armor and evasion and pays life and mana per enemy hit',()=>{
  const [a,b] = compare('warden_brand_b',hero=>{
    hero.equipped.chest = {id:'c',slot:'chest',rarity:'rare',stats:{armor:500,eva:500}};
    const {armor,eva,maxHp,effectiveMaxMp} = getPlayerStats();
    Object.assign(r.player,{hp:10,mp:0,maxHp,maxMp:effectiveMaxMp});
    critical(enemy()); critical(enemy(320));
    const {hp,mp} = r.player;
    applyDamage(enemy(340),5,'phys',[],null,false,true,null,{isDot:true});
    return {armor,eva,hp,mp,dot:r.player.hp-hp};
  });
  assert.ok(a.armor>0 && a.eva>0);
  assert.deepEqual([b.armor,b.eva,b.dot],[0,0,0]);
  near(b.hp-a.hp,2*FX.gluttonyLifeOnHit);
  near(b.mp-a.mp,2*FX.gluttonyManaOnHit);
});

test('The Ivory Tower pays chaos hits and chaos damage over time from mana',()=>{
  for (const isDot of [false,true]) for (const dmgType of ['chaos','fire']) {
    const [a,b] = compare('ivory_tower',()=>{
      damagePlayer(60,isDot,{dmgType});
      return {hp:r.player.hp,mp:r.player.mp};
    });
    assert.ok(a.hp<500 && a.mp===500);
    if (dmgType==='chaos') { assert.equal(b.hp,500); near(500-b.mp,500-a.hp); }
    else assert.deepEqual(a,b);
  }
  const [,short] = compare('ivory_tower',()=>{ r.player.mp = 5; damagePlayer(60,true,{dmgType:'chaos'}); return {hp:r.player.hp,mp:r.player.mp}; });
  assert.equal(short.mp,0);
  assert.ok(short.hp<500);
});

test('The Ivory Tower grants 30 energy shield per 100 reserved life',()=>{
  const [a,b] = compare('ivory_tower',hero=>{
    slots(hero,['anger']); hero.auraSupports.anger = ['conversion'];
    hero.equipped.belt = {id:'b',slot:'belt',rarity:'rare',stats:{hp:5000}};
    const st = getPlayerStats();
    return {es:st.baseEs,reserved:st.fullLife*st.reservedLifePct/100};
  });
  assert.ok(a.reserved>=100);
  assert.equal(b.es-a.es,30*Math.floor(a.reserved/100));
});

const alwaysCrit = hero => { hero.equipped.belt = {id:'b',slot:'belt',rarity:'rare',stats:{crit:500}}; };

test('Ungil\'s Harmony raises crit chance by 300% and crits deal normal damage',()=>{
  const [a,b] = compare('ungil_harmony',()=>{
    const m = computeSkillMetrics('fireball');
    return {chance:m.critChance,multi:m.critMulti,stat:getPlayerStats().critMulti};
  });
  near(b.chance,Math.min(98,4*a.chance));
  assert.deepEqual([b.multi,b.stat],[100,100]);
  const [c,d] = compare('ungil_harmony',hero=>{
    alwaysCrit(hero);
    const e = enemy(); critical(e); return e.maxHp-e.hp;
  });
  near(c/d,1.75);
});

test('Kintsugi takes 35% less damage until a hit lands within 4 seconds',()=>{
  const [a,b] = compare('kintsugi',()=>{
    const taken = [];
    for (const pause of [0,1,5]) {
      wait(pause);
      Object.assign(r.player,{hp:500,recentHitTimer:0});
      damagePlayer(100);
      taken.push(500-r.player.hp);
    }
    return taken;
  });
  near(b[0]/a[0],.65); near(b[1],a[1]); near(b[2]/a[2],.65);
});

test('Kaom\'s Roots ignore chilled ground, hinder and freeze',()=>{
  const [a,b] = compare('kaoms_roots',()=>{
    const free = getPlayerStats().speed;
    r.hazards = [{type:'chill',x:200,y:200,r:100,life:9}];
    Object.assign(r.player,{hinderT:3,freezeT:1});
    const st = getPlayerStats();
    const out = {action:st.actionSpeed,slowed:st.speed<free};
    update(.01);
    return {...out,frozen:r.player.freezeT>0};
  });
  assert.deepEqual(a,{action:.65,slowed:true,frozen:true});
  assert.deepEqual(b,{action:1,slowed:false,frozen:false});
});

test('Death\'s Oath damages nearby enemies over time without hitting them',()=>{
  const [a,b] = compare('death_oath',()=>{
    const close = enemy(260), far = enemy(700);
    for (let i=0;i<30;i++) { tickUniqueEffects(getPlayerStats(),false); wait(1/30); }
    return {close:close.maxHp-close.hp,far:far.maxHp-far.hp,ailments:close.ailments?.instances.length||0};
  });
  assert.deepEqual(a,{close:0,far:0,ailments:0});
  assert.ok(b.close>0);
  assert.deepEqual([b.far,b.ailments],[0,0]);
});

test('Corpsewalker leaves a corpse per second while moving',()=>{
  const walk = moving => compare('corpsewalker',hero=>{
    hero.unlockedSkills.detonate_dead = 1;
    for (let i=0;i<3;i++) { tickUniqueEffects(getPlayerStats(),moving); wait(.5); }
    return r.effects.filter(f=>f.type==='remnant' && f.hp>0).length;
  });
  assert.deepEqual(walk(true),[0,2]);
  assert.deepEqual(walk(false),[0,0]);
});

test('moving in the game loop drives the walking effects',()=>{
  const [a,b] = compare('corpsewalker',hero=>{
    hero.unlockedSkills.detonate_dead = 1;
    r.keys = {[hero.controls.up]:true};
    try { update(1/30); } finally { r.keys = {}; }
    return r.effects.some(f=>f.type==='remnant' && f.hp>0);
  });
  assert.deepEqual([a,b],[false,true]);
});

// Text that ordinary item stats already deliver.
const { normalizeItem, uniqueAffixes, makeItem } = await load('state/items');
const { killEnemy, gainCharge } = await load('engine/combat');
const { KEYSTONE_IDS } = await load('data/keystones');

const gear = (hero,stats) => { hero.equipped[spareSlot] = {id:'b',slot:spareSlot,rarity:'rare',stats}; };
const charges = c => Object.assign(r.player.charges,{endT:9,frenzyT:9,powerT:9},c);
// The change of one player stat, with the hero prepared by `before`.
function gain(id,key,before=()=>{}) {
  const [a,b] = compare(id,hero=>{ before(hero); const st = getPlayerStats(); return key.startsWith('gear.') ? st.gear[key.slice(5)] || 0 : Number(st[key] ?? st.gear[key] ?? 0); });
  return b-a;
}
const hitLoss = (id,{map=null,elem='phys',before=()=>{},source=null,opts={},hero:prep=()=>{}}={}) => compare(id,hero=>{
  prep(hero);
  const e = enemy(); before(e);
  const hp = e.hp;
  applyDamage(e,100,elem,[],source,false,false,map,opts);
  return hp-e.hp;
});

test('conditional stat uniques apply only while their condition holds',()=>{
  assert.equal(gain('carnage_heart','dmgPct'),0);
  assert.equal(gain('carnage_heart','dmgPct',()=>mark('leech')),40);
  assert.equal(gain('divinarius','spellDamage'),0);
  assert.equal(gain('divinarius','spellDamage',()=>recent('kill',4,true)),25);
  assert.equal(gain('magnate','seqDoubleDmg'),0);
  assert.equal(gain('magnate','seqDoubleDmg',h=>gear(h,{str:200})),15);
  assert.equal(gain('kalisa_grace','spellCrit',()=>spendMana(799)),0);
  assert.equal(gain('kalisa_grace','spellCrit',()=>spendMana(800)),2);
  assert.equal(gain('touch_anguish','projChain',()=>charges({frenzy:2})),0);
  assert.equal(gain('touch_anguish','projChain',()=>charges({frenzy:3})),1);
  assert.equal(gain('veruso','meleeDamage',()=>charges({end:3})),12);
  assert.equal(gain('snakebite','poisonChance',()=>charges({frenzy:3})),60);
  assert.equal(gain('restless_ward','hpRegen',()=>charges({end:2})),40);
  assert.equal(gain('light_lunaris','critMulti'),25);
  assert.equal(gain('light_lunaris','critMulti',()=>recent('block',4,true)),0);
  assert.equal(gain('beltimber','extraProj'),0);
  assert.equal(gain('beltimber','extraProj',()=>mark('dash')),2);
  assert.equal(gain('rise_phoenix','hpRegen',()=>{ r.player.hp = 100; }),150);
  assert.equal(gain('daresso_courage','spellBlock',()=>{ r.player.hp = 100; }),30);
  assert.equal(gain('wondertrap','iir'),0);
  assert.equal(gain('wondertrap','iir',()=>{ r.player.hp = 100; }),100);
  assert.equal(gain('dusktoe','chaosRes',()=>mark('flask')),50);
  assert.equal(gain('prismweave','elementalAttack',()=>mark('flask')),30);
  assert.equal(gain('deb_dirge','elemDmgPct',()=>mark('warcry')),150);
  assert.equal(gain('shadows_dust','dmgPct',()=>{ for (let i=0;i<30;i++) recent('kill',4,true); }),40);
});

test('attribute, defence and charge uniques scale with the final value',()=>{
  const [a,b] = compare('null_gloves',h=>{ gear(h,{str:100,dex:100,int:100}); const s = getPlayerStats(); return {acc:s.accuracy,hp:s.maxHp,mp:s.maxMp,es:s.maxEs}; });
  for (const key of ['acc','hp','mp','es']) assert.ok(b[key]>a[key],key);
  assert.ok(gain('replica_dream','attackIncrease',h=>gear(h,{armor:2000}))>=4);
  assert.ok(gain('dreamfeather','attackIncrease',h=>gear(h,{eva:2000}))>=4);
  assert.ok(gain('queen_forest','speed',h=>gear(h,{eva:4000}))>0);
  assert.equal(gain('scorned_quiver','fireAttack',h=>gear(h,{str:100})),gain('scorned_quiver','fireAttack')+10);
  assert.equal(gain('wilma_requital','attackSpeed',h=>gear(h,{castSpeed:20})),20);
  assert.equal(gain('oskarm','spellBlock',h=>gear(h,{accuracy:1000}))>=10,true);
  assert.ok(gain('hand_wisdom','addedAttackLightMax',h=>gear(h,{int:100}))>=100);
});

test('Marylene\'s Fallacy cuts the final critical chance by 40%',()=>{
  const [a,b] = compare('marylene',h=>{ gear(h,{crit:20}); return computeSkillMetrics('fireball').critChance; });
  near(b/a,.6);
  assert.ok(!('crit' in byId.marylene));
});

test('Utula\'s Hunger gives life only without life on other gear',()=>{
  const life = extra => { const [a,b] = compare('utula_hunger',h=>{ h.equipped.weapon=null; gear(h,extra); return getPlayerStats().maxHp; }); return b-a; };
  assert.ok(life({str:1})>=900);
  assert.equal(life({hp:50}),0);
});

test('Intimidate, Ash and Frost raise damage taken and do not stack',()=>{
  for (const id of ['tombfist','belt_deceiver']) {
    const [,t] = compare(id,()=>{ const e = enemy(); applyDamage(e,10,'phys'); applyDamage(e,10,'phys'); return e.intimidatedT; });
    assert.equal(t,FX.intimidateSeconds,id);
  }
  const dealt = (elem,mod) => { setup(); const e = enemy(); Object.assign(e,mod); const hp = e.hp; applyDamage(e,100,elem); return hp-e.hp; };
  near(dealt('phys',{intimidatedT:2})/dealt('phys',{}),1.1);
  near(dealt('fire',{ashCoverT:2})/dealt('fire',{}),1.2);
  near(dealt('cold',{frostCoverT:2})/dealt('cold',{}),1.2);
  near(dealt('cold',{ashCoverT:2})/dealt('cold',{}),1);
  const [,ash] = compare('xoph_blood',()=>{ const e = enemy(); applyDamage(e,10,'phys'); return e.ashCoverT; });
  assert.equal(ash,4);
});

test('hit bonuses need their target state',()=>{
  const ignite = e=>spread(e,[{type:'ignite',magnitude:1,remaining:5,maxDuration:5}]);
  const chill = e=>spread(e,[{type:'chill',magnitude:.1,remaining:5,maxDuration:5}]);
  let [a,b] = hitLoss('gang_momentum',{before:ignite}); assert.ok(b>a);
  [a,b] = hitLoss('gang_momentum'); assert.equal(a,b);
  const resist = e=>{ e.mods = [{id:'elem_resistant'}]; };
  [a,b] = hitLoss('eye_malice',{elem:'fire',before:resist}); near(b/a,.4/.6);
  [a,b] = hitLoss('eye_malice',{elem:'light',before:resist}); assert.equal(a,b);
  [a,b] = hitLoss('eye_malice',{elem:'fire',before:e=>spread(e,[{type:'scorch',magnitude:.2,remaining:5,maxDuration:5}])}); near(b/a,1.3/1.2);
  [a,b] = hitLoss('chin_sol',{source:'lightning_arrow',opts:{originX:250,originY:200}}); near(b/a,1.5);
  [a,b] = hitLoss('chin_sol',{source:'lightning_arrow',opts:{originX:-200,originY:200}}); near(b/a,1);
  [a,b] = hitLoss('oro_sacrifice',{elem:'phys'}); assert.equal(b,0);
});

test('Southbound cannot kill unfrozen enemies with hits, but damage over time can',()=>{
  const kill = (frozen,opts={}) => compare('southbound',()=>{
    const e = enemy();
    e.hp = 5; if (frozen) spread(e,[{type:'freeze',magnitude:1,remaining:5,maxDuration:5}]);
    applyDamage(e,1000,'phys',[],null,false,false,null,opts);
    return {dead:!!e.dead,hp:e.hp};
  });
  assert.deepEqual(kill(false).map(x=>x.dead),[true,false]);
  assert.equal(kill(false)[1].hp,1);
  assert.equal(kill(true)[1].dead,true);
  assert.equal(kill(false,{isDot:true})[1].dead,true);
});

test('damage-taken-as uniques move their share to the other resistance',()=>{
  const loss = (id,dmgType,stats) => compare(id,h=>{
    gear(h,stats); r.monsterLevel = 1;
    Object.assign(r.player,{hp:5000,maxHp:5000});
    damagePlayer(100,false,{dmgType});
    return 5000-r.player.hp;
  });
  const random = Math.random; Math.random = ()=>.999;
  try {
    for (const [id,type] of [['lightning_coil','phys'],['cloak_flame','phys'],['incandescent','fire']]) {
      const {pct,to} = HIT_TAKEN_AS[byId[id].fx];
      const [plain,worn] = loss(id,type,{armor:500,lightRes:20,fireRes:40,chaosRes:60});
      const [other] = loss(id,to,{armor:500,lightRes:20,fireRes:40,chaosRes:60});
      // Chaos hits on the player have their own multiplier, which converted damage does not get.
      if (to!=='chaos') near(worn,plain*(1-pct/100)+other*pct/100,id+' ');
      else assert.ok(worn<plain);
    }
  } finally { Math.random = random; }
});

test('Saffell\'s Frame blocks spells only and Kikazaru weakens player curses',()=>{
  const [,blocked] = compare('saffell_frame',h=>{
    gear(h,{block:60});
    const random = Math.random; Math.random = ()=>.3;
    try {
      const at = spell => { r.player.hp = 500; damagePlayer(50,false,{spell}); return r.player.hp===500; };
      return [at(false),at(true)];
    } finally { Math.random = random; }
  });
  assert.deepEqual(blocked,[false,true]);
  assert.equal(compare('kikazaru',stat('curseTakenEffect'))[1],.4);
});

test('on-kill uniques recover life and spread poison',()=>{
  const heal = id => { const [a,b] = compare(id,()=>{ r.player.hp = 100; killEnemy(enemy()); return r.player.hp; }); return b-a; };
  near(heal('atziri_promise_axe'),25); near(heal('flesh_spirit'),10);
  const [a,b] = compare('bino_knife',()=>{
    const e = enemy(), o = enemy(340); rebuildSpatial();
    spread(e,[{type:'poison',magnitude:5,remaining:3,maxDuration:3},{type:'poison',magnitude:9,remaining:3,maxDuration:3}]);
    killEnemy(e);
    return o.ailments?.instances.map(i=>i.magnitude) || [];
  });
  assert.deepEqual([a,b],[[],[9]]);
});

test('self-damaging uniques burn their wearer on maps and tick effects run',()=>{
  const lost = (id,before) => compare(id,()=>{ before(); const hp = r.player.hp; tickUniqueEffects(getPlayerStats(),false,.1); return hp-r.player.hp; });
  for (const [id,before] of [['brittle_boots',()=>recent('gloriousMadness',10,true)]]) {
    const [a,b] = lost(id,before);
    assert.ok(a===0 && b>0,id+' '+a+' '+b);
  }
  const [,shock] = compare('wake_destr',()=>{ const e = enemy(230); rebuildSpatial(); tickUniqueEffects(getPlayerStats(),true,.1); return e.ailments?.shockEffect; });
  assert.equal(shock,FX.shockedGround);
  const [,mad] = compare('impresence',()=>{ const e = enemy(230); rebuildSpatial(); tickUniqueEffects(getPlayerStats(),true,.1); return e.malignantMadness; });
  assert.ok(mad>0);
});

test('charge and trigger uniques',()=>{
  const [,c] = compare('tulfall',()=>{ charges({power:2}); gainCharge('power'); return {...r.player.charges}; });
  assert.deepEqual([c.power,c.frenzy],[0,1]);
  const [,d] = compare('daresso_def',()=>{ charges({end:3}); const s = getPlayerStats().speed; Math.random.mock?.mockImplementation?.(()=>.999); damagePlayer(5); return [r.player.charges.end,getPlayerStats().speed>s]; });
  assert.deepEqual(d,[0,true]);
  const [plain,echo] = compare('pledge_hands',h=>{ h.equipped.weapon ??= {slot:'weapon',stats:{}}; Object.assign(h.equipped.weapon,{weaponType:'staff_2h',handedness:'2h'}); castSkill('fireball',300,200); return r.pendingEchoCasts.length; });
  assert.deepEqual([plain,echo],[0,1]);
  const [,mana] = compare('mind_spiral',()=>{ Math.random.mock?.mockImplementation?.(()=>.999); r.player.mp = 0; r.player.recentHitTimer = 0; damagePlayer(100); const before = r.player.mp; update(.1); return r.player.mp-before; });
  assert.ok(mana>0);
});

test('immunities and forms',()=>{
  const [a,b] = compare('dream_frag',()=>{ r.player.freezeT = 2; update(.01); return r.player.freezeT; });
  assert.ok(a>0 && b===0);
  const [c,d] = compare('death_door',()=>{ r.player.bleedT = 2; update(.01); return r.player.bleedT; });
  assert.ok(c>0 && d===0);
  const forms = new Set();
  for (let i=0;i<3;i++) { const [,k] = compare('vulconus',()=>getPlayerStats().keystones.has('avatar_fire')); forms.add(k); wait(4); }
  assert.equal(forms.size,2);
  // Acrobatics must bring its dodge, not only its drawbacks.
  const seen = new Set();
  for (let i=0;i<2;i++) {
    const [without,worn] = compare('arborix',()=>{ const s = getPlayerStats(); return {dodge:s.dodge,arrows:s.extraProj,iron:s.keystones.has('iron_reflexes')}; });
    seen.add(worn.iron);
    assert.equal(worn.arrows-without.arrows,worn.iron ? 0 : 2);
    assert.equal(worn.dodge-without.dodge,worn.iron ? 0 : 25);
    wait(4);
  }
  assert.equal(seen.size,2);
  assert.equal(compare('diadem',()=>getPlayerStats().keystones.has('eldritch_battery'))[1],true);
});

test('Kitava\'s Thirst triggers another spell',()=>{
  Math.random.mock?.mockImplementation(()=>.2);
  const [c,d] = compare('kitava_thirst',h=>{ h.hotbar = ['fireball','spark','','','']; r.player.mp = 500; gear(h,{manaCost:100}); assert.ok(castSkill('fireball',300,200)); return [500-r.player.mp>=100,r.projectiles.some(p=>p.skillId==='spark')]; });
  assert.deepEqual([c,d],[[true,false],[true,true]]);
});

test('leech and conversion uniques',()=>{
  const hit = (id,map,elem,extra=()=>{}) => compare(id,h=>{ extra(h); r.player.hp = 100; r.player.mp = 100; r.player.es = 0; const e = enemy(); applyDamage(e,1000,elem,[],'cleave',false,false,map); return {hp:r.player.hp,mp:r.player.mp,es:r.player.es}; });
  let [a,b] = hit('doryani_cat',{cold:1000},'cold'); assert.ok(b.hp>a.hp);
  [a,b] = hit('doryani_cat',{phys:1000},'phys'); assert.equal(b.hp,a.hp);
  const [c,d] = compare('soul_tether',h=>{ gear(h,{leech:5}); r.player.maxEs = 200; const e = enemy(); applyDamage(e,1000,'phys'); return r.player.es; });
  assert.ok(c===0 && d>0);
});

test('recovery uniques change what regenerates and what interrupts it',()=>{
  const [,delay] = compare('shavs',()=>{ damagePlayer(10,true,{dmgType:'chaos'}); const chaos = r.player.esDelay; damagePlayer(10,true,{dmgType:'fire'}); return [chaos,r.player.esDelay>0]; });
  assert.deepEqual(delay,[0,true]);
  const hero = setup(); gear(hero,{es:1000});
  const run = slot => {
    hero.equipped.ring1 = hero.equipped.ring2 = null; hero.equipped[slot] = item('shav_rev');
    const st = getPlayerStats(); Object.assign(r.player,{maxEs:st.maxEs,maxMp:st.maxMp,es:100,mp:10,esDelay:0});
    update(.1); return {es:r.player.es-100,mp:r.player.mp-10};
  };
  const left = run('ring1'), right = run('ring2');
  assert.ok(left.es===0 && left.mp>4,JSON.stringify(left));
  assert.ok(right.es>4 && right.mp===0,JSON.stringify(right));
});

test('Skin of the Lords grants its rolled keystone and names it',()=>{
  const it = normalizeItem(item('skin_lords'));
  assert.ok(KEYSTONE_IDS.includes(it.grantedKeystone));
  it.grantedKeystone = 11455;
  assert.ok(uniqueAffixes(it).lines.includes('Grants Chaos Inoculation'));
  const hero = setup(); hero.equipped.chest = it;
  assert.equal(getPlayerStats().maxHp,1);
});

test('older saved uniques swap their stand-in stats for the real effect once',()=>{
  for (const [fx,change] of Object.entries(UNIQUE_STAT_CHANGES)) {
    const u = UNIQUES.find(u=>u.fx===fx);
    const old = {uid:fx,id:u.id,name:u.name,slot:u.slot,rarity:'unique',fx,ilvl:80,stats:{}};
    for (const key of change.removed || []) { assert.ok(!(key in u),fx+' '+key); old.stats[key] = 9; }
    for (const [key,value] of Object.entries(change.raised || {})) old.stats[key] = value;
    normalizeItem(old); const first = structuredClone(old.stats); normalizeItem(old);
    assert.deepEqual(old.stats,first,fx);
    for (const key of change.removed || []) assert.ok(!(key in old.stats),fx+' '+key);
    for (const key of [...change.added || [],...Object.keys(change.raised || {})]) assert.equal(old.stats[key],u[key],fx+' '+key);
    const fresh = makeItem(u.slot.replace('ring2','ring1'),'unique',80,0,{uniqueId:u.id});
    const rolled = structuredClone(fresh.stats); normalizeItem(fresh);
    assert.deepEqual(fresh.stats,rolled,fx);
  }
});

const STAT_COVERED = {
  windripper:['localFlatCold','localFlatLight','localAps','localCrit'],
  deaths_opus:['localPhys','localFlatPhys','localAps','localCrit'],
  wasp_nest:['localPhys','localFlatChaos','localAps','localCrit'],
  atziri_disf:['localPhys','localFlatPhys','localAps'],
  brightbeak:['localAps'],
  twyzel:['extraProj'],
  rebuke_vaal:['localFlatPhys','localFlatCold','localFlatLight','localFlatChaos'],
  lioneye_vision:['pierce'],
  dendrobate:['poisonChance'],
  cowl_thermo:['maxRes'], cowl_cryo:['maxRes'],
  skin_loyal:['skillLvl','armorPct','evaPct','esPct'],
  lioneye_remorse:['armor','hp'],
  hyrri_bite:['str','dex','int'],
  blackgleam:['convPhysToFire'],
  thousand_ribbons:['hp','mp','elemRes'],
  meginord_girdle:['physAttack'],
  sadima:['iiq'], aurseize:['iir'], goldwyrm:['iiq'],
  sin_trek:['eva','es','moveSpeed'],
  le_heup:['allAttributes','dmgPct','elemRes','iir'],
  rearguard:['block'],
  hyrri_ire:['coldAttack','dodge'],
  hegemony_era:['localPhys','localFlatPhys','powerOnCrit'],
  brain_rattler:['convPhysToLight','lightPen'],
  voidbringer:['elementalLevel'],
  galesight:['brittleChance'], flamesight:['scorchChance'], thundersight:['sapChance'],
  thiefs_torment:['lifeOnHit'],
  cherrubim:['chaosDmgPct'],
  black_sun_crest:['strPct','dexPct','intPct'],
  victario_charity:['frenzyOnHit','powerOnKill'],
  rainbowstride:['spellBlock'],
  broadhead_flight:['bleedChance','physDotMulti'],
  bated_breath:['esRecharge'],
  faminebind:['flaskSaving']
};

// Uniques whose text still promises something the game does not do. Remove an entry when it is implemented.
const STILL_OPEN = new Set(`cragfall sandstorm_visage saffron_march
  the_stampede biscos_collar`.split(/\s+/));

function sourceText() {
  let text = '';
  const walk = dir => {
    for (const f of readdirSync(dir,{withFileTypes:true})) {
      const path = dir+'/'+f.name;
      if (f.isDirectory()) walk(path);
      else if (f.name.endsWith('.ts') && f.name!=='uniques.ts') text += readFileSync(path,'utf8');
    }
  };
  walk(new URL('../src',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'));
  return text;
}

test('every unique with effect text has code, a covering stat or an open entry',()=>{
  const source = sourceText();
  const coded = fx => new RegExp(`(?:has|proc|wearing)\\(\\s*'${fx}'|fx\\s*===?\\s*'${fx}'`).test(source);
  const missing = [], stale = [];
  for (const u of UNIQUES) {
    if (!u.affixLines?.length) continue;
    const covered = STAT_COVERED[u.fx];
    if (covered) assert.ok(covered.every(key=>u[key]),u.fx+' lost a stat that covers its text');
    const done = coded(u.fx) || !!HIT_TAKEN_AS[u.fx] || !!covered;
    if (!done && !STILL_OPEN.has(u.fx)) missing.push(u.fx);
    if (done && STILL_OPEN.has(u.fx)) stale.push(u.fx);
  }
  assert.deepEqual(missing,[],'effect text without code');
  assert.deepEqual(stale,[],'implemented uniques still listed as open');
  const known = new Set(UNIQUES.map(u=>u.fx));
  assert.deepEqual([...STILL_OPEN,...Object.keys(STAT_COVERED)].filter(fx=>!known.has(fx)),[]);
});
