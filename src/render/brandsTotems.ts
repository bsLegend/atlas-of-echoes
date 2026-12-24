import { SKILLS } from '../data/skills';
import { runtime } from '../state/store';
import { attachmentRange } from '../engine/brands';
import { hardware, bronze, gold, iron, ivory } from './leagueHardware';
import { tau } from './leagueGeometry';
import { graphics } from './astral/quality';

function model(kind:string) {
  const h = hardware();
  const spell = kind==='spell';
  const wood = 0x804125;
  h.loft(iron,[[0,0,0,18,18],[4,0,0,18,18],[8,0,0,14,14],[8,0,0,0,0]]);
  h.loft(bronze,[[4,0,0,18,18],[6,0,0,18,18],[7,0,0,15,15]]);
  if (spell) {
    h.loft(0x474068,[[6,0,0,12,12],[12,0,0,10,10],[32,0,0,8,8],[39,0,0,13,13],[40,0,0,0,0]],0.09);
    for (let i=0;i<6;i++) {
      const x=Math.cos(i*tau/6), z=Math.sin(i*tau/6);
      h.strand(gold,[[12*x,8,12*z],[9*x,27,9*z],[14*x,41,14*z],[12*x,48,12*z]],[2,1,2,0.2]);
      h.shard(0xb78bff,[10*x,19,10*z],[1.6,6,1.6],0,true);
    }
    h.ring(gold,[0,52,0],12,14,1);
    h.shard(0xa855f7,[0,52,0],[8,13,8],0,true);
    h.shard(0xffedff,[0,53,4],[4,8,4],0,true);
  } else if (kind==='slam') {
    h.loft(wood,[[7,0,0,12,12],[23,0,0,9,9],[36,0,0,12,12]]);
    for (const y of [10,23,33]) h.ring(bronze,[0,y,0],12,12,2);
    h.box(iron,[0,44,0],[44,21,18],3);
    h.box(bronze,[0,44,0],[13,24,21],2);
    for (const side of [-1,1]) {
      h.box(gold,[side*18,44,0],[4,23,21],1);
      h.box(iron,[side*23,44,0],[7,19,17],2);
      h.shard(0xff7822,[0,44,side*11],[5,9,2],0,true);
      h.strand(ivory,[[side*9,19,0],[side*15,23,0],[side*20,34,0]],[1,3,4]);
    }
  } else {
    h.box(wood,[0,21,0],[15,32,14],2);
    for (const y of [11,28,34]) h.box(bronze,[0,y,0],[18,4,16],1);
    h.box(wood,[0,38,0],[10,9,42],2);
    for (const s of [-1,1]) {
      h.strand(wood,[[0,36,-9],[s*16,36,-10],[s*27,36,-4],[s*32,36,5]],[4,3.8,2.4,1.5]);
      h.strand(ivory,[[s*32,37,5],[0,41,16]],0.65);
      h.strand(bronze,[[s*6,28,0],[s*16,35,-9]],1.8);
      h.box(gold,[s*31,36,4],[4,6,5],1);
    }
    h.strand(ivory,[[0,43,16],[0,43,-23]],1.2);
    h.strand(iron,[[0,43,-19],[0,43,-31]],[4,0.1]);
  }
  return h.finish();
}

// Each pool retains the largest simultaneous group. Clones share materials and geometry.
const pools = new Map<string,{used:number;items:any[]}>();
function take(parent,key,build) {
  if (!pools.has(key)) pools.set(key,{used:0,items:[]});
  const pool = pools.get(key);
  const item = pool.items[pool.used++] ?? (pool.items[0]?.clone() || build());
  if (!item.parent) { parent.add(item); pool.items.push(item); }
  item.visible = true;
  return item;
}

// Totems are allies on the field and stay solid. Brands and impacts are attacks
// and fade. Their materials are always transparent, so moving the slider never
// compiles another shader.
const attackMaterials:{material:any;opacity:number}[] = [];
function attack(object) {
  object.traverse(({material}) => {
    if (!material) return;
    material.transparent = true;
    attackMaterials.push({material,opacity:material.opacity});
  });
  return object;
}

function eruption(kind:string) {
  const crystal=kind==='crystalfall';
  const h=hardware();
  for (let i=0;i<9;i++) {
    const angle=i*tau/9;
    const radius=18+(i%3)*21;
    if (crystal) {
      const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
      const height=32-i%3*7;
      h.shard(0x3498cc,[x,height,z],[10,height,11],-0.35*Math.cos(angle));
      h.shard(0xb9f9ff,[x+3,height*1.1,z+2],[6,height,6],-0.35*Math.cos(angle),true);
    } else {
      const x=i*18-81,z=(i%2 ? 1 : -1)*10;
      const path:[number,number,number][]=[[x,5,z],[x+18,5,-z]];
      h.strand(0xa32e0c,path,7);
      h.strand(0xffc253,path,3,true);
      h.shard(0xff6918,[x,11,z],[4,9+i%3*6,5],angle,true);
    }
  }
  return attack(h.finish());
}

