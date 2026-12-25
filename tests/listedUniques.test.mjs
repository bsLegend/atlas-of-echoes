import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r, enemy, castSkill, applyDamage, killEnemy, getPlayerStats } from './brandTotemFixture.mjs';

const { UNIQUES } = await load('data/uniques');
const { AURAS } = await load('data/skills');
const { PASSIVE_NODES } = await load('data/passiveTree');
const { KEYSTONE_IDS } = await load('data/keystones');
const { makeItem, normalizeItem, uniqueAffixes, AUL_AURAS } = await load('state/items');
const { armorReduction, computeSkillDamageBreakdown } = await load('state/stats');
const { effectiveSkillLevel } = await load('state/gems');
const { damagePlayer } = await load('engine/combat');
const { applyCurse } = await load('engine/curses');
const { spread } = await load('engine/ailments');
const { update } = await load('engine/update');
const { simulation } = await load('engine/clock');
const { resetPassiveEvents } = await load('engine/passiveEvents');
const { rebuildSpatial } = await load('engine/spatial');

// Mid rolls. Never dodge, evade, block or crit unless a test asks for it.
let roll = .5;
beforeEach(t=>{ roll = .5; t.mock.method(Math,'random',()=>roll); });

const near = (a,b,msg) => assert.ok(Math.abs(a-b)<=1e-3*Math.max(1,Math.abs(b)),(msg||'')+' '+a+' vs '+b);
const real = (id,slot) => makeItem(slot || UNIQUES.find(u=>u.id===id).slot,'unique',80,0,{uniqueId:id});
const rare = (slot,stats) => ({id:slot+'-rare',slot,rarity:'rare',stats});
const melee = {id:'axe',slot:'weapon',weaponType:'axe_2h',handedness:'2h',rarity:'rare',stats:{}};

/** A fresh hero, wearing a really generated unique when `id` is set. `keep` leaves its rolled stats on. */
function wear(id,{keep=false,slot,extra={},nodes=[]}={}) {
  const hero = setup(nodes);
  resetPassiveEvents();
  Object.assign(r.player,{uniqueCooldowns:{},recentHitTimer:0,es:0,maxEs:0,esDelay:0,hinderT:0,freezeT:0,stunT:0,bleedT:0,rfActive:false,rage:0,rageGenCd:0});
  r.keys = {}; r.monsterLevel = 1; r.modalOpen = null;
  Object.assign(hero.equipped,extra);
  if (id) {
    const it = real(id,slot);
    assert.equal(it.fx,UNIQUES.find(u=>u.id===id).fx);
    if (!keep) Object.assign(it,{stats:{},implicits:[],baseArmor:0,baseEvasion:0,baseEs:0,baseBlock:0,blockChance:0,armor:0,evasion:0,es:0,mods:[]});
    hero.equipped[slot || (it.slot==='ring2' ? 'ring1' : it.slot)] = it;
  }
  return hero;
}
const pair = (id,measure,opts) => [measure(wear(null,opts)),measure(wear(id,opts))];
const loss = (dmgType,raw=100,dot=false,info={}) => () => {
  roll = .999;
  Object.assign(r.player,{hp:1e5,maxHp:1e5,recentHitTimer:0});
  damagePlayer(raw,dot,{dmgType,...info});
  return 1e5-r.player.hp;
};
const dealt = (map,{skill='fireball',prep=()=>{},opts={}}={}) => () => {
  const e = enemy(); prep(e);
  const hp = e.hp;
  applyDamage(e,Object.values(map).reduce((a,b)=>a+b),Object.keys(map)[0],[],skill,false,false,map,opts);
  return hp-e.hp;
};
const ail = (type,magnitude=.1) => e => spread(e,[{type,magnitude,remaining:5,maxDuration:5}]);
const breakdown = (skill,key) => () => computeSkillDamageBreakdown(skill,getPlayerStats(),[],1).dmgMap[key];
const run = (seconds,each=()=>{}) => { for (let i=0;i<Math.round(seconds*30);i++) { update(1/30); each(); } };

