import { test } from 'node:test';
import assert from 'node:assert/strict';
import {load,r,setup,enemy,castSkill,getPlayerStats,applyDamage,killEnemy} from './brandTotemFixture.mjs';

const {updateTotems,damageTotem,enemyTarget} = await load('engine/totems');
const {SKILLS} = await load('data/skills');
const {isSupportCompatible,getEffectiveSkillTags} = await load('data/supports');
function summon(hero,links=['spell_totem'],id='fireball') {
  hero.skillSockets[id]=5;
  hero.skillSupports[id]=links;
  r.skillCds[id]=0;
  return castSkill(id,300,200);
}

test('transform support gates Multiple Totems, suppresses repeats and respects placement and emergence',()=>{
  const hero=setup([],{totemDurationPct:25,skillDurationPct:200});
  const links=['spell_totem','spell_echo','multiple_totems','coc'];
  assert.equal(isSupportCompatible(SKILLS.fireball,'multiple_totems'),false);
  assert.equal(isSupportCompatible(SKILLS.fireball,'multiple_totems',links),true);
  assert.ok(getEffectiveSkillTags('fireball',links).includes('Totem'));
  enemy(380);
  const params=summon(hero,links);
  assert.deepEqual(params.supps,['spell_totem','multiple_totems']);
  assert.equal(params.effectiveCd,0.6);
  assert.equal(r.totems.length,2);
  assert.equal(r.totems[0].life,10);
  assert.equal(r.pendingEchoCasts.length,0);
  updateTotems(0.65);
  assert.equal(r.projectiles.length,0);
  const mp=r.player.mp;
  updateTotems(0.01);
  assert.equal(r.projectiles.length,2);
  assert.equal(r.projectiles[0].fromTotemId,r.totems[0].id);
  assert.equal(mp,r.player.mp);
  assert.equal(r.skillCds.fireball,0.6);
  hero.equipped.weapon.stats.dmgPct=150;
  updateTotems(1.5);
  assert.ok(r.projectiles[2].dmg>r.projectiles[0].dmg);
});

test('Ballista has three slots or five with Multiple, oldest first, lower cap replaces globally',()=>{
  const hero=setup();
  summon(hero,['ballista_totem'],'split_arrow');
  assert.equal(r.skillCds.split_arrow,0.5);
  const old=r.totems[0];
  for(let i=0;i<3;i++) summon(hero,['ballista_totem'],'split_arrow');
  assert.equal(r.totems.length,3);
  assert.ok(!r.totems.includes(old));
  summon(hero,['ballista_totem','multiple_totems'],'split_arrow');
  assert.equal(r.totems.length,5);
  summon(hero);
  assert.equal(r.totems.length,1);
});

test('totem defenses, target priority, independent ailments, defensive auras and expiry',()=>{
  const hero=setup();
  summon(hero);
  const t=r.totems[0];
  assert.equal(t.maxHp,10000);
  assert.equal(enemyTarget(enemy(310)),t);
  damageTotem(t,100,{dmgType:'fire'});
  assert.equal(t.hp,9988);
  damageTotem(t,100,{dmgType:'chaos',freeze:true});
  assert.equal(t.hp,9972);
  updateTotems(1);
  assert.equal(r.projectiles.length,0);
  updateTotems(0.1,{...getPlayerStats(),alliedAuras:{purity:1,discipline:1,vitality:1}});
  assert.equal(t.fireRes,70);
  assert.equal(t.es,110);
  assert.ok(t.hp>9972);
  assert.equal(t.ailments,undefined);
  updateTotems(8);
  assert.equal(r.totems.length,0);
});

test('Runebinder blocks summoning before payment and Ancestral Bond permits proxy hits and proxy leech',()=>{
  let hero=setup(['Runebinder']);
  summon(hero);
  assert.equal(r.totems.length,0);
  assert.equal(r.player.mp,500);
  hero=setup(['Ancestral Bond'],{leech:10});
  summon(hero); summon(hero);
  assert.equal(r.totems.length,2);
  const e=enemy(), t=r.totems[0];
  applyDamage(e,100,'fire',[],'fireball');
  assert.equal(e.hp,e.maxHp);
  t.hp=r.player.hp=50;
  applyDamage(e,100,'fire',[],'fireball',true,true,null,{fromTotemId:t.id});
  assert.ok(e.hp<e.maxHp);
  assert.ok(t.hp>50);
  assert.equal(r.player.hp,50);
});

