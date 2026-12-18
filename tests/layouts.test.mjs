import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({
  configFile:false, server:{ middlewareMode:true, hmr:false, ws:false }, optimizeDeps:{ noDiscovery:true },
  plugins:[{
    name:'force-league-encounters',
    transform(code,id) {
      if (id.endsWith('/data/atlasTree.ts')) return code.replace('ATLAS_BASE_SPAWN_CHANCE = 10','ATLAS_BASE_SPAWN_CHANCE = 100');
    }
  }]
});
after(() => server.close());
const { BIOMES } = await server.ssrLoadModule('/src/data/biomes.ts');
const { generateLayout, clearance } = await server.ssrLoadModule('/src/engine/layouts.ts');

const el={getContext:()=>({}),style:{},classList:{remove(){},add(){}},addEventListener(){}};
globalThis.document={getElementById:()=>el,createElement:()=>el,addEventListener(){}};
globalThis.window={addEventListener(){}};
const { createNewSave, migrateSave } = await server.ssrLoadModule('/src/state/save.ts');

test('20 unique maps span all eight layout families', () => {
  assert.equal(BIOMES.length, 20);
  assert.equal(new Set(BIOMES.map(b=>b.id)).size, 20);
  assert.equal(new Set(BIOMES.map(b=>b.layoutArchetype)).size, 8);
  assert.equal(new Set(BIOMES.map(b=>b.floorColor)).size, 20);
});

for (const b of BIOMES) test(b.name+' has reproducible, connected floor and clear endpoints', () => {
  const layouts = new Set();
  for (const seed of [0,1,2,3,4,42,99,513,131071,0xffffffff]) {
    const cfg={...b,archetype:b.layoutArchetype,variant:b.layoutVariant,seed};
    const layout=generateLayout(cfg);
    const {grid,rooms,startRoom,bossRoom,floorCount}=layout;
    assert.deepEqual(layout,generateLayout(cfg));
    assert.ok(grid instanceof Uint8Array);
    assert.equal(grid.length,10000);
    layouts.add(Buffer.from(grid).toString('base64'));
    assert.ok(floorCount>=3000 && floorCount<=5000, String(floorCount));
    assert.equal(grid.filter(v=>v===1).length,floorCount);
    assert.ok(grid.every((v,i)=>!v || (v===1 && i%100>=3 && i%100<=96 && i>=300 && i<9700)));
    const idx=a=>a.cy*100+a.cx;
    const seen=new Set([idx(startRoom)]);
    for (const i of seen) for (const d of [-100,-1,1,100]) if (grid[i+d]) seen.add(i+d);
    assert.equal(seen.size,floorCount);
    const spaces=rooms.slice(1,-1).map(r=>clearance(grid,r)*64).sort((a,b)=>b-a);
    assert.ok(spaces[1]>=720 && spaces[4]>=460 && spaces[6]>=410);
    assert.equal(rooms[0],startRoom);
    assert.equal(rooms.at(-1),bossRoom);
    for (const r of rooms) {
      assert.ok(seen.has(idx(r)));
      assert.ok(r.x>=0 && r.y>=0 && r.x+r.w<=100 && r.y+r.h<=100);
    }
    for (const r of [startRoom,bossRoom]) {
      for (let x=-6;x<=6;x++) for (let y=-6;y<=6;y++) {
        if (x*x+y*y<=36) assert.equal(grid[idx(r)+x+y*100],1);
      }
    }
    if (['city_square','mesa','park'].includes(b.id)) assert.equal(idx(bossRoom),5050);
  }
  assert.ok(layouts.size>1);
});

test('old map items, conquest objectives and T16 completions survive migration', () => {
  const save=createNewSave('berserker');
  save.craftedMap.biomeId='sunken_crypt';
  save.atlasT16Biomes=['crypt','frozen_tundra','marsh','foundry','astral_citadel','citadel'];
  save.completedAtlasQuests=['aq_bw_crypt'];
  save.atlasQuestProgress={aq_bw_crypt:1};
  const p=migrateSave(save);
  assert.equal(p.craftedMap.biomeId,'burial_chambers');
  assert.deepEqual(p.atlasT16Biomes,['burial_chambers','glacier','toxic_sewer','canyon','crimson_temple']);
  assert.ok(p.completedAtlasQuests.includes('aq_bw_burial_chambers'));
  assert.equal(p.atlasQuestProgress.aq_bw_burial_chambers,1);
});

test('tier 16 maps fit full packs, league encounters and Abyss hops', async () => {
  const {runtime,setState}=await server.ssrLoadModule('/src/state/store.ts');
  const {generateEndgameMap,isWalkable}=await server.ssrLoadModule('/src/engine/mapGen.ts');
  setState(createNewSave('berserker'));
  for (const b of BIOMES) {
    generateEndgameMap(b,16,[{pack:200}],{mapSeed:42});
    assert.equal(runtime.mapSeed,42);
    assert.ok(runtime.enemies.length>=3201);
    assert.ok(runtime.enemies.every(e=>isWalkable(e.x,e.y)));
    assert.ok(isWalkable(runtime.player.x,runtime.player.y));
    const {legions,rituals,breaches,abysses}=runtime.leagues;
    assert.ok(legions.length && rituals.length && breaches.length && abysses.length);
    for (const [events,radius] of [[legions,720],[rituals,460],[breaches,410]]) {
      for (const e of events) for (let i=0;i<360;i++) {
        const a=i*Math.PI/180;
        assert.ok(isWalkable(e.x+radius*Math.cos(a),e.y+radius*Math.sin(a)), b.name+' '+radius);
      }
    }
    for (const {pts} of abysses) {
      assert.ok(pts.length>=5);
      pts.forEach(({x,y},i)=>{
        assert.ok(isWalkable(x,y));
        if (!i) return;
        const d=Math.hypot(x-pts[i-1].x,y-pts[i-1].y);
        assert.ok(d>=220 && d<=400);
      });
    }
  }
});
