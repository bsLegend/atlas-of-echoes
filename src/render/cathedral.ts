import { border, center, extent } from '../data/hideout';
import { hardware, type Hardware, bronze, gold, iron } from './leagueHardware';
import { tau, type Point } from './leagueGeometry';
import { stainedGlass } from './cathedralGlass';

const ash=0x635f5e, pale=0x958676, dark=0x343139, lead=0x27334a;
const masonry=[0x66636a,0x726f72,0x615f66,0x797473,0x6a6770];
const bay=extent/6;

function blocks(k:Hardware,width:number,height:number) {
  k.box(dark,[0,height/2,-19],[width,height,34]);
  const rows=Math.round(height/17);
  for(let j=0;j<rows;j++){
    const h=height/rows;
    for(let i=0;i<width/48+(j%2);i++){
      const left=Math.max(0,i*48-j%2*24),right=Math.min(width,(i+1)*48-j%2*24);
      k.box(masonry[(i*13+j*7+i*j)%5],[(left+right-width)/2,(j+.5)*h,-2],
        [right-left-.55,h-.55,6],.6);
    }
  }
  for(const [y,h,d] of [[6,12,16],[15,5,21],[height-13,6,12],[height-6,9,20],[height,4,24]])
    k.box(h===5?bronze:pale,[0,y,1],[width,h,d],1);
}

// Two separate half arches keep a sharp Gothic apex and a rounded springline.
function archivolt(k:Hardware,x:number,y:number,z:number,r:number,h:number,rise:number,size:number,color:number) {
  for(const s of [-1,1]){
    const a=x+s*r;
    k.pin(color,[a,y,z],[a,y+h,z],size,size,false,16);
    k.strand(color,[[a,y+h,z],[x+s*r*.94,y+h+rise*.35,z],
      [x+s*r*.65,y+h+rise*.72,z],[x,y+h+rise,z]],size,false,12);
    for(const dy of [0,h-4,h]) k.pin(pale,[a,y+dy,z],[a,y+dy+3,z],size*1.35);
  }
}

function windowArt(rose:boolean,w:number,h:number,x:number,y:number,z:number) {
  const map=new THREE.CanvasTexture(stainedGlass(rose));
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  const panel=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshBasicMaterial({map,alphaTest:.3,toneMapped:false}));
  panel.position.set(x,y,z);
  return panel;
}

function lantern(k:Hardware,x:number,y:number,z:number) {
  k.strand(iron,[[x,y+24,z-25],[x,y+38,z-16],[x,y+38,z],[x,y+31,z]],2);
  k.pin(bronze,[x,y+12,z],[x,y+32,z],1.3);
  k.pin(0xb9edff,[x,y-9,z],[x,y+10,z],6,6,true,8);
  for(const s of [-1,1]){
    k.pin(gold,[x,y+s*10,z],[x,y+s*17,z],9,1);
    k.stud(gold,[x,y+s*18,z],2.3);
  }
  for(let j=0;j<6;j++){
    const a=tau*j/6;
    k.pin(iron,[x+6*Math.cos(a),y-10,z+6*Math.sin(a)],[x+6*Math.cos(a),y+10,z+6*Math.sin(a)],.74);
  }
}

function chapelRoof(){
  const k=hardware();
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const z=-61+s*(i+.5)*11;
      k.part(new THREE.BoxGeometry(bay,4,16).rotateX(s*.74).translate(0,272-i*10,z),i%2?lead:0x303e55);
    }
    for(let i=-5;i<=5;i++){
      const x=i*bay/10;
      k.pin(i%5?iron:pale,[x,280,-61],[x,219,-61+s*68],i%5?1.5:3.6);
    }
  }
  // Seal both gable ends so the aisle roofs have depth when viewed from the stairs.
  const end=new THREE.Shape();
  end.moveTo(-124,213);end.lineTo(-61,277);end.lineTo(3,213);end.closePath();
  for(const s of [-1,1]){
    const face=new THREE.ExtrudeGeometry(end,{depth:3,bevelThickness:1,bevelSize:1,bevelSegments:2});
    k.part(face.rotateY(-Math.PI/2).translate(s*(bay/2-2),0,0),ash);
    k.box(dark,[s*(bay/2-4),106,-73],[6,214,78],1);
  }
  k.pin(ash,[-bay/2,280,-61],[bay/2,280,-61],4);
  for(const x of [-bay/2,0,bay/2]){
    k.pin(bronze,[x,279,-61],[x,305,-61],2.7,.1);
    k.stud(gold,[x,294,-61],3);
  }
  return k.finish(.32);
}

