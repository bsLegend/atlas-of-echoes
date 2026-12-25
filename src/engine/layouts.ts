import { MAP_TILES as N, TILE_SIZE } from '../data/constants';
import type { GeneratedLayout, LayoutArchetypeId, RoomAnchor } from '../types';
import { mulberry32 } from './grid';
import { generateMapPlan, isMapPlan } from './mapPlans';
import { generateCampaignLayout, isCampaignPlan } from './campaign/layouts';
export type { GeneratedLayout, LayoutArchetypeId, RoomAnchor } from '../types';

export interface LayoutConfig {
  archetype: LayoutArchetypeId;
  seed: number;
  corridorWidth?: number;
  obstacleDensity?: number;
  floorTiles?: number;
  variant?: string;
  /** Extra loops of a campaign layout. */
  paths?: number;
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
    const phase = this.rand()*tau;
    for (let y=3; y<=96; y++) for (let x=3; x<=96; x++) {
      const angle = Math.atan2(y-50,x-50);
      const radius = 39 + 3*Math.sin(5*angle+phase) + 2*Math.cos(8*angle-phase);
      if (Math.hypot(x-50,y-50) < radius) this.grid[index(x,y)] = 1;
    }
    const start = this.anchor(26,74);
    for (let y=26; y<=74; y+=16) for (let x=26; x<=74; x+=16) {
      if ((x===26 && y===74) || (x===74 && y===26)) continue;
      this.anchor(x,y);
      this.disk(x,y,5);
    }
    const boss = this.anchor(74,26,16);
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
    return {size:N,grid:this.grid,rooms,startRoom,bossRoom,floorCount};
  }
}

export function generateLayout(config: LayoutConfig): GeneratedLayout {
  if (isMapPlan(config.archetype)) return generateMapPlan(config.archetype, config.seed, config.floorTiles, config.variant);
  if (isCampaignPlan(config.archetype)) return generateCampaignLayout(config.archetype, config.seed, config.floorTiles, config.paths);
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
    case 'shard_spiral': layout.spiral(); break;
    case 'crucible':
    case 'arena': layout.arena(); break;
  }
  return layout.finish();
}
