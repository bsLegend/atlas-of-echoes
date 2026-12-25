// Loads the sculptures baked by scripts/sculpt. Each file is a gzip-packed
// stack of detail levels, from close-up to shadow proxy.
export interface Bone { n: string; p?: string; at: number[]; tip?: number[] }
export interface Sculpture3D { name: string; bones: Bone[]; lods: any[]; height: number }

const ready = new Map<string, Sculpture3D>();
const pending = new Map<string, Promise<Sculpture3D | null>>();
export const heroNames = ['marauder', 'ranger', 'duelist', 'shadow', 'templar', 'witch'];
/** The model of a character: its ascendancy once chosen, otherwise its class. */
export const heroModel = (save?: { classId?: string; ascendancyId?: string }) => save?.ascendancyId ? 'asc_' + save.ascendancyId : save?.classId || 'marauder';
export const mobNames = ['husk', 'marksman', 'ravager', 'ghoul', 'brute', 'golem', 'behemoth', 'colossus', 'cultist',
  'weaver', 'soulweaver', 'harbinger', 'archon', 'champion', 'dreadlord', 'imperator', 'spitter', 'brood',
  'wanderer', 'lanternkeeper', 'twinserpent', 'brokenking', 'stardevourer', 'atlaskeeper'];
export const propNames = ['wall', 'arch', 'pillar', 'broken', 'rubble', 'candles', 'brazier', 'boulder', 'tree',
  'spikes', 'cliff', 'crystal', 'tomb', 'monolith', 'deadtree', 'palm', 'coral', 'crag', 'ledge', 'peak', 'icecliff', 'seastack',
  'stalagmite', 'wreck', 'mausoleum', 'graves', 'balustrade', 'quay', 'pipe', 'rampart',
  'rifthand', 'centurion', 'standard', 'arcade', 'mirrorshard', 'cogwheel',
  'abyssrib', 'abyssskull', 'soulspire', 'vaultdoor', 'depositwall', 'vaultwall', 'vaultrail', 'bullion', 'coinheap', 'vaultlamp',
  'elder', 'mossruin', 'mosspath', 'bloom', 'starstone', 'templebay', 'starbearer', 'staraltar', 'floatstone', 'templestair',
  'basalt', 'minerig', 'forgewall', 'embercrystal', 'brokenbridge', 'frosthouse', 'icefall', 'frosttree', 'palisade',
  'islet', 'riftring', 'armillary', 'voidspur', 'monument', 'greatpillar', 'cruciblerim', 'crucgate', 'starseal'];
/** Split rock and ice, drawn with hard facets. */
export const crispNames = new Set(['crag', 'ledge', 'peak', 'icecliff', 'seastack', 'basalt', 'embercrystal', 'icefall', 'frosttree', 'islet', 'voidspur', 'floatstone']);

export const sculpture = (name: string) => ready.get(name);

export function loadSculpture(name: string) {
  let job = pending.get(name);
  if (!job) {
    job = decode(name).catch(error => {
      console.error('Sculpture ' + name + ' failed to load', error);
      pending.delete(name);
      return null;
    });
    pending.set(name, job);
  }
  return job;
}

async function decode(name: string): Promise<Sculpture3D> {
  const response = await fetch('./assets/models/' + name + '.bin');
  if (!response.ok) throw Error(String(response.status));
  const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const size = new DataView(data).getUint32(0, true), base = 4 + size;
  const { bones, lo, hi, lods } = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size)));
  const sculpt: Sculpture3D = { name, bones, height: hi[1], lods: lods.map(l => {
    const geo = new THREE.BufferGeometry();
    const packed = new Uint16Array(data, base + l.pos, l.n * 3), position = new Float32Array(l.n * 3);
    for (let i = 0; i < position.length; i++) position[i] = lo[i % 3] + packed[i] / 65535 * (hi[i % 3] - lo[i % 3]);
    const bytes = (key: string, width: number, normalized = true) =>
      new THREE.BufferAttribute(new Uint8Array(data, base + l[key], l.n * width), width, normalized);
    geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(data, base + l.nor, l.n * 3), 3, true));
    geo.setAttribute('color', bytes('col', 3));
    geo.setAttribute('aMat', bytes('mat', 4));
    if (bones.length > 1) {
      geo.setAttribute('aJoint', bytes('joi', 4, false));
      geo.setAttribute('aWeight', bytes('wei', 4));
    }
    geo.setIndex(new THREE.BufferAttribute(l.wide ? new Uint32Array(data, base + l.idx, l.t) : new Uint16Array(data, base + l.idx, l.t), 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(...lo.map((v, i) => (v + hi[i]) / 2)),
      Math.hypot(...lo.map((v, i) => (hi[i] - v) / 2)));
    return geo;
  }) };
  ready.set(name, sculpt);
  return sculpt;
}