test('Nebulis: 15% increased damage per point of capped resistance above 75%',()=>{
  const st = (coldRes,maxColdRes) => pair('nebulis',()=>{ const s = getPlayerStats(); return [s.elementRes.cold,s.coldDmgPct,s.lightDmgPct]; },{extra:{belt:rare('belt',{coldRes,maxColdRes})}});
  let [a,b] = st(500,6); assert.deepEqual([b[0],b[1]-a[1],b[2]-a[2]],[81,90,0]);
  [a,b] = st(500,0); assert.equal(b[1],a[1],'overcapped resistance does not count');
  [a,b] = pair('nebulis',()=>getPlayerStats().lightDmgPct,{extra:{belt:rare('belt',{lightRes:500,maxLightRes:10})}}); assert.equal(b-a,150);
  [a,b] = pair('nebulis',breakdown('ice_nova','cold'),{extra:{belt:rare('belt',{coldRes:500,maxColdRes:10})}}); assert.ok(b>a*1.5,'reaches skill damage');
});

test('Mahuxotl: vaal keystones',()=>{
  const st = (wear('mahuxotl'),getPlayerStats());
  assert.ok(st.keystones.has('vaal_pact') && st.keystones.has('eternal_youth'));
  assert.equal(st.maxChaosRes,80);
  // Divine Flesh.
  const res = {belt:rare('belt',{chaosRes:40})};
  for (const dot of [false,true]) {
    const share = pair('mahuxotl',loss('fire',100,dot),{extra:res});
    const s = (wear('mahuxotl',{extra:res}),getPlayerStats());
    const raw = 100;
    near(share[1],raw*.5*(1-s.elementRes.fire/100)+raw*.5*(1-s.chaosRes/100),'dot '+dot);
    assert.ok(share[1]!==share[0]);
  }
  const shield = pair('mahuxotl',()=>{ roll=.999; Object.assign(r.player,{hp:1000,maxHp:1000,es:500,maxEs:500}); damagePlayer(100,false,{dmgType:'phys'}); return [r.player.es,r.player.hp<1000]; });
  assert.ok(shield[0][0]<500 && !shield[0][1]);
  assert.deepEqual(shield[1],[500,true]);
});

test('Mahuxotl: energy shield decays, only leech fills it, and a full shield raises maximum resistances',()=>{
  const extra = {belt:rare('belt',{es:1000,leech:20,lightRes:500,chaosRes:500})};
  wear('mahuxotl',{extra});
  let st = getPlayerStats(); const base = st.maxElementRes.light;
  assert.equal(st.startingEs,0);
  Object.assign(r.player,{hp:st.maxHp/2,maxHp:st.maxHp,es:st.maxEs*.5,maxEs:st.maxEs,esDelay:0});
  run(1);
  near(r.player.es/st.maxEs,.45,'loses 5% per second');
  assert.ok(r.player.hp>st.maxHp*.55,'recharge heals life');
  assert.equal(getPlayerStats().maxElementRes.light,base);
  r.player.hp = r.player.maxHp;
  applyDamage(enemy(),1e5,'phys',[],'cleave');
  assert.equal(r.player.es,r.player.maxEs,'leech on full life fills the shield');
  run(.1);
  st = getPlayerStats();
  assert.deepEqual([st.maxElementRes.light,st.elementRes.light,st.maxChaosRes,st.chaosRes],[base+5,base+5,85,85]);
  for (let ms=0;ms<4100;ms+=30) simulation.advance(30,()=>{},()=>false);
  assert.equal(getPlayerStats().maxElementRes.light,base);
  // Life regeneration is off.
  const [regen,none] = pair('mahuxotl',()=>{ r.player.hp = 100; r.player.esDelay = 9; update(.5); return r.player.hp; });
  assert.ok(regen>100 && none===100);
});

test("Aul's Uprising: rolls one of the 50% auras and frees only that one",()=>{
  assert.ok(AUL_AURAS.length>=8 && AUL_AURAS.every(id=>AURAS[id].res===50 && AURAS[id].type!=='herald'));
  const rolled = new Set();
  for (let i=0;i<AUL_AURAS.length;i++) { roll = (i+.5)/AUL_AURAS.length; const it = real('aul_uprising'); rolled.add(it.freeAuraId); assert.deepEqual(uniqueAffixes(it).lines,[AURAS[it.freeAuraId].name+' has no Reservation']); }
  assert.equal(rolled.size,AUL_AURAS.length);
  roll = .5;
  for (const free of AUL_AURAS) {
    const hero = wear('aul_uprising'); hero.equipped.amulet.freeAuraId = free;
    const other = free==='wrath' ? 'anger' : 'wrath';
    hero.auraSlots = [other,free]; hero.activeAuras = [other,free];
    hero.unlockedAuras[free] = hero.unlockedAuras[other] = 1; hero.auraSupports[free] = ['conversion'];
    const st = getPlayerStats();
    assert.ok(st.activeAuras.has(free) && st.activeAuras.has(other),free);
    assert.deepEqual([st.auraCosts[free].mana,st.auraCosts[free].life,st.reservedMpPct,st.reservedLifePct],[0,0,50,0],free);
  }
  const old = {id:'aul_uprising',slot:'amulet',rarity:'unique',fx:'auls_uprising',stats:{hp:65}};
  assert.ok(AUL_AURAS.includes(normalizeItem(old).freeAuraId),'older saved copies get an aura');
  const kept = old.freeAuraId; roll = .01; assert.equal(normalizeItem(old).freeAuraId,kept);
});

