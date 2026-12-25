// GPU crowd. One draw call per family and detail level, whatever the pack size.
import type { Enemy } from '../../types';
import { runtime } from '../../state/store';
import { monsterLook, monsterScale, variation } from '../../data/monsterLooks';
import { figureDepth, figureMaterial } from './figure';
import { FRAMES, boneTexture, type BoneTexture, type Clip } from './poses';
import { sculpture, type Sculpture3D } from './sculptures';

const STRIDE = 14;
/** One detail level of one family, with per-instance animation state. */
function batch(group, geometry, material, depth, size: number, shadowOnly = false) {
  let  mesh, extra: Float32Array, buffer;
  function grow() {
    const old = mesh, previous = extra;
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = geometry.index;
    for (const name in geometry.attributes) geo.setAttribute(name, geometry.attributes[name]);
    extra = new Float32Array(size * STRIDE);
    if (previous) extra.set(previous);
    buffer = new THREE.InstancedInterleavedBuffer(extra, STRIDE, 1).setUsage(THREE.DynamicDrawUsage);
    ['iAnim', 'iGlow', 'iTint'].forEach((name, i) => geo.setAttribute(name, new THREE.InterleavedBufferAttribute(buffer, 4, i * 4)));
    geo.setAttribute('iStep', new THREE.InterleavedBufferAttribute(buffer, 2, 12));
    mesh = new THREE.InstancedMesh(geo, material, size);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (old) { mesh.instanceMatrix.array.set(old.instanceMatrix.array); group.remove(old); old.dispose(); }
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.receiveShadow = !shadowOnly;
    if (shadowOnly) {
      mesh.castShadow = true;
      mesh.customDepthMaterial = depth;
      // The shadow pass runs first; skip the proxy in the colour pass.
      mesh.onBeforeRender = () => { mesh.count = 0; };
    }
    group.add(mesh);
  }
  grow();
  let count = 0;
  return {
    add(x: number, y: number, z: number, yaw: number, scale: number, tilt: number, a: Actor) {
      if (count === size) { size *= 2; grow(); }
      const m = mesh.instanceMatrix.array, o = count * 16, c = Math.cos(yaw) * scale, s = Math.sin(yaw) * scale;
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      m[o] = c; m[o + 1] = 0; m[o + 2] = -s; m[o + 4] = s * st; m[o + 5] = ct * scale; m[o + 6] = c * st;
      m[o + 8] = s * ct; m[o + 9] = -st * scale; m[o + 10] = c * ct; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
      const e = count * STRIDE;
      extra[e] = a.idle; extra[e + 1] = a.action; extra[e + 2] = a.blend; extra[e + 3] = a.gone;
      extra[e + 4] = a.glow[0]; extra[e + 5] = a.glow[1]; extra[e + 6] = a.glow[2]; extra[e + 7] = a.aura;
      extra[e + 8] = a.tint[0]; extra[e + 9] = a.tint[1]; extra[e + 10] = a.tint[2]; extra[e + 11] = a.tint[3];
      extra[e + 12] = a.step; extra[e + 13] = a.run;
      count++;
    },
    finish() {
      mesh.count = count;
      mesh.visible = count > 0;
      if (count) {
        mesh.instanceMatrix.clearUpdateRanges(); mesh.instanceMatrix.addUpdateRange(0, count * 16); mesh.instanceMatrix.needsUpdate = true;
        buffer.clearUpdateRanges(); buffer.addUpdateRange(0, count * STRIDE); buffer.needsUpdate = true;
      }
      count = 0;
    }
  };
}

interface Family { sculpt: Sculpture3D; bones: BoneTexture; lods: ReturnType<typeof batch>[]; shadow: ReturnType<typeof batch> }
export interface Actor {
  /** Rows of the bone texture, and how far the run and the action replace the pose below them. */
  idle: number; step: number; run: number; action: number; blend: number; gone: number; aura: number;
  glow: [number, number, number]; tint: [number, number, number, number];
}
export const newActor = (): Actor => ({ idle: 0, step: 0, run: 0, action: 0, blend: 0, gone: 0, aura: 0, glow: [0, 0, 0], tint: [1, 1, 1, 0] });