/** Support procs erupt mid-fight. Build them while the map loads, alone and as a batch. */
export function warmEruptions(parent,models) {
  for (const kind of ['crystalfall','fissure']) {
    const pool = pools.get(kind);
    const item = pool?.items[0] ?? take(parent,kind,()=>eruption(kind));
    item.visible = true;
    models.submit([item,item],2,true);
  }
}

// Spread only the artwork. All attached brands still fire from the host.
function brandDisplayX(b:typeof runtime.brands[number]) {
  if (b.attachedEnemyId==null) return b.x;
  let offset=0;
  for (const other of runtime.brands) {
    if (other!==b && other.attachedEnemyId===b.attachedEnemyId) offset+=other.id<b.id ? 28 : -28;
  }
  return b.x+offset;
}

export function syncBrandsTotems(parent,time,st,models) {
  for (const pool of pools.values()) pool.used=0;
  const fade = graphics.attacks;
  for (const t of runtime.totems) {
    const mesh = take(parent,t.totemKind,()=>model(t.totemKind));
    mesh.position.set(t.x,0,t.y);
    mesh.scale.y = Math.min(1,1-t.emergeTimer/t.emergeMax);
    mesh.rotation.y = t.totemKind==='spell' ? time*0.65 : -(t.aimAng||0)-Math.PI/2;
    mesh.rotation.z = t.hitFlash>0 ? Math.sin(time*85)*0.07 : 0;
  }
  if (fade) for (const b of runtime.brands) {
    const attached = b.attachedEnemyId!=null;
    const disc = take(parent,b.skillId,()=>{
      const h=hardware(), color=Number.parseInt(SKILLS[b.skillId].color.slice(1),16);
      h.ring(color,[0,0,0],22,22,1,true);
      h.ring(color,[0,0,0],15,15,0.6,true);
      for (let i=0;i<6;i++) {
        const a=i*tau/6;
        h.strand(color,[[20*Math.cos(a),20*Math.sin(a),0],[20*Math.cos(a+tau/3),20*Math.sin(a+tau/3),0]],0.8,true);
        h.shard(color,[24*Math.cos(a),24*Math.sin(a),0],[2,3,2],a,true);
      }
      return attack(h.finish());
    });
    disc.position.set(brandDisplayX(b),attached ? 64+3*Math.sin(time*5) : 3,b.y);
    disc.rotation.set(attached ? -0.5 : -Math.PI/2,0,time*1.6);
    disc.scale.setScalar(attached ? 0.8+0.12*Math.sin(time*8) : 1);
    if (!attached) {
      const ring=take(parent,b.skillId+'-range',()=>attack(new THREE.Mesh(new THREE.RingGeometry(0.992,1,96),
        new THREE.MeshBasicMaterial({color:SKILLS[b.skillId].color,transparent:true,opacity:0.23,depthWrite:false}))));
      ring.position.set(b.x,2,b.y);
      ring.rotation.x=-Math.PI/2;
      ring.scale.setScalar(attachmentRange(st,b.recalledRangeBonusPct));
    }
  }
  if (fade) for (const m of runtime.brandMeteors) {
    const meteor=take(parent,'meteor',()=>{
      const h=hardware();
      h.oval(0xff7c18,[0,0,0],[16,18,16],true);
      h.oval(0xffec94,[0,-3,6],[12,14,12],true);
      for (const x of [-9,0,9]) h.strand(0xff4b15,[[x,4,0],[x+5,35,0],[x,70-Math.abs(x)*2,0]],[7,4,0.1],true);
      return attack(h.finish());
    });
    const f=m.delay/m.maxDelay;
    meteor.position.set(m.x,12+240*f,m.y);
    const ring=take(parent,'impact',()=>attack(new THREE.Mesh(new THREE.RingGeometry(0.96,1,64),new THREE.MeshBasicMaterial({color:0xff7c18}))));
    ring.rotation.x=-Math.PI/2;
    ring.position.set(m.x,3,m.y);
    ring.scale.setScalar(m.radius*(0.1+0.9*f));
  }
  if (fade) for (const ef of runtime.effects) {
    if (!ef.eruption) continue;
    const group=take(parent,ef.eruption,()=>eruption(ef.eruption));
    const scale=ef.r/100;
    group.position.set(ef.x,0,ef.y);
    group.rotation.y=-ef.ang;
    group.scale.set(scale,scale*Math.sin(Math.PI*ef.life/ef.maxLife),scale);
  }
  for (const {material,opacity} of attackMaterials) material.opacity = opacity*fade;
  for (const {used,items} of pools.values()) {
    for (let i=used;i<items.length;i++) items[i].visible=false;
    models.submit(items,used);
  }
}

