import { HIDEOUT_TILES, TILE_SIZE } from './constants';

export const center = (Math.floor(HIDEOUT_TILES / 2) + .5) * TILE_SIZE;
export const border = 2 * TILE_SIZE;
export const extent = HIDEOUT_TILES * TILE_SIZE - 2 * border;

// IDs are persistent save keys. Offsets are relative to the spawn point.
const devices = [
  { type:'map_device',      x:0,    y:-190, label:'Map Device [M]' },
  { type:'navali',          x:0,    y:120,  label:'Navali · Divination' },
  { type:'vendor',          x:-225, y:-135, label:'Vendor Shop [V]' },
  { type:'dummy',           x:225,  y:-135, label:'Target Dummy', hitShake:0 },
  { type:'well_of_souls',   x:-290, y:45,   label:'Well of Souls [Desecrate]' },
  { type:'expedition_camp', x:290,  y:45,   label:'Kalguuran Camp [X]' },
  { type:'realm_altar',     x:-177, y:152,  label:'Realm Altar [O]' },
  { type:'outlaw_fixer',    x:177,  y:152,  label:'Black Market Fixer [N]' },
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
  return type === 'brazier' ? 18 : type === 'map_device' ? 60 : 46;
}

export function placementError(layout: Device[], device: Device, {x,y}: Position) {
  const size = radius(device.type) + 6;
  if (!Number.isFinite(x) || !Number.isFinite(y) || Math.min(x,y) < border + size ||
      Math.max(x,y) > border + extent - size) return 'Stay inside the hideout walls.';
  if (Math.hypot(x-center,y-center) < size + 38) return 'Keep the arrival point clear.';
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
    if (!placementError(layout, device, device)) {
      layout.push({...device});
      continue;
    }
    // Find the closest free spot if a new station's default is already taken.
    let nearest: Position | undefined;
    let distance = Infinity;
    for (let y = border+72; y < border+extent; y += 48) {
      for (let x = border+72; x < border+extent; x += 48) {
        const delta = Math.hypot(device.x-x,device.y-y);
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
