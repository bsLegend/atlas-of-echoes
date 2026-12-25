// Procedural animation, sampled once per skeleton into a bone texture.
// At runtime an actor only stores which rows to read.
import type { Bone, Sculpture3D } from './sculptures';

const { sin, cos, max, abs, PI, hypot } = Math;
export const FRAMES = 48;
export const clips = ['idle', 'run', 'strike', 'strike2', 'spin', 'cast', 'slam', 'smash'] as const;
export type Clip = typeof clips[number];

type Style = 'guard' | 'great' | 'greatsword' | 'lantern' | 'thrower' | 'knives' | 'fence' | 'dual' | 'blade' | 'shield' | 'archer' | 'heavy' | 'mage' | 'staff' | 'beast' | 'insect';
const styles: Record<string, Style> = {
  marauder: 'dual', duelist: 'dual', shadow: 'knives', ranger: 'archer', templar: 'shield', witch: 'staff',
  husk: 'dual', marksman: 'archer', brute: 'heavy', golem: 'heavy', behemoth: 'heavy', colossus: 'heavy',
  cultist: 'mage', weaver: 'mage', soulweaver: 'mage', harbinger: 'mage', archon: 'mage',
  champion: 'blade', dreadlord: 'blade', imperator: 'shield', ravager: 'beast', ghoul: 'beast', spitter: 'insect', brood: 'insect',
  wanderer: 'mage', lanternkeeper: 'mage', twinserpent: 'mage', brokenking: 'blade', stardevourer: 'insect', atlaskeeper: 'mage',
  asc_juggernaut: 'guard', asc_berserker: 'great', asc_chieftain: 'great', asc_warden: 'guard', asc_deadeye: 'archer', asc_pathfinder: 'archer',
  asc_slayer: 'greatsword', asc_gladiator: 'guard', asc_champion: 'fence', asc_assassin: 'knives', asc_trickster: 'knives', asc_saboteur: 'thrower',
  asc_inquisitor: 'lantern', asc_hierophant: 'staff', asc_guardian: 'guard', asc_occultist: 'staff', asc_elementalist: 'staff', asc_necromancer: 'staff'
};