test('Skin of the Lords: every keystone it can roll works like the allocated one',()=>{
  const snapshot = () => { const s = getPlayerStats(); const {tree,...rest} = s; return JSON.stringify(rest,(k,v)=>v instanceof Set ? [...v].sort() : v); };
  const shield = {offhand:{id:'sh',slot:'offhand',offhandType:'shield',rarity:'rare',stats:{armor:300,block:20}},belt:rare('belt',{es:300,armor:300,eva:300,str:100,dex:100,int:100})};
  for (const id of KEYSTONE_IDS) {
    const hero = wear('skin_lords',{extra:shield}); hero.equipped.chest.grantedKeystone = id;
    const granted = snapshot(), nodes = getPlayerStats().tree.has(id);
    const twin = wear('skin_lords',{extra:shield}); twin.equipped.chest.fx = 'none'; twin.allocatedNodes = [id];
    const expected = snapshot().replace('"none"','"skin_lords"');
    assert.ok(nodes,'granted '+id);
    assert.equal(granted,expected,'keystone '+id);
  }
});

test('The Covenant: every attack and spell gains level 29 added chaos',()=>{
  for (const [skill,extra] of [['fireball',{}],['cleave',{weapon:melee}]]) {
    const base = () => computeSkillDamageBreakdown(skill,getPlayerStats(),[],1);
    const [a,b] = pair('covenant',base,{extra});
    assert.ok(!a.dmgMap.chaos && b.dmgMap.chaos>0,skill);
  }
  const [a,b] = pair('covenant',()=>{ r.player.mp = 500; const e = enemy(260); castSkill('fireball',260,200); run(.6); return e.maxHp-e.hp; });
  assert.ok(a>0 && b>a,'cast '+a+' '+b);
  assert.ok(UNIQUES.find(u=>u.id==='covenant').affixLines[0].includes('170'));
});

test('damage taken uniques',()=>{
  const gear = {belt:rare('belt',{armor:3000,chaosRes:10,fireRes:20,lightRes:30,coldRes:40})};
  const s = (wear(null,{extra:gear}),getPlayerStats()), dr = 1-armorReduction(s.armor)/100;
  const res = k => 1-(k==='chaos' ? s.chaosRes : s.elementRes[k])/100;
  let [a,b] = pair('fourth_vow',loss('chaos'),{extra:gear}); near(b/a,dr,'fourth vow');
  [a,b] = pair('fourth_vow',loss('chaos',100,true),{extra:gear}); near(b,a,'fourth vow ignores damage over time');
  [a,b] = pair('abyssus',loss('phys'),{extra:gear}); near(b/a,1.4,'abyssus');
  [a,b] = pair('abyssus',loss('fire'),{extra:gear}); near(b,a,'abyssus fire');
  for (const [id,from,to,pct] of [['lightning_coil','phys','light',.5],['cloak_flame','phys','fire',.4],['dawnbreaker','cold','fire',.2],['dawnbreaker','light','fire',.2],
    ['incandescent','fire','chaos',.25],['incandescent','cold','chaos',.25],['incandescent','light','chaos',.25]]) {
    [a,b] = pair(id,loss(from),{extra:gear});
    near(b,a*(1-pct)+100*pct*res(to),id+' '+from);
    [a,b] = pair(id,loss(from,100,true),{extra:gear}); near(b,a,id+' leaves damage over time alone');
  }
});