interface MobState extends Actor {
  kind: string; look: ReturnType<typeof monsterLook>; phase: number; walk: number; yaw: number; x: number; y: number;
  cd: number; cycle: number; second: boolean; strike: number; hit: number; seen: number; fell: number; scale: number; hero: boolean;
}

const lowerBody = /^(hips|thigh|shin|foot|leg|tip)/;
/** Marks how much of each vertex follows the torso rather than the legs. */
function markUpper({ bones, lods }: Sculpture3D) {
  const upper = bones.map(b => !lowerBody.test(b.n));
  for (const geo of lods) {
    const joint = geo.attributes.aJoint.array, weight = geo.attributes.aWeight.array, share = new Uint8Array(joint.length / 4);
    for (let i = 0; i < joint.length; i++) if (upper[joint[i]]) share[i >> 2] = Math.min(255, share[i >> 2] + weight[i]);
    geo.setAttribute('aUpper', new THREE.BufferAttribute(share, 1, true));
  }
}

export function actorStage(group) {
  const families = new Map<string, Family>(), mobs = new Map<Enemy, MobState>(), color = new THREE.Color();
  let frame = 0, corpses = 0;

  function family(name: string) {
    let f = families.get(name);
    if (f) return f;
    const sculpt = sculpture(name);
    if (!sculpt) return null;
    markUpper(sculpt);
    const bones = boneTexture(sculpt), near = figureMaterial({ bones: bones.texture }), far = figureMaterial({ bones: bones.texture, far: true });
    const proxy = sculpt.lods[sculpt.lods.length - 1];
    f = { sculpt, bones, lods: sculpt.lods.slice(0, 3).map((g, i) => batch(group, g, i < 2 ? near : far, null, i < 2 ? 32 : 192)),
      shadow: batch(group, proxy, far, figureDepth(bones.texture), 192, true) };
    families.set(name, f);
    return f;
  }

  const row = (f: Family, clip: Clip, t: number, looped = true) =>
    f.bones.rows[clip] + (looped ? Math.floor((t - Math.floor(t)) * FRAMES) % FRAMES : Math.min(FRAMES - 1, Math.max(0, Math.round(t * (FRAMES - 1)))));

  return {
    mobs, family, row,
    /** Chooses the cheapest mesh whose facets stay below a pixel or two. */
    draw(f: Family, a: Actor, x: number, y: number, z: number, yaw: number, scale: number, pixels: number, tilt = 0, shadow = true) {
      const lod = pixels > 230 ? 0 : pixels > 105 ? 1 : 2;
      f.lods[Math.min(lod, f.lods.length - 1)].add(x, y, z, yaw, scale, tilt, a);
      if (shadow) f.shadow.add(x, y, z, yaw, scale, tilt, a);
    },
    reset() { mobs.clear(); corpses = 0; },
    begin() { frame++; },
    mob(e: Enemy, facing: number, dt: number, t: number, pixelScale: number, glow) {
      let m = mobs.get(e);
      if (!m) {
        const look = monsterLook(e), accent = look.light;
        m = { ...newActor(), kind: look.kind, look, phase: variation(e.id) % 628 * .01, walk: 0, yaw: facing, x: e.x, y: e.y,
          cd: e.atkCd, cycle: 1, second: false, strike: -1, hit: 0, seen: frame, fell: -1, scale: monsterScale(e), hero: false };
        if (accent !== undefined) { color.setHex(accent); m.tint = [color.r, color.g, color.b, 1]; }
        m.aura = e.isBoss || e.isLeagueBoss || e.rogueExile ? .8 : e.rarity === 'rare' || e.rarity === 'unique' ? .5 : e.rarity === 'magic' ? .55 : 0;
        mobs.set(e, m);
      }
      m.seen = frame;
      const dx = e.x - m.x, dz = e.y - m.y, moved = Math.hypot(dx, dz);
      m.x = e.x; m.y = e.y;
      const heavy = m.kind === 'brute' || m.kind === 'golem' || m.kind === 'behemoth' || m.kind === 'colossus';
      if (!e.inStasis) {
        m.run += ((moved > .02 ? Math.min(1, moved / Math.max(dt, .001) / 60) : 0) - m.run) * Math.min(1, dt * 9);
        // Step backwards when backing away from the target.
        m.walk += Math.min(.2, moved * (heavy ? .0125 : .017) / m.scale) * (dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw) < -.3 * moved ? -1 : 1);
        const turn = Math.atan2(Math.sin(facing - m.yaw), Math.cos(facing - m.yaw));
        m.yaw += turn * Math.min(1, dt * 10);
        const struck = e.atkCd > m.cd + .02;
        if (struck) m.cycle = Math.max(.15, Math.min(2, e.atkCd));
        if (struck || e.aiState === 'lunge_dash' && m.strike < 0) m.strike = .42;
      }
      m.cd = e.atkCd;
      let strike = m.strike;
      // Recovery and windup share the time between two attacks. Slow attackers rest in between.
      const windup = Math.min(.45, m.cycle * .42);
      if (strike >= 0) { if (!e.inStasis) m.strike = strike + dt * .58 / Math.min(.5, m.cycle * .55); if (m.strike > 1) { m.strike = -1; m.second = !m.second; } }
      else if (e.aiState === 'lunge_windup') strike = .38;
      else if (e.aiState === 'attack' && e.atkCd < windup) strike = .4 * (1 - Math.max(0, e.atkCd) / windup);
      m.hit = e.hitFlash > 0 ? 1 : Math.max(0, m.hit - dt * 7);
      const f = family(m.kind);
      if (!f) return;
      const idle = e.inStasis ? m.phase : t * .42 + m.phase;
      m.idle = row(f, 'idle', idle); m.step = row(f, 'run', m.walk + m.phase); m.blend = 0;
      if (strike >= 0) {
        m.action = row(f, m.second ? 'strike2' : 'strike', strike, false);
        m.blend = Math.min(1, strike * 6, (1 - strike) * 5);
      }
      if (e.slam !== undefined) {
        m.action = row(f, 'slam', e.slam, false);
        m.blend = Math.min(1, e.slam * 10, (1 - e.slam) * 6);
      }
      glow(e, m);
      if (e.bodyScale > 1.3) {
        // A colossus between the camera and the hero turns into a thin veil.
        const { x, y } = runtime.player, hides = e.y > y + 20 && e.y < y + 1100 && Math.abs(e.x - x) < 620;
        m.gone += ((hides ? -.78 : 0) - m.gone) * Math.min(1, dt * 7);
        if (m.gone > -.01) m.gone = 0;
      }
      const scale = m.scale * (e.shrineBuffId === 'shrine_massive' ? 1.2 : 1) * (1 + .3 * (e.rogueExile?.giantStage || 0));
      this.draw(f, m, e.x, e.lift || 0, e.y, m.yaw, scale, pixelScale * scale * 48, -m.hit * .1);
    },
    /** Dissolves the fallen, then submits every batch. */
    finish(dt: number, pixelScale: number) {
      const rush = corpses > 90 ? 2.2 : corpses > 40 ? 1.5 : 1;
      corpses = 0;
      for (const [e, m] of mobs) {
        if (m.seen === frame) continue;
        if (!e.dead) { if (frame - m.seen > 240) mobs.delete(e); continue; }
        m.fell = m.fell < 0 ? 0 : m.fell + dt * rush;
        const f = families.get(m.kind), k = m.fell / .8;
        if (k >= 1 || !f || frame - m.seen > 2 && m.fell === 0) { mobs.delete(e); continue; }
        corpses++;
        m.gone = Math.max(.001, (k - .12) * 1.1); m.glow[0] = m.glow[1] = m.glow[2] = 0; m.aura = 0;
        this.draw(f, m, m.x, 1, m.y, m.yaw, m.scale, pixelScale * m.scale * 48, -1.3 * Math.min(1, k * 2.6) ** 2, k < .5);
      }
      for (const f of families.values()) { for (const l of f.lods) l.finish(); f.shadow.finish(); }
    },
    /** Builds and submits one hidden instance of everything so no shader compiles in combat. */
    warm(names: string[]) {
      const a = newActor();
      for (const name of names) {
        const f = family(name);
        if (!f) continue;
        for (const l of f.lods) l.add(0, -900, 0, 0, .001, 0, a);
        f.shadow.add(0, -900, 0, 0, .001, 0, a);
      }
      for (const f of families.values()) { for (const l of f.lods) l.finish(); f.shadow.finish(); }
    }
  };
}
