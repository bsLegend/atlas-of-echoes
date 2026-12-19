import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{middlewareMode:true, hmr:false, ws:false}, optimizeDeps:{noDiscovery:true}
});
after(() => server.close());
const { monsterLook } = await server.ssrLoadModule('/src/data/monsterLooks.ts');
const { makeMonster } = await server.ssrLoadModule('/src/render/monsterModels.ts');
const { BIOMES } = await server.ssrLoadModule('/src/data/biomes.ts');

test('only the two realm bosses get the exclusive designs', () => {
  for (const [realm, kind] of [['breach','archon'],['legion','imperator']]) {
    const guard = { inBossRealm:realm, rarity:'rare', type:'juggernaut', id:34 };
    const general = { ...guard, isLeagueBoss:true, isLegionGeneral:realm==='legion', isBreach:realm==='breach' };
    const boss = { ...general, isBoss:true, isRealmBoss:realm };
    assert.equal(monsterLook(boss).kind,kind);
    for (const e of [guard,general,{...general,inBossRealm:undefined}]) {
      assert.ok(!['archon','imperator'].includes(monsterLook(e).kind));
    }
  }
});

test('each map has a stable boss design including twins', () => {
  const count = {colossus:0, harbinger:0, brood:0};
  for (const {id:biomeId} of BIOMES) {
    const boss = {isBoss:true, biomeId, id:99990};
    const look = monsterLook(boss);
    assert.ok(look.light);
    assert.deepEqual(look,monsterLook({...boss,id:99991}));
    count[look.kind]++;
  }
  assert.deepEqual(count,{colossus:7,harbinger:7,brood:6});
});

test('rare variation is stable, covers the elite roster and respects attack roles', () => {
  for (const archetype of ['melee','ranged','caster']) {
    const seen = new Set();
    for(let id=0;id<100;id++) {
      const e = {id,rarity:'rare',archetype};
      const look = monsterLook(e);
      assert.deepEqual(monsterLook({...e,x:77,hitFlash:1}),look);
      seen.add(look.kind);
    }
    assert.deepEqual(seen,new Set(archetype==='melee'?
      ['champion','behemoth','dreadlord']:['dreadlord','soulweaver']));
  }
});

test('all families have valid independent joint buffers at both detail levels', () => {
  const roster = ['vanguard','stalker','juggernaut','golem','bats','archer','revenant','cultist','weaver'];
  const looks = roster.map(type=>monsterLook({type}));
  assert.equal(new Set(looks.map(l=>l.kind)).size,9);
  for (const kind of ['champion','behemoth','dreadlord','soulweaver','colossus','harbinger','brood','archon','imperator']) {
    looks.push({kind});
  }
  for(const look of looks) for(const fine of [false,true]) {
    const parts = makeMonster(look,fine);
    const count = joint=>parts.filter(p=>p.joint===joint).length;
    assert.equal(count('body'),1);
    if(look.kind==='brood') assert.equal(count('leg'),8);
    if(look.kind==='archon'||look.kind==='ravager') assert.equal(count('arm'),4);
    if(look.kind==='harbinger') assert.equal(count('wing'),6);
    for(const {xyz,indices,colors,pivot} of parts) {
      assert.ok(xyz.length && xyz.every(Number.isFinite) && pivot.every(Number.isFinite),look.kind);
      assert.equal(xyz.length,colors.length*3);
      assert.ok(colors.every(Number.isFinite));
      assert.ok(indices.length && indices.length%3===0 && indices.every(i=>i>=0 && i<colors.length));
    }
  }
});
