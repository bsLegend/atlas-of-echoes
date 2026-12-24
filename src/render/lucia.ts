import { hardware, bronze, gold, type Hardware } from './leagueHardware';
import { type Point, tau } from './leagueGeometry';
import { courtAngle } from '../data/arcana';

const skin=0xf6b69f, velvet=0x32154d, violet=0x56237e, satin=0x8241a3;
const locks=[0x694783,0x966aae,0xb789cd,0xe0b7f4];
function jewel(k:Hardware,[x,y,z]:Point,s:number){
  k.shard(gold,[x,y,z],[s*.73,s*1.35,s*.48]);
  k.shard(0xa34bcb,[x,y,z+s*.24],[s*.52,s,s*.41]);
  k.stud(0xffdfad,[x-s*.13,y+s*.27,z+s*.61],s*.12,true);
}
function star(k:Hardware,[x,y,z]:Point,s:number){
  k.shard(gold,[x,y,z],[s*.24,s,s*.18]);
  k.shard(gold,[x,y,z],[s*.76,s*.22,s*.18]);
  k.stud(0xffdfa0,[x,y,z+s*.15],s*.16,true);
}

// Hand-painted facial features mapped across the cheeks, nose and jaw.
function complexion(){
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=800;
  const c=canvas.getContext('2d')!;
  c.translate(320,400);c.scale(4,4);
  const base=c.createRadialGradient(-5,5,14,0,0,87);
  base.addColorStop(0,'#ffdebc');base.addColorStop(.64,'#f8bea9');base.addColorStop(1,'#b26072');
  c.fillStyle=base;c.fillRect(-80,-100,160,200);
  function paint(d:string,color:string,w=0){
    const p=new Path2D(d);
    if(w){c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.stroke(p);}
    else {c.fillStyle=color;c.fill(p);}
  }
  function blush(x:number,y:number,r:number,h:number,col:string){
    c.save();c.translate(x,y);c.scale(r,h);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  function dot(x:number,y:number,r:number,color:string){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    blush(38,25,34,17,'#e4456266');blush(29,-2,31,16,'#84254ccc');
    blush(27,9,24,10,'#962f5166');
    paint('M8 -19 Q22 -32 51 -24 Q31 -26 18 -19 Q9 -14 8 -19','#56324f');
    paint('M11 1 Q26 -12 47 -5','#813857',1.45);
    paint('M10 8 Q26 -5 46 0 Q33 21 10 8','#fff3ed');
    c.save();c.clip(new Path2D('M10 8 Q26 -5 46 0 Q33 21 10 8'));
    dot(25,6,10.3,'#21152e');dot(25,7,8.6,'#653881');dot(25,9,7,'#ad60d8');
    dot(25,5,5.7,'#1c102a');dot(21,3,2.6,'white');dot(28,10,1.3,'#ffdfaa');
    c.restore();
    paint('M9 10 Q22 -8 42 -3 L52 -8 L48 -2 L55 -4 Q48 4 41 5 Q28 -2 9 10','#291328');
    paint('M44 4 Q38 13 28 13','#6e2643',1.4);
    paint('M11 13 Q20 17 26 15','#ffe4d1',1.2);
    paint('M1 33 Q4 35 7 32','#ad5056',1.15);
    c.restore();
  }
  blush(0,30,11,6,'#f16a6790');blush(-2,27,4,3,'#fff6d8ff');
  blush(0,54,18,6,'#a2385066');
  paint('M-20 45 Q-12 46 -5 44 L0 46 L5 44 Q13 46 20 44 Q2 66 -20 45','#c3395a');
  paint('M-21 44 Q0 54 21 43 Q4 59 -21 44','#6b1a3b');
  blush(0,53,10,2,'#ffbab3fb');
  paint('M-7 52 Q-3 54 3 52','#ffded0',1.4);
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

function face(){
  // Cross sections from chin to crown: height, half width, depth and forward offset.
  const shape=[[-78,1,1,43],[-74,15,16,39],[-64,31,30,30],[-48,45,43,22],
    [-25,58,56,12],[0,62,62,5],[30,64,66,2],[54,59,61,0],[75,41,44,0],[87,1,2,0]];
  const spline=new THREE.CatmullRomCurve3(shape.map(([y,x,z])=>new THREE.Vector3(x,y,z)));
  const geo=new THREE.PlaneGeometry(1,1,96,64),{position,uv}=geo.attributes;
  for(let i=0;i<position.count;i++){
    const u=uv.getX(i),v=uv.getY(i),a=(u-.5)*tau,p=spline.getPoint(v);
    const j=Math.min(8,Math.floor(v*9)),f=v*9-j;
    const x=p.x*Math.sin(a),y=p.y;
    let z=p.z*Math.cos(a)+shape[j][3]*(1-f)+shape[j+1][3]*f;
    if(Math.cos(a)>0){
      const mound=(dx:number,dy:number,w:number,h:number)=>Math.exp(-(((Math.abs(x)-dx)/w)**2+((y-dy)/h)**2));
      z+=11*mound(0,-29,7,8)+6*mound(0,-14,6,21)-3*mound(27,-5,18,11)+3*mound(0,-47,19,10);
    }
    position.setXYZ(i,x,y,z);
    uv.setXY(i,.5+(Math.cos(a)>0?x:Math.sign(x)*66)/160,.5+y/200);
  }
  geo.computeVertexNormals();
  const map=complexion();
  return new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map,roughness:.7,emissiveMap:map,emissive:0x735661}));
}

