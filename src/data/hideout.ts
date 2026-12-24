import { HIDEOUT_TILES, TILE_SIZE } from './constants';

export const center = (Math.floor(HIDEOUT_TILES / 2) + .5) * TILE_SIZE;
/** The paved court is a square around the arrival point, between the arcades and the southern railing. */
export const extent = 1152;
export const border = center - extent / 2;

/** Solid furniture and masonry, relative to the arrival point: x, y, half width, half depth. */
export const furniture: [x: number, y: number, w: number, d: number][] = [
  [0, -530, 122, 46],
  [-520, -524, 38, 26], [-432, -538, 34, 22], [470, -536, 20, 20], [520, -512, 21, 21], [528, -456, 17, 17],
  [-252, -532, 20, 20], [-540, -128, 20, 20], [-546, -404, 20, 20], [252, -532, 17, 17], [332, -540, 34, 16],
  [-516, -318, 34, 30], [-538, 28, 24, 26], [-536, 104, 20, 41], [-540, 176, 25, 28], [-528, 254, 20, 41],
  [532, 42, 28, 32], [530, 98, 18, 20], [544, 142, 23, 27], [522, 168, 20, 22], [520, 262, 24, 24],
  [266, 524, 26, 22], [336, 522, 33, 26], [412, 530, 30, 25], [470, 522, 20, 20], [446, -116, 20, 20]
];
/** Round terraces outside the arcades. Two open bays on either side lead to them. */
export const terraces = [{ x: -850, y: -115, r: 186 }, { x: 930, y: -90, r: 146 }];
export const doorways = [-205, -51];
const buttresses = [-282, -128, 26];

/** Whether the player can stand here. Covers the court, both terraces and the passages between them. */
export function hideoutFloor(x: number, y: number) {
  const u = x - center, v = y - center, side = Math.abs(u);
  if (side < 552 && v > -548 && v < 566) return !furniture.some(([fx, fy, w, d]) => Math.abs(u - fx) < w && Math.abs(v - fy) < d);
  // Between the piers of an open bay, then across the strip under the flying buttresses.
  if (side >= 552 && side <= 622) return doorways.some(z => Math.abs(v - z) < 38);
  if (Math.hypot(u + 900, v + 40) < 30 || Math.hypot(u - terraces[1].x, v - terraces[1].y) < 86) return false;
  if (terraces.some(t => Math.hypot(u - t.x, v - t.y) < t.r)) return true;
  return side > 622 && side < 790 && v > -240 && v < 22 && !buttresses.some(z => Math.abs(side - 704) < 32 && Math.abs(v - z) < 32);
}

// IDs are persistent save keys. Offsets are relative to the spawn point.
const devices = [
  { type:'map_device',      x:0,    y:-190, label:'Map Device [M]' },
  { type:'navali',          x:0,    y:160,  label:'Navali · Divination' },
  { type:'vendor',          x:-225, y:-135, label:'Vendor Shop [V]' },
  { type:'dummy',           x:225,  y:-135, label:'Target Dummy', hitShake:0 },
  { type:'well_of_souls',   x:-290, y:45,   label:'Well of Souls [Desecrate]' },
  { type:'expedition_camp', x:290,  y:45,   label:'Kalguuran Camp [X]' },
  { type:'realm_altar',     x:-177, y:152,  label:'Realm Altar [O]' },
  { type:'outlaw_fixer',    x:177,  y:152,  label:'Black Market Fixer [N]' },
  { type:'stash',           x:510,  y:-280, label:'Stash' },
  { type:'brazier', x:-115, y:-280, seed:11, color:'#67e8f9' },
  { type:'brazier', x:115,  y:-280, seed:23, color:'#67e8f9' },
  { type:'brazier', x:-295, y:205,  seed:37, color:'#67e8f9' },
  { type:'brazier', x:295,  y:205,  seed:51, color:'#67e8f9' }
];

export const hideoutDefaults = devices.map(d => ({
  ...d, id: d.seed ? d.type + '-' + d.seed : d.type, x: center + d.x, y: center + d.y
}));
export type Device = typeof hideoutDefaults[number];
export type Position = { x: number, y: number };

export function radius(type: string) {
  return type === 'brazier' ? 18 : type === 'stash' ? 34 : type === 'map_device' ? 60 : 46;
}

export function placementError(layout: Device[], device: Device, {x,y}: Position) {
  const size = radius(device.type) + 6;
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.min(x,y) < border + size ||
      Math.max(x,y) > border + extent - size) return 'Stay inside the hideout walls.';
  if (Math.hypot(x-center,y-center) < size + 38) return 'Keep the arrival point clear.';
  if (furniture.some(([fx, fy, w, d]) => Math.hypot(Math.max(0, Math.abs(x-center-fx)-w), Math.max(0, Math.abs(y-center-fy)-d)) < size - 8))
    return 'Something is already standing there.';
  if (layout.some(d => d.id !== device.id && Math.hypot(d.x-x,d.y-y) < size + radius(d.type) + 6))
    return 'Leave space between devices.';
  return '';
}

export function createLayout(saved?: Record<string, Position>) {
  const layout: Device[] = [];
  // Place saved devices first so swaps work and new content cannot displace them.
  for (const device of hideoutDefaults) {
    const pos = saved?.[device.id];
    if (pos && !placementError(layout, device, pos)) layout.push({...device, x:pos.x, y:pos.y});
  }
  for (const device of hideoutDefaults) {
    if (layout.some(d => d.id === device.id)) continue;
    // A saved spot that is no longer free moves to the closest one that is.
    const spot = saved?.[device.id], wanted = spot && Number.isFinite(spot.x) && Number.isFinite(spot.y) && Math.max(Math.abs(spot.x-center), Math.abs(spot.y-center)) < extent ? spot : device;
    if (wanted === device && !placementError(layout, device, device)) {
      layout.push({...device});
      continue;
    }
    let nearest: Position | undefined;
    let distance = Infinity;
    for (let y = border+32; y < border+extent; y += 16) {
      for (let x = border+32; x < border+extent; x += 16) {
        const delta = Math.hypot(wanted.x-x,wanted.y-y);
        if (delta >= distance || placementError(layout, device, {x,y})) continue;
        nearest = {x,y};
        distance = delta;
      }
    }
    if (!nearest) return hideoutDefaults.map(d => ({...d}));
    layout.push({...device,...nearest});
  }
  return hideoutDefaults.map(device => layout.find(d => d.id === device.id)!);
}
