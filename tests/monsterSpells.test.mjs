import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup as fixture, r, getPlayerStats } from './brandTotemFixture.mjs';

const { damagePlayer, executeEnemyAttack } = await load('engine/combat');
const { update } = await load('engine/update');
const { getMobArchetypeConfig } = await load('data/enemyArchetypes');

function setup(stats={}) {
  const hero = fixture([]);
  hero.equipped.belt = {id:'b',slot:'belt',rarity:'rare',stats};
  Object.assign(r.player,{x:900,y:900,hp:1e6,maxHp:1e6,es:0,recentHitTimer:0});
  Object.assign(r,{enemies:[],enemyProjs:[],effects:[],monsterLevel:1});
  return hero;
}
const mob = (type,extra={}) => ({id:1,x:700,y:900,r:14,type,name:type,rarity:'normal',hp:100,maxHp:100,dmg:100,mods:[],
  ...getMobArchetypeConfig(type),ranged:getMobArchetypeConfig(type).archetype!=='melee',skillCooldown:9,atkCd:0,...extra});
const attack = e => { executeEnemyAttack(e,r.player,200,0,200); return [...r.enemyProjs,...r.effects.filter(f=>f.type==='telegraph')]; };
/** Fires at the player, lands the hit through update() and tells whether it was blocked. */
function blocked(t,stats,e) {
  // Cover the permanent penalty, so no hit kills the hero.
  setup({elemRes:60,chaosRes:60,...stats});
  r.floaters = [];
  const hits = attack(e);
  assert.ok(hits.length);
  Object.assign(hits[0],{x:900,y:900,vx:0,vy:0});
  if (hits[0].type==='telegraph') hits[0].life = .01;
  const random = t.mock.method(Math,'random',()=>.5);
  update(1/30);
  random.mock.restore();
  const texts = r.floaters.map(f=>f.text);
  assert.ok(texts.some(x=>x.includes('BLOCKED') || /^-\d/.test(x)),'the hit landed');
  return texts.some(x=>x.includes('BLOCKED'));
}

test('archers and revenants shoot attacks, cultists and weavers cast spells',()=>{
  for (const [type,spell] of [['archer',false],['revenant',false],['cultist',true],['weaver',true]])
    for (const skillCooldown of [0,9]) {
      setup();
      const hits = attack(mob(type,{skillCooldown}));
      assert.ok(hits.length);
      for (const hit of hits) assert.equal(hit.spell,spell,type);
    }
  setup();
  assert.ok(attack(mob('archer',{isBoss:true})).every(h=>h.spell));
  setup();
  const [cleave] = attack(mob('vanguard',{x:880,skillCooldown:0,r:200}));
  assert.equal(cleave.spell,false);
});

test('attack block stops only attacks and spell block stops only spells',t=>{
  for (const [type,extra,spell] of [['archer',{},false],['cultist',{},true],['cultist',{skillCooldown:0},true],['vanguard',{skillCooldown:0,r:200},false]]) {
    assert.equal(blocked(t,{block:75},mob(type,extra)),!spell,type+' vs attack block');
    assert.equal(blocked(t,{spellBlock:75},mob(type,extra)),spell,type+' vs spell block');
  }
});

test('block chances are separate stats with a shared cap',()=>{
  setup();
  const base = getPlayerStats();
  setup({block:30,spellBlock:200});
  const st = getPlayerStats();
  assert.equal(st.blockChance-base.blockChance,30);
  assert.equal(st.spellBlockChance,st.maxBlock);
  assert.equal(base.spellBlockChance,0);
});

test('weapon exiles attack and caster exiles use spells',()=>{
  for (const [exileId,spell] of [['orra',false],['antalie',false],['vickas',false],['igna',true],['magnus',true],['augustina',true]]) {
    setup();
    const hits = attack(mob('archer',{rogueExile:{exileId,color:'#fff'}}));
    assert.ok(hits.length);
    for (const hit of hits) assert.equal(hit.spell,spell,exileId);
  }
});

test("Titucius' Span adds Armor against projectile attacks but not projectile spells",t=>{
  const loss = spell => {
    const hero = setup();
    hero.equipped.offhand = {id:'s',slot:'offhand',offhandType:'shield',rarity:'unique',fx:'titucius',name:"Titucius' Span",stats:{},implicits:[],mods:[]};
    const random = t.mock.method(Math,'random',()=>.999);
    damagePlayer(1000,false,{projectile:true,spell,dmgType:'phys'});
    random.mock.restore();
    return 1e6-r.player.hp;
  };
  assert.ok(loss(false)<loss(true));
});
