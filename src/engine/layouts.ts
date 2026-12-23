import { MAP_TILES as N, TILE_SIZE } from '../data/constants';
import type { GeneratedLayout, LayoutArchetypeId, RoomAnchor } from '../types';
export type { GeneratedLayout, LayoutArchetypeId, RoomAnchor } from '../types';

export interface LayoutConfig {
  archetype: LayoutArchetypeId;
  seed: number;
  corridorWidth?: number;
  obstacleDensity?: number;
  variant?: string;
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const offsets = [-N-1, -N, -N+1, -1, 1, N-1, N, N+1];
const index = (x: number, y: number) => y*N + x;
const inside = (x: number, y: number) => x >= 3 && y >= 3 && x < N-3 && y < N-3;
const center = (a: RoomAnchor) => index(a.cx, a.cy);
const distance = (a: RoomAnchor, b: RoomAnchor) => Math.hypot(a.cx-b.cx, a.cy-b.cy);
const tau = 2*Math.PI;

function flood(grid: Uint8Array, start: number, seen = new Uint8Array(grid.length)) {
  const queue = [start];
  seen[start] = 1;
  for (let i=0; i<queue.length; i++) {
    for (const step of [-1, 1, -N, N]) {
      const j = queue[i]+step;
      if (grid[j] && !seen[j]) {
        seen[j] = 1;
        queue.push(j);
      }
    }
  }
  return queue;
}

function pruneWallSpecks(grid: Uint8Array) {
  for (let pass=0; pass<2; pass++) {
    const prev = grid.slice();
    for (let y=3; y<N-3; y++) for (let x=3; x<N-3; x++) {
      const i = index(x,y);
      if (!prev[i] && offsets.reduce((sum,d) => sum + prev[i+d], 0) >= 6) grid[i] = 1;
    }
  }
}

// Distance in tiles to the nearest solid tile, including the outer rim.
export function clearance(grid: Uint8Array, a: RoomAnchor) {
  let best = 16;
  for (let y=-16; y<=16; y++) for (let x=-16; x<=16; x++) {
    if (!grid[index(a.cx+x,a.cy+y)]) best = Math.min(best, Math.hypot(Math.max(0,Math.abs(x)-.5), Math.max(0,Math.abs(y)-.5)));
  }
  return best;
}

class Layout {
  grid = new Uint8Array(N*N);
  rooms: RoomAnchor[] = [];
  rand: () => number;
  readonly config: LayoutConfig;
  constructor(config: LayoutConfig) {
    this.config = config;
    this.rand = mulberry32(config.seed);
  }

  int(lo: number, hi: number) {
    return lo + Math.floor(this.rand()*(hi-lo+1));
  }

  anchor(cx: number, cy: number, w=12, h=w) {
    const a = { x:cx-Math.floor(w/2), y:cy-Math.floor(h/2), w,h,cx,cy };
    this.rooms.push(a);
    return a;
  }

  rect(cx: number, cy: number, w: number, h: number, value=1) {
    const left = cx-Math.floor(w/2), top = cy-Math.floor(h/2);
    for (let y=top; y<top+h; y++) for (let x=left; x<left+w; x++) {
      if (inside(x,y)) this.grid[index(x,y)] = value;
    }
  }

  disk(cx: number, cy: number, r: number) {
    for (let y=-r; y<=r; y++) for (let x=-r; x<=r; x++) {
      if (x*x+y*y <= r*r && inside(cx+x,cy+y)) this.grid[index(cx+x,cy+y)] = 1;
    }
  }

  line(x: number, y: number, u: number, v: number, width: number) {
    const steps = Math.max(1, Math.abs(x-u), Math.abs(y-v));
    for (let i=0; i<=steps; i++) {
      this.rect(Math.round(x+(u-x)*i/steps), Math.round(y+(v-y)*i/steps), width,width);
    }
  }

  basin() {
    const jungle = this.config.variant === 'jungle_valley';
    const phase = this.rand()*tau;
    for (let y=3; y<=96; y++) for (let x=3; x<=96; x++) {
      const angle = Math.atan2(y-50,x-50);
      const radius = 39 + 3*Math.sin(5*angle+phase) + 2*Math.cos(8*angle-phase);
      if (Math.hypot(x-50,y-50) < radius && !(jungle && x>=73 && y<=31)) this.grid[index(x,y)] = 1;
    }
    const start = this.anchor(26,74);
    for (let y=26; y<=74; y+=16) for (let x=26; x<=74; x+=16) {
      if ((x===26 && y===74) || (x===74 && y===26)) continue;
      this.anchor(x,y);
      this.disk(x,y,5);
    }
    const boss = jungle ? this.anchor(87,15,16) : this.anchor(74,26,16);
    if (jungle) {
      this.rect(87,15,16,16);
      this.line(68,22,82,17,5);
    }
    const obstacles: RoomAnchor[] = [];
    const count = this.config.obstacleDensity ?? this.int(12,22);
    for (let i=0; i<400 && obstacles.length<count; i++) {
      const cx = this.int(15,85), cy = this.int(15,85);
      const p = {cx,cy,x:cx,y:cy,w:0,h:0};
      if (Math.hypot(cx-50,cy-50)>33 || distance(start,p)<13 || distance(boss,p)<13 ||
          this.rooms.some(a=>distance(a,p)<6) || obstacles.some(a=>distance(a,p)<8)) continue;
      obstacles.push(p);
      this.rect(cx,cy,this.int(2,4),this.int(2,5),0);
    }
  }