test('Aegis Aurora, The Surrender and Saffell\'s Frame react to hits and blocks',()=>{
  const gear = {belt:rare('belt',{armor:2000,es:4000})};
  let [a,b] = pair('aegis',()=>{ roll=.999; const st = getPlayerStats(); Object.assign(r.player,{hp:1000,maxHp:1000,es:0,maxEs:st.maxEs}); damagePlayer(10); return [r.player.es,Math.min(st.armor*.02,st.maxEs*.1)]; },{extra:gear});
  assert.equal(a[0],0); near(b[0],b[1],'aegis');
  const block = {belt:rare('belt',{block:60,spellBlock:60})};
  [a,b] = pair('surrender',()=>{ r.player.hp = 100; roll=.3; damagePlayer(50); return r.player.hp; },{extra:block}); assert.deepEqual([a,b],[100,350]);
  const hit = spell => ()=>{ r.player.hp = 400; roll=.3; damagePlayer(50,false,{spell}); return r.player.hp===400; };
  assert.deepEqual(pair('saffell_frame',hit(false),{extra:block}),[true,false]);
  assert.deepEqual(pair('saffell_frame',hit(true),{extra:block}),[true,true]);
  [a,b] = pair('saffell_frame',()=>getPlayerStats().maxElementRes.fire,{keep:true}); assert.ok(b-a>=3);
});

test('The Taming and Yoke of Suffering count ailments on the enemy',()=>{
  const two = e => { ail('chill')(e); ail('scorch',.1)(e); };
  // 100% increased damage from other sources: two ailments add 40 to a pool of 200.
  const pool = {belt:rare('belt',{elementalAttack:60,attackDamage:40}),weapon:melee};
  let [a,b] = pair('taming',()=>{
    const st = getPlayerStats(), {dmgMap} = computeSkillDamageBreakdown('cleave',st,['flat_fire'],1);
    const inc = 100+st.dmgPct+st.fireDmgPct+st.gear.elementalAttack+st.attackIncrease;
    const e = enemy(); two(e); const hp = e.hp;
    applyDamage(e,dmgMap.fire,'fire',[],'cleave',false,false,{...dmgMap,phys:0});
    return [hp-e.hp,inc];
  },{extra:pool});
  assert.ok(a[0]>0); near(b[0]/a[0],1+40/b[1],'taming');
  [a,b] = pair('taming',dealt({fire:100})); near(b,a,'taming without ailments');
  [a,b] = pair('taming',dealt({phys:100},{prep:two})); near(b,a,'taming is elemental only');
  [a,b] = pair('yoke',dealt({phys:100},{prep:e=>{ two(e); ail('poison',1)(e); }})); near(b/a,1.15,'yoke');
  const shocks = elem => pair('yoke',()=>{ const e = enemy(); applyDamage(e,5000,elem,[],'fireball',false,false,{[elem]:5000}); return e.ailments?.shockEffect>0; },{extra:{belt:rare('belt',{shockChance:100})}});
  assert.deepEqual(['fire','cold','phys'].map(shocks),[[false,true],[false,true],[false,false]]);
});

test("Xoph's Blood: Avatar of Fire as on the tree, and Covered in Ash",()=>{
  const node = Object.values(PASSIVE_NODES).find(n=>n.name==='Avatar of Fire');
  const def = UNIQUES.find(u=>u.id==='xoph_blood');
  assert.equal(def.affixLines[0],'Grants Avatar of Fire: '+node.desc);
  const all = () => computeSkillDamageBreakdown('ice_nova',getPlayerStats(),[],1).dmgMap;
  const worn = (wear('xoph_blood'),all());
  assert.ok(worn.fire>0 && !worn.cold && !worn.phys);
  const [a,b] = pair('xoph_blood',()=>{ const e = enemy(); applyDamage(e,1,'fire'); const hp = e.hp; applyDamage(e,1000,'fire',[],null,false,false,null); return hp-e.hp; });
  near(b/a,1.2,'ash');
  const old = {id:'xoph_blood',slot:'amulet',rarity:'unique',fx:'xoph_blood',stats:{hpPct:10,convPhysToFire:50}};
  assert.ok(!('convPhysToFire' in normalizeItem(old).stats));
});

test('Beltimber Blade and Bronn\'s Lithe work with real movement skills',()=>{
  const cast = (skill,dash) => pair('beltimber',hero=>{
    hero.unlockedSkills.flame_dash = hero.unlockedSkills[skill] = 1; hero.equipped.weapon.weaponType = 'sword_1h';
    const e = enemy(230);
    if (dash) assert.ok(castSkill('flame_dash',210,200));
    run(.5); r.projectiles = []; r.player.mp = 500; e.x = r.player.x+30; rebuildSpatial();
    assert.ok(castSkill(skill,e.x,200));
    return r.projectiles.length;
  });
  let a, b;
  for (const skill of ['lightning_strike','frost_blades','molten_strike']) {
    [a,b] = cast(skill,false); assert.ok(a>0); assert.equal(a,b,skill);
    [a,b] = cast(skill,true); assert.equal(b,a+2,skill);
  }
  const lvl = id => pair('bronns_lithe',hero=>{ hero.unlockedSkills[id] = 1; return effectiveSkillLevel(id,getPlayerStats(),[]); });
  for (const id of ['flame_dash','leap_slam']) { [a,b] = lvl(id); assert.equal(b,a+5,id); }
  [a,b] = lvl('fireball'); assert.equal(a,b);
});

