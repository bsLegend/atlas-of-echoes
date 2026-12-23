// The arena of the Cosmic Being: watching eyes, the beam, the barriers and the falling rain, for both renderers.
import { BEAM_FLICKER, BEAM_HALF_WIDTH, GAZE_FADE, GAZE_WARN, LASER_REACH, LASER_SECONDS, LASER_WIDTH, RIFT, STAR_FADE, STAR_SECONDS, WAVE_SPEED, waveRadius } from '../engine/leagues/pinnacleBoss';
import type { PinnacleBoss } from '../types';
import { Chip, Glow, Orb, Smoke, Spark, Trail, glow } from './astral/fx';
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

// ---- Lasers, gaze and dying star ----

/** Thickness of a laser from 0 to 1: it bursts open, holds, then collapses. */
const laserPower = (age: number) => age < 0 ? 0 : min(1.12 - .12 * min(1, age / .15), age / .06 + .15, max(0, (LASER_SECONDS - age) / .3));
/** Height of the stones: they rise with the staff and sink once the wave has passed. */
const stoneRise = (left: number) => min(1, (GAZE_WARN - left) / .45, max(0, (left + GAZE_FADE) / .45));
/** Colours of the splinters of a stone and of the dust around them. */
const rubble: [number, number, number] = [.42, .37, .68], dust: [number, number, number] = [.34, .29, .5];

