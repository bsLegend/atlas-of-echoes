// Run with playwright-core on NODE_PATH and Edge installed.
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import assert from 'node:assert/strict';

const {chromium}=createRequire(import.meta.url)('playwright-core');
const server=await createServer({configFile:false,logLevel:'error',server:{host:'127.0.0.1',hmr:false}});
let browser;
try {
  await server.listen();
  browser=await chromium.launch({channel:'msedge',headless:true});
  for (const viewport of [{width:1440,height:900},{width:850,height:600}]) {
    const page=await browser.newPage({viewport});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(server.resolvedUrls.local[0],{waitUntil:'domcontentloaded'});
    await page.evaluate(async()=>{
      const {state}=await import('/src/state/store.ts');
      const {generateEndgameMap}=await import('/src/engine/mapGen.ts');
      const {BIOMES}=await import('/src/data/biomes.ts');
      const modal=await import('/src/ui/modals/modalManager.ts');
      modal.closeModal();
      state.level=100;
      state.unlockedSkills.fireball=1;
      state.equipped.weapon={id:'wand',slot:'weapon',weaponType:'wand_1h',handedness:'1h',rarity:'rare',stats:{}};
      state.activeAuras=[];
      state.auraSlots=[];
      generateEndgameMap(BIOMES[0],1,[],{mapSeed:1234});
      modal.openModal('tree');
      const tree=await import('/src/ui/modals/treeModal.ts');
      tree.centerTree();
    });
    await page.fill('#treeSearch','life');
    const canvas=page.locator('#treeCanvas');
    const box=await canvas.boundingBox();
    assert.ok(box?.width>200 && box?.height>100);
    const x=box.x+box.width/2,y=box.y+box.height/2;
    await page.mouse.move(x,y);
    await page.mouse.wheel(0,600);
    await page.mouse.down();
    await page.mouse.move(x+60,y+30,{steps:10});
    await page.mouse.up();
    const result=await page.evaluate(async()=>{
      const tree=await import('/src/ui/modals/treeModal.ts');
      const {runtime}=await import('/src/state/store.ts');
      tree.zoomTree(.001);
      // Stress the real game loop without changing the shipped modal pause policy.
      const {castSkill}=await import('/src/engine/combat.ts');
      const target=runtime.enemies.find(e=>e.hp>0 && !e.isBoss);
      const p=runtime.player;
      p.mp=p.maxMp;
      target.x=p.x+100;
      target.y=p.y;
      runtime.modalOpen=null;
      const mapTime=runtime.mapTime||0;
      const start=performance.now();
      let casts=0;
      let frames=0;
      let previous=start;
      const intervals=[];
      while (performance.now()-start<10000) {
        await new Promise(requestAnimationFrame);
        const now=performance.now();
        intervals.push(now-previous);
        previous=now;
        if (!(runtime.skillCds.fireball>0) && castSkill('fireball',target.x,target.y)) casts++;
        tree.treeView.x+=Math.cos(frames/20)*2;
        tree.renderTreeCanvas();
        frames++;
      }
      runtime.modalOpen='tree';
      intervals.sort((a,b)=>a-b);
      const percentile=p=>intervals[Math.ceil(intervals.length*p)-1];
      return {frameMs:{p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),worst:percentile(1)},casts,mana:p.mp,cd:runtime.skillCds.fireball,seconds:runtime.mapTime-mapTime,search:tree.treeView.search,zoom:tree.treeView.zoom,mode:runtime.mode,
        enemies:runtime.enemies.length,modal:runtime.modalOpen,fps:frames*1000/(performance.now()-start)};
    });
    console.log(viewport,result,errors.slice(0,3));
    assert.ok(result.casts>0 && result.seconds>2);
    assert.equal(result.search,'life');
    assert.equal(result.zoom,.025);
    assert.equal(result.modal,'tree');
    assert.equal(result.mode,'map');
    assert.ok(result.enemies>0);
    assert.deepEqual(errors,[]);
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