test("Bino's Kitchen Knife spreads the strongest poison, also when poison itself kills",()=>{
  for (const dot of [false,true]) {
    const [a,b] = pair('bino_knife',()=>{
      const e = enemy(), o = enemy(340); rebuildSpatial(); r.player.hp = 100;
      ail('poison',5)(e); ail('poison',9)(e);
      if (dot) { e.hp = .01; run(.1); } else { e.hp = 1; applyDamage(e,1e4,'phys'); }
      assert.ok(e.dead);
      return [Math.max(0,...(o.ailments?.instances||[]).filter(i=>i.type==='poison').map(i=>i.magnitude)),r.player.hp];
    });
    assert.equal(a[0],0); assert.equal(b[0],9); assert.ok(b[1]>=a[1]+.029*r.player.maxHp,'life');
  }
});

test('Black Sun Crest, Brain Rattler, Queen of the Forest and Gluttony stats',()=>{
  let [a,b] = pair('black_sun',()=>{ const s = getPlayerStats(); return [s.str,s.dex,s.int]; },{keep:true,extra:{belt:rare('belt',{str:200,dex:200,int:200})}});
  a.forEach((x,i)=>assert.ok(b[i]>x*1.11,'attribute '+i));
  wear('brain_rattler',{keep:true});
  const st = getPlayerStats(), m = computeSkillDamageBreakdown('cleave',st,[],1).dmgMap;
  assert.ok(st.conv.physToLight>=40 && m.light>m.phys && st.gear.lightPen>=16);
  const [x,y] = pair('queen_forest',()=>{ const s = getPlayerStats(); return [s.eva,s.speed]; },{extra:{belt:rare('belt',{eva:9000})}});
  near(y[1]/x[1],1+Math.min(75,Math.floor(y[0]/450))/100,'queen');
  const [,cap] = pair('queen_forest',()=>getPlayerStats().speed/200,{extra:{belt:rare('belt',{eva:90000})}}); const [slow] = pair('queen_forest',()=>getPlayerStats().speed/200,{extra:{belt:rare('belt',{eva:90000})}});
  near(cap/slow,1.75,'queen cap');
  [a,b] = pair('warden_brand_b',()=>{ const s = getPlayerStats(); r.player.hp = 100; r.player.mp = 100; applyDamage(enemy(),1,'phys',[],'cleave'); applyDamage(enemy(),1,'phys',[],'cleave'); return [s.armor,s.eva,r.player.hp,r.player.mp]; },{extra:{chest:rare('chest',{armor:500,eva:500})}});
  assert.deepEqual(b.slice(0,2),[0,0]); assert.deepEqual([b[2]-a[2],b[3]-a[3]],[30,12]);
});

test('Cloak of Defiance takes half of the damage from mana',()=>{
  const [a,b] = pair('cloak_defiance',()=>{ roll=.999; Object.assign(r.player,{hp:1000,maxHp:1000,mp:500}); damagePlayer(100); return [1000-r.player.hp,500-r.player.mp]; });
  assert.equal(a[1],0); near(b[0],a[0]/2); near(b[1],a[0]/2);
});

test("Cospri's Will: second curse and guaranteed poison on cursed enemies",()=>{
  const [a,b] = pair('cospri_will',()=>{
    const e = enemy(), st = getPlayerStats();
    applyDamage(e,100,'phys',[],'cleave',false,false,{phys:100}); const before = e.ailments?.poisonStacks || 0;
    applyCurse(e,'despair',1,st); applyCurse(e,'enfeeble',1,st);
    roll=.999; applyDamage(e,100,'phys',[],'cleave',false,false,{phys:100});
    return [before,e.curses.length,e.ailments?.poisonStacks || 0];
  });
  assert.deepEqual(a,[0,1,0]); assert.deepEqual(b,[0,2,1]);
});

