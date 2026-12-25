// node scripts/sculpt/bake.mjs [names...]
// Meshes every sculpture, derives its levels of detail and writes gzip-packed
// geometry to public/assets/models. Each model runs in its own worker.
import {Worker,isMainThread,workerData} from 'node:worker_threads';
import fs from 'node:fs';import os from 'node:os';import {gzipSync} from 'node:zlib';import {fileURLToPath} from 'node:url';
import {bake} from './sdf.mjs';import {simplify} from './simplify.mjs';
import * as classes from './heroes.mjs';import {ascendancies} from './ascendancies/index.mjs';import * as figures from './mobs.mjs';import * as gatekeepers from './gatekeepers.mjs';import {kit as scenery} from './props.mjs';import {stations} from './stations.mjs';import {surroundings} from './surroundings.mjs';import {realms} from './realms.mjs';import {campaign} from './campaign.mjs';
const heroes={...classes,...ascendancies};
const helpers=['lit','gem','crystal','wing','robed','warlord','crawler'],mobs=Object.fromEntries(Object.entries({...figures,...gatekeepers}).filter(([n])=>!helpers.includes(n)));
const kit={...scenery,...stations,...surroundings,...realms,...campaign};
const dir=fileURLToPath(new URL('../../public/assets/models/',import.meta.url));
const align=v=>v+3&~3;
function pack(levels,bones){
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<levels[0].pos.length;i++){lo[i%3]=Math.min(lo[i%3],levels[0].pos[i]);hi[i%3]=Math.max(hi[i%3],levels[0].pos[i]);}
  const chunks=[];let o=0;const put=a=>{const at=o,b=Buffer.alloc(align(a.byteLength));Buffer.from(a.buffer,a.byteOffset,a.byteLength).copy(b);chunks.push(b);o+=b.length;return at;};
  const lods=levels.map(m=>{const n=m.pos.length/3,wide=n>65535;
    const pos=Uint16Array.from(m.pos,(v,i)=>(v-lo[i%3])/(hi[i%3]-lo[i%3])*65535+.5),nor=Int8Array.from(m.nor,v=>Math.max(-1,Math.min(1,v))*127);
    return {n,t:m.idx.length,wide,pos:put(pos),nor:put(nor),col:put(m.col),mat:put(m.mat),joi:put(m.joi),wei:put(m.wei),idx:put(wide?m.idx:Uint16Array.from(m.idx))};});
  let js=Buffer.from(JSON.stringify({bones,lo,hi,lods}));js=Buffer.concat([js,Buffer.alloc(align(js.length)-js.length,32)]);
  const l=Buffer.alloc(4);l.writeUInt32LE(js.length);return gzipSync(Buffer.concat([l,js,...chunks]),{level:9});
}
if(isMainThread){
  const all=[...Object.keys(heroes),...Object.keys(mobs),...Object.keys(kit)],q=process.argv[2]?process.argv.slice(2):all;let total=0;
  fs.mkdirSync(dir,{recursive:true});
  const run=()=>{const n=q.shift();if(!n)return;const w=new Worker(new URL(import.meta.url),{workerData:n});w.on('message',b=>total+=b);w.on('error',e=>{console.log('FAILED',n,e);process.exitCode=1;});w.on('exit',run);};
  for(let i=0,n=Math.min(7,Math.max(1,os.cpus().length>>1),q.length);i<n;i++)run();
  process.on('exit',()=>console.log('total',(total/1e6).toFixed(2)+' MB'));
}else{
  const {parentPort}=await import('node:worker_threads');
  const n=workerData,t=Date.now(),hero=n in heroes,prop=n in kit,{bones,pieces,boss,cell,tris}=(heroes[n]||mobs[n]||kit[n])();
  const full=bake(pieces,bones,cell??(hero?1.75:1.5));
  if(!full.pos.every(Number.isFinite)||!full.nor.every(Number.isFinite))throw Error(n+' has invalid vertices: check for roots or powers of negative numbers');
  // Triangle budgets: close-up, normal zoom, full zoom-out, shadows.
  const want=tris?tris:hero?[42000,14000,4200,1500]:n.startsWith('st_')?[n==='st_vendor'?36000:24000]:prop?[9000,2600,700]:boss?[26000,9000,3000,1200]:[14000,5000,1700,700];
  const levels=[];let m=full;for(const k of want){if(m.idx.length/3>k)m=simplify(m,k);levels.push(m);}
  const b=pack(levels,bones);fs.writeFileSync(dir+n+'.bin',b);parentPort.postMessage(b.length);
  console.log(n.padEnd(14),(full.idx.length/3+'').padStart(7),'->',levels.map(l=>l.idx.length/3).join(' / '),(b.length/1e3|0)+' KB',Date.now()-t+'ms');
}