test('direct totem kills award XP but only damage over time grants player on-kill buffs',async()=>{
  const hero=setup([],{lifeOnKill:30});
  const {ASCENDANCIES}=await load('data/ascendancies');
  const {ascCombat}=await load('engine/ascendancyEffects');
  hero.ascendancyId='slayer';
  hero.allocatedAscendancyNodes=[ASCENDANCIES.slayer.nodes.find(n=>n.name==='Headsman').id];
  r.player.hp=100;
  const xp=hero.xp;
  killEnemy(enemy(),undefined,{fromTotemId:1});
  assert.ok(hero.xp>xp);
  assert.equal(r.player.hp,100);
  assert.equal(ascCombat().timers.speed,undefined);
  killEnemy(enemy(),undefined,{fromTotemId:1,isDot:true});
  assert.equal(ascCombat().timers.speed,20);
  assert.ok(r.player.hp>100);
});

test('totem Winter Orb fires six ground-targeted bolts with GMP and keeps ownership',()=>{
  const hero=setup();
  summon(hero,['spell_totem','gmp'],'winter_orb');
  enemy(410);
  updateTotems(0.7);
  assert.equal(r.projectiles.length,6);
  for (const pr of r.projectiles) {
    assert.equal(pr.isWinterOrbProj,true);
    assert.ok(pr.aoeRadius>0);
    assert.ok(pr.targetX>300);
    assert.equal(pr.fromTotemId,r.totems[0].id);
  }
});

test('totem Brands share the player cap and retain credit after the totem expires',()=>{
  const hero=setup(['Ancestral Bond']);
  summon(hero,['spell_totem'],'storm_brand');
  const e=enemy(340);
  updateTotems(0.7);
  assert.equal(r.brands[0].ownerTotemId,r.totems[0].id);
  r.totems[0].life=0;
  updateTotems(0.1);
  assert.equal(r.totems.length,0);
  castSkill('brand_recall',200,200);
  assert.equal(r.brands[0].anchorX,200);
  assert.ok(e.hp<e.maxHp);
});

test('projectiles and telegraphs damage a totem independently of its owner',async()=>{
  const {update}=await load('engine/update');
  const hero=setup();
  summon(hero);
  const t=r.totems[0];
  r.enemyProjs.push({x:t.x,y:t.y,vx:0,vy:0,r:4,dmg:100,life:1,dmgType:'fire'});
  r.effects.push({type:'telegraph',x:t.x,y:t.y,r:25,dmg:100,life:0.01,dmgType:'phys'});
  update(1/30);
  assert.equal(t.hp,9968);
});

test('totems have 10000 base life at all gem levels and scale with totemLifePct',()=>{
  const hero=setup();
  hero.equippedGems={
    fireball:{active:{id:'g1',gemId:'fireball',kind:'active',level:20,xp:0},supports:[{id:'g2',gemId:'spell_totem',kind:'support',level:20,xp:0}]},
    split_arrow:{active:{id:'g3',gemId:'split_arrow',kind:'active',level:1,xp:0},supports:[{id:'g4',gemId:'ballista_totem',kind:'support',level:1,xp:0}]}
  };
  summon(hero,['spell_totem'],'fireball');
  assert.equal(r.totems[0].totemGemLvl,20);
  assert.equal(r.totems[0].maxHp,10000);
  assert.equal(r.totems[0].hp,10000);
  summon(hero,['ballista_totem'],'split_arrow');
  assert.equal(r.totems[1].totemGemLvl,1);
  assert.equal(r.totems[1].maxHp,10000);
  assert.equal(r.totems[1].hp,10000);
  const scaledHero=setup([],{totemLifePct:25});
  scaledHero.equippedGems={
    fireball:{active:{id:'g5',gemId:'fireball',kind:'active',level:10,xp:0},supports:[{id:'g6',gemId:'spell_totem',kind:'support',level:10,xp:0}]}
  };
  summon(scaledHero,['spell_totem'],'fireball');
  assert.equal(r.totems[0].totemGemLvl,10);
  assert.equal(r.totems[0].maxHp,12500);
  assert.equal(r.totems[0].hp,12500);
});

test('Earthbreaker targets a nearby enemy and Focused Ballistas wait for an attack',()=>{
  const hero=setup();
  hero.equipped.weapon.weaponType='staff_2h';
  const e=enemy(385);
  summon(hero,['earthbreaker','multiple_totems'],'ground_slam');
  assert.equal(r.totems.length,2);
  assert.equal(r.totems[0].totemKind,'slam');
  updateTotems(0.5);
  assert.ok(e.hp<e.maxHp);
  r.totems=[];
  hero.equipped.weapon.weaponType='bow';
  summon(hero,['ballista_totem','focused_ballista'],'split_arrow');
  updateTotems(1);
  assert.equal(r.projectiles.length,0);
  castSkill('rain_of_arrows',500,200);
  assert.ok(r.projectiles.some(pr=>pr.fromTotemId===r.totems[0].id));
});