const NOISE = `float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;

/** Solid black with a violet corona at the outline and thin streaks that race along the body. */
const voidMaterial = () => new THREE.ShaderMaterial({ toneMapped: false, uniforms: { uTime: shared.uTime },
  vertexShader: `varying vec3 vN,vV,vP;varying float vLong;
    void main(){mat3 m=mat3(instanceMatrix);vec3 k=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
      vec4 q=modelMatrix*instanceMatrix*vec4(position,1.);vN=m*(normal/max(k,vec3(1e-6)));vV=cameraPosition-q.xyz;vP=position;vLong=position.y*sqrt(k.y);gl_Position=projectionMatrix*viewMatrix*q;}`,
  fragmentShader: `uniform float uTime;varying vec3 vN,vV,vP;varying float vLong;${NOISE}
    void main(){float rim=1.-abs(dot(normalize(vN),normalize(vV)));
      float streak=smoothstep(.74,.95,n2(vec2(atan(vP.x,vP.z)*4.,vLong*.012-uTime*16.)));
      vec3 c=vec3(.004,.001,.012)+vec3(.55,.2,1.)*(pow(rim,5.)*1.7+streak*.3)+vec3(1.,.85,1.)*pow(rim,14.);
      gl_FragColor=vec4(c,1.);}` });

/** True where a stone breaks the shockwave. `s` holds direction, half angle and distance of each stone. */
const BROKEN = `uniform vec3 uStone[3];
  float broken(float a,float d){float k=0.;for(int i=0;i<3;i++){vec3 s=uStone[i];float off=abs(atan(sin(a-s.x),cos(a-s.x)));k=max(k,step(s.z,d)*smoothstep(s.y+.012,s.y-.012,off));}return k;}`;

/** The shockwave of the staff: a wall that runs outwards, and the glowing trail and safe shadows on the floor. */
function waveMeshes() {
  const uniforms = { uTime: shared.uTime, uFront: { value: 0 }, uSafe: { value: 0 }, uPower: { value: 1 }, uStone: { value: [0, 1, 2].map(() => new THREE.Vector3()) } };
  const look = { transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms };
  const disc = new THREE.CircleGeometry(1, 96);
  disc.rotateX(PI / 2);
  const floor = new THREE.Mesh(disc, new THREE.ShaderMaterial({ ...look,
    vertexShader: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float uTime,uFront,uSafe,uPower;varying vec2 vP;${NOISE}${BROKEN}
      void main(){float d=length(vP),a=atan(vP.y,vP.x),k=broken(a,d),edge=0.;
        for(int i=0;i<3;i++){vec3 s=uStone[i];float off=abs(atan(sin(a-s.x),cos(a-s.x)));edge=max(edge,step(s.z,d)*smoothstep(.009,.0,abs(s.y-off)*d));}
        float behind=uFront-d,ray=n2(vec2(a*34.,d*5.));
        float trail=step(0.,behind)*exp(-behind*15.)*(.3+.7*ray)*(1.-k)*uPower;
        float veins=step(0.,behind)*smoothstep(.035,.0,abs(n2(vP*19.+n2(vP*47.)*.9)-.5))*smoothstep(.35,.7,n2(vP*7.+3.))*exp(-behind*4.)*(1.-k)*uPower;
        vec3 c=vec3(.45,.2,.95)*trail+vec3(.72,.5,1.)*veins*.8;float alpha=max(trail*.85,veins*.8);
        float safe=uSafe*(k*.3+edge*.75);
        c=mix(c/max(alpha,.001),vec3(.25,.7,1.),safe/max(safe+alpha,.001));alpha=max(alpha,safe);
        gl_FragColor=vec4(c,alpha);}` }));
  const tube = new THREE.CylinderGeometry(1.03, 1, 1, 160, 6, true);
  tube.translate(0, .5, 0);
  const wall = new THREE.Mesh(tube, new THREE.ShaderMaterial({ ...look,
    vertexShader: `uniform float uTime;varying vec3 vP;
      void main(){vP=position;vec3 p=position;float a=atan(p.z,p.x);p.y*=.75+.2*sin(a*23.+uTime*9.)+.12*sin(a*51.-uTime*13.);p.xz*=1.+.035*p.y*p.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uTime,uFront,uPower;varying vec3 vP;${NOISE}${BROKEN}
      void main(){float a=atan(vP.z,vP.x),k=broken(a,uFront);if(k>.5)discard;
        float n=n2(vec2(a*42.,vP.y*3.-uTime*7.))*.6+n2(vec2(a*110.,vP.y*7.-uTime*12.))*.4,foot=exp(-vP.y*3.2);
        float alpha=(smoothstep(1.,.45,vP.y)*(.45+.65*n)+foot*.6)*uPower;
        vec3 c=mix(vec3(.36,.12,.9),vec3(.96,.88,1.),clamp(foot*.9+smoothstep(.62,.85,n)*.7,0.,1.));
        gl_FragColor=vec4(c,min(.96,alpha));}` }));
  floor.renderOrder = 3;
  wall.renderOrder = 6;
  floor.frustumCulled = wall.frustumCulled = false;
  return { floor, wall, uniforms };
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
    fragmentShader: `uniform float uTime,uHeat;varying vec3 vW;varying vec2 vN;varying vec2 vU;${NOISE}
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

const MAX_EYES = 40, MAX_LASERS = 8;

export function createPinnacleArena(parent) {
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshBasicMaterial({ map: eyeTexture() }), MAX_EYES);
  const lids = new THREE.InstancedMesh(new THREE.SphereGeometry(1.1, 22, 10, 0, 2 * PI, 0, PI / 2),
    new THREE.MeshStandardMaterial({ color: '#2a2358', emissive: '#1a1244', roughness: .55, metalness: .3, side: THREE.DoubleSide }), 2 * MAX_EYES);
  const rift = riftMesh(1000), pieces = slabsOf(1000);
  const slabs = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#5a5288', emissive: '#1a1440', roughness: .85, flatShading: true }), SLABS);
  const spin = new THREE.Euler(), turned = new THREE.Quaternion(), spot = new THREE.Vector3();
  const group = new THREE.Group(), black = voidMaterial(), wave = waveMeshes();
  const lasers = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), black, MAX_LASERS);
  // One ball for the dying star, the others gather in the eyes that are about to shoot.
  const orbs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), black, MAX_LASERS + 1);
  const stones = new THREE.InstancedMesh(new THREE.CylinderGeometry(.5, 1, 1, 6), new THREE.MeshStandardMaterial({ color: '#4b4478', emissive: '#1d1650', roughness: .7, flatShading: true }), 3);
  stones.castShadow = true;
  group.add(balls, lids, rift, slabs, lasers, orbs, stones, wave.floor, wave.wall);
  for (const mesh of [balls, lids, slabs, lasers, orbs, stones]) mesh.frustumCulled = false;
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
        beams.add(x, 32, z, 0, yaw, width * .55, 40, reach, '#a78bfa', .5 * power);
        beams.add(x, 32, z, 0, yaw, width * .22, 22, reach, '#ffffff', .95 * power);
        for (let d = 90; d < reach; d += 130) fx.light(arena.x + dx * d, arena.y + dz * d, 420, glow('#a78bfa'), 1.6 * power);
        fx.sprite(Orb, arena.x + dx * 40, 40, arena.y + dz * 40, 110 * power, glow('#c4b5fd'));
      }

      let orb = 0;
      const ball = (x: number, z: number, h: number, r: number) => orbs.setMatrixAt(orb++, matrix.makeScale(r, r, r).setPosition(x, h, z));
      lasers.count = min(MAX_LASERS, b.lasers.length);
      b.lasers.slice(0, MAX_LASERS).forEach((l, i) => {
        const dx = cos(l.heading), dz = sin(l.heading), k = laserPower(l.age), wide = LASER_WIDTH / 2 * k * (1 + .04 * sin(t * 70 + i));
        const charge = l.age < 0 ? 1 + l.age : k;
        ball(l.x, l.y, 60, 12 + 62 * max(0, charge));
        fx.sprite(Glow, l.x, 60, l.y, 210 * max(0, charge), glow('#a855f7'), .8);
        // Darkness streams into the eye before it shoots.
        if (l.age < 0) for (let n = fx.count(1); n > 0; n--) {
          const a = Math.random() * 2 * PI, far = 150 + Math.random() * 90;
          fx.emit(Orb, l.x + far * cos(a), 60, l.y + far * sin(a), -far * 2.4 * cos(a), 0, -far * 2.4 * sin(a), 7, .4, glow('#c084fc'));
        }
        side.set(-dz * wide, 0, dx * wide);
        up.set(dx * LASER_REACH, 0, dz * LASER_REACH);
        look.set(0, max(.01, 46 * k), 0);
        matrix.makeBasis(side, up, look).setPosition(l.x + dx * LASER_REACH / 2, 30, l.y + dz * LASER_REACH / 2);
        lasers.setMatrixAt(i, matrix);
        if (!k) return;
        const x = l.x + dx * LASER_REACH / 2, z = l.y + dz * LASER_REACH / 2, yaw = Math.atan2(dx, dz);
        beams.add(x, 2.2, z, 0, yaw, LASER_WIDTH * 1.75 * k, .6, LASER_REACH, '#6d28d9', .3 * k);
        beams.add(x, 2.6, z, 0, yaw, LASER_WIDTH * 1.2 * k, .6, LASER_REACH, '#c084fc', .5 * k);
        for (let d = 60; d < LASER_REACH; d += 150) {
          const px = l.x + dx * d, pz = l.y + dz * d;
          if (hypot(px - player.x, pz - player.y) > 1000) continue;
          fx.light(px, pz, 330, glow('#a855f7'), 1.5 * k);
          for (let n = fx.count(.5); n > 0; n--) {
            const s = Math.random() < .5 ? 1 : -1;
            fx.emit(Orb, px - dz * wide * s, 24, pz + dx * wide * s, -dz * s * 130 + dx * 160, 40 + Math.random() * 90, dx * s * 130 + dz * 160, 6 + Math.random() * 9, .55, glow('#c084fc'), .9, -120, 1, -4);
          }
        }
      });
      lasers.instanceMatrix.needsUpdate = true;

      wave.floor.visible = stones.visible = !!b.gaze;
      wave.wall.visible = !!b.gaze && b.gaze.left <= 0 && waveRadius(b.gaze.left) < arena.r + 60;
      if (b.gaze) {
        const { left } = b.gaze, u = wave.uniforms, up = stoneRise(left), front = waveRadius(left);
        // The wall runs on a little beyond the rim and dies there.
        const power = left > 0 ? 0 : min(1, -left / .06, max(0, (arena.r + 60 - front) / 160));
        wave.floor.position.set(arena.x, 3.2, arena.y);
        wave.floor.scale.setScalar(arena.r);
        wave.wall.position.set(arena.x, 1, arena.y);
        wave.wall.scale.set(max(1, front), 190 - 60 * min(1, front / arena.r), max(1, front));
        u.uFront.value = front / arena.r;
        u.uPower.value = left > 0 ? 0 : min(1, max(0, (GAZE_FADE + left) / .7));
        u.uSafe.value = left > 0 ? min(1, (GAZE_WARN - left) / .5) * (.8 + .2 * sin(t * 6)) : max(0, 1 + left / .9);
        b.gaze.stones.forEach((s, i) => {
          u.uStone.value[i].set(s.angle, s.half, s.d / arena.r);
          const since = (front - s.d) / WAVE_SPEED, struck = left <= 0 && since > 0, shiver = struck ? 5 * max(0, 1 - since / .4) : 0, tall = 130 * up;
          stones.setMatrixAt(i, matrix.makeRotationY(i * 1.3).scale(size.set(s.r * .95, max(.01, tall), s.r * .95)).setPosition(s.x + shiver * sin(t * 90), tall / 2, s.y + shiver * sin(t * 77)));
          placeRing(s.x, 4, s.y, s.r, '#a5f3fc', .8 * up);
          fx.light(s.x, s.y, 240, glow('#22d3ee'), .8 * up);
          if (!struck || since > .55) return;
          // While the wave tears past, rubble breaks off both flanks and is swept along with it.
          const dx = cos(s.angle), dz = sin(s.angle), fierce = 1 - since / .55;
          fx.light(s.x - dx * 60, s.y - dz * 60, 420, glow('#c4b5fd'), 2.4 * fierce);
          if (since < .12) fx.sprite(Glow, s.x - dx * 70, 50, s.y - dz * 70, 230, glow('#e9d5ff'), 1 - since / .12);
          for (const flank of [-1, 1]) {
            const ex = s.x - flank * dz * s.r * .9, ez = s.y + flank * dx * s.r * .9;
            const fling = (kind: number, slow: number, fast: number, rise: number, big: number, life: number, c, alpha: number, fall: number, drag: number, grow: number, add: number) => {
              const v = slow + (fast - slow) * Math.random(), out = flank * (40 + 190 * Math.random());
              fx.emit(kind, ex + (Math.random() - .5) * 26, 8 + Math.random() * 100, ez + (Math.random() - .5) * 26, dx * v - dz * out, Math.random() * rise, dz * v + dx * out, big * (.5 + Math.random()), life * (.7 + .6 * Math.random()), c, alpha, fall, drag, grow, add);
            };
            for (let n = fx.count(9 * fierce); n > 0; n--) fling(Chip, 220, 720, 260, 11, 1, rubble, 1, -620, .8, 0, 0);
            for (let n = fx.count(4 * fierce); n > 0; n--) fling(Smoke, 160, 460, 60, 30, .9, dust, .5, 0, 2.2, 60, 0);
            for (let n = fx.count(4 * fierce); n > 0; n--) fling(Spark, 420, 900, 160, 3, .45, glow('#d8b4fe'), 1, -200, .6, 0, 1);
          }
        });
        stones.instanceMatrix.needsUpdate = true;
        if (left > 0) {
          // Power gathers below the hovering being.
          const ready = 1 - left / GAZE_WARN;
          for (const lag of [0, .5]) { const k = (t * .9 + lag) % 1; placeRing(arena.x, 3.4, arena.y, 380 - 300 * k, '#c4b5fd', ready * k); }
          fx.light(arena.x, arena.y, 620, glow('#8b5cf6'), 1.8 * ready);
          for (let n = fx.count(3 * ready); n > 0; n--) {
            const a = Math.random() * 2 * PI, far = 120 + Math.random() * 260;
            fx.emit(Orb, arena.x + far * cos(a), 4, arena.y + far * sin(a), -far * .5 * cos(a), 180 + Math.random() * 240, -far * .5 * sin(a), 5 + Math.random() * 6, 1, glow('#c4b5fd'), .9);
          }
        } else if (power) for (let i = 0; i < 48; i++) {
          // Dust and splinters ride on the crest, except where a stone broke it.
          const a = (i + Math.random()) / 48 * 2 * PI, x = arena.x + front * cos(a), z = arena.y + front * sin(a);
          if (hypot(x - player.x, z - player.y) > 900 || b.gaze.stones.some(s => front > s.d && abs(Math.atan2(sin(a - s.angle), cos(a - s.angle))) < s.half)) continue;
          fx.light(x, z, 260, glow('#a78bfa'), 1.3 * power);
          for (let n = fx.count(.6); n > 0; n--) fx.emit(Smoke, x, 10, z, 340 * cos(a), 30 + Math.random() * 60, 340 * sin(a), 24, .8, dust, .4, 0, 2.6, 50, 0);
          for (let n = fx.count(.4); n > 0; n--) fx.emit(Chip, x, 10, z, 420 * cos(a), 120 + Math.random() * 200, 420 * sin(a), 7, .8, rubble, 1, -560, .8, 0, 0);
        }
      }

      if (b.star) {
        const { x, y, r, left } = b.star, grown = left > 0 ? min(1, (STAR_SECONDS - left) / .5) : 0;
        const wide = left > 0 ? (64 - 26 * (1 - left / STAR_SECONDS)) * grown + 3 * sin(t * 30) * grown : 150 * max(0, 1 + left / STAR_FADE) ** 3;
        ball(x, y, 70, max(.01, wide));
        fx.sprite(Glow, x, 70, y, wide * 3.6, glow('#c084fc'), .7);
        if (left > 0) {
          fx.telegraph(x, y, r, '#ef4444', 1 - left / STAR_SECONDS);
          fx.vortex(x, 4, y, r * 1.4, glow('#7c3aed'), .3 * grown);
          fx.light(x, y, 520, glow('#a855f7'), .7 * grown);
          for (let n = fx.count(4); n > 0; n--) {
            const a = Math.random() * 2 * PI, far = 220 + Math.random() * 280, c = cos(a), s = sin(a);
            // Matter spirals inwards.
            fx.emit(Orb, x + far * c, 20 + Math.random() * 60, y + far * s, -far * 1.5 * c - far * .7 * s, 20, -far * 1.5 * s + far * .7 * c, 8, .6, glow('#d8b4fe'), .9);
          }
        }
      }
      orbs.count = orb;
      orbs.instanceMatrix.needsUpdate = true;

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
  if (b.gaze) {
    const { left, stones } = b.gaze, front = waveRadius(left);
    ctx.save();
    for (const s of stones) {
      ctx.globalAlpha = left > 0 ? .55 : max(0, .55 * (1 + left / .9));
      ctx.beginPath(); ctx.arc(arena.x, arena.y, arena.r, s.angle - s.half, s.angle + s.half); ctx.arc(arena.x, arena.y, s.d, s.angle + s.half, s.angle - s.half, true); ctx.closePath();
      ctx.fillStyle = 'rgba(56,189,248,.35)'; ctx.fill(); ctx.strokeStyle = '#a5f3fc'; ctx.lineWidth = 4; ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r * stoneRise(left), 0, 2 * PI); ctx.fillStyle = '#4b4478'; ctx.fill(); ctx.stroke();
      // Rubble flies off both flanks as the wave passes.
      const since = (front - s.d) / WAVE_SPEED;
      if (left <= 0 && since > 0 && since < .6) for (let i = 0; i < 24; i++) {
        const way = since * (260 + i * 53 % 420), out = (i % 2 ? 1 : -1) * (s.r + since * (30 + i * 37 % 170));
        ctx.fillStyle = '#8a80c4'; ctx.fillRect(s.x + cos(s.angle) * way - sin(s.angle) * out, s.y + sin(s.angle) * way + cos(s.angle) * out, 5 + i % 6, 5 + i % 6);
      }
    }
    if (left <= 0 && front < arena.r) {
      const order = [...stones].filter(s => front > s.d).map(s => ({ from: ((s.angle - s.half) % (2 * PI) + 2 * PI) % (2 * PI), wide: 2 * s.half })).sort((u, v) => u.from - v.from);
      const gaps = order.length ? order : [{ from: 0, wide: 0 }];
      gaps.forEach((gap, i) => {
        const next = gaps[i + 1]?.from ?? gaps[0].from + 2 * PI;
        ctx.beginPath(); ctx.arc(arena.x, arena.y, front, gap.from + gap.wide, next);
        ctx.strokeStyle = 'rgba(124,58,237,.55)'; ctx.lineWidth = 46; ctx.stroke(); ctx.strokeStyle = '#ede9fe'; ctx.lineWidth = 10; ctx.stroke();
      });
    }
    ctx.restore();
  }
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
  if (b.star?.left > 0) {
    const { x, y, r, left } = b.star, progress = 1 - left / STAR_SECONDS;
    ctx.fillStyle = 'rgba(239,68,68,.22)'; ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 2 * PI); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#c084fc';
    for (const lag of [0, .33, .66]) { ctx.beginPath(); ctx.arc(x, y, r * (1 - (t + lag) % 1), 0, 2 * PI); ctx.stroke(); }
    ctx.fillStyle = '#04010c'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(x, y, 64 - 26 * progress, 0, 2 * PI); ctx.fill(); ctx.stroke();
  }
  for (const l of b.lasers) {
    const k = laserPower(l.age);
    if (!k) continue;
    ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x + LASER_REACH * cos(l.heading), l.y + LASER_REACH * sin(l.heading));
    for (const [color, extra] of [['rgba(109,40,217,.5)', 50], ['#c084fc', 12], ['#04010c', 0]] as const) { ctx.strokeStyle = color; ctx.lineWidth = LASER_WIDTH * k + extra * k; ctx.stroke(); }
  }
  const power = beamLight(b, t);
  if (power) {
    ctx.beginPath();
    ctx.moveTo(arena.x, arena.y);
    ctx.lineTo(arena.x + arena.r * cos(b.beamAngle), arena.y + arena.r * sin(b.beamAngle));
    for (const [color, width, alpha] of [['#7c3aed', 2 * BEAM_HALF_WIDTH, .6], ['#c4b5fd', BEAM_HALF_WIDTH, .75], ['#fff', 26, 1]] as const) {
      ctx.globalAlpha = alpha * power; ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
    }
  }
  ctx.restore();
}
