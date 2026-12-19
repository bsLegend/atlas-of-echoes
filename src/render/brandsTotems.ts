import { SKILLS } from '../data/skills';
import { runtime } from '../state/store';
import { attachmentRange } from '../engine/brands';
import { hardware, bronze, gold, iron, ivory } from './leagueHardware';
import { tau } from './leagueGeometry';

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

export function syncBrandsTotems(parent,time,st) {
  for (const pool of pools.values()) pool.used=0;
  for (const t of runtime.totems) {
    const mesh = take(parent,t.totemKind,()=>model(t.totemKind));
    mesh.position.set(t.x,0,t.y);
    mesh.scale.y = Math.min(1,1-t.emergeTimer/t.emergeMax);
    mesh.rotation.y = t.totemKind==='spell' ? time*0.65 : -(t.aimAng||0)-Math.PI/2;
    mesh.rotation.z = t.hitFlash>0 ? Math.sin(time*85)*0.07 : 0;
  }
  for (const b of runtime.brands) {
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
      return h.finish();
    });
    disc.position.set(b.x,attached ? 64+3*Math.sin(time*5) : 3,b.y);
    disc.rotation.set(attached ? -0.5 : -Math.PI/2,0,time*1.6);
    disc.scale.setScalar(attached ? 0.8+0.12*Math.sin(time*8) : 1);
    if (!attached) {
      const ring=take(parent,b.skillId+'-range',()=>new THREE.Mesh(new THREE.RingGeometry(0.992,1,96),
        new THREE.MeshBasicMaterial({color:SKILLS[b.skillId].color,transparent:true,opacity:0.23,depthWrite:false})));
      ring.position.set(b.x,2,b.y);
      ring.rotation.x=-Math.PI/2;
      ring.scale.setScalar(attachmentRange(st,b.recalledRangeBonusPct));
    }
  }
  for (const m of runtime.brandMeteors) {
    const meteor=take(parent,'meteor',()=>{
      const h=hardware();
      h.oval(0xff7c18,[0,0,0],[16,18,16],true);
      h.oval(0xffec94,[0,-3,6],[12,14,12],true);
      for (const x of [-9,0,9]) h.strand(0xff4b15,[[x,4,0],[x+5,35,0],[x,70-Math.abs(x)*2,0]],[7,4,0.1],true);
      return h.finish();
    });
    const f=m.delay/m.maxDelay;
    meteor.position.set(m.x,12+240*f,m.y);
    const ring=take(parent,'impact',()=>new THREE.Mesh(new THREE.RingGeometry(0.96,1,64),new THREE.MeshBasicMaterial({color:0xff7c18})));
    ring.rotation.x=-Math.PI/2;
    ring.position.set(m.x,3,m.y);
    ring.scale.setScalar(m.radius*(0.1+0.9*f));
  }
  for (const {used,items} of pools.values()) for (let i=used;i<items.length;i++) items[i].visible=false;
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
  for (const b of runtime.brands) {
    const attached=b.attachedEnemyId!=null;
    const pos=project ? project(b.x,b.y,64) : {x:b.x,y:b.y-(attached ? 52 : 0)};
    const sk=SKILLS[b.skillId];
    if (!project) {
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
    }
    if (attached && b.skillId==='penance_brand') {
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
      ctx.font='bold 34px serif'; ctx.textAlign='center';
      ctx.fillText(t.totemKind==='spell' ? '♦' : '➶',0,-28);
      if (t.totemKind==='ballista') arc(0,-11,28,'#b77938',0.5,5);
      ctx.restore();
    }
    ctx.fillStyle='#040714'; ctx.fillRect(x-19,y+6,38,9);
    ctx.fillStyle=t.hitFlash>0 ? '#fff' : '#55df95'; ctx.fillRect(x-18,y+7,36*t.hp/t.maxHp,3);
    ctx.fillStyle='#e9bf70'; ctx.fillRect(x-18,y+12,36*t.life/t.maxLife,2);
  }
  if (!project) for (const m of runtime.brandMeteors) {
    const f=m.delay/m.maxDelay,y=m.y-200*f;
    arc(m.x,m.y,m.radius*(0.1+0.9*f),'#f97316');
    const g=ctx.createLinearGradient(0,y-68,0,y+12);
    g.addColorStop(0,'#ff440000'); g.addColorStop(0.8,'#ff6a00'); g.addColorStop(1,'#ffec94');
    ctx.fillStyle=g; ctx.beginPath(); ctx.moveTo(m.x,y-68); ctx.arc(m.x,y,15,0,Math.PI); ctx.fill();
  }
  ctx.restore();
}
