import { sanctuaryFloor } from './sanctuary';
import { coastalMaps, ground, landscapeId, paintBorder } from './terrain';
import { CHUNK_PX, CHUNK_TILES, TILE_SIZE } from '../data/constants';

import { runtime } from '../state/store';

export function getOrBakeChunk(cx, cy) {
  const key = cx+','+cy;
  if (runtime.chunks.has(key)) return runtime.chunks.get(key);
  const c = document.createElement('canvas'); c.width = CHUNK_PX; c.height = CHUNK_PX;
  const cx2 = c.getContext('2d');
  const isHideout = runtime.mode === 'hideout';
  const id=landscapeId();
  if (!isHideout) {
    cx2.fillStyle=coastalMaps.has(id)?'#133442':'#070913'; cx2.fillRect(0,0,CHUNK_PX,CHUNK_PX);
    const pattern=cx2.createPattern(ground(id),'repeat');
    pattern.setTransform(new DOMMatrix().translate(-cx*CHUNK_PX,-cy*CHUNK_PX));
    cx2.fillStyle=pattern;
  }
  if (isHideout) {
    cx2.drawImage(sanctuaryFloor(runtime.props), -cx*CHUNK_PX, -cy*CHUNK_PX);
  }
  const mw = runtime.mapW, mh = runtime.mapH;

  for (let ly=0; ly<CHUNK_TILES; ly++) {
    const ty = cy*CHUNK_TILES + ly; if (ty >= mh) continue;
    for (let lx=0; lx<CHUNK_TILES; lx++) {
      const tx = cx*CHUNK_TILES + lx; if (tx >= mw) continue;
      const px = lx*TILE_SIZE, py = ly*TILE_SIZE;
      if (runtime.grid[ty*mw + tx] === 1) {
        if (isHideout) continue;
        cx2.fillRect(px,py,TILE_SIZE,TILE_SIZE);
      }
    }
  }
  if (!isHideout) paintBorder(cx2,id,cx*CHUNK_TILES,cy*CHUNK_TILES,CHUNK_TILES);
  runtime.chunks.set(key, c);
  return c;
}