function crown(){
  const k=hardware(),head=new THREE.Group();
  head.add(face());
  k.oval(locks[1],[0,23,-22],[77,78,78]);
  for(const s of [-1,1]){
    const p=(x:number,y:number,z:number):Point=>[s*x,y,z];
    // Tapered elven ears, inset lobes and star drops.
    k.strand(skin,[p(53,-21,0),p(72,-7,4),p(100,16,0)],[14,12,1]);
    k.strand(0xc27378,[p(61,-17,13),p(72,-6,16),p(91,9,5)],[5,6,.1]);
    k.pin(gold,p(68,-21,16),p(68,-47,16),1.3);
    star(k,p(68,-47,16),11);
    const horn=[p(37,71,-9),p(66,104,-4),p(106,122,-1),p(135,103,7),p(150,67,16),p(171,53,21),p(191,73,23)];
    const radii=[35,34,30,23,15,9,.4];
    k.strand(velvet,horn,radii,false,20);
    const curve=new THREE.CatmullRomCurve3(horn.map(q=>new THREE.Vector3(...q)));
    for(let i=1;i<=10;i++){
      const u=i/12,q=curve.getPoint(u),t=curve.getTangent(u);
      const n=Math.floor(u*6),r=radii[n]+(radii[n+1]-radii[n])*(u*6-n);
      const band=new THREE.TorusGeometry(r, i%2?1.9:.8,6,28);
      band.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),t));
      k.part(band.translate(q.x,q.y,q.z),i%2?gold:bronze);
    }
    k.strand(gold,[p(171,53,21),p(184,61,22),p(191,73,23)],[9,5,.3]);
    k.pin(gold,p(171,51,21),p(171,12,21),1.6);
    k.oval(gold,p(171,10,21),[13,14,13]);
    k.pin(bronze,p(171,7,21),p(171,11,21),14);
    k.stud(0xffedb5,p(166,15,32),3,true);
    k.strand(gold,[p(70,87,0),p(105,60,8),p(144,70,10)],1.3);
    star(k,p(112,51,9),9);
    // Parted locks curl away from the brow and back around the jaw.
    for(let i=0;i<6;i++){
      const path=[p(6,63,45-i*6),p(33,78+i*2,36-i*7),p(62+i*2,43,14-i*8),
        p(71+i*4,-29,-12-i*7),p(99+i*7,-94,-21-i*12),p(74+i*6,-147,-37-i*10),
        p(101+i*6,-185,-22-i*10)];
      k.strand(locks[2-i%3],path,[18,22,22,20,20,13,.4]);
    }
    for(let i=0;i<4;i++){
      const hair=[p(1,52+i*7,60-i*4),p(21,48+i*6,67-i*4),p(40,25+i*6,55-i*3),
        p(61,14+i*4,34-i*3),p(76,25+i*4,24-i*4)];
      k.strand(locks[1+i%3],hair,[8,11,9,6,.2]);
    }
    k.strand(locks[2],[p(52,26,34),p(56,-16,30),p(79,-59,52),p(61,-99,86),p(80,-123,91),p(91,-107,91)],[9,12,12,9,5,.3]);
    k.strand(gold,[p(0,39,71),p(21,63,67),p(46,68,51),p(64,84,31)],[4,4,3,1]);
    k.strand(bronze,[p(0,39,71),p(14,32,68),p(38,28,58),p(56,40,47)],1.3);
    for(let i=0;i<3;i++) k.shard(gold,p(19+i*17,69+i*3,61-i*9),[5,10,5],-s*.3);
  }
  jewel(k,[0,69,65],18);
  k.pin(gold,[0,54,71],[0,30,71],1);
  jewel(k,[0,29,71],5);
  head.add(k.finish(.17));
  return head;
}

