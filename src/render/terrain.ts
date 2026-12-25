import { surroundings } from '../data/surroundings';
import { TILE_SIZE as tile } from '../data/constants';
import marks from './sigils.json';
import { runtime } from '../state/store';

// Surface, border silhouette, weathered stone, secondary material, highlights.
export const landscapes: Record<string, string[]> = {
  dunes: ['sand','strata','#916540','#cb9154','#ffdc91'],
  jungle_valley: ['loam','fern','#354837','#397a48','#bbda63'],
  strand: ['sand','reef','#535665','#577f81','#95d5cb'],
  crimson_temple: ['marble','spire','#48243a','#ae7950','#ff365c'],
  burial_chambers: ['loam','grave','#47473e','#a09576','#b6cb79'],
  city_square: ['marble','ruin','#66605a','#b79e75','#91bdcb'],
  mesa: ['clay','strata','#813e30','#c16038','#f5a956'],
  toxic_sewer: ['marble','reef','#33463e','#628735','#c1ef42'],
  cemetery: ['loam','grave','#3c424c','#827d73','#b9cccc'],
  defiled_cathedral: ['marble','spire','#323047','#847e92','#c07dfb'],
  beach: ['sand','reef','#746253','#698d85','#ffb686'],
  tropical_island: ['sand','fern','#594e38','#288064','#dfdb68','#b3a06c'],
  canyon: ['clay','strata','#723f29','#b26c3c','#ffc272'],
  atoll: ['sand','ice','#325469','#5e98ad','#bbffff'],
  shore: ['sand','reef','#485565','#4b8793','#b2dfef'],
  park: ['loam','fern','#415132','#719443','#efbc67'],
  promenade: ['marble','ruin','#635c54','#c5b495','#71bab9'],
  glacier: ['ice','ice','#467496','#67bada','#deffff'],
  underground_sea: ['ice','reef','#22374b','#236b82','#5bdcc9'],
  ashen_wood: ['clay','snag','#382c31','#70453b','#ff6c30'],
  overrealm: ['marble','spire','#383663','#716cc0','#bdfaff'],
  breach_domain: ['clay','ice','#4b4656','#85779c','#d58cff','#5f5a6b'],
  glasswake: ['marble','spire','#4d6d6b','#c98a78','#8dffe0'],
  legion_domain: ['marble','ruin','#7a6248','#c79a5c','#ffd873','#9a8a72'],
  depths: ['clay','reef','#343c44','#5f7368','#a1ff58','#474d52'],
  vault: ['polished','ruin','#c9b795','#da9735','#ffdc91','#2b2e35'],
  simulacrum: ['loam','snag','#29283c','#78738f','#cbcede','#565467'],
  mirage: ['sand','spire','#635166','#e9ad67','#42eee4','#a17b71'],
  echo_usurpers: ['marble','ruin','#4c4a58','#a8707c','#ff9aa8','#6c6674'],
  echo_maw: ['loam','fern','#3a443a','#3a8a72','#8dffb4','#4c5042'],
  echo_engine: ['clay','ruin','#4a453f','#b98a3c','#ffb347','#5e564c'],
  echo_convoy: ['clay','snag','#40383d','#8f3a42','#ff4a55','#564b4e'],
  echo_pinnacle: ['marble','spire','#2c2a4c','#6d5bd0','#c4b5fd','#3c3a62'],
  echo_fog: ['ice','ice','#3f4060','#8f8cc0','#e9e4ff','#3a3b54'],
  forgotten_grove: ['loam','fern','#3f5140','#2c8a72','#86f7e2','#4d5b42'],
  shattered_sanctum: ['marble','spire','#8d8069','#c9a24c','#ffdf9c','#a69a84'],
  emberfall_depths: ['clay','snag','#2e2526','#6e3a26','#ff7a30','#544642'],
  frostbound_ruins: ['ice','ice','#5f88a8','#9cc6e0','#e6f7ff'],
  astral_fracture: ['clay','ice','#46406a','#6a5cb0','#9ad4ff','#5a5478'],
  ...Object.fromEntries(['#9cc9ff','#7dffc0','#ffd76a','#ff6a52','#c48aff','#ffe39a'].map((glint,i)=>['crucible_'+i,['marble','spire','#4c485e','#b58f4a',glint,'#6c687c']]))
};

export const coastalMaps=new Set(['strand','shore','beach','tropical_island','atoll']);

function randomStream(seed:number) {
  return () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
}

export function landscapeId() {
  if(runtime.mode==='hideout') return 'hideout';
  if(runtime.inAbyssDepths) return 'depths';
  if(runtime.inOutlawVault) return 'vault';
  if(runtime.leagues?.delirium?.mode==='arena') return 'simulacrum';
  if(runtime.overrealm) return 'overrealm';
  if(runtime.mirage) return 'mirage';
  if(runtime.biome?.id==='celestial_crucible') return 'crucible_'+(runtime.campaign?.chart ?? 0);
  return runtime.biome?.id || 'overrealm';
}

