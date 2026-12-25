import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { load, setup, r, enemy, castSkill, applyDamage, getPlayerStats } from './brandTotemFixture.mjs';

const { UNIQUES } = await load('data/uniques');
const { UNIQUE_EFFECTS:FX } = await load('data/uniqueEffects');
const { damagePlayer } = await load('engine/combat');
const { tickUniqueEffects } = await load('engine/uniqueEffects');
const { triggerHitCurses } = await load('engine/curses');
const { update } = await load('engine/update');
const { simulation } = await load('engine/clock');
const { resetPassiveEvents } = await load('engine/passiveEvents');
const { rebuildSpatial } = await load('engine/spatial');
const { spread } = await load('engine/ailments');
const { computeSkillMetrics } = await load('ui/tooltip');
const { AURAS } = await load('data/skills');
const byId = Object.fromEntries(UNIQUES.map(u=>[u.id,u]));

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
  const run = wear => {
    const hero = setup();
    resetPassiveEvents();
    Object.assign(r.player,{uniqueCooldowns:{},recentHitTimer:0,es:0,maxEs:0,esDelay:0,hinderT:0,freezeT:0,stunT:0,rfActive:false});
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

test('Gluttony removes armour and evasion and pays life and mana per enemy hit',()=>{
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

test('Aul\'s Uprising frees only the most expensive aura',()=>{
  const ids = Object.keys(AURAS).filter(id=>AURAS[id].type!=='herald' && !AURAS[id].grantedBy).sort((a,b)=>AURAS[a].res-AURAS[b].res);
  const cheap = ids[0], dear = ids.at(-1);
  assert.ok(AURAS[cheap].res<AURAS[dear].res);
  const [a,b] = compare('aul_uprising',hero=>{
    slots(hero,[cheap,dear]);
    const st = getPlayerStats();
    return {active:[...st.activeAuras],cheap:st.auraCosts[cheap]?.mana,dear:st.auraCosts[dear]?.mana,total:st.reservedMpPct};
  });
  assert.ok(a.dear>0);
  assert.deepEqual(b,{active:[cheap,dear],cheap:a.cheap,dear:0,total:a.cheap});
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

test('Choir of the Storm strikes once per 0.5s and never from triggered hits',()=>{
  const [a,b] = compare('choir_storm',hero=>{
    alwaysCrit(hero);
    const bolts = () => r.effects.filter(f=>f.color==='#fde047' && f.type==='nova').length;
    const e = enemy(), seen = [];
    e.hp = e.maxHp = 1e9;
    critical(e,{triggered:true}); seen.push(bolts());
    critical(e); critical(e); seen.push(bolts());
    wait(.6); critical(e); seen.push(bolts());
    return seen;
  });
  assert.deepEqual(a,[0,0,0]);
  assert.deepEqual(b,[0,1,2]);
});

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

test('Garb of the Ephemeral ignores chilled ground, hinder and freeze',()=>{
  const [a,b] = compare('garb_ephemeral',()=>{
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

test('Abberath\'s Hooves ignite nearby enemies only while moving',()=>{
  const walk = moving => compare('abberath_hooves',()=>{
    const close = enemy(240), far = enemy(600);
    close.hp = close.maxHp = 5000;
    tickUniqueEffects(getPlayerStats(),moving);
    const once = close.hp;
    tickUniqueEffects(getPlayerStats(),moving);
    return {hurt:close.hp<5000,once:close.hp===once,ignited:!!close.ailments?.isIgnited,far:far.hp<far.maxHp};
  });
  assert.deepEqual(walk(true)[0],{hurt:false,once:true,ignited:false,far:false});
  assert.deepEqual(walk(true)[1],{hurt:true,once:true,ignited:true,far:false});
  assert.deepEqual(...walk(false));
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
  const [a,b] = compare('abberath_hooves',hero=>{
    const e = enemy(230);
    r.keys = {[hero.controls.up]:true};
    try { update(1/30); } finally { r.keys = {}; }
    return e.hp<e.maxHp;
  });
  assert.deepEqual([a,b],[false,true]);
});

// Text that ordinary item stats already deliver.
const STAT_COVERED = {
  windripper:['localFlatCold','localFlatLight','localAps','localCrit'],
  deaths_opus:['localPhys','localFlatPhys','localAps','localCrit'],
  wasp_nest:['localPhys','localFlatChaos','localAps','localCrit'],
  atziri_disf:['localPhys','localFlatPhys','localAps'],
  alpha_howl:['avoidSlow'],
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
  atziri_step:['eva','dodge','moveSpeed'],
  sin_trek:['eva','es','moveSpeed'],
  le_heup:['allAttributes','dmgPct','elemRes','iir'],
  rearguard:['block'],
  hyrri_ire:['coldAttack','dodge']
};

// Uniques whose text still promises something the game does not do. Remove an entry when it is implemented.
const STILL_OPEN = new Set(`pledge_hands atziri_refl shavs lightning_coil farruls_fur shadows_dust darkness_enth stranglegasp impresence
  kitava_feast disintegrator hegemony_era brain_rattler kongors_rage oro_sacrifice oni_goroshi terminus_est
  deb_dirge voltaxic_rift reach_council chin_sol lioneye_glare nuro_harp silverbranch arborix piscators tulfall
  shimmeron nebuloch nebulis balefire doryani_cat bino_knife divinarius vulconus touch_anguish howa the_scourge
  beltimber grelwood ichimonji dreamfeather replica_dream soul_taker jack_axe cane_kulemak saffell rise_phoenix
  redblade_banner victario_charity lycosidae esh_mirror light_lunaris mahuxotl dawnbreaker daresso_courage
  titucius kaltenhalt maloney_mech cragfall saemus_gift poised_prism broadhead_flight qotf cospri_will
  the_covenant doryani_proto fourth_vow utula_hunger cloak_flame incandescent_heart daresso_def cherrubim
  yriel_fostering vis_mortis victario_infl skin_lords bronns_lithe perfect_form beast_fur tinkerskin
  fleshcrafter restless_ward rats_nest the_baron mindspiral indigon black_sun_crest kitava_thirst doedre_scorn
  wilma_requital devouring_diadem maw_mischief eye_malice echoes_creation sandstorm_visage viridi_veil galesight
  flamesight thundersight wraithlord fairgraves replica_heatshiver tombfist command_pit shapers_touch
  kaoms_spirit tanu_ahi southbound admirals_arrogance painseeker veruso oskarm voidbringer kalisa_grace
  triad_grip flesh_spirit snakebite ondar_clasp allelopathy saffron_march deaths_door garukhan_flight wondertrap
  the_stampede beacon_madness annihilation_approach gangs_momentum rainbowstride bones_ullr wake_destruction
  doryani_delusion march_legion dusktoe soul_tether auxium bated_breath cowards_legacy doryani_inv prismweave
  sunblast the_ascetic the_magnate faminebind string_servitude belt_deceiver carnage_heart hinekora_sight
  xoph_blood pandemonius marylene solstice_vigil eye_greatwolf star_wraeclast biscos_collar atziri_foible
  anathema circle_guilt circle_anguish polaric_dev mark_shaper mark_elder thiefs_torment shav_rev
  dream_fragments kikazaru hungry_loop`.split(/\s+/));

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
  const coded = fx => new RegExp(`(?:has|proc)\\(\\s*'${fx}'|fx\\s*===?\\s*'${fx}'`).test(source);
  const missing = [], stale = [];
  for (const u of UNIQUES) {
    if (!u.affixLines?.length) continue;
    const covered = STAT_COVERED[u.fx];
    if (covered) assert.ok(covered.every(key=>u[key]),u.fx+' lost a stat that covers its text');
    const done = coded(u.fx) || !!covered;
    if (!done && !STILL_OPEN.has(u.fx)) missing.push(u.fx);
    if (done && STILL_OPEN.has(u.fx)) stale.push(u.fx);
  }
  assert.deepEqual(missing,[],'effect text without code');
  assert.deepEqual(stale,[],'implemented uniques still listed as open');
  const known = new Set(UNIQUES.map(u=>u.fx));
  assert.deepEqual([...STILL_OPEN,...Object.keys(STAT_COVERED)].filter(fx=>!known.has(fx)),[]);
});