function flyingButtress(){
  const k=hardware();
  k.box(ash,[0,68,0],[32,136,36],2);
  for(const [y,w] of [[6,46],[15,39],[94,38],[127,39],[135,42]]){
    k.box(pale,[0,y,0],[w,6,w],1.3);
  }
  for(const x of [-11,11]){
    k.pin(pale,[x,18,16],[x,92,16],3);
    k.pin(bronze,[x,98,16],[x,126,16],1.5);
  }
  k.pin(lead,[0,138,0],[0,211,0],23,.3,false,8);
  k.stud(gold,[0,212,0],3);
  for(const x of [-6,0,6]){
    k.strand(x?ash:pale,[[x,103,7],[x,139,27],[x,167,68],[x,180,118]],7);
    k.pin(pale,[x,138,9],[x,202,118],5);
  }
  for(let i=0;i<6;i++){
    const z=34+i*14;
    k.pin(ash,[0,136+i*7,z],[0,147+i*9,z],3);
  }
  return k.finish(.16);
}

function lancetBay(){
  const k=hardware();
  blocks(k,bay,214);
  for(const [r,z,w,col] of [[76,4,7,dark],[71,9,4,pale],[65,8,4,ash],[61,7,2,bronze]])
    archivolt(k,0,22,z,r,110,r*.97,w,col);
  for(let i=-1;i<=1;i++) archivolt(k,i*39,24,7,19,80,25,1.9,dark);
  k.ring(dark,[0,156,8],26,26,3);
  k.ring(bronze,[0,156,10],23,23,1.2);
  for(const s of [-1,1]) {
    const x=s*88;
    k.box(ash,[x,107,9],[16,214,21],2);
    for(const y of [16,25,126,133,203,212]) k.box(pale,[x,y,9],[19,5,26],1);
    k.pin(pale,[x,26,19],[x,124,19],3.5);
    k.pin(pale,[x,135,19],[x,203,19],3.5);
  }
  k.box(pale,[0,21,6],[151,6,21],1);
  const model=k.finish(.12);
  model.add(windowArt(false,122,174,0,111,4));
  return model;
}

function facade(){
  const k=hardware();
  blocks(k,bay*2,318);
  // A slate gable over the rose, with stepped stone coping.
  const gable=new THREE.Shape();
  gable.moveTo(-182,316);gable.lineTo(0,410);gable.lineTo(182,316);gable.closePath();
  k.part(new THREE.ExtrudeGeometry(gable,{depth:32,bevelSegments:2,bevelSize:2,bevelThickness:2}).translate(0,0,-33),dark);
  for(const s of [-1,1]){
    for(const z of [-25,5,11]) k.pin(z===11?bronze:pale,[s*190,314,z],[0,414,z],z===11?2:6);
    for(let i=0;i<9;i++){
      const x=s*(25+i*15);
      k.pin(ash,[x,320,1],[x,399-i*7.7,1],2);
    }
    for(const x of [115,143]){
      archivolt(k,s*x,20,7,12,80,24,3,pale);
      k.shard(bronze,[s*x,70,8],[6,33,5]);
    }
    lantern(k,s*92,82,39);
  }
  for(const [r,w,col] of [[102,7,dark],[97,4,pale],[91,4,ash],[86,2,gold],[82,3,dark],[55,1.7,bronze],[16,2,gold]])
    k.ring(col,[0,210,8],r,r,w);
  for(let j=0;j<12;j++){
    const a=tau*j/12;
    const point=(r:number,angle=a):Point=>[r*Math.sin(angle),210+r*Math.cos(angle),9];
    k.ring(dark,point(68),11.5,11.5,2);
    k.ring(gold,point(68),10,10,.75);
    for(const s of [-1,1]) k.strand(dark,[point(14),point(32,a+s*.237),point(47,a+s*.186),point(55)],1.9);
    k.stud(gold,point(95),3);
  }
  for(let j=0;j<4;j++) k.ring(j%2?bronze:pale,[0,357,5],28-j*4,28-j*4,2);
  k.shard(gold,[0,357,7],[9,21,4]);
  k.shard(gold,[0,357,7],[21,8,4]);
  k.pin(bronze,[0,410,0],[0,449,0],4,1);
  k.stud(gold,[0,448,0],4);
  // Pair of inset, studded walnut doors beneath the rose.
  for(let i=-5;i<5;i++){
    const x=(i+.5)*9;
    const h=95-Math.abs(x)*.68;
    k.box(i%2?0x493128:0x38242a,[x,h/2,4],[8.8,h,6],.65);
    for(const y of [19,58]) k.stud(gold,[x,y,10],1.4);
  }
  for(const s of [-1,1]){
    for(const y of [13,36,60]) k.box(iron,[s*23,y,8],[44,4,3],.65);
    for(const j of [0,1]) k.pin(bronze,[s*4,15+j*23,10],[s*42,36+j*23,10],1.3);
    k.ring(gold,[s*7,40,12],4,5,1.1);
  }
  for(let j=0;j<5;j++) archivolt(k,0,8,12+j*2,46+j*6,55,33+j*4,3.8,[bronze,dark,pale,ash,pale][j]);
  for(let j=0;j<5;j++) k.box(j%2?pale:ash,[0,1+j*1.65,37-j*6],[200-j*14,2.4,71-j*12],.8);
  // The archivolt and carved bosses frame the oculus in relief.
  for(const side of [-1,1]){
    k.strand(ash,[[side*110,28,8],[side*110,210,8],[side*96,274,8],
      [side*54,312,8],[0,332,8]],5);
    for(let j=0;j<10;j++){
      const a=j*.15;
      k.stud(pale,[side*105*Math.cos(a),210+102*Math.sin(a),11],3.4);
    }
  }
  const group=k.finish(.13);
  group.add(windowArt(true,168,168,0,210,4));
  return group;
}

