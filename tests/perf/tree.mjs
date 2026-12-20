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
      const start=performance.now();
      let frames=0;
      while (performance.now()-start<3000) {
        await new Promise(requestAnimationFrame);
        tree.treeView.x+=Math.cos(frames/20)*2;
        tree.renderTreeCanvas();
        frames++;
      }
      return {search:tree.treeView.search,zoom:tree.treeView.zoom,mode:runtime.mode,
        enemies:runtime.enemies.length,modal:runtime.modalOpen,fps:frames*1000/(performance.now()-start)};
    });
    console.log(viewport,result,errors.slice(0,3));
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
