// The arena of the Cosmic Being: watching eyes, the beam, the barriers and the falling rain, for both renderers.
import { BEAM_FLICKER, BEAM_HALF_WIDTH, RIFT } from '../engine/leagues/pinnacleBoss';
import type { PinnacleBoss } from '../types';
import { Glow, Orb, Trail, glow } from './astral/fx';
import { shared } from './astral/shared';

type Point = { x: number; y: number };
const { PI, cos, sin, hypot, min, max, abs, floor } = Math;

/** Beam strength from 0 to 1. It flickers shortly before it turns around. */
function beamLight(b: PinnacleBoss, t: number) {
  if (b.beamPower === null) return 0;
  if (b.beamPower < 1) return .16 + .14 * b.beamPower;
  return b.beamSwitchTimer <= BEAM_FLICKER ? (floor(t * 18) % 2 ? .3 : 1) : 1;
}

/** Colour of the iris at a distance `d` (0 to 1) from its middle, in the direction `a`. */
function irisPixel(d: number, a: number): number[] {
  // The pupil is a tall slit. The rest is starlight running outwards.
  if (hypot(d * cos(a) * 3.4, d * sin(a)) < .62) return [4, 2, 14];
  if (d > 1) {
    const cloud = .5 + .5 * sin(a * 5 + d * 9) * sin(a * 3 - d * 7);
    return [26 + 34 * cloud, 20 + 22 * cloud, 62 + 62 * cloud];
  }
  const ray = .62 + .38 * abs(sin(a * 17 + 3 * sin(a * 5))), rim = d > .9 ? .35 : 1;
  return [(150 + 90 * (1 - d)) * ray * rim, (104 + 120 * (1 - d)) * ray * rim, 255 * ray * rim];
}

function eyeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d'), image = g.createImageData(256, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) {
    // The top row of a sphere map is the pole, which looks at the player.
    const [r, gr, b] = irisPixel(y / 128 / .24, x / 256 * 2 * PI), i = 4 * (y * 256 + x);
    image.data.set([r, gr, b, 255], i);
  }
  g.putImageData(image, 0, 0);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// ---- The broken floor ----

/** Seconds until the cracks reach the rim, and when the barriers begin and finish rising. */
const CRACK_SECONDS = .75, WALL_FROM = .55, WALL_SECONDS = .7;
const crackReach = (b: PinnacleBoss) => b.splitAge === null ? 0 : b.arena.r * 1.02 * min(1, b.splitAge / CRACK_SECONDS) ** .8;
const wallHeight = (b: PinnacleBoss) => b.splitAge === null ? 0 : min(1, max(0, (b.splitAge - WALL_FROM) / WALL_SECONDS));

/** A point of a crack: position from the middle, half width, and the way the crack has run to get there. */
type CrackPoint = { x: number; y: number; w: number; d: number };
let cracks: CrackPoint[][];
/** Four rifts along the axes with ever finer branches, the same in every fight. */
function crackLines(radius: number) {
  if (cracks) return cracks;
  let seed = 77;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  cracks = [];
  const branch = (from: CrackPoint, angle: number, length: number, width: number, depth: number) => {
    const line = [{ ...from, w: width }], steps = Math.ceil(length / 26);
    let { x, y, d } = from, a = angle;
    for (let i = 1; i <= steps; i++) {
      a = angle + (rand() - .5) * 1.5;
      x += 26 * cos(a); y += 26 * sin(a); d += 26;
      if (hypot(x, y) > radius) break;
      line.push({ x, y, d, w: width * (1 - i / steps) });
      if (depth && rand() < .2) branch(line[i], angle + (rand() < .5 ? .8 : -.8), length * .45, width * .5, depth - 1);
    }
    if (line.length > 1) cracks.push(line);
  };
  for (let arm = 0; arm < 4; arm++) {
    const a = arm * PI / 2, line: CrackPoint[] = [];
    for (let d = 0; d <= radius; d += 25) {
      const off = d ? (rand() - .5) * 11 : 0, w = RIFT * (.72 + rand() * .28);
      line.push({ x: d * cos(a) - off * sin(a), y: d * sin(a) + off * cos(a), w, d });
    }
    cracks.push(line);
    for (let i = 5; i < line.length - 3; i += 2 + floor(rand() * 2)) {
      const side = i % 2 ? 1 : -1;
      branch(line[i], a + side * (.65 + rand() * .7), 110 + rand() * 230, 5 + rand() * 6, 2);
    }
  }
  return cracks;
}

