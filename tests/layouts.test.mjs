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
const { generateLayout } = await server.ssrLoadModule('/src/engine/layouts.ts');

const el={getContext:()=>({}),style:{},classList:{remove(){},add(){},toggle(){},contains:()=>false},addEventListener(){}};
globalThis.document={getElementById:()=>el,createElement:()=>el,addEventListener(){}};
globalThis.window={addEventListener(){}};
const { createNewSave, migrateSave } = await server.ssrLoadModule('/src/state/save.ts');

const { shortcuts, JUMP_TILES } = await server.ssrLoadModule('/src/engine/mapPlans.ts');
const { FULL_ATLAS, START_SPACE, BOSS_SPACE, footprint, reserveSlots } = await server.ssrLoadModule('/src/engine/encounterSlots.ts');
const { surroundings } = await server.ssrLoadModule('/src/data/surroundings.ts');
const { mulberry32 } = await server.ssrLoadModule('/src/engine/grid.ts');
const SIZE = 122;

test('20 unique maps each have a layout and surroundings', () => {
  assert.equal(BIOMES.length, 20);
  assert.equal(new Set(BIOMES.map(b=>b.id)).size, 20);
  assert.equal(new Set(BIOMES.map(b=>b.layoutArchetype)).size, 14);
  assert.equal(new Set(BIOMES.map(b=>b.floorColor)).size, 20);
  assert.ok(BIOMES.every(b=>surroundings[b.id]));
});

for (const b of BIOMES) test(b.name+' has reproducible, connected floor with room for a full Atlas', () => {
  const layouts = new Set();
  for (const seed of [0,1,42,513,131071,0xffffffff]) {
    const cfg={...b,archetype:b.layoutArchetype,variant:b.layoutVariant,seed};
    const layout=generateLayout(cfg);
    const {grid,rooms,startRoom,bossRoom,floorCount}=layout;
    assert.deepEqual(layout,generateLayout(cfg));
    assert.ok(grid instanceof Uint8Array);
    assert.equal(layout.size,SIZE);
    assert.equal(grid.length,SIZE*SIZE);
    layouts.add(Buffer.from(grid).toString('base64'));
    assert.ok(Math.abs(floorCount/b.floorTiles-1)<=.1, floorCount+' of '+b.floorTiles);
    assert.equal(grid.filter(v=>v===1).length,floorCount);
    assert.ok(grid.every((v,i)=>!v || (v===1 && i%SIZE>=3 && i%SIZE<SIZE-3 && i>=SIZE*3 && i<SIZE*(SIZE-3))));
    const idx=a=>a.cy*SIZE+a.cx;
    const seen=new Set([idx(startRoom)]);
    for (const i of seen) for (const d of [-SIZE,-1,1,SIZE]) if (grid[i+d]) seen.add(i+d);
    assert.equal(seen.size,floorCount);
    assert.equal(rooms[0],startRoom);
    assert.equal(rooms.at(-1),bossRoom);
    for (const r of rooms) assert.ok(seen.has(idx(r)));
    for (const r of [startRoom,bossRoom]) for (let x=-6;x<=6;x++) for (let y=-6;y<=6;y++) {
      if (x*x+y*y<=36) assert.equal(grid[idx(r)+x+y*SIZE],1);
    }
    // A wall is either thin enough to jump or clearly too thick.
    assert.deepEqual(shortcuts(grid).filter(gap=>gap.width>JUMP_TILES),[]);
    const at=r=>({x:r.cx+.5,y:r.cy+.5});
    assert.equal(reserveSlots(grid,SIZE,[{...at(startRoom),r:START_SPACE},{...at(bossRoom),r:BOSS_SPACE}],FULL_ATLAS,mulberry32(seed)).short,0);
  }
  assert.ok(layouts.size>1);
});

