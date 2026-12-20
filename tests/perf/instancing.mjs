// Run with Node and playwright-core on NODE_PATH. Set THREE_JS to a local
// Three.js r160 bundle for an offline run. Uses a disposable Chrome profile.
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright-core');
const server = await createServer({configFile:false,server:{host:'127.0.0.1',hmr:false}});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({channel:'chrome',headless:true});
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type()==='error' && /shader|webgl/i.test(m.text())) errors.push(m.text());
  });
  await page.route('https://**', route => {
    if (!route.request().url().includes('three.min.js')) return route.abort();
    return process.env.THREE_JS ? route.fulfill({path:process.env.THREE_JS}) : route.continue();
  });
  await page.goto(server.resolvedUrls.local[0]);
  const report = await page.evaluate(async () => {
    const {runtime:r} = await import('/src/state/store.ts');
    document.querySelector('[data-action=select-class][data-id=elementalist]').click();
    (await import('/src/ui/modals/modalManager.ts')).closeModal();
    const {Engine3D:engine} = await import('/src/render/engine3d.ts');
    const {generateEndgameMap} = await import('/src/engine/mapGen.ts');
    const {BIOMES} = await import('/src/data/biomes.ts');
    let seed=127;
    Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    generateEndgameMap(BIOMES[0],10,[],{mapSeed:1234});
    const p = r.player;
    const pool = r.enemies.filter(e=>e.rarity==='normal' && !e.isBoss);
    Object.assign(r,{enemies:[],groundLoot:[],effects:[],hazards:[],portalPos:null,
      leagues:{legions:[],breaches:[],abysses:[],rituals:[],expeditions:[]}});
    r.cam.zoom=1;
    const grid = (n,data) => Array.from({length:n},(_,i)=>({
      x:p.x+(i%8-3.5)*55,y:p.y+(Math.floor(i/8)%6-2)*52,...data
    }));
    let base=0;
    function calls(t=1) {
      engine.syncAndRender(t);
      return engine.renderer.info.render.calls-base;
    }
    base=calls();
    const result={};
    r.groundLoot=grid(40,{kind:'gem',tier:4,color:'#88aaff'});
    result.loot=calls();
    r.groundLoot=[];
    for (const type of ['telegraph','nova','slam']) {
      r.effects=grid(12,{type,maxLife:2,r:48,color:'#88aaff'}).map((e,i)=>({...e,life:1+i*.03}));
      result[type]=calls();
    }
    // Three chunks each for discs and rings. Check all independent fade buffers.
    r.effects=grid(270,{type:'nova',r:15,maxLife:1,color:'#ffaa33'}).map((e,i)=>({...e,life:(i+1)/270}));
    result.burst=calls();
    result.fades=engine.dynGroup.children.filter(m=>m.visible && m.geometry?.attributes.instanceFade)
      .map(m=>[m.count,m.geometry.attributes.instanceFade.getX(0)]);
    r.effects=[];
    Object.assign(p,{bvSpinAngle:1,bvRadius:110,bvPulse:.3,bvBlades:Array(10).fill(1)});
    result.blades=calls();
    p.bvBlades=[];
    r.totems=grid(5,{totemKind:'spell',emergeTimer:0,emergeMax:1});
    result.totems=calls();
    r.totems.length=1;
    result.singleton=calls();
    r.totems=[];
    r.enemies=grid(47,{}).map((e,i)=>({...pool[0],...e,id:i+1000}));
    result.monsters=calls();
    result.poses=engine.enemyPool.size;
    r.enemies.forEach(e=>e.dead=true);
    result.falling=calls(2);
    result.empty=calls(2.4);
    result.glError=engine.renderer.getContext().getError();
    return result;
  });
  console.log(report);
  assert.deepEqual(errors,[]);
  assert.equal(report.glError,0);
  assert.equal(report.empty,0);
  assert.equal(report.poses,47);
  assert.equal(report.burst,6);
  assert.deepEqual(report.fades.map(([n])=>n).sort((a,b)=>a-b),[14,14,128,128,128,128]);
  assert.equal(new Set(report.fades.map(([,a])=>a)).size,6);
  assert.equal(report.singleton,report.totems);
  for (const [name,limit] of Object.entries({
    loot:2,telegraph:2,nova:2,slam:4,blades:5,totems:2,monsters:32,falling:32
  })) assert.ok(report[name]>0 && report[name]<=limit, name+' calls: '+report[name]);
} finally {
  await browser?.close();
  await server.close();
}