test('Crown of Eyes applies 150% of increased and reduced spell damage to attacks',()=>{
  for (const spellDamage of [100,-40]) {
    const extra = {belt:rare('belt',{spellDamage}),weapon:melee};
    const [a,b] = pair('crown_eyes',()=>{ const st = getPlayerStats(); return [computeSkillDamageBreakdown('cleave',st,[],1).dmgMap.phys,100+st.dmgPct+st.physDmgPct+st.attackIncrease,st.spellIncrease]; },{extra});
    near(b[0]/a[0],1+1.5*b[2]/b[1],'crown '+spellDamage);
  }
});

test("Daresso's Defiance: a hit trades endurance charges for 5s of Onslaught",()=>{
  const [a,b] = pair('daresso_def',()=>{
    roll=.999; const s0 = getPlayerStats();
    damagePlayer(1); const none = getPlayerStats().atkSpd-s0.atkSpd;
    Object.assign(r.player.charges,{end:2,endT:9}); r.player.recentHitTimer = 0; damagePlayer(1);
    const s = getPlayerStats();
    const out = [none,r.player.charges.end,s.atkSpd-s0.atkSpd,s.speed/s0.speed];
    for (let ms=0;ms<5100;ms+=30) simulation.advance(30,()=>{},()=>false);
    return [...out,getPlayerStats().atkSpd-s0.atkSpd];
  });
  assert.deepEqual(a,[0,2,0,1,0]);
  assert.deepEqual(b.slice(0,3),[0,0,20]); near(b[3],1.2); assert.equal(b[4],0);
});

test("Death's Oath damages nearby enemies in the running game",()=>{
  const [a,b] = pair('death_oath',()=>{ const e = enemy(260), far = enemy(900); run(1); return [e.maxHp-e.hp,far.maxHp-far.hp]; });
  assert.deepEqual(a,[0,0]); assert.ok(b[0]>100 && b[1]===0);
});

test("Esh's Mirror: shocked kills add lightning damage, up to ten",()=>{
  const added = n => pair('esh_mirror',()=>{
    for (let i=0;i<n;i++) { const e = enemy(600+i); ail('shock',.1)(e); killEnemy(e); }
    killEnemy(enemy(700)); const s = getPlayerStats();
    return [s.addedAttackLightMin||0,s.addedAttackLightMax||0,s.addedSpellLightMax||0];
  })[1];
  assert.deepEqual(added(0),[0,0,0]); assert.deepEqual(added(3),[3,30,30]); assert.deepEqual(added(14),[10,100,100]);
});

test('Eye of Malice: fire and cold resistance of nearby enemies counts 50% higher',()=>{
  const resist = e => { e.mods = [{id:'elem_resistant'}]; };
  for (const elem of ['fire','cold']) {
    let [a,b] = pair('eye_malice',dealt({[elem]:100},{prep:resist})); near(b/a,.4/.6,elem);
    [a,b] = pair('eye_malice',dealt({[elem]:100},{prep:ail('scorch',.2)})); near(b/a,1.3/1.2,elem+' negative');
    [a,b] = pair('eye_malice',dealt({[elem]:100},{prep:e=>{ resist(e); e.x = 900; }})); near(b,a,'far away');
  }
  const [a,b] = pair('eye_malice',dealt({light:100},{prep:resist})); near(b,a);
});

test("Maligaro's Virtuosity fixes the critical multiplier at 300%",()=>{
  for (const critMulti of [0,150,-60]) {
    const [,b] = pair('malig_glv',()=>{
      const st = getPlayerStats(), hit = value => { roll = value; const e = enemy(); applyDamage(e,1000,'phys',[],null,false,false,{phys:1000}); return e.maxHp-e.hp; };
      const crit = hit(0)/.9, normal = hit(.9999)/1.09998;
      return [st.critMulti,crit/normal];
    },{extra:{belt:rare('belt',{critMulti,crit:50})}});
    assert.equal(b[0],300); near(b[1],3,'crit '+critMulti);
  }
});

test("Shavronne's Revelation: ring slot decides which resource regenerates",()=>{
  const extra = {belt:rare('belt',{es:1000})};
  const go = (id,slot) => { wear(id,{slot,extra}); const st = getPlayerStats(); Object.assign(r.player,{maxEs:st.maxEs,maxMp:st.maxMp,es:100,mp:10,esDelay:0}); run(1); return [r.player.es-100,r.player.mp-10]; };
  const none = go(null), left = go('shav_rev','ring1'), right = go('shav_rev','ring2');
  assert.equal(left[0],0); near(left[1]-none[1],40);
  assert.equal(right[1],0); near(right[0]-none[0],40);
});