function pinnacle(){
  const k=hardware();
  k.box(ash,[0,132,0],[46,264,52],3);
  for(const [y,r,h] of [[10,36,20],[23,33,6],[32,30,9],[151,30,6],[157,28,5],[238,29,6],[249,31,12],[261,34,8]]){
    k.box(pale,[0,y,0],[r*2,h,r*2],1.4);
  }
  for(const s of [-1,1]){
    for(const y of [36,161]) k.pin(pale,[s*18,y,26],[s*18,y+(y===36?112:74),26],4);
    k.pin(ash,[s*23,34,-23],[s*23,240,-23],5);
    k.pin(pale,[s*29,265,24],[s*29,323,24],7,.6);
    k.stud(gold,[s*29,324,24],2);
  }
  archivolt(k,0,43,27,12,72,23,3,dark);
  k.shard(bronze,[0,95,28],[7,38,5]);
  k.pin(dark,[0,265,0],[0,325,0],30,29,false,8);
  for(let i=0;i<8;i++){
    const a=tau*i/8;
    const p=(r:number,h:number):Point=>[r*Math.sin(a),h,r*Math.cos(a)];
    k.pin(pale,p(30,264),p(30,324),3);
    k.pin(pale,p(38,331),p(1,464),2,.5);
    for(let j=0;j<7;j++)k.stud(bronze,p(36-j*4.8,341+j*17),2.6-j*.2);
  }
  for(const y of [267,319,326,332]) k.pin(y===326?bronze:ash,[0,y,0],[0,y+5,0],35,37,false,8);
  k.pin(lead,[0,334,0],[0,463,0],37,1,false,8);
  k.pin(gold,[0,454,0],[0,487,0],2,.4);
  k.stud(gold,[0,466,0],4);
  return k.finish(.2);
}

function armillary(){
  const k=hardware();
  k.box(ash,[0,15,0],[48,30,48],2);
  for(const y of [4,28,35]) k.box(pale,[0,y,0],[53,5,53],1);
  k.loft(bronze,[[37,0,0,18,18],[42,0,0,15,15],[47,0,0,7,7],[58,0,0,5,5],[64,0,0,12,12]],.07);
  for(let i=0;i<5;i++) {
    const ring=new THREE.TorusGeometry(32+i*1.6,1.35,12,96);
    k.part(ring.rotateX(i*.63).rotateY(.42*i).translate(0,100,0),i%2?bronze:gold);
  }
  k.pin(gold,[-17,53,0],[17,147,0],1.5);
  k.oval(gold,[0,100,0],[9,9,9]);
  k.stud(0xc3eeff,[17,147,0],3,true);
  return k.finish(.65);
}

