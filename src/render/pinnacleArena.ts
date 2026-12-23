// The arena of the Cosmic Being: watching eyes, the beam, the barriers and the falling rain, for both renderers.
import { BEAM_FLICKER, BEAM_HALF_WIDTH } from '../engine/leagues/pinnacleBoss';
import type { PinnacleBoss } from '../types';
import { Glow, Orb, Trail, glow } from './astral/fx';

type Point = { x: number; y: number };
const { PI, cos, sin, hypot, max, abs, floor } = Math;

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

const MAX_EYES = 40;

export function createPinnacleArena(parent) {
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshBasicMaterial({ map: eyeTexture() }), MAX_EYES);
  const lids = new THREE.InstancedMesh(new THREE.SphereGeometry(1.1, 22, 10, 0, 2 * PI, 0, PI / 2),
    new THREE.MeshStandardMaterial({ color: '#2a2358', emissive: '#1a1244', roughness: .55, metalness: .3, side: THREE.DoubleSide }), 2 * MAX_EYES);
  const group = new THREE.Group();
  group.add(balls, lids);
  for (const mesh of [balls, lids]) mesh.frustumCulled = false;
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

      if (b.quadrantSplit) for (const yaw of [0, PI / 2]) {
        const shimmer = .26 + .06 * sin(t * 5 + yaw);
        beams.add(arena.x, 26, arena.y, 0, yaw, 5, 52, 2 * arena.r, '#38bdf8', shimmer);
        beams.add(arena.x, 3, arena.y, 0, yaw, 12, 2, 2 * arena.r, '#e0f2fe', .9);
        beams.add(arena.x, 53, arena.y, 0, yaw, 5, 2, 2 * arena.r, '#7dd3fc', .75);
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
  if (b.quadrantSplit) {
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