export function drawBrandsTotems(ctx:CanvasRenderingContext2D,project?,st?) {
  const time=runtime.animTime;
  ctx.save();
  function arc(x,y,r,color,f=1,width=2) {
    ctx.beginPath();
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.arc(x,y,r,-tau/4,tau*(f-0.25));
    ctx.stroke();
  }
  if (!project) for (const ef of runtime.effects) {
    if (!ef.eruption) continue;
    ctx.save();
    ctx.translate(ef.x,ef.y);
    ctx.rotate(ef.ang);
    ctx.globalAlpha=graphics.attacks*Math.sin(Math.PI*ef.life/ef.maxLife);
    ctx.fillStyle=ef.color;
    ctx.strokeStyle='#fff4dc';
    ctx.lineWidth=2;
    ctx.beginPath();
    for (let i=0;i<9;i++) {
      if (ef.eruption==='crystalfall') {
        ctx.rotate(tau/9);
        ctx.moveTo(-8,12); ctx.lineTo(0,ef.r*(0.5+0.12*(i%3))); ctx.lineTo(8,12);
        ctx.closePath();
      } else ctx.lineTo((i-4)*ef.r*0.2,i%2 ? 10 : -10);
    }
    if (ef.eruption==='crystalfall') ctx.fill();
    else { ctx.strokeStyle=ef.color; ctx.lineWidth=7; ctx.stroke(); ctx.strokeStyle='#ffe096'; ctx.lineWidth=2; }
    ctx.stroke();
    ctx.restore();
  }
  for (const b of runtime.brands) {
    const attached=b.attachedEnemyId!=null;
    const x=brandDisplayX(b);
    const pos=project ? project(x,b.y,64) : {x,y:b.y-(attached ? 52 : 0)};
    const sk=SKILLS[b.skillId];
    if (!project) {
      ctx.save();
      ctx.globalAlpha=graphics.attacks;
      if (!attached) arc(pos.x,pos.y,attachmentRange(st,b.recalledRangeBonusPct),sk.color+'44',1,1);
      ctx.save();
      ctx.translate(pos.x,pos.y);
      ctx.rotate(time*1.5);
      ctx.shadowColor=sk.color;
      ctx.shadowBlur=9;
      arc(0,0,20+Math.sin(time*8)*2,sk.color);
      for (let i=0;i<2;i++) {
        ctx.rotate(tau/6);
        ctx.beginPath(); ctx.moveTo(0,-17); ctx.lineTo(15,9); ctx.lineTo(-15,9); ctx.closePath(); ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }
    if (attached && b.skillId==='wintertide_brand') {
      arc(pos.x,pos.y,26,'#082f49');
      arc(pos.x,pos.y,26,'#a5f3fc',(b.winterStages||0)/sk.stages,3);
    }
    if (attached && (b.skillId==='penance_brand' || b.skillId==='penance_brand_of_dissipation')) {
      const energy=runtime.enemies.find(e=>e.id===b.attachedEnemyId)?.penanceEnergy || 0;
      arc(pos.x,pos.y,26,'#251703');
      arc(pos.x,pos.y,26,'#fff2a1',energy/20,3);
    }
  }
  for (const t of runtime.totems) {
    const {x,y}=project ? project(t.x,t.y,0) : t;
    if (!project) {
      ctx.save(); ctx.translate(x,y); ctx.scale(1,Math.min(1,1-t.emergeTimer/t.emergeMax));
      ctx.fillStyle='#653a21'; ctx.strokeStyle='#e9bf70'; ctx.lineWidth=2;
      ctx.fillRect(-9,-42,18,42); ctx.strokeRect(-9,-42,18,42);
      ctx.fillStyle=t.hitFlash>0 ? '#fff' : t.totemKind==='spell' ? '#c084fc' : '#fbbf24';
      ctx.font='bold 34px AtlasSigils, serif'; ctx.textAlign='center';
      if (t.totemKind==='slam') {
        ctx.fillRect(-24,-49,48,17);
        ctx.strokeRect(-24,-49,48,17);
        ctx.fillStyle='#8c3417';
        ctx.fillText('\uE113',0,-30);
      } else ctx.fillText(t.totemKind==='spell' ? '\uE113' : '➶',0,-28);
      if (t.totemKind==='ballista') arc(0,-11,28,'#b77938',0.5,5);
      ctx.restore();
    }
    ctx.fillStyle='#040714'; ctx.fillRect(x-19,y+6,38,9);
    ctx.fillStyle=t.hitFlash>0 ? '#fff' : '#55df95'; ctx.fillRect(x-18,y+7,36*t.hp/t.maxHp,3);
    ctx.fillStyle='#e9bf70'; ctx.fillRect(x-18,y+12,36*t.life/t.maxLife,2);
  }
  ctx.globalAlpha=graphics.attacks;
  if (!project) for (const m of runtime.brandMeteors) {
    const f=m.delay/m.maxDelay,y=m.y-200*f;
    arc(m.x,m.y,m.radius*(0.1+0.9*f),'#f97316');
    const g=ctx.createLinearGradient(0,y-68,0,y+12);
    g.addColorStop(0,'#ff440000'); g.addColorStop(0.8,'#ff6a00'); g.addColorStop(1,'#ffec94');
    ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(m.x,y-68); ctx.arc(m.x,y,15,0,Math.PI); ctx.fill();
  }
  ctx.restore();
}
