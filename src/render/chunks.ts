import { sanctuaryFloor } from './sanctuary';
import { BIOMES } from '../data/biomes';
import { CHUNK_PX, CHUNK_TILES, TILE_SIZE } from '../data/constants';

import { SpriteBank } from './sprites';

import { runtime } from '../state/store';



export function getOrBakeChunk(cx, cy) {
  const key = cx+','+cy;
  if (runtime.chunks.has(key)) return runtime.chunks.get(key);
  const c = document.createElement('canvas'); c.width = CHUNK_PX; c.height = CHUNK_PX;
  const cx2 = c.getContext('2d');
  const isHideout = runtime.mode === 'hideout';
  const tiles = SpriteBank.getBiomeTiles(isHideout ? 'hideout' : runtime.biome?.id || BIOMES[0].id);
  if (isHideout) {
    cx2.drawImage(sanctuaryFloor(runtime.props), -cx*CHUNK_PX, -cy*CHUNK_PX);
  }
  const mw = runtime.mapW, mh = runtime.mapH;

  for (let ly=0; ly<CHUNK_TILES; ly++) {
    const ty = cy*CHUNK_TILES + ly; if (ty >= mh) continue;
    for (let lx=0; lx<CHUNK_TILES; lx++) {
      const tx = cx*CHUNK_TILES + lx; if (tx >= mw) continue;
      const px = lx*TILE_SIZE, py = ly*TILE_SIZE;
      const hash = ((tx*73856093) ^ (ty*19349663)) >>> 0;
      if (runtime.grid[ty*mw + tx] === 1) {
        if (isHideout) continue;
        cx2.drawImage(tiles.floors[hash % tiles.floors.length], px, py);
        // Wall-to-floor ambient occlusion drop shadows
        if (ty > 0 && runtime.grid[(ty-1)*mw + tx] === 0) {
          const ao = cx2.createLinearGradient(px, py, px, py+18);
          ao.addColorStop(0, 'rgba(0,0,0,0.52)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
          cx2.fillStyle = ao; cx2.fillRect(px, py, TILE_SIZE, 18);
        }
        if (tx > 0 && runtime.grid[ty*mw + (tx-1)] === 0) {
          const aoL = cx2.createLinearGradient(px, py, px+14, py);
          aoL.addColorStop(0, 'rgba(0,0,0,0.38)'); aoL.addColorStop(1, 'rgba(0,0,0,0)');
          cx2.fillStyle = aoL; cx2.fillRect(px, py, 14, TILE_SIZE);
        }
      } else {
        if (ty+1 < mh && runtime.grid[(ty+1)*mw + tx] === 1) {
          cx2.drawImage(tiles.walls[hash % tiles.walls.length], px, py);
        } else {
          cx2.drawImage(tiles.deeps[hash % tiles.deeps.length], px, py);
        }
      }
    }
  }

  runtime.chunks.set(key, c);
  return c;
}