/** The rifts as one ribbon mesh. The shader looks down between two walls of rock into a sea of stars. */
function riftMesh(radius: number) {
  const at: number[] = [], across: number[] = [], run: number[] = [], index: number[] = [];
  for (const line of crackLines(radius)) line.forEach((p, i) => {
    const a = line[max(0, i - 1)], b = line[min(line.length - 1, i + 1)], l = hypot(b.x - a.x, b.y - a.y) || 1, n = at.length / 3;
    for (const s of [-1, 1]) { at.push(p.x, 0, p.y); across.push(-(b.y - a.y) / l, (b.x - a.x) / l); run.push(s, p.w, p.d); }
    if (i) index.push(n - 2, n - 1, n, n, n - 1, n + 1);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.setAttribute('aAcross', new THREE.Float32BufferAttribute(across, 2));
  geo.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 3));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, uniforms: { uTime: shared.uTime, uReach: { value: 0 }, uHeat: { value: 0 } },
    vertexShader: `attribute vec2 aAcross;attribute vec3 aRun;uniform float uReach;varying vec3 vW;varying vec2 vN;varying vec2 vU;
      void main(){float w=aRun.y*smoothstep(0.,150.,uReach-aRun.z);vU=vec2(aRun.x*w,w);vN=aAcross;
        vec4 q=modelMatrix*vec4(position+vec3(aAcross.x,0.,aAcross.y)*aRun.x*w,1.);vW=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: `uniform float uTime,uHeat;varying vec3 vW;varying vec2 vN;varying vec2 vU;
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
      void main(){
        if(vU.y<.4)discard;
        // Follow the line of sight down until it meets the rock on the far side.
        vec3 ray=normalize(vW-cameraPosition);vec2 n=normalize(vN);float slope=dot(ray.xz,n)/max(.05,-ray.y);
        float deep=abs(slope)<.001?999.:(vU.y*sign(slope)-vU.x)/slope;
        vec2 along=vec2(-n.y,n.x);float s=dot(vW.xz+ray.xz/max(.05,-ray.y)*deep,along);
        float rock=.45+.55*n2(vec2(s*.09,deep*.05))*(.6+.8*n2(vec2(s*.3,deep*.22)));
        vec3 wall=mix(vec3(.30,.26,.52),vec3(.08,.05,.24),smoothstep(0.,60.,deep))*rock;
        vec2 sky=vW.xz+ray.xz/max(.05,-ray.y)*400.;
        float star=step(.97,h2(floor(sky/9.)))*smoothstep(.3,.05,length(fract(sky/9.)-.5))*(.5+.5*sin(uTime*3.+sky.x));
        vec3 space=mix(vec3(.015,.01,.05),vec3(.16,.08,.42),n2(sky*.008+uTime*.05))+star*vec3(.8,.85,1.);
        vec3 c=mix(wall,space,smoothstep(45.,120.,deep));
        float rim=vU.y-abs(vU.x);
        c+=vec3(.22,.62,1.)*(exp(-rim*.55)*(.12+smoothstep(6.,24.,vU.y)+uHeat*3.)+exp(-rim*.12)*uHeat*.8);
        gl_FragColor=vec4(c,1.);
      }` }));
  mesh.frustumCulled = false;
  return mesh;
}

const SLABS = 120;
/** Broken paving along the rifts: where each piece starts, how it flies and where it comes to rest. */
function slabsOf(radius: number) {
  let seed = 311;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: SLABS }, (_, i) => {
    const a = i % 4 * PI / 2, d = 250 + (radius - 280) * rand(), side = rand() < .5 ? 1 : -1, gap = RIFT + 6 + rand() * 16;
    return { d, x: d * cos(a) - side * gap * sin(a), y: d * sin(a) + side * gap * cos(a), out: [-side * sin(a), side * cos(a)], turn: a + rand() * 1.2 - .6,
      size: [9 + rand() * 17, 5 + rand() * 6, 8 + rand() * 13], lift: 60 + rand() * 170, drift: rand() * 46, spin: (rand() - .5) * 9, tilt: side * (.25 + rand() * .5) };
  });
}

const MAX_EYES = 40;

export function createPinnacleArena(parent) {
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshBasicMaterial({ map: eyeTexture() }), MAX_EYES);
  const lids = new THREE.InstancedMesh(new THREE.SphereGeometry(1.1, 22, 10, 0, 2 * PI, 0, PI / 2),
    new THREE.MeshStandardMaterial({ color: '#2a2358', emissive: '#1a1244', roughness: .55, metalness: .3, side: THREE.DoubleSide }), 2 * MAX_EYES);
  const rift = riftMesh(1000), pieces = slabsOf(1000);
  const slabs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#5a5288', emissive: '#1a1440', roughness: .85, flatShading: true }), SLABS);
  const spin = new THREE.Euler(), turned = new THREE.Quaternion(), spot = new THREE.Vector3();
  const group = new THREE.Group();
  group.add(balls, lids, rift, slabs);
  for (const mesh of [balls, lids, slabs]) mesh.frustumCulled = false;
  slabs.castShadow = true;
  let shown = -1;
  group.visible = false;
  parent.add(group);
  const matrix = new THREE.Matrix4(), size = new THREE.Vector3(), side = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(), axis = new THREE.Vector3(), third = new THREE.Vector3();
  const place = (mesh, i, x, h, z, r) => {
    mesh.setMatrixAt(i, matrix.setPosition(x, h, z).scale(size.setScalar(r)));
  };
  return {
    group,
    update(b: PinnacleBoss | null, player: Point, t: number, fx, beams, placeRing) {
      group.visible = !!b;
      if (!b) return;
      const { arena } = b;
      balls.count = b.arenaEyes.length;
      lids.count = 2 * balls.count;
      b.arenaEyes.forEach((eye, i) => {
        const r = 40 + i * 37 % 34, h = 52 + r * .5 + 7 * sin(t * .8 + i);
        // Turned towards the player, yet always visible from the raised camera.
        look.set(cos(eye.pupilAngle) * .85, .72, sin(eye.pupilAngle) * .85 + .42).normalize();
        side.set(look.z, 0, -look.x).normalize();
        up.crossVectors(look, side).normalize();
        matrix.makeBasis(side, look, third.crossVectors(side, look));
        place(balls, i, eye.x, h, eye.y, r);
        // Two half shells leave an almond open. They meet when the eye blinks.
        const blink = max(0, 1 - abs((t * .21 + i * .377) % 1 - .5) * 34), open = .74 * (1 - blink);
        for (const s of [0, 1]) {
          const sign = s ? 1 : -1;
          axis.copy(up).multiplyScalar(sign * cos(open)).addScaledVector(look, -sin(open)).normalize();
          third.crossVectors(side, axis);
          matrix.makeBasis(side, axis, third);
          place(lids, 2 * i + s, eye.x, h, eye.y, r);
        }
        if (hypot(eye.x - player.x, eye.y - player.y) < 1100) fx.sprite(Glow, eye.x, h, eye.y, r * 2.6, glow('#8b6cff'), .32);
      });
      balls.instanceMatrix.needsUpdate = lids.instanceMatrix.needsUpdate = true;

      placeRing(arena.x, 2.2, arena.y, arena.r - 14, '#c4b5fd', .8);
      placeRing(arena.x, 2, arena.y, arena.r * .5, '#6d5bd0', .3);

      const power = beamLight(b, t);
      if (power) {
        const reach = arena.r + 30, dx = cos(b.beamAngle), dz = sin(b.beamAngle), yaw = Math.atan2(dx, dz);
        const x = arena.x + dx * reach / 2, z = arena.y + dz * reach / 2, width = 2 * BEAM_HALF_WIDTH;
        beams.add(x, 3, z, 0, yaw, width, 1, reach, '#7c3aed', .55 * power);
        beams.add(x, 24, z, 0, yaw, width * .55, 22, reach, '#a78bfa', .5 * power);
        beams.add(x, 24, z, 0, yaw, width * .22, 12, reach, '#ffffff', .95 * power);
        for (let d = 90; d < reach; d += 130) fx.light(arena.x + dx * d, arena.y + dz * d, 260, glow('#a78bfa'), 1.4 * power);
        fx.sprite(Orb, arena.x + dx * 40, 40, arena.y + dz * 40, 60 * power, glow('#c4b5fd'));
      }

      const reach = crackReach(b), rise = b.quadrantSplit ? wallHeight(b) : 0, age = b.splitAge ?? 0;
      rift.visible = slabs.visible = reach > 0;
      if (reach) {
        rift.position.set(arena.x, 2.6, arena.y);
        rift.material.uniforms.uReach.value = reach + 150 * min(1, age / CRACK_SECONDS);
        rift.material.uniforms.uHeat.value = max(0, 1 - age / 2.2);
        // The pieces only need new positions while they fly.
        if (age < 3 || shown !== 3) {
          shown = age < 3 ? age : 3;
          pieces.forEach((s, i) => {
            const own = age - CRACK_SECONDS * (s.d / arena.r) ** 1.25, k = min(1, max(0, own) / .95), out = s.drift * k;
            spot.set(arena.x + s.x + s.out[0] * out, own < 0 ? -60 : s.size[1] * .3 + 4 * s.lift * k * (1 - k), arena.y + s.y + s.out[1] * out);
            turned.setFromEuler(spin.set(s.tilt + s.spin * (1 - k), s.turn + s.spin * (1 - k), s.tilt * .5));
            slabs.setMatrixAt(i, matrix.compose(spot, turned, size.set(...s.size as [number, number, number])));
          });
          slabs.instanceMatrix.needsUpdate = true;
        }
        if (age < CRACK_SECONDS + .25) for (let arm = 0; arm < 4; arm++) {
          const dx = cos(arm * PI / 2), dz = sin(arm * PI / 2), x = arena.x + dx * min(reach, arena.r), z = arena.y + dz * min(reach, arena.r);
          fx.light(x, z, 420, glow('#7dd3fc'), 2.4);
          fx.sprite(Glow, x, 26, z, 150, glow('#bae6fd'), .8);
          for (let i = fx.count(.8); i > 0; i--) fx.emit(Orb, x, 8, z, Math.random() * 260 - 130, 140 + Math.random() * 200, Math.random() * 260 - 130, 6 + Math.random() * 8, .8, glow('#a5b4fc'), .9, -320, 1, -3);
        }
      }

      if (rise) for (const yaw of [0, PI / 2]) {
        const shimmer = .26 + .06 * sin(t * 5 + yaw), tall = 52 * rise;
        beams.add(arena.x, tall / 2, arena.y, 0, yaw, 5, tall, 2 * arena.r, '#38bdf8', shimmer);
        beams.add(arena.x, tall + 1, arena.y, 0, yaw, 5, 2, 2 * arena.r, '#7dd3fc', .75);
        for (let d = -arena.r + 60; d < arena.r; d += 190) fx.light(arena.x + d * sin(yaw), arena.y + d * cos(yaw), 210, glow('#38bdf8'), .8);
      }

      if (b.rain) {
        const progress = 1 - b.rain.life / b.rain.maxLife, fall = max(0, (progress - .72) / .28);
        for (const q of b.rain.pockets) {
          fx.zone(q.x, 2.6, q.y, q.r, '#22d3ee', .5);
          placeRing(q.x, 3.4, q.y, q.r - 4, '#a5f3fc', .95);
        }
        for (const c of b.rain.circles) {
          if (hypot(c.x - player.x, c.y - player.y) > 1050) continue;
          fx.telegraph(c.x, c.y, c.r, '#ef4444', progress);
          if (fall) fx.sprite(Trail, c.x, 520 * (1 - fall) + 12, c.y, 11, glow('#f472b6'), .9, 0, 130, 0);
        }
      }
    }
  };
}

/** Everything on the ground of the arena, drawn below the actors. */
export function drawPinnacleArena(ctx: CanvasRenderingContext2D, b: PinnacleBoss, t: number) {
  const { arena } = b;
  ctx.save();
  ctx.strokeStyle = '#c4b5fd';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(arena.x, arena.y, arena.r - 14, 0, 2 * PI); ctx.stroke();
  b.arenaEyes.forEach((eye, i) => {
    const w = 42 + i * 37 % 26, h = w * .56;
    ctx.save();
    ctx.translate(eye.x, eye.y);
    ctx.beginPath(); ctx.ellipse(0, 0, w, h, 0, 0, 2 * PI);
    ctx.fillStyle = '#17123c'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#6d5bd0'; ctx.stroke();
    ctx.clip();
    ctx.translate(cos(eye.pupilAngle) * w * .42, sin(eye.pupilAngle) * h * .34);
    ctx.fillStyle = '#a78bfa'; ctx.beginPath(); ctx.arc(0, 0, h * .66, 0, 2 * PI); ctx.fill();
    ctx.fillStyle = '#05030f'; ctx.beginPath(); ctx.ellipse(0, 0, h * .18, h * .52, 0, 0, 2 * PI); ctx.fill();
    ctx.restore();
  });
  if (b.rain) {
    const progress = 1 - b.rain.life / b.rain.maxLife;
    ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 3;
    for (const q of b.rain.pockets) { ctx.beginPath(); ctx.arc(q.x, q.y, q.r - 4, 0, 2 * PI); ctx.stroke(); }
    for (const c of b.rain.circles) {
      ctx.fillStyle = 'rgba(239,68,68,.24)'; ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 2 * PI); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(c.x, c.y, max(1, c.r * progress), 0, 2 * PI); ctx.stroke();
    }
  }
  const reach = crackReach(b);
  if (reach) {
    ctx.save();
    ctx.translate(arena.x, arena.y);
    ctx.lineCap = 'round';
    for (const [color, extra] of [['#7dd3fc', 5], ['#070318', 0]] as const) for (const line of crackLines(arena.r)) {
      ctx.strokeStyle = color;
      for (let i = 1; i < line.length && line[i].d < reach; i++) {
        ctx.lineWidth = 2 * line[i].w * min(1, (reach - line[i].d) / 150 + .1) + extra;
        ctx.beginPath(); ctx.moveTo(line[i - 1].x, line[i - 1].y); ctx.lineTo(line[i].x, line[i].y); ctx.stroke();
      }
    }
    ctx.restore();
  }
  if (b.quadrantSplit && wallHeight(b)) {
    ctx.beginPath();
    ctx.moveTo(arena.x - arena.r, arena.y); ctx.lineTo(arena.x + arena.r, arena.y);
    ctx.moveTo(arena.x, arena.y - arena.r); ctx.lineTo(arena.x, arena.y + arena.r);
    ctx.strokeStyle = 'rgba(56,189,248,.45)'; ctx.lineWidth = 16; ctx.stroke();
    ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 4; ctx.stroke();
  }
  const power = beamLight(b, t);
  if (power) {
    ctx.beginPath();
    ctx.moveTo(arena.x, arena.y);
    ctx.lineTo(arena.x + arena.r * cos(b.beamAngle), arena.y + arena.r * sin(b.beamAngle));
    for (const [color, width, alpha] of [['#7c3aed', 2 * BEAM_HALF_WIDTH, .6], ['#c4b5fd', BEAM_HALF_WIDTH, .75], ['#fff', 14, 1]] as const) {
      ctx.globalAlpha = alpha * power; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
    }
  }
  ctx.restore();
}
