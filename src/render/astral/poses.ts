// Procedural animation, sampled once per skeleton into a bone texture.
// At runtime an actor only stores which rows to read.
import type { Bone, Sculpture3D } from './sculptures';

const { sin, cos, max, abs, PI, hypot } = Math;
export const FRAMES = 48;
export const clips = ['idle', 'run', 'strike', 'strike2', 'spin', 'cast', 'slam'] as const;
export type Clip = typeof clips[number];

type Style = 'dual' | 'blade' | 'shield' | 'archer' | 'heavy' | 'mage' | 'staff' | 'beast' | 'insect';
const styles: Record<string, Style> = {
  berserker: 'dual', duelist: 'dual', shadow: 'dual', ranger: 'archer', templar: 'shield', witch: 'staff',
  husk: 'dual', marksman: 'archer', brute: 'heavy', golem: 'heavy', behemoth: 'heavy', colossus: 'heavy',
  cultist: 'mage', weaver: 'mage', soulweaver: 'mage', harbinger: 'mage', archon: 'mage',
  champion: 'blade', dreadlord: 'blade', imperator: 'shield', ravager: 'beast', ghoul: 'beast', spitter: 'insect', brood: 'insect',
  wanderer: 'mage', lanternkeeper: 'mage', twinserpent: 'mage', brokenking: 'blade', stardevourer: 'insect', atlaskeeper: 'mage'
};