const ease = (t: number) => t * t * (3 - 2 * t);
// Hero styles also tell attacks, spells and slams apart. Monsters use one signature attack.
const heroes = Object.fromEntries(Object.keys(styles).filter(n => n.startsWith('asc_') || ['marauder', 'duelist', 'shadow', 'ranger', 'templar', 'witch'].includes(n)).map(n => [n, 1]));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const to2 = (x: number, w: number, hit: number) => x - .2 * w + .3 * hit;
function key(t: number, ...k: [number, number][]) {
  for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return lerp(k[i - 1][1], k[i][1], ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
  return k[k.length - 1][1];
}

type Vec = [number, number, number];
type Rot = Record<string, Vec>;

// Two-handed weapons: the pose moves the shaft, and both arms follow it.
interface Hold { at: Vec; dir: Vec; edge: Vec; grip: number }
const holds: Record<'great' | 'greatsword', { rest: Hold; high: Hold; hit: Hold; spin: Hold; call: Hold }> = {
  great: {
    rest: { at: [-8.6, 36.5, 9.6], dir: [-.9, .42, .06], edge: [.4, .9, .15], grip: 16.5 },
    high: { at: [-8, 47.5, 3.5], dir: [-.35, .72, -.6], edge: [.1, .6, .75], grip: 12 },
    hit: { at: [-3, 33, 13], dir: [.16, -.22, 1], edge: [.15, 1, .2], grip: 11 },
    spin: { at: [-6, 36, 11.5], dir: [-1, .05, .35], edge: [.3, .1, 1], grip: 13 },
    call: { at: [-3, 43, 13], dir: [-.12, 1, .12], edge: [1, .1, 0], grip: 11 }
  },
  greatsword: {
    rest: { at: [-3.4, 32.5, 11.6], dir: [-.78, .62, .16], edge: [.6, .78, .1], grip: 6 },
    high: { at: [-5, 48, 5], dir: [-.3, .7, -.66], edge: [.1, .66, .75], grip: 5.5 },
    hit: { at: [-1.5, 33, 14], dir: [.16, -.16, 1], edge: [.15, 1, .16], grip: 5.5 },
    spin: { at: [-3.5, 35, 12.5], dir: [-1, .05, .4], edge: [.4, .1, 1], grip: 5.5 },
    call: { at: [-1.5, 42, 13], dir: [-.06, 1, .12], edge: [1, .1, 0], grip: 5.5 }
  }
};
const blend = (a: Hold, b: Hold, t: number, side: number): Hold => {
  const m = (p: Vec, q: Vec) => p.map((v, i) => lerp(v, i || side > 0 ? q[i] : -q[i], t)) as Vec;
  return { at: m(a.at, b.at), dir: m(a.dir, b.dir), edge: m(a.edge, b.edge), grip: lerp(a.grip, b.grip, t) };
};
/** Rotates each arm so its fist closes on the shaft. Everything is measured relative to the chest. */
function grasp(r: Rot, shift: Rot, hold: Hold, at: Record<string, number[]>) {
  const v = (p: number[]) => new THREE.Vector3(...p), dir = v(hold.dir).normalize(), P = v(hold.at);
  const frame = (y, z) => { const c = z.clone().normalize(), b = y.clone().addScaledVector(c, -y.dot(c)).normalize(); return new THREE.Matrix4().makeBasis(b.clone().cross(c), b, c); };
  const turn = m => new THREE.Quaternion().setFromRotationMatrix(m);
  const write = (n: string, q) => { const e = new THREE.Euler().setFromQuaternion(q); r[n] = [e.x, e.y, e.z]; };
  write('haft', turn(frame(v(hold.edge), dir)));
  shift.haft = P.clone().sub(v(at.haft)).toArray();
  for (const [k, s] of [['R', -1], ['L', 1]] as const) {
    const shoulder = v(at['arm' + k]), elbow = v(at['fore' + k]), wrist = v(at['hand' + k]), up = elbow.clone().sub(shoulder), low = wrist.clone().sub(elbow);
    const fist = v([s * 15.7, 27.6, 3.3]).sub(wrist), goal = s < 0 ? P : P.clone().addScaledVector(dir, -hold.grip), a = up.length(), b = low.length();
    let palm = new THREE.Quaternion(), knee = elbow, end = goal.clone(), reach = low.clone();
    // The wrist depends on the forearm and the other way round, so settle both.
    for (let i = 0; i < 4; i++) {
      palm = turn(frame(reach.clone().negate(), dir));
      const to = goal.clone().sub(fist.clone().applyQuaternion(palm)).sub(shoulder), d = Math.min(to.length(), (a + b) * .985), n = to.normalize();
      const along = (a * a - b * b + d * d) / (2 * d), out = Math.sqrt(max(0, a * a - along * along)), pole = v([s * .9, -.75, -.35]);
      pole.addScaledVector(n, -pole.dot(n)).normalize();
      knee = shoulder.clone().addScaledVector(n, along).addScaledVector(pole, out);
      end = shoulder.clone().addScaledVector(n, d); reach = end.clone().sub(knee);
    }
    const hinge = up.clone().cross(low), bent = knee.clone().sub(shoulder).cross(reach);
    const swing = (from, to) => turn(frame(bent, to)).multiply(turn(frame(hinge, from)).invert());
    const upper = swing(up, knee.clone().sub(shoulder)), lower = swing(low, reach);
    write('arm' + k, upper); write('fore' + k, upper.clone().invert().multiply(lower)); write('hand' + k, lower.clone().invert().multiply(palm));
  }
}
function pose(style: Style, name: string, clip: Clip, u: number, leg: { l1: number; l2: number }, at: Record<string, number[]>) {
  const r: Rot = {}, shift: Rot = {}, move = { x: 0, y: 0, z: 0 };
  const q = (n: string, x = 0, y = 0, z = 0) => { r[n] = [x, y, z]; };
  const wave = u * PI * 2, run = clip === 'run' ? 1 : 0, idle = 1 - run, spin = clip === 'spin' ? 1 : 0;
  const atk = clip === 'strike' || clip === 'strike2' || clip === 'cast' || clip === 'smash' ? u : -1;
  // Fighters with one free weapon arm answer an overhead blow with a sweep instead of switching hands.
  const single = style === 'guard' || style === 'shield' || style === 'lantern' || style === 'blade';
  const left = clip === 'strike2', spell = clip === 'cast', smash = clip === 'smash';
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
    return { r, move, shift };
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
  move.y = -(leg.l1 + leg.l2 - down) + (floats ? 3 + br * 1.3 : 0) + run * abs(ct) * (heavy ? 1.4 : .9) - max(0, swing) * (heavy ? 1.8 : smash ? 4.2 : spell ? .4 : .9);
  move.z = max(0, swing) * (heavy ? 1.6 : robe ? .5 : spell ? .7 : 2.2);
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
  // Large shields turn towards the enemy and leave the weapon arm free.
  if (style === 'guard') { arm.L = [-.42 + st * .08, -1.02, .3]; fore.L = -.38; hand.L = [0, 0, 0]; arm.R = [-.16 - st * .3, -.12, -.34]; fore.R = -.62 - run * .2; hand.R = [.42, .1, 0]; }
  // Lantern and flasks hang or stand upright whatever the arm does.
  if (style === 'lantern') { arm.L = [-.62 + st * .06, .1, .3 + br * .02]; fore.L = -1.25; hand.L = [1.87 - cx, 0, -.3]; }
  if (style === 'thrower') { arm.L = [-.3 + st * .12, .05, .14]; fore.L = -.75; hand.L = [.6, -.1, 0]; arm.R = [-.3 - st * .12, -.1, -.2]; fore.R = -1.05; hand.R = [-.1, 0, .1]; }
  if (heavy) { arm.L[2] += .06; arm.R[2] -= .06; fore.L = fore.R = -.32; }
  if (atk >= 0) {
    const m = left && !single ? 'L' : 'R', f = m === 'L' ? 1 : -1;
    // Every phase starts and ends at the resting value: raised at .36, landed at .55.
    const to = (rest: number, up: number, hit: number, hold = hit) => key(atk, [0, rest], [.36, up], [.55, hit], [.7, hold], [1, rest]);
    const limb = (k: 'L' | 'R', up: number[], hit: number[]) => {
      const g = k === 'L' ? 1 : -1;
      arm[k] = [to(arm[k][0], up[0], hit[0]), to(arm[k][1], 0, 0), g * to(g * arm[k][2], up[1], hit[1])];
      fore[k] = to(fore[k], up[2], hit[2]); hand[k] = [to(hand[k][0], up[3], hit[3]), to(hand[k][1], 0, 0), to(hand[k][2], 0, 0)];
    };
    const hero = name in heroes;
    if (hero && spell && style === 'archer') {
      // The bow stays low while the free hand throws the spell.
      limb('R', [-.7, .3, -1.9, .5], [-1.5, .02, -.08, -.5]); cy = to(cy, -.45, .5); cx = to(cx, -.08, .24);
    } else if (hero && spell && single) {
      const k = style === 'lantern' ? 'L' : 'R';
      if (k === 'L') { arm.L = [to(arm.L[0], -1.2, -1.75), .1, to(arm.L[2], .5, .1)]; fore.L = to(fore.L, -1.5, -.35); } else limb('R', [-2.5, .35, -.5, .3], [-1.75, .05, -.12, .55]);
      cx = to(cx, -.16, .16); cy = to(cy, k === 'L' ? .3 : -.35, k === 'L' ? -.35 : .35);
    } else if (hero && spell && !robe && !(style in holds)) {
      // Both hands gather above the shoulders and push the spell forward.
      for (const k of ['L', 'R'] as const) limb(k, [-2, .7, -1.25, .5], [-1.4, .12, -.12, 1.15]);
      cx = to(cx, -.22, .3); cy = to(cy, 0, 0);
    } else if (hero && smash && style === 'staff') {
      const lift = key(atk, [0, 0], [.36, 1], [.55, 0], [1, 0]), drop = key(atk, [0, 0], [.38, 0], [.55, 1], [.7, 1], [1, 0]);
      cx = .07 - .3 * lift + .36 * drop; arm.R = [arm.R[0] - 2.1 * lift - .4 * drop, -.1, -.05 - .06 * lift]; fore.R = -.12 - .35 * lift; hand.R = [.27 - cx - arm.R[0] - fore.R - .25, 0, 0];
      arm.L = [-.12 - 2 * lift - .7 * drop, .1 - .35 * (lift + drop), .1]; fore.L = -.2 - .3 * lift;
    } else if (hero && smash && !(style in holds)) {
      // Both weapons, or the one free arm, come down with the whole body.
      for (const k of single ? ['R'] as const : ['L', 'R'] as const) limb(k, [-2.9, .22, -.75, -.7], [-.75, .04, -.04, .85]);
      cx = to(cx, -.34, .62); cy = to(cy, single ? -.3 : 0, single ? .3 : 0);
    } else if (hero && style === 'staff' && !spell) {
      // Swing the staff: a forward chop, then a sweep across the body.
      if (left) { limb('R', [-.95, -.35, -.5, .5], [-1.1, .75, -.12, 1.75]); cy = to(cy, .5, -.6); }
      else { limb('R', [-1.7, .3, -.7, .5], [-1.05, .02, -.1, 2]); cy = to(cy, -.5, .5); }
      arm.L = [to(arm.L[0], -.7, .2), .1, to(arm.L[2], .3, .5)]; fore.L = to(fore.L, -.9, -.4); cx = to(cx, -.12, .3);
    } else if (hero && (style === 'knives' || single && left)) {
      // Draw the blade out wide and cut across at chest height.
      limb(m, [-1.35, 1.2, -.95, .85], [-1.15, -.5, -.1, 1.25]);
      if (!single) limb(m === 'L' ? 'R' : 'L', [-.5, .35, -1.3, .9], [.15, .55, -1, .7]);
      cy = to(cy, f * .65, -f * .75); cx = to(cx, 0, .26);
    } else if (style === 'fence') {
      // Pull the elbow back, then lunge with a straight arm. The point stays level.
      limb(m, [.5, .2, -1.95, 1.4], [-1.42, 0, -.06, 1.24]); limb(m === 'L' ? 'R' : 'L', [-.45, .3, -.9, .9], [.35, .6, -.5, .2]);
      cy = to(cy, f * .55, -f * .85); cx = to(cx, 0, .24);
    } else if (style === 'archer') {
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
  if (spin && !(style in holds)) {
    for (const [k, f] of [['L', 1], ['R', -1]] as const) { arm[k] = [-.25, 0, f * 1.28]; fore[k] = -.1; hand[k] = [0, f * 1.15, -f * 1.2]; }
    cx = .22; cy = 0;
  }
  q('spine', run * .06 + cx * .45, cy * .4); q('chest', cx * .55, cy * .6);
  q('head', -cx * .62 - run * .05 + (style === 'archer' ? 0 : .03), -cy * .75 - (robe ? 0 : .1) * idle, 0);
  for (const k of ['L', 'R'] as const) { q('arm' + k, arm[k][0], arm[k][1], arm[k][2]); q('fore' + k, fore[k]); q('hand' + k, hand[k][0], hand[k][1], hand[k][2]); }
  if (style in holds) {
    const h = holds[style as keyof typeof holds], side = left ? -1 : 1;
    let hold = blend(h.rest, h.rest, 0, 1);
    hold.at[1] += br * .35 + ct * ct * run * .8; hold.at[0] += st * .8;
    if (atk >= 0 || clip === 'slam') {
      const w = clip === 'slam' ? key(u, [0, 0], [.35, 1], [.5, 1], [.65, 0], [1, 0]) : key(atk, [0, 0], [.36, 1], [.42, 1], [.55, 0], [1, 0]);
      const hit = clip === 'slam' ? key(u, [0, 0], [.5, 0], [.65, 1], [1, 1]) : key(atk, [0, 0], [.42, 0], [.55, 1], [.7, 1], [1, 0]);
      hold = blend(blend(hold, spell ? h.call : h.high, w, spell ? 1 : side), spell ? h.call : h.hit, spell ? max(hit, 0) : hit, spell ? 1 : side);
      if (spell) hold.at[1] += 5 * w * (1 - hit);
      if (smash) { hold.at[1] -= 3 * hit; hold.dir[1] -= .22 * hit; cx = to2(cx, w, hit); }
    }
    if (spin) { cx = .12; cy = 0; hold = blend(hold, h.spin, 1, 1); }
    q('spine', run * .06 + cx * .45, cy * .4); q('chest', cx * .55, cy * .6);
    grasp(r, shift, hold, at);
  }
  // Charms that float beside the figure drift around it.
  q('orbit', 0, .16 * sin(wave), .03 * sin(wave + 1)); q('wisps', .03 * sin(wave), .14 * sin(wave + .6), .03 * sin(wave + 2));
  if (at.hang) {
    // A lantern on its chain stays plumb and swings a little.
    const turn = new THREE.Quaternion();
    for (const n of ['hips', 'spine', 'chest', 'armL', 'foreL', 'handL']) turn.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r[n] || [0, 0, 0]))));
    turn.invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.05 * br + .22 * st, 0, .05 * sin(wave + 1))));
    const e = new THREE.Euler().setFromQuaternion(turn);
    r.hang = [e.x, e.y, e.z];
  }
  // A swing on the run keeps the cape in the air.
  const flow = run * .5 + (atk < 0 ? 0 : .22 * sin(PI * atk)) + spin * .75 + max(0, swing) * .22;
  q('cape1', .1 + flow + .04 * sin(wave * 2), 0, .04 * sin(wave)); q('cape2', .08 + flow * .55 + .1 * sin(wave * 2 + 1) * (.35 + run + spin), 0, .07 * sin(wave + 1));
  for (const [s, k] of [[1, 'L'], [-1, 'R']] as const) {
    q('arm2' + k, .08 * br - .5 * max(0, swing) + (beast ? -s * st * .4 : 0), s * -.5 * max(0, swing), s * (.08 * br + .3 * max(0, -swing))); q('fore2' + k, .1 * br - .35 * max(0, swing), 0, 0);
    const beat = name === 'ghoul' ? sin(wave * (run ? 1 : 2)) : sin(wave);
    q('wing1' + k, 0, s * (.12 + .1 * beat), s * (.36 * beat + .1)); q('wing2' + k, 0, s * .1 * beat, s * .34 * sin(wave * (name === 'ghoul' && !run ? 2 : 1) - .8));
  }
  return { r, move, shift };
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
      const { r, move, shift } = pose(style, name, clip, f / (looped ? FRAMES : FRAMES - 1), leg, at);
      bones.forEach((b, i) => {
        const p = parent[i], from = p < 0 ? [0, 0, 0] : bones[p].at, e = r[b.n] || [0, 0, 0], s = shift[b.n];
        offset.set(b.at[0] - from[0], b.at[1] - from[1], b.at[2] - from[2]);
        if (s) { offset.x += s[0]; offset.y += s[1]; offset.z += s[2]; }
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