test('league encounters, shrines and strongboxes never overlap', async () => {
  const {runtime,setState}=await server.ssrLoadModule('/src/state/store.ts');
  const {generateEndgameMap}=await server.ssrLoadModule('/src/engine/mapGen.ts');
  setState(createNewSave('marauder'));
  for (const b of BIOMES) for (const seed of [1,2]) {
    generateEndgameMap(b,16,[],{mapSeed:seed});
    const {leagues:l}=runtime, held=[];
    const tiles=p=>({x:p.x/64,y:p.y/64});
    for (const [kind,list] of [['legion',l.legions],['breach',l.breaches],['ritual',l.rituals],['expedition',l.expeditions],['outlaw',l.outlaws],
      ['abyss',l.abysses],['afterlight',l.afterlights],['shrine',runtime.shrines],['strongbox',runtime.strongboxes]]) {
      for (const e of list||[]) held.push({kind,circles:footprint(kind,e.x/64,e.y/64,e.pts?.map(tiles))});
    }
    assert.ok(new Set(held.map(h=>h.kind)).size>=8, b.name);
    held.forEach((a,i)=>held.slice(i+1).forEach(c=>{
      for (const p of a.circles) for (const q of c.circles) assert.ok(Math.hypot(p.x-q.x,p.y-q.y)>=p.r+q.r-.01, b.name+': '+a.kind+' in '+c.kind);
    }));
  }
});

test('endgame maps hold more monsters while sealed places keep their number', async () => {
  const {getTargetMonsters}=await server.ssrLoadModule('/src/engine/mapGen.ts');
  assert.equal(getTargetMonsters(16,0,1),1500);
  assert.ok(Math.abs(getTargetMonsters(16,0)-1500*1.5*1.3*.7)<=1);
});

test('migration retires biome selection and preserves conquest and T16 credit', () => {
  const save=createNewSave('marauder');
  delete save.maps;
  save.craftedMap={tier:2,rarity:'normal',mods:[],biomeId:'sunken_crypt'};
  save.atlasT16Biomes=['crypt','frozen_tundra','marsh','foundry','astral_citadel','citadel'];
  save.completedAtlasQuests=['aq_bw_crypt'];
  save.atlasQuestProgress={aq_bw_crypt:1};
  const p=migrateSave(save);
  assert.equal(p.craftedMap,undefined);
  assert.ok(p.maps.every(m=>BIOMES.some(b=>b.id===m.biomeId)));
  assert.deepEqual(p.atlasT16Biomes,['burial_chambers','glacier','toxic_sewer','canyon','crimson_temple']);
  assert.ok(p.completedAtlasQuests.includes('aq_clear_white_1'));
  assert.equal(p.atlasQuestProgress.aq_clear_white_5,1);
  assert.ok(p.completedAtlasQuests.includes('aq_pin16'));
});

test('repeat layouts advance only eligible milestones and retain progress on reload', async () => {
  const {setState}=await server.ssrLoadModule('/src/state/store.ts');
  const {recordAtlasMapCompletion}=await server.ssrLoadModule('/src/engine/leagues/shared.ts');
  const save=createNewSave('marauder');
  setState(save);
  for (let i=0;i<5;i++) recordAtlasMapCompletion({tier:16,biomeId:'dunes',rarity:'rare',corrupted:i<2});
  clearTimeout(el._t);
  const loaded=migrateSave(save);
  assert.ok(loaded.completedAtlasQuests.includes('aq_pin16'));
  assert.ok(loaded.completedAtlasQuests.includes('aq_clear_white_5'));
  assert.ok(loaded.completedAtlasQuests.includes('aq_clear_yellow_5'));
  assert.equal(loaded.atlasQuestProgress.aq_clear_red_5,2);
});

