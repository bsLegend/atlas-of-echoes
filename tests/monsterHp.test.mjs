import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, setup, r } from './brandTotemFixture.mjs';

const { computeMobBaseHp, generateEndgameMap } = await load('engine/mapGen');
const { computeBossRealmHp } = await load('engine/leagues/bossRealms');

const {rareBossLifeMultiplier, getMobArchetypeConfig}=await load('data/enemyArchetypes');
const {spawnLeagueMob}=await load('engine/leagues/shared');
const {BIOMES}=await load('data/biomes');

function oldComputeMobBaseHp(mlvl, hpMult = 1) {
  const m = Math.max(1, Number(mlvl) || 1);
  let hp = 60;
  hp += Math.min(m - 1, 9) * 85;
  if (m > 10) hp += Math.min(m - 10, 15) * 450;
  if (m > 25) hp += Math.min(m - 25, 15) * 2400;
  if (m > 40) hp += Math.min(m - 40, 15) * 10000;
  if (m > 55) hp += Math.min(m - 55, 15) * 26000;
  if (m > 70) hp += (m - 70) * 48000;
  return hp * hpMult;
}

test('computeMobBaseHp halves per-level slopes while keeping mlvl 1 at 60', () => {
  const expected = [
    [1, 60],
    [10, 442.5],
    [25, 3817.5],
    [40, 21817.5],
    [55, 96817.5],
    [70, 291817.5],
    [100, 1011817.5],
    [130, 1731817.5],
  ];
  for (const [mlvl, val] of expected) {
    assert.equal(computeMobBaseHp(mlvl), val, `mlvl ${mlvl}`);
    assert.equal(computeMobBaseHp(mlvl, 1.5), val * 1.5, `mlvl ${mlvl} with 1.5x hpMult`);
  }
});

test('T16 map monster HP for player levels 70-100 is half the previous formula', () => {
  for (let lvl = 70; lvl <= 100; lvl++) {
    const mlvl = lvl + 15 * 2;
    const prev = oldComputeMobBaseHp(mlvl);
    const cur = computeMobBaseHp(mlvl);
    assert.equal(cur, 60 + 0.5 * (prev - 60));
    const ratio = cur / prev;
    assert.ok(ratio > 0.5 && ratio < 0.501, `expected ratio ~0.5 at mlvl ${mlvl}, got ${ratio}`);
  }
});

test('Breach and Legion bosses have five times the life and shield of a map boss at every level and tier', () => {
  const hero = setup();
  for (const level of [1, 40, 90, 100]) for (const tier of [1, 8, 16]) {
    hero.level = level;
    generateEndgameMap(BIOMES[0], tier, [], { mapSeed:42 });
    const boss = r.enemies.find(e => e.isBoss), realm = computeBossRealmHp(level, tier);
    assert.ok(Math.abs(realm.hp / boss.maxHp - 5) < .001, level+' T'+tier);
    assert.ok(Math.abs(realm.es / boss.maxEs - 5) < .001);
  }
});

test('elite life stays unchanged through T4 and increases across tiers at every player level',()=>{
  for (const tier of [1,2,3,4]) assert.equal(rareBossLifeMultiplier(tier),1);
  assert.equal(rareBossLifeMultiplier(8),0.875);
  assert.equal(rareBossLifeMultiplier(12),28/36);
  assert.equal(rareBossLifeMultiplier(16),0.7);
  for (let level=1;level<=100;level++){
    let last=0, lastRealm=0;
    for (let tier=1;tier<=16;tier++){
      const hp=computeMobBaseHp(level+2*(tier-1))*rareBossLifeMultiplier(tier);
      const realm=computeBossRealmHp(level,tier).hp;
      assert.ok(hp>last && realm>lastRealm, 'level '+level+' tier '+tier);
      last=hp;
      lastRealm=realm;
    }
  }
});

test('maps and league encounters scale only rare and boss life, including modifiers and shields',t=>{
  // The layout seed does not control pack rarity or monster modifiers.
  let seed=42;
  t.mock.method(Math,'random',()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
  const hero=setup();
  hero.level=100;
  const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-5,actual+' vs '+expected);
  for (const [tier,scale] of [[4,1],[16,0.7]]){
    generateEndgameMap(BIOMES[0],tier,[],{mapSeed:42});
    const base=computeMobBaseHp(r.monsterLevel,1+r.mapStats.hp/100);
    const boss=r.enemies.find(e=>e.isBoss);
    close(boss.maxHp,base*28*scale);
    close(boss.maxEs,boss.maxHp*0.2);
    function check(mob,mult,leagueBoss=false){
      const has=id=>mob.mods.some(m=>m.id===id);
      const arch=leagueBoss?1:getMobArchetypeConfig(mob.type).hpMult;
      const hp=base*arch*mult*(has('extra_life')?1.65:1)*(has('gargantuan')?1.55:1);
      const es=hp*((leagueBoss?0.22:0)+(has('arcane_es')?0.45:0)+(has('magma_barrier')?0.35:0));
      close(mob.maxHp,hp);
      close(mob.hp,hp);
      close(mob.maxEs,es);
      close(mob.es,es);
    }
    const pack=r.enemies.filter(e=>e.id<r.totalMapMobs && !e.isBoss);
    check(pack.find(e=>e.rarity==='rare'),4.4*scale);
    check(pack.find(e=>e.rarity==='normal'),1.1);
    check(pack.find(e=>e.rarity==='magic'),2.1);
    const spawn=(rarity,tags)=>spawnLeagueMob(r.player.x,r.player.y,'stalker',rarity,tags);
    check(spawn('rare'),4.2*scale);
    check(spawn('rare',{isLeagueBoss:true}),14*scale,true);
    check(spawn('normal'),1.15);
    check(spawn('magic'),2);
  }
});
