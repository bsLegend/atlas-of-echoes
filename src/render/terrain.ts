import { TILE_SIZE as tile } from '../data/constants';
import marks from './sigils.json';
import { runtime } from '../state/store';

// Surface, border silhouette, weathered stone, secondary material, highlights.
const landscapes: Record<string, string[]> = {
  dunes: ['sand','strata','#916540','#cb9154','#ffdc91'],
  jungle_valley: ['loam','fern','#354837','#397a48','#bbda63'],
  strand: ['sand','reef','#535665','#577f81','#95d5cb'],
  crimson_temple: ['marble','spire','#48243a','#ae7950','#ff365c'],
  burial_chambers: ['loam','grave','#47473e','#a09576','#b6cb79'],
  city_square: ['marble','pillar','#66605a','#b79e75','#91bdcb'],
  mesa: ['clay','strata','#813e30','#c16038','#f5a956'],
  toxic_sewer: ['marble','reef','#33463e','#628735','#c1ef42'],
  cemetery: ['loam','grave','#3c424c','#827d73','#b9cccc'],
  defiled_cathedral: ['marble','spire','#323047','#847e92','#c07dfb'],
  beach: ['sand','reef','#746253','#698d85','#ffb686'],
  tropical_island: ['sand','fern','#594e38','#288064','#dfdb68'],
  canyon: ['clay','strata','#723f29','#b26c3c','#ffc272'],
  atoll: ['sand','ice','#325469','#5e98ad','#bbffff'],
  shore: ['sand','reef','#485565','#4b8793','#b2dfef'],
  park: ['loam','fern','#415132','#719443','#efbc67'],
  promenade: ['marble','pillar','#635c54','#c5b495','#71bab9'],
  glacier: ['ice','ice','#467496','#67bada','#deffff'],
  underground_sea: ['ice','reef','#22374b','#236b82','#5bdcc9'],
  ashen_wood: ['clay','snag','#382c31','#70453b','#ff6c30'],
  overrealm: ['marble','spire','#383663','#716cc0','#bdfaff'],
  breach_domain: ['ice','ice','#412354','#9339a6','#ec90ff'],
  legion_domain: ['marble','pillar','#63442f','#bb7932','#ffd873'],
  depths: ['ice','reef','#15372d','#28785b','#a1ff58','#244438'],
  vault: ['marble','pillar','#484153','#da9735','#ffdc91','#62503d'],
  simulacrum: ['loam','snag','#29283c','#78738f','#cbcede','#565467'],
  mirage: ['sand','spire','#635166','#e9ad67','#42eee4','#a17b71'],
  hideout: ['marble','pillar','#253655','#86765a','#98d5ff']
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
  return runtime.biome?.id || 'overrealm';
}