function fateDie(){
  const k=hardware();
  k.box(0x9f5822,[0,0,0],[56,56,56],6);
  for(let i=0;i<6;i++){
    const s=i%2?1:-1;
    const at=(a:number,b:number,h:number):Point=>i<2?[a,b,s*h]:i<4?[a,s*h,b]:[s*h,a,b];
    const dots=[[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][i];
    for(const n of dots) k.pin(0xffed91,at((n%3-1)*15,(Math.floor(n/3)-1)*15,28),at((n%3-1)*15,(Math.floor(n/3)-1)*15,29),3.7,3.7,true);
    for(const d of [-22,22]) k.pin(0xffdb77,at(-22,d,28),at(22,d,28),1.2,1.2,true);
  }
  return k.finish(.52);
}

// A folded train spilling down the outside of the Court. Trim follows the same
// surface as the cloth, so the gold edges meet even on the curled tips.
function mantle(k:Hardware,s:number){
  const at=(u:number,v:number):Point=>{
    const pleat=Math.sin(6*Math.PI*u+v*5)*v;
    return [s*(150+v*315+u*(74+184*v)+v*v*96+pleat*37+42*Math.sin(v*10)),
      263-v*637+pleat*43+v*v*78*Math.sin(10*u),-26-u*(93+201*v)-56*v+pleat*41];
  };
  const cloth=new THREE.PlaneGeometry(1,1,42,36);
  const {position,uv}=cloth.attributes;
  for(let i=0;i<position.count;i++) position.setXYZ(i,...at(uv.getX(i),uv.getY(i)));
  cloth.computeVertexNormals();
  // Both sides of the flounces are visible over the edge.
  const lining=cloth.clone(),idx=lining.index.array;
  for(let i=0;i<idx.length;i+=3) [idx[i],idx[i+1]]=[idx[i+1],idx[i]];
  lining.computeVertexNormals();
  k.part(cloth,velvet);k.part(lining,violet);
  k.strand(gold,Array.from({length:43},(_,i)=>at(i/42,1)),2.5);
  for(const u of [0,.49,.98,1]){
    k.strand(gold,Array.from({length:18},(_,i)=>at(u,i/17)),u===.98?1.2:3);
  }
  for(let i=0;i<65;i++){
    const [x,y,z]=at((i*.618)%1,(i*.371)%1);
    k.stud(gold,[x+3*s,y+3,z+2],i%6===0?4:1.9,true);
  }
}

export function lucia(){
  const k=hardware(),group=new THREE.Group(),head=crown(),die=fateDie();
  group.rotation.y=-courtAngle;
  group.position.set(939*Math.sin(courtAngle),0,-939*Math.cos(courtAngle));
  // The waist is outside the parapet. The shoulders lean toward the table.
  k.loft(velvet,[[-440,0,-94,330,190],[-240,0,-53,236,160],[-74,0,-32,145,111],
    [63,0,-8,106,82],[168,0,3,129,85],[227,0,19,153,88],[243,0,28,144,82]],.035);
  k.loft(skin,[[193,0,15,134,85],[249,0,28,169,89],[286,0,34,182,74],
    [309,0,41,151,62],[326,0,51,81,51],[340,0,60,44,40],[387,0,93,37,35]]);
  k.loft(velvet,[[324,0,53,60,48],[337,0,59,48,46],[355,0,70,44,42]]);
  jewel(k,[0,324,106],14);
  jewel(k,[0,297,116],9);
  for(const s of [-1,1]){
    const p=(x:number,y:number,z:number):Point=>[s*x,y,z];
    // Long waves along the back, punctuated with tiny gold stars.
    for(let i=0;i<11;i++){
      const wave=Math.sin(i*3.7)*48;
      const path=[p(16+i*5,454,-8),p(72+i*3,372-i*2,-45-i*6),
        p(146+i*9,331+i*4+wave,-63-i*8),p(164+i*15,262+i*6+wave,-105-i*9),
        p(220+i*16+wave,190+i*7+wave,-113-i*8),p(239+i*14,94+i*11+wave,-116-i*6),
        p(309+i*18+wave,47+i*9+wave,-98-i*6),p(340+i*17+wave,106+i*9+wave,-92-i*7)];
      k.strand(locks[i%3],path,[32,38,30,27,24,24,14,.5],false,14);
      k.strand(locks[3],path.map(([x,y,z],j)=>[x,y+[0,12,24,21,19,14,7,0][j],z+[0,9,16,16,14,9,5,0][j]] as Point),[1,2,3,3,2,1,.4,.1],false,5);
      // Fine flyaways above the main locks catch the light.
      const glint=path.map(([x,y,z],j)=>[x+Math.sin(j*3+i)*8,y+Math.sin(j*2+i)*13+20,z+18] as Point);
      k.strand(locks[2+i%2],glint,[.1,2,3,2,4,2,1,.1],false,6);
      if(i%3===0) star(k,p(146+i*9,360+i*4+wave,-47-i*8),10);
    }
    mantle(k,s);
    k.oval(velvet,p(68,204,81),[85,64,69]);
    k.strand(gold,[p(0,218,122),p(40,247,134),p(87,260,116),p(131,248,99),p(171,272,59)],4);
    k.strand(bronze,[p(0,205,127),p(38,238,140),p(82,250,124),p(132,240,100)],2);
    k.strand(gold,[p(26,220,146),p(39,194,148),p(27,156,121),p(16,123,88)],[2.5,2,2,1]);
    k.strand(gold,[p(0,321,103),p(28,298,111),p(62,313,96),p(77,325,72)],2);
    for(let j=0;j<4;j++) k.shard(gold,p(26+23*j,246+12*Math.sin(j),138-6*j),[6,11,5],s*.34);
    // Gathered sleeves and fitted gloves, the fingers wrap over the coping.
    k.strand(skin,[p(132,276,24),p(180,263,31),p(237,223,45)],[43,51,38]);
    k.strand(velvet,[p(208,242,35),p(284,186,35),p(329,186,77),p(349,174,157)],[40,38,34,24]);
    for(let i=0;i<3;i++){
      const y=284-i*28,x=197+i*21;
      k.loft(i===1?velvet:violet,[[y-32,x*s,34,68,67],[y-20,x*s,33,61,64],[y+7,(x-8)*s,29,42,45]],.095);
      k.pin(gold,p(x,y-34,34),p(x,y-30,34),66,67,false,32);
      k.pin(bronze,p(x-8,y+7,29),p(x-8,y+10,29),44,44,false,32);
    }
    k.pin(gold,p(337,181,119),p(341,180,132),34,39);
    k.pin(velvet,p(341,180,131),p(347,172,166),32,24);
    for(let i=0;i<5;i++) star(k,p(282+i*12,221-i,37+i*16),i===2?10:4);
    jewel(k,p(343,211,136),13);
    k.oval(skin,p(347,172,166),[40,21,34]);
    for(let j=0;j<4;j++){
      const x=318+j*18,h=141+Math.abs(1-j)*7;
      k.strand(skin,[p(x,178,171),p(x+1,174,195),p(x-2,h,209),p(x-5,h-16,206)],[10,9,8,4]);
      k.oval(0xc16471,p(x-4,h-9,213),[4,7,2]);
    }
    k.strand(skin,[p(322,173,149),p(305,165,161),p(298,152,174)],[14,11,5]);
  }
  jewel(k,[0,219,137],17);
  // A pleated fan tucked behind the left shoulder.
  for(let i=0;i<11;i++){
    const edge=(j:number):Point=>[-149-173*Math.cos(.02+j*.119),250+173*Math.sin(.02+j*.119),-47+j%2*14];
    const pivot:Point=[-149,250,-45],a=edge(i),b=edge(i+1);
    const geo=new THREE.BufferGeometry().setFromPoints([pivot,b,a].map(q=>new THREE.Vector3(...q)));
    geo.computeVertexNormals();k.part(geo,i%2?violet:satin);
    k.pin(gold,pivot,a,2);k.pin(gold,a,b,2);
    star(k,[a[0]+22,a[1]-16,a[2]+10],8);
  }
  const body=k.finish(.2);
  head.position.set(0,433,121);
  group.add(body,head,die);
  group.traverse(o=>{
    o.castShadow=false;
    if(o.material?.vertexColors && o.material.isMeshStandardMaterial) o.material.color.setScalar(.83);
  });
  return {group,die,update(t:number){
    head.rotation.set(-.19+.022*Math.sin(t*.92),.08*Math.sin(t*.4),-.07);
    die.position.set(325,292+10*Math.sin(t*1.6),168);
    die.rotation.set(.49,t*.57,.32);
  }};
}