function gallery(){
  const k=hardware();
  for(let i=-4;i<=4;i++){
    const x=i*20;
    k.loft(ash,[[5,x,0,8,8],[9,x,0,6,6],[14,x,0,3,3],[23,x,0,5,5],[31,x,0,3,3],[35,x,0,7,7]]);
  }
  for(const [y,h,d] of [[-26,56,24],[4,6,27],[35,4,19],[40,6,24]]) k.box(y===40?pale:ash,[0,y,0],[bay,h,d],1.2);
  return k.finish(.1);
}

// The outer walks sit outside the editor bounds. The low front rail keeps the player visible.
let hall;
export function cathedral(){
  if(hall) return hall;
  hall=new THREE.Group();
  const window=lancetBay(), tower=pinnacle(), sphere=armillary(), rail=gallery();
  const roof=chapelRoof(), buttress=flyingButtress();
  const mid=border+extent/2, far=border+extent;
  function place(model,x:number,z:number,angle=0,scale=1,y=0){
    const instance=model.clone();
    instance.position.set(x,y,z); instance.rotation.y=angle;
    instance.scale.setScalar(scale);hall.add(instance);
  }
  place(facade(),mid,border-24);
  for(const s of [-1,1]){
    const x=mid+s*(extent/2+27);
    for(const i of [1.5,2.5]){
      place(window,mid+s*bay*i,border-24);
      place(roof,mid+s*bay*i,border-24);
    }
    place(tower,mid+s*bay*2,border-16,0,.68);
    place(sphere,mid+s*bay*1.52,border-84,0,.7,270);
    place(tower,mid+s*176,border-8);
    place(tower,x,border-4,0,.79);
    for(let i=0;i<6;i++) {
      const z=border+(i+.5)*bay;
      if(i<5){
        place(window,x,z,-s*Math.PI/2);
        place(roof,x,z,-s*Math.PI/2);
        place(buttress,x+s*122,z-bay/2,-s*Math.PI/2);
      }
      else place(rail,x,z,-s*Math.PI/2);
      if(i===2 || i===4)place(tower,x,border+i*bay,-s*Math.PI/2,.67);
    }
    for(const i of [1.5,2.5])place(rail,mid+s*bay*i,far+18);
    for(const i of [1,3])place(sphere,mid+s*bay*i,far+24);
  }
  // A low brass rim and set stones pick up reflections above the painted chart.
  const inlay=hardware();
  for(const r of [56,182,193,213,220]){
    inlay.part(new THREE.TorusGeometry(r,r===213?2.5:.85,12,256)
      .rotateX(Math.PI/2).translate(center,.4,center),r===213?bronze:gold);
  }
  for(let i=0;i<12;i++){
    const a=i*tau/12,x=center+213*Math.cos(a),z=center+213*Math.sin(a);
    inlay.part(new THREE.CylinderGeometry(11,14,2,24).translate(x,1.3,z),bronze);
    inlay.part(new THREE.CylinderGeometry(9,10,1,24).translate(x,2.4,z),lead);
    inlay.oval(i%3?0x71b5e8:0xffe6a8,[x,3,z],[4,2,4],true);
  }
  hall.add(inlay.finish(.58));
  const stairs=hardware();
  stairs.box(dark,[mid,-34,mid],[extent+42,66,extent+42],3);
  for(const s of [-1,1]) {
    stairs.box(ash,[mid+s*(extent/2+12),-5,mid],[25,10,extent],1);
    stairs.box(ash,[mid,-5,mid+s*(extent/2+12)],[extent,10,25],1);
  }
  for(let j=0;j<10;j++) stairs.box(j%2?ash:pale,[mid,-3-j*4,far+j*13+6],[384+j*5,6,15],1);
  hall.add(stairs.finish(.1));
  // Local halos for the door lamps. No dynamic lights are needed on map transitions.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const g=canvas.getContext('2d');
  const halo=g.createRadialGradient(64,64,0,64,64,64);
  halo.addColorStop(0,'#e1faff');halo.addColorStop(.24,'#81aaff88');halo.addColorStop(1,'#693fff00');
  g.fillStyle=halo;g.fillRect(0,0,128,128);
  const lamp=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(canvas),blending:THREE.AdditiveBlending,depthWrite:false});
  for(const side of [-1,1]){
    const sprite=new THREE.Sprite(lamp);
    sprite.position.set(mid+side*92,83,border+25);
    sprite.scale.setScalar(103);
    hall.add(sprite);
  }
  return hall;
}