const realmSeals:Record<string,string> = {
  breach_domain: marks.purple, legion_domain: marks.swords, depths: marks.green,
  overrealm: marks.time, vault: marks.lock, simulacrum: marks.ghost, mirage: marks.mirror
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
  for(let i=0;i<85;i++) {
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
  } else if(rand()<.53){
    const tall=kind==='grave'?28:46+rand()*22;
    const r=kind==='grave'?11:16;
    place('pillar',x,z,top-10,r,tall,r,stone,angle,0);
    for(const y of [top-10,top-5,top+tall-13]) place('band',x,z,y,r+3,4,r+3,trim,angle,0);
    if(kind==='spire') place('shard',x,z,top+tall-9,14,34,14,trim,angle,0);
    if(kind==='grave') place('stem',x-15,z,top+7,4,30,4,trim,0,-Math.PI/2);
    place('shard',x,z+14,top+tall*.38,4,12,4,light,0,0);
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

export function buildTerrain(group,id:string) {
  const {mapW:w,mapH:h,grid}=runtime;
  if(id!=='hideout'){
    const texture=new THREE.CanvasTexture(ground(id));
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.repeat.set(w/12,h/12); texture.colorSpace=THREE.SRGBColorSpace;
    texture.anisotropy=4;
    const plane=new THREE.PlaneGeometry(w*tile,h*tile,w*2,h*2);
    const coast=coastalMaps.has(id);
    const colors=[];
    for(let y=0;y<=h*2;y++) for(let x=0;x<=w*2;x++){
      let weight=0;
      for(const dy of [-1,0]) for(const dx of [-1,0]) weight+=Number(grid[((y+dy)>>1)*w+((x+dx)>>1)]===1);
      const v=.013+.245*weight;
      if(!weight && coast){
        const ripple=.8+.2*Math.sin(y*3+x*.6+Math.sin(x*.45));
        colors.push(.02*ripple,.24*ripple,.48*ripple);
      } else colors.push(v,v,v);
    }
    plane.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    const mesh=new THREE.Mesh(plane,new THREE.MeshStandardMaterial({map:texture,vertexColors:true,roughness:.94}));
    mesh.rotation.x=-Math.PI/2; mesh.position.set(w*tile/2,0,h*tile/2);mesh.receiveShadow=true;
    group.add(mesh);
  }
  // Loft irregular cross sections. Radii are normalized, heights run from foot to tip.
  const profiles={
    rock:[[0,.96],[.58,1],[.89,.82],[1,.53]],
    leaf:[[0,.12],[.45,1],[.76,.7],[1,.01]],
    stem:[[0,1],[.7,.58],[1,.27]],
    shard:[[0,.68],[.64,1],[1,.01]],
    pillar:[[0,1],[.16,.85],[.85,.78],[1,1]],
    band:[[0,.9],[.35,1],[.8,1],[1,.89]]
  };
  const batches=new Map<string, {matrix:any,color:any}[]>();
  const obj=new THREE.Object3D();
  const place:Place=(shape,x,z,y,w,h,d,color,a,lean)=>{
    obj.position.set(x,y,z); obj.rotation.set(0,a,lean,'YXZ'); obj.scale.set(w,h,d); obj.updateMatrix();
    if(!batches.has(shape)) batches.set(shape,[]);
    const tint=new THREE.Color(color).multiplyScalar(.84+.32*Math.sin(x*7+z));
    batches.get(shape).push({matrix:obj.matrix.clone(),color:tint});
  };
  for(let z=0;z<h;z++) for(let x=0;x<w;x++) outcrop(x,z,id,place);
  for(const [shape,items] of batches){
    const points=[],indices=[],colors=[];
    const sides=shape==='rock'?9:shape==='leaf'?4:shape==='shard'?6:12;
    const rings=profiles[shape];
    rings.forEach(([y,r],j)=>{
      for(let i=0;i<sides;i++){
        const a=i*Math.PI*2/sides;
        const radius=shape==='rock'?r*(1+.13*Math.cos(i*13.9+j)):r;
        points.push(Math.cos(a)*radius-(shape==='leaf'?y*y*.95:0),y,Math.sin(a)*radius);
        const shade=.34+y*.86; colors.push(shade,shade,shade);
        const p=j*sides+i,q=j*sides+(i+1)%sides;
        if(j) indices.push(p-sides,p,q,q,q-sides,p-sides);
        if(j===rings.length-1 && i>0 && i<sides-1) indices.push(j*sides,q,p);
      }
    });
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(indices); geo.computeVertexNormals();
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:shape==='rock'||shape==='shard',
      roughness:shape==='shard'?.31:.86,metalness:shape==='band'?.58:.04});
    // Bound each batch spatially so distant walls are culled in the camera and shadow passes.
    const sectors=new Map<number,typeof items>();
    for(const item of items){
      const e=item.matrix.elements;
      const sector=Math.floor(e[12]/1024)+Math.floor(e[14]/1024)*Math.ceil(w*tile/1024);
      if(!sectors.has(sector)) sectors.set(sector,[]);
      sectors.get(sector).push(item);
    }
    for(const sector of sectors.values()){
      const mesh=new THREE.InstancedMesh(geo,mat,sector.length);
      sector.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
    }
  }
}
