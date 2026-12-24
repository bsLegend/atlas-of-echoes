import { Engine3D } from './engine3d';

import { savePrefs } from '../state/save';

import { runtime, usesHomeCamera } from '../state/store';



export const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;

export const ctx = canvas.getContext('2d')!;

export const miniCanvas = document.getElementById('minimapCanvas') as HTMLCanvasElement;

export const miniCtx = miniCanvas.getContext('2d')!;

export function resizeCanvas() {
  canvas.width = window.innerWidth || 1280;
  canvas.height = window.innerHeight || 720;
  if (typeof Engine3D !== 'undefined' && Engine3D.active) Engine3D.resize();
}

/** The hideout shares its zoom with the Court and can pull back further than maps. */
export function setCameraZoom(z, home = usesHomeCamera()) {
  const clamped = Math.max(home ? 0.42 : 0.55, Math.min(1.85, Number(z) || 1));
  if (home) runtime.cam.homeZoom = clamped;
  else runtime.cam.targetZoom = clamped;
  return clamped;
}

export function adjustCameraZoom(deltaY) {
  const cur = (usesHomeCamera() ? runtime.cam.homeZoom : runtime.cam.targetZoom) || 1;
  const factor = deltaY < 0 ? 1.12 : (1 / 1.12);
  const z = setCameraZoom(cur * factor);
  savePrefs();
  return z;
}

export function worldToScreen(wx, wy, wz = 0) {
  if (typeof Engine3D !== 'undefined' && Engine3D.active && Engine3D.cam) {
    Engine3D._tmpVec.set(wx, wz, wy).project(Engine3D.cam);
    return {
      x: (Engine3D._tmpVec.x * 0.5 + 0.5) * canvas.width,
      y: (-Engine3D._tmpVec.y * 0.5 + 0.5) * canvas.height
    };
  }
  const z = runtime.cam.zoom || 1;
  return { x: (wx - runtime.cam.x) * z, y: (wy - runtime.cam.y - wz) * z };
}

export function screenToWorld(sx, sy) {
  if (typeof Engine3D !== 'undefined' && Engine3D.active && Engine3D.cam && typeof THREE !== 'undefined') {
    const cw = canvas.width || window.innerWidth || 1280;
    const ch = canvas.height || window.innerHeight || 720;
    const ndcX = (sx / cw) * 2 - 1;
    const ndcY = -(sy / ch) * 2 + 1;
    Engine3D._rayVec.set(ndcX, ndcY, 0.5).unproject(Engine3D.cam);
    const dir = Engine3D._rayDir.copy(Engine3D._rayVec).sub(Engine3D.cam.position);
    if (Math.abs(dir.y) > 1e-4) {
      const t = -Engine3D.cam.position.y / dir.y;
      if (t > 0) return { x: Engine3D.cam.position.x + dir.x * t, y: Engine3D.cam.position.z + dir.z * t };
    }
  }
  const z = runtime.cam.zoom || 1;
  return { x: sx / z + runtime.cam.x, y: sy / z + runtime.cam.y };
}