  strand() {
    const promenade = this.config.variant === 'promenade';
    const width = this.config.corridorWidth ?? 13;
    const bend = this.int(3,8);
    // Two broad bends lengthen the route without needing a wider corridor.
    const inset = Math.max(0,width-13)*4;
    const points: [number,number][] = [[13,85],[38,85-bend],[68-inset,83],[84-inset,70],
      [69-inset,54],[36+inset,49],[15+inset,36],[28+inset,18],[57,14+bend],[86,15]];
    points.forEach(([x,y],i) => {
      if (i) this.line(...points[i-1],x,y,width);
      this.anchor(x,y);
      this.disk(x,y,i===9 ? 8 : 7);
    });
    if (promenade) {
      this.rect(54,81,14,2,0);
      this.rect(42,19,14,2,0);
    }
  }

  mesa() {
    const phase = this.rand()*tau;
    for (let y=4; y<96; y++) for (let x=4; x<96; x++) {
      const d = Math.hypot(x-50,y-50), a = Math.atan2(y-50,x-50);
      if (d>=26 && d<=42+Math.sin(7*a+phase)*1.5) this.grid[index(x,y)] = 1;
    }
    const ramps = this.config.variant==='park' ? 4 : 3;
    const rotation = this.int(0,11);
    for (let i=0; i<12; i++) {
      const a = tau*(i+3)/12;
      const x = Math.round(34*Math.cos(a)), y = Math.round(34*Math.sin(a));
      this.anchor(50+x,50+y);
      if ((i+rotation)%(12/ramps)===0) {
        this.line(50,50,50+x,50+y,6);
        this.anchor(50+Math.round(.68*x),50+Math.round(.68*y),6);
      }
    }
    this.disk(50,50,14);
    this.anchor(50,50,20);
  }

  city() {
    const roads = [15,36,64,85];
    for (const c of roads) {
      this.rect(c,50,7,76);
      this.rect(50,c,76,7);
      for (const x of roads) this.anchor(x,100-c,8);
    }
    const blocks = [[25,25],[50,25],[75,25],[25,50],[75,50],[25,75],[50,75],[75,75]];
    for (let i=this.int(4,6); i>0; i--) {
      const [x,y] = blocks.splice(this.int(0,blocks.length-1),1)[0];
      this.rect(x,y,9,9);
      this.line(x,y,x,y+(y>=50 ? 10 : -10),5);
      this.anchor(x,y,9);
    }
    this.rect(50,50,28,28);
    this.anchor(50,50,28);
  }

  loop() {
    if (this.config.variant === 'atoll') {
      const span = this.int(32,36);
      for (let i=0; i<=180; i++) {
        const a = tau*i/180;
        const x = 50+Math.round(span*Math.sin(2*a)), y = 52+Math.round(32*Math.cos(a));
        this.rect(x,y,9,9);
        if (i%15===0 && i!==135 && i!==180) {
          this.disk(x,y,8);
          this.anchor(x,y);
        }
      }
    } else {
      const cross = this.int(43,57);
      const cols = [16,cross,84], rows = [84,52,20];
      for (const x of cols) this.rect(x,52,7,65);
      for (const y of rows) this.rect(50,y,69,7);
      for (const y of rows) for (const x of cols) {
        this.disk(x,y,7);
        this.anchor(x,y);
      }
    }
    const x = this.config.variant==='atoll' ? 50 : 72;
    this.line(x,20,x,11,6);
    this.disk(x,11,8);
    this.anchor(x,11,14);
  }