const realmSeals:Record<string,string> = {
  breach_domain: marks.purple, legion_domain: marks.swords, depths: marks.green,
  overrealm: marks.time, vault: marks.lock, simulacrum: marks.ghost, mirage: marks.mirror, glasswake: marks.burst
};

const span = tile * 12;
let lastSurface: HTMLCanvasElement;
export function ground(id:string) {
  if (lastSurface?.id === id) return lastSurface;
  const [surface,,stone,secondary,glint] = landscapes[id] || landscapes.overrealm;
  const floor = landscapes[id]?.[5] || runtime.biome?.floor || "#282943";
  const base = Array.isArray(floor) ? floor[1] : floor;
  const c = document.createElement('canvas');
  c.id = id;
  c.width = c.height = span;
  const g = c.getContext('2d');
  const rand = randomStream(parseInt(stone.slice(1),16));
  g.fillStyle = base;
  g.fillRect(0,0,span,span);
  // Wrapped value noise at five scales, from large patches of sediment to grit.
  const pixels = g.getImageData(0,0,span,span);
  const height = new Float32Array(span*span);
  for (const n of [4,12,32,96,256]) {
    const field = Float32Array.from({length:n*n},()=>rand()-.5);
    for (let y=0;y<span;y++) {
      const v=y*n/span, row=Math.floor(v), fy=v-row;
      for (let x=0;x<span;x++) {
        const u=x*n/span, col=Math.floor(u), fx=u-col;
        const a=row*n, b=(row+1)%n*n, k=(col+1)%n;
        height[y*span+x] += ((field[a+col]*(1-fx)+field[a+k]*fx)*(1-fy)
          +(field[b+col]*(1-fx)+field[b+k]*fx)*fy) * (n<32 ? .39 : .22);
      }
    }
  }
  height.forEach((h,i)=>{
    const wave = surface==='sand' ? .06*Math.sin(i%span*.04+Math.floor(i/span)*.19+5*h) : 0;
    for(let j=0;j<3;j++) pixels.data[i*4+j] *= .87+h+wave+(rand()-.5)*.11;
  });
  g.putImageData(pixels,0,0);
  if (surface==='marble') {
    for(let y=0;y<span;y+=48) for(let x=-(y%96);x<span;x+=96) {
      g.fillStyle = rand()<.5 ? '#0000001c' : '#fff1cb0b';
      g.strokeStyle='#09071377';
      g.beginPath(); g.roundRect(x+1,y+1,94,46,5); g.fill(); g.stroke();
      g.fillStyle='#ffe4c129'; g.fillRect(x+6,y+2,84,1);
    }
    g.save(); g.translate(span/2,span/2);
    g.strokeStyle=secondary+'80'; g.lineWidth=2;
    for(const radius of [44,52,124,143,147]) {
      g.beginPath(); g.arc(0,0,radius,0,2*Math.PI); g.stroke();
    }
    for(let i=0;i<24;i++) {
      g.rotate(Math.PI/12); g.beginPath(); g.moveTo(-6,132); g.lineTo(0,138); g.lineTo(6,132);
      if(i%3===0) g.lineTo(0,54);
      g.closePath(); g.stroke();
    }
    g.restore();
  }
  if (surface==='polished') for(let y=0;y<span;y+=64) for(let x=0;x<span;x+=64) {
    g.fillStyle=(x+y)/64%2 ? stone+'66' : '#00000030';
    g.fillRect(x+1,y+1,62,62);
    g.fillStyle='#ffffff18'; g.fillRect(x+1,y+1,62,1);
  }
  for(let i=0;i<85 && surface!=='polished';i++) {
    let x=rand()*span,y=rand()*span;
    if(surface==='ice'||surface==='clay'||surface==='marble') {
      g.strokeStyle=surface==='ice' ? glint+'65' : '#160f1c47';
      g.lineWidth=rand()*1.8;
      g.beginPath(); g.moveTo(x,y);
      const dir=rand()*6.28;
      for(let j=0;j<7;j++){
        x+=Math.cos(dir)*11+rand()*19-9; y+=Math.sin(dir)*11+rand()*19-9;
        g.lineTo(x,y);
      }
      g.stroke();
    }
    for(let k=0;k<23;k++){
      const px=x+rand()*52-26,py=y+rand()*30-15;
      const r=rand()**3*(surface==='loam'?8:4)+.6;
      g.fillStyle=(k%3===0?glint:stone)+'68';
      g.beginPath(); g.ellipse(px,py,r,r*.44,rand()*3,0,Math.PI*2); g.fill();
    }
  }
  const seal = realmSeals[id];
  if (seal) {
    // Inlay the realm emblem and its orbit into the ground, below combat telegraphs.
    g.save();
    g.translate(span/2,span/2);
    g.strokeStyle=glint+'54';
    g.lineWidth=1.5;
    for(const radius of [65,70,100]){
      g.beginPath(); g.arc(0,0,radius,0,Math.PI*2); g.stroke();
    }
    for(let i=0;i<32;i++){
      g.rotate(Math.PI/16);
      g.beginPath();g.moveTo(-3,74);g.lineTo(0,i%4===0?112:87);g.lineTo(3,74);g.stroke();
    }
    g.scale(3.2,3.2); g.translate(-12,-12);
    g.fillStyle=glint+'46';
    g.fill(new Path2D(seal),'evenodd');
    g.restore();
  }
  return lastSurface=c;
}

