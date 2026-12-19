// Run with Node and playwright-core on NODE_PATH. Uses a disposable Chrome profile.
import { createRequire } from 'node:module';
import { createServer } from 'vite';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const server = await createServer({configFile:false,server:{host:'127.0.0.1',port:5193,hmr:false}});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({channel:'chrome',headless:true});
  const page = await browser.newPage({viewport:{width:1280,height:720}});
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
  await page.addInitScript(() => {
    const Base = Worker;
    const rewards = new Map();
    window.lootAudit = { rolls:0, rewards };
    window.Worker = class extends Base {
      constructor(url, options) {
        super(url, options);
        if (options?.name === 'Loot') this.addEventListener('message', ({data}) => {
          for (const drop of data.output) {
            const key = drop.item ?? drop.curId+'-'+drop.amt;
            rewards.set(key,(rewards.get(key) || 0)+1);
            window.lootAudit.rolls++;
          }
        });
      }
    };
  });
  await page.route('https://**',route=>route.request().url().includes('three.min.js')?route.continue():route.abort());
  await page.goto(server.resolvedUrls.local[0],{waitUntil:'domcontentloaded'});
  await page.mouse.click(15,15);
  const report = await page.evaluate(async () => {
    const {runtime:r} = await import('/src/state/store.ts');
    document.querySelector('[data-action=select-class][data-id=elementalist]').click();
    const {state:s} = await import('/src/state/store.ts');
    const {closeModal} = await import('/src/ui/modals/modalManager.ts');
    closeModal();
    const {Engine3D} = await import('/src/render/engine3d.ts');
    const {generateEndgameMap} = await import('/src/engine/mapGen.ts');
    const {BIOMES} = await import('/src/data/biomes.ts');
    const {MAP_MOD_POOL, MAP_VAAL_IMPLICITS} = await import('/src/data/mapMods.ts');
    const {PASSIVE_NODES} = await import('/src/data/passiveTree.ts');
    const {spread} = await import('/src/engine/ailments.ts');
    const {rebuildSpatial} = await import('/src/engine/spatial.ts');
    const {castSkill} = await import('/src/engine/combat.ts');
    const {getPlayerStats} = await import('/src/state/stats.ts');
    const {simulation} = await import('/src/engine/clock.ts');
    let seed = 127;
    Math.random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
    s.level = 100;
    s.allocatedNodes = Object.values(PASSIVE_NODES).filter(n=>n.type==='minor'&&n.stats).slice(0,100).map(n=>n.id);
    s.hotbar = ['arc',null,null,null,null,null];
    s.unlockedSkills.arc = 20;
    s.skillSupports.arc = [];
    s.unlockedAuras.herald_ice = 20;
    s.activeAuras = ['herald_ice'];
    s.auraSlots = ['herald_ice',null,null,null,null];
    // Force lethal Arc and Herald hits even on rares. Push drop volume beyond ordinary gear.
    s.equipped = {weapon:{...s.equipped.weapon, stats:{ dmg:1e9, hp:1e9, mp:1e6, iiq:1000, iir:300 }}};
    generateEndgameMap(BIOMES[0],16,MAP_MOD_POOL.slice(0,8),{
      corrupted:true, rarity:'rare', mapSeed:1234, vaalImplicit:MAP_VAAL_IMPLICITS[1]
    });
    const st = getPlayerStats(), p = r.player;
    p.hp = p.maxHp = st.maxHp;
    p.mp = p.maxMp = st.effectiveMaxMp;
    const pool = r.enemies.filter(e=>!e.isBoss&&!e.isLeagueBoss&&!e.inStasis&&!e.rogueExile&&!e.abyssId);
    const centers = [];
    for (const {x,y} of pool) {
      if (centers.every(c=>Math.hypot(c.x-x,c.y-y)>1450)) centers.push({x,y});
      if (centers.length===20) break;
    }
    if (centers.length<3 || pool.length<2000) throw Error('Insufficient pack sites or mobs '+[centers.length,pool.length]);
    const staging=centers.pop();
    r.enemies = pool.slice(0,2000);
    r.totalMapMobs = r.enemies.length;
    const packs = Array.from({length:20},(_,i) => {
      const pack = r.enemies.slice(i*100,i*100+100);
      pack.forEach(e=>{
        e.x=staging.x;
        e.y=staging.y;
        e.speed=0;
      });
      return pack;
    });
    const frame = () => new Promise(requestAnimationFrame);
    const samples = [], casts = [], clear = [], worst = [], lastDrop = [];
    // Match item identities and currency amounts before stacking/pickup. Some
    // map mechanics (e.g. shrines) award additional currency outside the worker.
    const audit = window.lootAudit;
    let drops=0, castAt=0, shrineGold=0;
    const shrineAmount=Math.max(5,Math.round((10+r.monsterLevel*3)*0.25));
    r.groundLoot.push = function(...entries) {
      drops+=entries.length;
      for (const drop of entries) {
        const key = drop.item ?? drop.curId+'-'+drop.amt;
        const n = audit.rewards.get(key);
        if (!n && drop.curId==='gold' && drop.amt===shrineAmount) shrineGold++;
        else if (!n) throw Error('Unexpected drop '+(drop.curId??drop.item.name));
        else if (n===1) audit.rewards.delete(key);
        else audit.rewards.set(key,n-1);
      }
      lastDrop[lastDrop.length-1]=performance.now()-castAt;
      return Array.prototype.push.apply(this,entries);
    };
    let heralds=0, beams=0;
    const push = r.effects.push;
    r.effects.push = function(...effects) {
      for (const effect of effects) {
        if (effect.type==='nova' && effect.color==='#38bdf8' && effect.maxLife===0.24) heralds++;
        if (effect.type==='beam' && effect.color==='#fde047') beams++;
      }
      return push.apply(this,effects);
    };
    for (const [i,pack] of packs.entries()) {
      const {x,y}=centers[i%centers.length];
      pack.forEach((e,j)=>{
        e.x=x+(j%10-4.5)*16;
        e.y=y+(Math.floor(j/10)-4.5)*16;
      });
      p.x=x-220; p.y=y;
      // Let the renderer create rigs before measuring the attack.
      const warmup = simulation.time+0.4;
      for (let j=0;simulation.time<warmup && j<200;j++) await frame();
      for (const e of pack) spread(e,[{type:'chill',magnitude:0.25,remaining:4,maxDuration:4}]);
      rebuildSpatial();
      let previous=await frame();
      const start=performance.now();
      castAt=start;
      lastDrop.push(0);
      if (!castSkill('arc',x,y)) throw Error('Arc failed '+[i,p.mp,r.modalOpen,r.mode]);
      casts.push(performance.now()-start);
      const gaps = [];
      while (performance.now()-start<400 || !pack.every(e=>e.dead)) {
        const now=await frame();
        gaps.push(now-previous);
        previous=now;
        if (clear.length===i && pack.every(e=>e.dead)) clear.push(performance.now()-start);
        if (performance.now()-start>3000) throw Error('Unresolved pack '+[i,pack.filter(e=>e.dead).length,heralds,st.dmg,st.activeAuras.has('herald_ice')]);
      }
      samples.push(...gaps);
      worst.push(Math.max(...gaps));
    }
    samples.sort((a,b)=>a-b);
    const round=n=>+n.toFixed(2);
    return {webgl:Engine3D.active, kills:s.tracker.kills.total, heralds, beams,
      iiq:r.mapStats.iiq+st.iiq,iir:r.mapStats.iir+st.iir,drops,rolls:audit.rolls,
      missing:audit.rewards.size, shrineGold,
      lastDropMs:lastDrop.map(round),
      frameMs:[0.5,0.95,0.99,1].map(q=>round(samples[Math.ceil(q*samples.length)-1])),
      frames:samples.length, over8:samples.filter(t=>t>8.5).length,over16:samples.filter(t=>t>16.8).length,
      castMs:casts.map(round),clearMs:clear.map(round),worstFramePerPack:worst.map(round)};
  });
  console.log(JSON.stringify(report));
  assert.deepEqual(errors,[]);
  assert.equal(report.webgl,true);
  assert.equal(report.kills,2000);
  assert.equal(report.heralds,2000);
  assert.ok(report.drops>0);
  assert.equal(report.missing,0);
  assert.equal(report.drops,report.rolls+report.shrineGold);
  assert.ok(report.beams>=100);
} finally {
  await browser?.close();
  await server.close();
}
