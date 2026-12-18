import { BIOMES } from '../data/biomes';
import { CHUNK_PX, CHUNK_TILES, HIDEOUT_TILES, TILE_SIZE } from '../data/constants';

import { SpriteBank } from './sprites';

import { runtime } from '../state/store';



export function getOrBakeChunk(cx, cy) {
  const key = cx+','+cy;
  if (runtime.chunks.has(key)) return runtime.chunks.get(key);
  const c = document.createElement('canvas'); c.width = CHUNK_PX; c.height = CHUNK_PX;
  const cx2 = c.getContext('2d');
  const isHideout = runtime.mode === 'hideout';
  const tiles = SpriteBank.getBiomeTiles(isHideout ? 'hideout' : runtime.biome?.id || BIOMES[0].id);
  const mw = runtime.mapW, mh = runtime.mapH;

  for (let ly=0; ly<CHUNK_TILES; ly++) {
    const ty = cy*CHUNK_TILES + ly; if (ty >= mh) continue;
    for (let lx=0; lx<CHUNK_TILES; lx++) {
      const tx = cx*CHUNK_TILES + lx; if (tx >= mw) continue;
      const px = lx*TILE_SIZE, py = ly*TILE_SIZE;
      const hash = ((tx*73856093) ^ (ty*19349663)) >>> 0;
      if (runtime.grid[ty*mw + tx] === 1) {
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

  // Ornate Hideout Sanctuary Mosaic Emblem
  if (isHideout) {
    const hcx = Math.floor(HIDEOUT_TILES/2)*TILE_SIZE + 32 - cx*CHUNK_PX;
    const hcy = Math.floor(HIDEOUT_TILES/2)*TILE_SIZE + 32 - cy*CHUNK_PX;
    if (hcx > -240 && hcx < CHUNK_PX + 240 && hcy > -240 && hcy < CHUNK_PX + 240) {
      cx2.save();
      const rugG = cx2.createRadialGradient(hcx, hcy, 12, hcx, hcy, 155);
      rugG.addColorStop(0, 'rgba(127,29,29,0.36)'); rugG.addColorStop(0.75, 'rgba(180,83,9,0.22)'); rugG.addColorStop(1, 'rgba(0,0,0,0)');
      cx2.fillStyle = rugG; cx2.beginPath(); cx2.arc(hcx, hcy, 155, 0, Math.PI*2); cx2.fill();
      cx2.strokeStyle = 'rgba(245,158,11,0.32)'; cx2.lineWidth = 2.5;
      cx2.beginPath(); cx2.arc(hcx, hcy, 132, 0, Math.PI*2); cx2.stroke();
      cx2.beginPath(); cx2.arc(hcx, hcy, 96, 0, Math.PI*2); cx2.stroke();
      for (let i=0; i<8; i++) {
        const a = (i/8)*Math.PI*2;
        cx2.beginPath(); cx2.moveTo(hcx+Math.cos(a)*40, hcy+Math.sin(a)*40); cx2.lineTo(hcx+Math.cos(a)*132, hcy+Math.sin(a)*132); cx2.stroke();
      }
      cx2.restore();
    }
  }

  runtime.chunks.set(key, c);
  return c;
}