  hybrid() {
    const dx = this.int(-5,5);
    this.rect(50,79,56,28);
    this.anchor(50,86);
    for (const x of [32,68]) this.anchor(x,86);
    for (const x of [32,50,68]) this.anchor(x,74);
    if (this.config.variant==='burial_chambers') {
      for (const y of [58,42]) for (const x of [38+dx,62+dx]) {
        this.rect(x,y,16,12);
        this.line(x,y,x,y+16,5);
        this.line(x,y,50+dx,y,5);
        this.anchor(x,y,16,12);
      }
      this.line(38+dx,42,38+dx,28,5);
    } else {
      const glacier = this.config.variant==='glacier';
      let px=50, py=68;
      for (let i=1; i<=5; i++) {
        const x=50+dx+(i%2 ? 1 : -1)*(glacier ? 6 : 16), y=68-8*i;
        this.line(px,py,x,y,glacier ? 12-i : 7);
        if (i<5) this.anchor(x,y,8);
        if (glacier) this.rect(x+(i%2 ? -4 : 4),y,2,3,0);
        px=x; py=y;
      }
    }
    this.rect(50+dx,20,40,26);
    this.anchor(38+dx,24);
    this.anchor(62+dx,24);
    this.anchor(50+dx,14,14);
  }

  cathedral() {
    const edges: {a:number,b:number,cost:number}[] = [];
    for (let i=0; i<16; i++) {
      const column=this.config.variant==='crimson_temple' ? 3-i%4 : i%4;
      const x=16+22*column, y=83-22*Math.floor(i/4);
      const a=this.anchor(x,y,i===15 ? 18 : this.int(12,16),i===15 ? 16 : this.int(11,15));
      this.rect(x,y,a.w,a.h);
      if (i%4) edges.push({a:i-1,b:i,cost:this.rand()});
      if (i>=4) edges.push({a:i-4,b:i,cost:this.rand()});
    }
    // Kruskal on equal-length cloister edges with seeded tie breaking.
    let groups=this.rooms.map((_,i)=>i);
    for (const {a,b} of edges.sort((u,v)=>u.cost-v.cost)) {
      if (groups[a]===groups[b] && this.rand()>=.25) continue;
      groups=groups.map(g=>g===groups[b] ? groups[a] : g);
      const u=this.rooms[a], v=this.rooms[b];
      this.line(u.cx,u.cy,v.cx,v.cy,5);
    }
  }

  cavern() {
    let best: number[][] = [];
    for (let attempt=0; attempt<6; attempt++) {
      let grid = new Uint8Array(N*N);
      for (let y=6; y<=94; y++) for (let x=6; x<=94; x++) grid[index(x,y)] = Number(this.rand()<.48);
      for (let pass=0; pass<5; pass++) {
        const next = grid.slice();
        for (let y=6; y<=94; y++) for (let x=6; x<=94; x++) {
          const i=index(x,y);
          const count=offsets.reduce((sum,d)=>sum+grid[i+d],0);
          next[i] = count===4 ? grid[i] : Number(count>=5);
        }
        grid=next;
      }
      const seen = new Uint8Array(N*N), parts: number[][] = [];
      grid.forEach((v,i)=>{ if (v && !seen[i]) parts.push(flood(grid,i,seen)); });
      parts.sort((a,b)=>b.length-a.length);
      if (!best.length || parts[0].length>best[0].length) best=parts;
      if (best[0].length>=3000) break;
    }
    // Sparse rolls retain nearby grottoes via short tunnels after the retry limit.
    const main = best[0];
    for (const part of best.slice(1)) {
      if (main.length>=2850) break;
      const p=part[0];
      const dist=(q:number)=>Math.hypot(p%N-q%N,Math.floor(p/N)-Math.floor(q/N));
      const q=main.reduce((a,b)=>dist(a)<dist(b) ? a : b);
      this.line(p%N,Math.floor(p/N),q%N,Math.floor(q/N),5);
      main.push(...part);
    }
    for (const i of main) this.grid[i]=1;
    const valid=(i:number)=>i%N>=10 && i%N<=89 && i>=10*N && i<90*N;
    const far=(i:number)=>flood(this.grid,i).filter(valid).pop()!;
    const start=far(main[0]), boss=far(start);
    for (const i of [start,boss]) {
      this.anchor(i%N,Math.floor(i/N));
      this.rect(i%N,Math.floor(i/N),12,12);
    }
    const candidates=main.filter(valid);
    while (candidates.length && this.rooms.length<16) {
      const i=candidates.splice(this.int(0,candidates.length-1),1)[0];
      const x=i%N, y=Math.floor(i/N);
      if (this.rooms.some(a=>Math.abs(a.cx-x)<11 && Math.abs(a.cy-y)<11)) continue;
      this.anchor(x,y,10);
      this.rect(x,y,10,10);
    }
    this.rooms.push(this.rooms.splice(1,1)[0]);
  }

  // Splinter islands on a bridge that winds inward to the largest shard.
  spiral() {
    const count = 15, phase = this.rand()*tau, turn = this.rand()<.5 ? 1 : -1;
    let last: RoomAnchor | undefined;
    for (let i=0; i<count; i++) {
      const t = i/(count-1), a = phase + turn*tau*1.8*Math.sqrt(t), r = 38*(1-t);
      const p = this.anchor(Math.round(50+r*Math.cos(a)), Math.round(50+r*Math.sin(a)), i===count-1 ? 18 : 12);
      this.shard(p.cx,p.cy,i===count-1 ? 13 : this.int(8,10));
      if (last) this.line(last.cx,last.cy,p.cx,p.cy,5);
      last = p;
    }
  }

