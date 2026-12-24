// After a minute without input in the hideout, menus included, the camera wanders through a few slow shots.
import { center } from '../data/hideout';
import { runtime } from '../state/store';

type Point = [x: number, y: number, z: number];
interface Shot { from: [eye: Point, at: Point]; to: [eye: Point, at: Point]; fov: number }
export interface View { eye: Point; at: Point; fov: number; /** 0 is black, 1 is fully visible. */ light: number;
  /** Where the shot began. The sky is drawn as seen from here. */
  start?: Point }

const WAIT = 60, LENGTH = 13, FADE = 1.1;
/** Coordinates are relative to the arrival point, with y upwards. */
const shots: Shot[] = [
  { from: [[-40, 215, 330], [0, 205, -590]], to: [[40, 262, 130], [0, 235, -590]], fov: 42 },
  { from: [[1290, 190, 470], [880, 30, -120]], to: [[1150, 285, 380], [890, 30, -150]], fov: 38 },
  { from: [[-1180, 190, 760], [-690, -70, 60]], to: [[-1000, 300, 690], [-680, -40, 20]], fov: 40 },
  { from: [[-300, 150, 120], [-540, 40, -300]], to: [[-380, 215, -10], [-530, 30, -320]], fov: 38 },
  { from: [[290, 400, 0], [10, 365, -600]], to: [[120, 470, -110], [0, 380, -600]], fov: 34 },
  { from: [[-240, 1180, 1790], [-30, 0, -290]], to: [[240, 1060, 1640], [40, 0, -300]], fov: 35 }
];

let quietSince = clock(), startedAt = -1, wokeAt = -9, now = 0, lastX = 0, lastY = 0, mouseX = 0, mouseY = 0;

/** Real seconds, so the wait also passes while a menu pauses the scene behind it. */
function clock() { return performance.now() / 1000; }

export const idleActive = () => startedAt >= 0;

/** Whether the idle camera runs or is about to start. */
export const idleDue = () => idleActive() || runtime.mode === 'hideout' && clock() - quietSince >= WAIT;

function wake() {
  quietSince = clock();
  if (startedAt < 0) return;
  startedAt = -1;
  wokeAt = now;
  document.body.classList.remove('idle-view');
}

export function initIdleCam() {
  for (const type of ['wheel', 'touchstart']) window.addEventListener(type, wake, { capture: true, passive: true });
  window.addEventListener('keydown', e => {
    // With a menu open, the first key only brings it back.
    if (idleActive() && runtime.modalOpen) { e.preventDefault(); e.stopPropagation(); }
    wake();
  }, true);
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('mousemove', e => {
    // Only buttons and clicks count as input while waiting. Movement ends the show, unless the desk just shakes.
    if (idleActive() && Math.hypot(e.clientX - mouseX, e.clientY - mouseY) < 5) return;
    mouseX = e.clientX; mouseY = e.clientY;
    if (idleActive()) wake();
  }, true);
  window.addEventListener('mousedown', e => {
    // The first click only brings the interface back, since nobody can see what it would hit.
    if (idleActive()) { e.preventDefault(); e.stopPropagation(); }
    wake();
  }, true);
}

const ease = (k: number) => k * k * (3 - 2 * k);
const mix = (a: Point, b: Point, k: number) => a.map((v, i) => v + (b[i] - v) * k) as Point;

/** The view for this frame, or null while the player is in control. `t` is the animation clock in seconds. */
export function idleView(t: number): View | null {
  now = t;
  const p = runtime.player, moved = Math.hypot(p.x - lastX, p.y - lastY) > .5;
  lastX = p.x; lastY = p.y;
  const busy = runtime.mode !== 'hideout' || runtime.mouse.left || runtime.mouse.right || Object.values(runtime.keys).some(Boolean);
  if (moved || busy) wake();
  if (startedAt < 0) {
    if (clock() - quietSince < WAIT || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    startedAt = t;
    document.body.classList.add('idle-view');
  }
  // The first fade still shows the player's own view.
  const since = t - startedAt - FADE;
  if (since < 0) return { eye: null, at: null, fov: 0, light: ease(-since / FADE) };
  const shot = shots[Math.floor(since / LENGTH) % shots.length], u = since % LENGTH, k = u / LENGTH;
  const [eye, at] = [0, 1].map(i => mix(shot.from[i], shot.to[i], k).map((v, axis) => axis === 1 ? v : v + center) as Point);
  return { eye, at, fov: shot.fov, start: shot.from[0].map((v, axis) => axis === 1 ? v : v + center) as Point, light: ease(Math.min(1, u / FADE, (LENGTH - u) / FADE)) };
}

/** Brightness right after the player returns, so the cut back is soft. */
export const wakeLight = (t: number) => ease(Math.min(1, Math.max(0, (t - wokeAt) / .5)));