type Place = (shape:string,x:number,z:number,y:number,w:number,h:number,d:number,color:string,angle:number,lean:number)=>void;

// Both renderers sample the same border, including across chunk seams.
function outcrop(tx:number,tz:number,id:string,place:Place) {
  // Open water has no rim of rock.
  if(surroundings[id]?.style==='sea') return;
  const {grid,mapW:w,mapH:h}=runtime;
  const i=tz*w+tx;
  if(tx<0||tz<0||tx>=w||tz>=h||grid[i] || !(grid[i-1]||grid[i+1]||grid[i-w]||grid[i+w])) return;
  const [,kind,stone,trim,light]=landscapes[id] || landscapes.overrealm;
  const rand=randomStream(Math.imul(i+1,2654435761));
  const x=(tx+.4+rand()*.2)*tile,z=(tz+.4+rand()*.2)*tile;
  const top=(grid[i-w] ? 22 : 34)+rand()*22;
  const angle=rand()*6.28;
  // A second, darker shelf softens the transition into the unmapped void.
  const dx=Number(grid[i-1]===1)-Number(grid[i+1]===1);
  const dz=Number(grid[i-w]===1)-Number(grid[i+w]===1);
  if ((dx||dz) && !grid[i+dx+dz*w] && !grid[i+2*(dx+dz*w)]) {
    place('rock',x+dx*45,z+dz*45,-5,49,top*.78,47,stone,angle+.4,.14);
    if(rand()<.52) place('rock',x+dx*72,z+dz*72,-5,34,top*.54,31,stone,angle,.12);
  }
  place('rock',x,z,-4,45,top,42,stone,angle,0);
  for(let j=0;j<5;j++){
    const a=angle+j*1.257, r=8+rand()*15;
    place('rock',x+Math.sin(a)*31,z+Math.cos(a)*31,-2,r,r*(.5+rand()),r*.84,j%3?stone:trim,a,.12);
  }
  if(kind==='strata'){
    for(let j=0;j<3;j++) place('rock',x,z,top-12+j*9,37-j*4,12,31-j*3,j===1?stone:trim,angle+j*.09,.05);
  } else if(kind==='fern'||kind==='snag'){
    if(rand()<.38) {
      place('stem',x,z,top-10,9,47,9,'#432f28',angle,.1);
      for(let j=0;j<4;j++) place('stem',x,z,top+j*7,4,36,4,'#56392b',angle+j*2,.94);
    }
    const count=kind==='snag'?3:7+Math.floor(rand()*7);
    for(let j=0;j<count;j++) place('leaf',x,z,top-9,6,26+rand()*29,4,j%4?trim:light,angle+j*2.4,.4+rand());
  } else if(kind==='reef'||kind==='ice'){
    const count=2+Math.floor(rand()*6);
    for(let j=0;j<count;j++) place('shard',x+rand()*26-13,z+rand()*26-13,top-14,6+rand()*9,
      (kind==='ice'?74:35)*(.44+rand()*.8),9,j===1?light:trim,angle+j,.12+j*.16);
  } else if(rand()<.14){
    // Occasional fans of fractured slate and mineral seams among the rubble.
    const count=2+Math.floor(rand()*3);
    for(let j=0;j<count;j++){
      const a=angle+j*.45;
      place('slate',x+Math.cos(a)*12,z+Math.sin(a)*12,top-11,13+rand()*12,
        (kind==='grave'?30:42)+rand()*16,5+rand()*4,j===0?trim:stone,a,.55+j*.24);
    }
    if(kind==='spire') place('shard',x,z,top-8,5,32,5,light,angle,.12);
  }
}

export function paintBorder(g:CanvasRenderingContext2D,id:string,left:number,top:number,size:number){
  g.save(); g.translate(-left*tile,-top*tile);
  const draw:Place=(shape,x,z,y,w,h,d,color,angle,lean)=>{
    g.save(); g.translate(x,z-y*.32); g.rotate(angle);
    const reach=h*Math.sin(lean);
    g.fillStyle='#09081288';
    g.beginPath(); g.ellipse(-reach/2,0,w+Math.abs(reach)/2,d,0,0,Math.PI*2); g.fill();
    g.fillStyle=color;
    g.beginPath();
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      g.lineTo(Math.cos(a)*w-(j===4?reach:0),Math.sin(a)*d-h*.18);
    }
    g.closePath();g.fill();
    g.strokeStyle=shape==='rock'?'#ffffff24':'#ffffff50';g.stroke();g.restore();
  };
  for(let z=top-2;z<top+size+2;z++) for(let x=left-2;x<left+size+2;x++) outcrop(x,z,id,draw);
  g.restore();
}