const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function key(t: number, ...k: [number, number][]) {
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return lerp(k[i - 1][1], k[i][1], ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
  return k[k.length - 1][1];
}

type Rot = Record<string, [number, number, number]>;
function pose(style: Style, name: string, clip: Clip, u: number, leg: { l1: number; l2: number }) {
  const r: Rot = {}, move = { x: 0, y: 0, z: 0 };
  const q = (n: string, x = 0, y = 0, z = 0) => { r[n] = [x, y, z]; };
  const wave = u * PI * 2, run = clip === 'run' ? 1 : 0, idle = 1 - run, spin = clip === 'spin' ? 1 : 0;
  const atk = clip === 'strike' || clip === 'strike2' || clip === 'cast' ? u : -1, left = clip === 'strike2';
  const br = run ? 0 : sin(wave), st = sin(wave) * run, ct = cos(wave) * run;
  if (style === 'insect') {
    const rear = atk < 0 ? 0 : key(atk, [0, 0], [.4, 1], [.55, -.35], [1, 0]);
    move.y = br * .7 + run * .5 * abs(sin(wave * 2)); q('hips', -.2 * rear, 0, st * .03);
    q('head', .1 * br - .3 * rear, .1 * st); q('tail', .07 * br + .32 * rear, -.1 * st);
    for (const [s, k] of [[1, 'L'], [-1, 'R']] as const) for (let i = 0; i < 4; i++) {
      const ph = wave + (i % 2 ? PI : 0) + (s > 0 ? 0 : PI), lift = max(0, cos(ph)) * run, front = i === (name === 'brood' || name === 'stardevourer' ? 3 : 2);
      // Raise the leg about its own axis, then swing it along the body.
      q('leg' + k + i, front ? -.75 * max(0, rear) : 0, sin(ph) * .27 * run * s, s * (.34 * lift + .025 * br + (front ? .3 * max(0, rear) : 0)));
      q('tip' + k + i, 0, 0, -s * .4 * lift);
    }
    return { r, move };
  }
  const heavy = style === 'heavy', floats = style === 'mage', beast = style === 'beast', robe = floats || style === 'staff';
  const stance = heavy ? .16 : beast ? .24 : robe ? .06 : .32, A = heavy ? .5 : beast ? .85 : robe ? .3 : .78;
  const th = [-st * A - .18 * run - stance * idle, st * A - .18 * run + stance * .75 * idle];
  const sh = [(.3 + max(0, ct) * 1.15) * run + stance * idle, (.3 + max(0, -ct) * 1.15) * run + stance * .9 * idle];
  if (beast) { th[0] -= .34; th[1] -= .34; sh[0] += .5; sh[1] += .5; }
  if (floats) { th.fill(.12); sh.fill(.2); }
  let down = 0;
  ['L', 'R'].forEach((k, i) => {
    const s = i ? -1 : 1, spread = (robe ? .02 : .09) * idle + spin * .1;
    q('thigh' + k, th[i], 0, s * spread); q('shin' + k, sh[i]); q('foot' + k, -(th[i] + sh[i]) * .85, s * .14 * idle, -s * spread);
    down = max(down, leg.l1 * cos(th[i]) + leg.l2 * cos(th[i] + sh[i]));
  });
  const swing = atk < 0 ? 0 : key(atk, [0, 0], [.38, -1], [.55, 1], [.72, .8], [1, 0]);
  move.y = -(leg.l1 + leg.l2 - down) + (floats ? 3 + br * 1.3 : 0) + run * abs(ct) * (heavy ? 1.4 : .9) - max(0, swing) * (heavy ? 1.8 : .9);
  move.z = max(0, swing) * (heavy ? 1.6 : robe ? .5 : 2.2);
  q('hips', run * (floats ? .22 : .1), .12 * st + (robe ? 0 : .2) * idle, .05 * st);
  let cx = .07 + run * (floats ? .14 : .22) + br * .025, cy = -.24 * st - (robe ? 0 : .26) * idle;
  const arm = { L: [.5 * st - .22, .08, .12 + br * .02], R: [-.5 * st - .22, -.08, -.12 - br * .02] };
  const fore = { L: -.5 - run * .35, R: -.5 - run * .35 }, hand = { L: [.3, -.12, 0], R: [.3, .12, 0] };
  if (floats) {
    arm.L = [-.3 + br * .1, .1, .22 + .07 * br]; arm.R = [-.15, -.1, -.14]; fore.L = -.35; fore.R = -.15;
    hand.L = [0, 0, 0]; hand.R = [.27 - cx, 0, 0];
  }
  if (style === 'staff') { arm.L = [-.12 + br * .04 + st * .12, .1, .06]; arm.R = [-.1 - st * .12, -.1, -.05]; fore.L = fore.R = -.12; hand.L = [.12, 0, 0]; hand.R = [.2 - cx, 0, 0]; }
  if (style === 'archer') { arm.L = [-.62 + st * .12, -.1, .12]; fore.L = -.42; hand.L = [.1, 0, -.2]; arm.R[0] -= .1; fore.R = -.9; }
  if (style === 'shield') { arm.L = [-.5 + st * .1, -.62, .1]; fore.L = -.35; hand.L = [0, 0, 0]; }
  if (beast) { arm.L = [-.1 + st * .75, 0, .05 + .03 * br]; arm.R = [-.1 - st * .75, 0, -.05 - .03 * br]; fore.L = -.15 - max(0, -st) * .5; fore.R = -.15 - max(0, st) * .5; hand.L[0] = hand.R[0] = .1; cx += .08; }
  if (heavy) { arm.L[2] += .06; arm.R[2] -= .06; fore.L = fore.R = -.32; }
  if (atk >= 0) {
    const m = left ? 'L' : 'R', f = left ? 1 : -1;
    if (style === 'archer') {
      // Turn side-on, raise the bow, pull past the cheek and let go.
      const up = key(atk, [0, 0], [.22, 1], [.74, 1], [1, 0]), pull = key(atk, [0, 0], [.14, .15], [.4, 1], [.47, -.25], [.62, 0], [1, 0]);
      cy = lerp(cy, -.85, up); arm.L = [lerp(arm.L[0], -1.5, up), lerp(arm.L[1], .8, up), lerp(.12, .1, up)]; fore.L = lerp(fore.L, -.06, up); hand.L = [.05 * up, 0, 0];
      arm.R = [lerp(arm.R[0], -1.42, up), lerp(0, .5 - pull * .62, up), lerp(-.12, -.35 - .5 * pull, up)]; fore.R = lerp(fore.R, -1.15 - 1.05 * pull, up); cx = lerp(cx, -.04 * pull, up);
    } else if (floats || style === 'staff') {
      cx += key(atk, [0, 0], [.4, -.22], [.56, .28], [1, 0]);
      arm.L[0] = key(atk, [0, arm.L[0]], [.4, -2.1], [.56, -1.35], [1, arm.L[0]]);
      arm.R[0] = key(atk, [0, arm.R[0]], [.4, -.95], [.56, -1.15], [1, arm.R[0]]); hand.R[0] = key(atk, [0, hand.R[0]], [.4, .75], [.56, 1.35], [1, hand.R[0]]);
    } else if (heavy) {
      arm.R = [key(atk, [0, arm.R[0]], [.4, -2.8], [.55, -.6], [.72, -.55], [1, arm.R[0]]), 0, -.12]; arm.L = [key(atk, [0, arm.L[0]], [.4, -2.4], [.55, -.6], [1, arm.L[0]]), 0, .12];
      fore.R = fore.L = key(atk, [0, -.32], [.4, -.85], [.55, -.08], [1, -.32]); hand.R[0] = key(atk, [0, .3], [.4, -.5], [.55, .4], [1, .3]); cx += key(atk, [0, 0], [.4, -.4], [.55, .6], [.72, .5], [1, 0]);
    } else if (beast) {
      for (const k of ['L', 'R'] as const) { const g = k === 'L' ? 1 : -1; arm[k] = [key(atk, [0, -.1], [.38, -2.1], [.54, -.7], [1, -.1]), g * key(atk, [0, 0], [.38, .5], [.56, -.7], [1, 0]), g * key(atk, [0, .05], [.38, .75], [.55, -.1], [1, .05])]; fore[k] = key(atk, [0, -.15], [.38, -.9], [.54, -.1], [1, -.15]); }
      cx += key(atk, [0, 0], [.38, -.42], [.55, .5], [1, 0]);
    } else {
      arm[m] = [key(atk, [0, arm[m][0]], [.34, -2.6], [.53, -.5], [.7, -.1], [1, arm[m][0]]), key(atk, [0, 0], [.34, -f * .5], [.53, f * .75], [1, 0]), f * key(atk, [0, .12], [.34, .7], [.53, .15], [1, .12])];
      fore[m] = key(atk, [0, -.5], [.34, -1.25], [.53, -.1], [1, -.5]); hand[m][0] = key(atk, [0, .3], [.34, -.5], [.53, .9], [1, .3]);
      cy += f * key(atk, [0, 0], [.34, .75], [.56, -.85], [1, 0]); cx += key(atk, [0, 0], [.34, -.12], [.56, .34], [1, 0]);
    }
  }
  if (clip === 'slam') {
    // Both arms lift the staff, hold it, and drive it down. The hand turns against the arm, so the staff stays upright.
    const lift = key(u, [0, 0], [.3, .9], [.5, 1], [.65, 0], [1, 0]), down = key(u, [0, 0], [.5, 0], [.65, 1], [1, 1]);
    cx = .07 - .3 * lift + .42 * down;
    arm.R = [-.15 - 2.25 * lift - .5 * down, -.1, -.14 + .1 * lift]; fore.R = -.15 - .35 * lift;
    arm.L = [-.3 - 2 * lift - .55 * down, .1 - .35 * (lift + down), .22]; fore.L = -.35 - .3 * lift;
    hand.R = [-cx - arm.R[0] - fore.R, 0, 0];
    move.y -= 3.4 * down;
  }
  if (spin) {
    for (const [k, f] of [['L', 1], ['R', -1]] as const) { arm[k] = [-.25, 0, f * 1.28]; fore[k] = -.1; hand[k] = [0, f * 1.15, -f * 1.2]; }
    cx = .22; cy = 0;
  }
  q('spine', run * .06 + cx * .45, cy * .4); q('chest', cx * .55, cy * .6);
  q('head', -cx * .62 - run * .05 + (style === 'archer' ? 0 : .03), -cy * .75 - (robe ? 0 : .1) * idle, 0);
  for (const k of ['L', 'R'] as const) { q('arm' + k, arm[k][0], arm[k][1], arm[k][2]); q('fore' + k, fore[k]); q('hand' + k, hand[k][0], hand[k][1], hand[k][2]); }
  const flow = run * .5 + spin * .75 + max(0, swing) * .22;
  q('cape1', .1 + flow + .04 * sin(wave * 2), 0, .04 * sin(wave)); q('cape2', .08 + flow * .55 + .1 * sin(wave * 2 + 1) * (.35 + run + spin), 0, .07 * sin(wave + 1));
  for (const [s, k] of [[1, 'L'], [-1, 'R']] as const) {
    q('arm2' + k, .08 * br - .5 * max(0, swing) + (beast ? -s * st * .4 : 0), s * -.5 * max(0, swing), s * (.08 * br + .3 * max(0, -swing))); q('fore2' + k, .1 * br - .35 * max(0, swing), 0, 0);
    const beat = name === 'ghoul' ? sin(wave * (run ? 1 : 2)) : sin(wave);
    q('wing1' + k, 0, s * (.12 + .1 * beat), s * (.36 * beat + .1)); q('wing2' + k, 0, s * .1 * beat, s * .34 * sin(wave * (name === 'ghoul' && !run ? 2 : 1) - .8));
  }
  return { r, move };
}

export interface BoneTexture { texture: any; rows: Record<Clip, number>; width: number }
export function boneTexture({ name, bones }: Sculpture3D): BoneTexture {
  const style = styles[name] || 'dual', at = Object.fromEntries(bones.map(b => [b.n, b.at]));
  const between = (a: string, b: string) => at[a] && at[b] ? hypot(at[a][1] - at[b][1], at[a][2] - at[b][2]) : 0;
  const leg = { l1: between('thighL', 'shinL'), l2: between('shinL', 'footL') };
  const width = bones.length * 3, data = new Float32Array(width * FRAMES * clips.length * 4), rows = {} as Record<Clip, number>;
  const world: any[] = bones.map(() => new THREE.Matrix4()), local = new THREE.Matrix4(), skin = new THREE.Matrix4();
  const euler = new THREE.Euler(), turn = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), offset = new THREE.Vector3();
  const parent = bones.map((b: Bone) => bones.findIndex(p => p.n === b.p));
  clips.forEach((clip, c) => {
    rows[clip] = c * FRAMES;
    for (let f = 0; f < FRAMES; f++) {
      const looped = clip === 'idle' || clip === 'run' || clip === 'spin';
      const { r, move } = pose(style, name, clip, f / (looped ? FRAMES : FRAMES - 1), leg);
      bones.forEach((b, i) => {
        const p = parent[i], from = p < 0 ? [0, 0, 0] : bones[p].at, e = r[b.n] || [0, 0, 0];
        offset.set(b.at[0] - from[0], b.at[1] - from[1], b.at[2] - from[2]);
        if (p < 0) { offset.x += move.x; offset.y += move.y; offset.z += move.z; }
        local.compose(offset, turn.setFromEuler(euler.set(e[0], e[1], e[2])), one);
        if (p < 0) world[i].copy(local); else world[i].multiplyMatrices(world[p], local);
        const m = skin.makeTranslation(-b.at[0], -b.at[1], -b.at[2]).premultiply(world[i]).elements;
        const o = ((c * FRAMES + f) * width + i * 3) * 4;
        for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) data[o + row * 4 + col] = m[col * 4 + row];
      });
    }
  });
  const texture = new THREE.DataTexture(data, width, FRAMES * clips.length, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return { texture, rows, width };
}