  // One open square with the boss in the middle and room for a pillar in every corner.
  arena() {
    this.rect(50,50,68,68);
    this.anchor(50,79);
    for (const [x,y] of [[24,24],[76,24],[24,76],[76,76],[36,36],[64,36],[36,64],[64,64],[24,50],[76,50],[50,24],[50,37],[37,50],[63,50]])
      this.anchor(x,y,16);
    this.anchor(50,50,20);
  }

  // A convex polygon with five to seven uneven corners.
  shard(cx: number, cy: number, r: number) {
    const n = this.int(5,7), spin = this.rand()*tau;
    const corners = Array.from({length:n}, (_,i) => {
      const a = spin + tau*(i+(this.rand()-.5)*.5)/n;
      return [r*Math.cos(a), r*Math.sin(a)];
    });
    for (let y=-r; y<=r; y++) for (let x=-r; x<=r; x++) {
      if (inside(cx+x,cy+y) && corners.every(([ax,ay],i) => {
        const [bx,by] = corners[(i+1)%n];
        return (bx-ax)*(y-ay) >= (by-ay)*(x-ax);
      })) this.grid[index(cx+x,cy+y)] = 1;
    }
  }

  ensureConnectivity(start: RoomAnchor, boss: RoomAnchor) {
    const seen=new Uint8Array(N*N);
    flood(this.grid,center(start),seen);
    if (!seen[center(boss)]) {
      this.line(start.cx,start.cy,boss.cx,boss.cy,5);
      seen.fill(0);
      flood(this.grid,center(start),seen);
    }
    this.grid=seen;
  }

  finish(): GeneratedLayout {
    const startRoom=this.rooms[0], bossRoom=this.rooms[this.rooms.length-1];
    for (const a of [startRoom,bossRoom]) this.disk(a.cx,a.cy,7);
    // Include the additional monolith, altars and breaches granted by Atlas passives.
    const candidates=this.rooms.slice(1,-1).filter(a=>distance(a,startRoom)>=12 && distance(a,bossRoom)>=12)
      .map(a=>({a,space:clearance(this.grid,a)})).sort((u,v)=>v.space-u.space);
    for (const radius of [12,12,8,8,8,8,8]) {
      const i=candidates.findIndex(({a})=>inside(a.cx-radius,a.cy-radius) && inside(a.cx+radius,a.cy+radius));
      if (i<0) continue;
      const {a}=candidates.splice(i,1)[0];
      this.disk(a.cx,a.cy,radius);
    }
    pruneWallSpecks(this.grid);
    this.ensureConnectivity(startRoom,bossRoom);
    return this.validateAnchors(startRoom,bossRoom);
  }

  validateAnchors(startRoom: RoomAnchor, bossRoom: RoomAnchor): GeneratedLayout {
    const rooms=this.rooms.filter(a=>this.grid[center(a)]);
    const floorCount=this.grid.reduce((sum,v)=>sum+v,0);
    return {grid:this.grid,rooms,startRoom,bossRoom,floorCount};
  }
}

export function generateLayout(config: LayoutConfig): GeneratedLayout {
  // Retry dense rolls deterministically. Seed zero is the tested fallback for each map.
  for (let attempt=0; attempt<12; attempt++) {
    const layout=buildLayout({ ...config, seed:config.seed+attempt });
    if (layout.floorCount<3000 || layout.floorCount>5000) continue;
    const spaces=layout.rooms.slice(1,-1).map(a=>clearance(layout.grid,a)).sort((a,b)=>b-a);
    if (spaces[1]*TILE_SIZE>=720 && spaces[4]*TILE_SIZE>=460 && spaces[6]*TILE_SIZE>=410) return layout;
  }
  return buildLayout({ ...config, seed:0 });
}

function buildLayout(config: LayoutConfig) {
  const layout=new Layout(config);
  switch (config.archetype) {
    case 'open_basin': layout.basin(); break;
    case 'linear_strand': layout.strand(); break;
    case 'concentric_mesa': layout.mesa(); break;
    case 'city_grid': layout.city(); break;
    case 'tunnel_loop': layout.loop(); break;
    case 'hybrid_zones': layout.hybrid(); break;
    case 'indoor_cathedral': layout.cathedral(); break;
    case 'cellular_cavern': layout.cavern(); break;
    case 'shard_spiral': layout.spiral(); break;
    case 'arena': layout.arena(); break;
  }
  return layout.finish();
}