test('codex highlights override strict filters only for the chosen unique', async () => {
  const {setState}=await server.ssrLoadModule('/src/state/store.ts');
  const {UNIQUES}=await server.ssrLoadModule('/src/data/uniques.ts');
  const {passesLootFilter}=await server.ssrLoadModule('/src/engine/loot.ts');
  const {toggleUniqueHighlight}=await server.ssrLoadModule('/src/ui/modals/codexModal.ts');
  const save=createNewSave('marauder');
  setState(save);
  assert.equal(new Set(UNIQUES.map(u=>u.fx)).size,UNIQUES.length);
  const [a,b]=UNIQUES.filter(u=>u.utier===3);
  const entry=u=>({kind:'item',item:{rarity:'unique',fx:u.fx,utier:u.utier}});
  const button={setAttribute(){}};
  toggleUniqueHighlight(a.id,button);
  setState(migrateSave(JSON.parse(JSON.stringify(save))));
  for (const filter of ['uber_strict','t0_currency']) {
    assert.ok(passesLootFilter(entry(a),filter));
    assert.ok(!passesLootFilter(entry(b),filter));
  }
  toggleUniqueHighlight(a.id,button);
  assert.ok(!passesLootFilter(entry(a),'t0_currency'));
});

test('tier 16 maps fit full packs, league encounters and Abyss hops', async () => {
  const {runtime,setState}=await server.ssrLoadModule('/src/state/store.ts');
  const {generateEndgameMap,isWalkable}=await server.ssrLoadModule('/src/engine/mapGen.ts');
  setState(createNewSave('marauder'));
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

test('strongboxes add a rare guard and the faster convoy pays out on captain death', async () => {
  const {runtime,setState}=await server.ssrLoadModule('/src/state/store.ts');
  const {generateEndgameMap}=await server.ssrLoadModule('/src/engine/mapGen.ts');
  const {openStrongbox}=await server.ssrLoadModule('/src/engine/mapEvents.ts');
  const outlaw=await server.ssrLoadModule('/src/engine/leagues/outlaw.ts');
  setState(createNewSave('marauder'));
  generateEndgameMap(BIOMES[0],1,[],{mapSeed:42});
  const {x,y}=runtime.player;
  const box={id:'test',state:'closed',x,y,mods:[],rarity:'normal'};
  assert.ok(openStrongbox(box));
  const guards=runtime.enemies.filter(e=>e.strongboxId===box.id);
  // Two or three equal packs of three or four, then one bonus rare.
  assert.ok([7, 9, 10, 13].includes(guards.length));
  assert.equal(guards.at(-1).rarity, 'rare');
  const size = (guards.length - 1) % 4 === 0 ? 4 : 3;
  for (let i = 0; i < guards.length - 1; i += size) {
    const roles = guards.slice(i, i + size).map(e => e.archetype);
    const melee = roles.filter(role => role === 'melee').length;
    assert.ok(melee === size || Math.abs(2 * melee - size) <= 1);
    assert.ok(new Set(roles).size <= 2);
  }
  assert.ok(guards.filter(e=>e.rarity==='rare').length>=2);

  const cv=outlaw.createOutlawConvoy(99,x,y,{},{isBounty:true});
  runtime.leagues.outlaws=[cv];
  cv.state='escort';
  for (let i=0;i<151 && cv.state==='escort';i++) {
    outlaw.updateOutlaws(0.1,{x:cv.curX+600,y:cv.curY});
    assert.equal(cv.curX, x);
    assert.equal(cv.curY, y);
  }
  assert.equal(cv.state,'finale');
  const captain=runtime.enemies.find(e=>e.outlawId===cv.id && e.outlawRole==='boss');
  captain.dead=true;
  outlaw.onOutlawEnemyKilled(captain);
  assert.equal(cv.state,'reward');
  assert.ok(cv.chests.length>=3);
});

test('a character saved as Berserker becomes a Marauder and keeps the Berserker Ascendancy',()=>{
  const save=createNewSave('marauder');
  Object.assign(save,{classId:'berserker',level:100,ascendancyId:'berserker',ascendancyMilestones:['trial1','trial2','map6','map12']});
  const p=migrateSave(JSON.parse(JSON.stringify(save)));
  assert.deepEqual([p.classId,p.ascendancyId],['marauder','berserker']);
});
