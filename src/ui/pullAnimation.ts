import { PULL_TIMING as time, startPullAudio } from '../render/audio';

export let pullActive = false;

const ice = { core: '#ffffff', glow: '#83eaff', accent: '#429aff', flare: 1 };
const palettes = {
  2: { core: '#ffffff', glow: '#3b82f6', accent: '#38bdf8', flare: 1 },
  3: { core: '#ffffff', glow: '#a855f7', accent: '#ec4899', flare: 1.4 },
  4: { core: '#fffbeb', glow: '#f59e0b', accent: '#ff5500', flare: 2 },
  5: { core: '#ffffff', glow: '#fde047', accent: '#e879f9', flare: 2.5 }
};

type Point = { x: number; y: number };
const tau = Math.PI * 2;
const clamp = (n: number) => Math.max(0, Math.min(n, 1));
const scatter = (count: number) => Array.from({ length: count }, () =>
  ({ x: Math.random(), y: Math.random(), seed: Math.random() }));

function bloom(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color + '00');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = gradient;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
}

// Cache the overlapping cloud wisps instead of rebuilding their gradients every frame.
function cloudBank() {
  const layer = document.createElement('canvas');
  layer.width = 1200;
  layer.height = 300;
  const ctx = layer.getContext('2d');
  for (const { x, y, seed } of scatter(125)) {
    const top = 120 + y * 135 + Math.sin(x * 16) * 38;
    bloom(ctx, x * 1200, top, 36 + seed * 88, '#7595e6', 0.22);
    bloom(ctx, x * 1200, top + 36, 44 + seed * 98, '#071233', 0.74);
  }
  const fade = ctx.createLinearGradient(0, 0, 0, 90);
  fade.addColorStop(0, 'transparent');
  fade.addColorStop(1, 'white');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, layer.width, layer.height);
  return layer;
}

function createSky(canvas: HTMLCanvasElement, tier: number, fakeOut: boolean) {
  const ctx = canvas.getContext('2d');
  const stars = scatter(80), embers = scatter(90), streaks = scatter(19);
  const clouds = [cloudBank(), cloudBank()];
  const glows = new Map<string, HTMLCanvasElement>();
  const target = palettes[tier];
  const trail: Point[] = [];
  const sparks: (Point & { dx: number; dy: number; birth: number; size: number })[] = [];
  let head = -1, tick = 0;
  let w: number, h: number, radius: number;

  function resize() {
    const scale = Math.min(1.5, devicePixelRatio, Math.sqrt(2_100_000 / (innerWidth * innerHeight)));
    w = canvas.width = Math.round(innerWidth * scale);
    h = canvas.height = Math.round(innerHeight * scale);
    radius = Math.max(6, Math.min(w, h) * 0.019);
    trail.length = sparks.length = tick = 0;
    head = -1;
  }
  resize();

  function sparkGlow(x: number, y: number, size: number, tint: string, alpha: number) {
    let sprite = glows.get(tint);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = 32;
      bloom(sprite.getContext('2d'), 16, 16, 16, tint, 1);
      glows.set(tint, sprite);
    }
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, x - size, y - size, 2 * size, 2 * size);
    ctx.globalAlpha = 1;
  }

  function sky(t: number, color: typeof ice) {
    const zoom = 1 + 0.06 * clamp(t / time.descent);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-w / 2, -h / 2);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#040714');
    bg.addColorStop(0.85, '#162652');
    bg.addColorStop(1, '#080d22');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    for (const star of stars) {
      const x = star.x * w, y = star.y * h;
      const size = 0.7 + star.seed * 1.5;
      const light = 0.6 + 0.36 * Math.sin(star.x * 80 + t * (2 + 3 * star.seed));
      if (star.seed > 0.79) sparkGlow(x, y, size * 5, '#8eb8ff', light * 0.34);
      ctx.globalAlpha = light;
      ctx.fillStyle = '#d7eaff';
      ctx.fillRect(x, y, size, size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(clouds[0], w * (-0.12 + t * 0.012), h * 0.56, w * 1.2, h * 0.46);
    ctx.globalCompositeOperation = 'lighter';
    bloom(ctx, w * 0.68, h, h * 0.55, color.glow, t < time.turn ? 0.19 : 0.75);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(clouds[1], w * (-0.05 - t * 0.036), h * 0.69, w * 1.24, h * 0.4);
    ctx.restore();
  }

  function position(t: number): Point {
    const descent = clamp((t - time.descent) / (time.turn - time.descent));
    const pause = fakeOut ? clamp((t - time.crack) / 0.08) * 0.08 : 0;
    const finish = clamp((t - time.turn - pause) / (time.hit - time.turn - (fakeOut ? 0.08 : 0)));
    const p = 0.55 * descent ** 2.1 + 0.45 * finish;
    const q = 1 - p;
    return {
      x: w * (-0.05 * q*q + 2 * 0.48 * q*p + 0.78 * p*p),
      y: h * (0.12 * q*q + 2 * 0.26 * q*p + 0.72 * p*p)
    };
  }

  // Sample at 60 Hz so the trail length and particle density are independent of refresh rate.
  function sample(t: number) {
    if (!tick) tick = Math.max(Math.floor(time.descent * 60), Math.floor(t * 60) - 30);
    while (tick <= t * 60) {
      const birth = tick++ / 60;
      if (fakeOut && birth > time.crack && birth < time.upgrade) continue;
      const point = position(birth);
      head = (head + 1) % 30;
      trail[head] = point;
      for (let i = 0; i < 5; i++) {
        sparks.push({ ...point, birth, dx: (Math.random() - 0.78) * radius * 19,
          dy: (Math.random() - 0.55) * radius * 23, size: 0.6 + Math.random() * 2.2 });
      }
    }
    while (sparks.length && t - sparks[0].birth > 0.5) sparks.shift();
  }

  function ribbon(point: Point, color: typeof ice) {
    const count = trail.length;
    if (count < 2) return;
    const at = (i: number) => trail[(head - i + 30) % 30];
    const tail = at(count - 1);
    const gradient = ctx.createLinearGradient(point.x, point.y, tail.x, tail.y);
    gradient.addColorStop(0, color.core);
    gradient.addColorStop(0.18, color.glow);
    gradient.addColorStop(0.66, color.accent + '99');
    gradient.addColorStop(1, color.accent + '00');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    for (const side of [1, -1]) {
      for (let k = 0; k < count; k++) {
        const i = side === 1 ? k : count - k - 1;
        const a = i ? at(i - 1) : point, b = at(Math.min(i + 1, count - 1));
        const dx = a.x - b.x, dy = a.y - b.y;
        const width = side * radius * 0.9 * (1 - i / (count - 1)) / (Math.hypot(dx, dy) || 1);
        ctx.lineTo(at(i).x - dy * width, at(i).y + dx * width);
      }
    }
    ctx.closePath();
    ctx.fill();
  }

  function ring(p: Point, age: number, color: string, reach: number) {
    if (age <= 0 || age > 0.55) return;
    const fade = 1 - age / 0.55;
    ctx.globalAlpha = fade;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1 + 5 * fade;
    ctx.beginPath();
    ctx.arc(p.x, p.y, reach * (1 - fade * fade), 0, tau);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function meteor(t: number, color: typeof ice) {
    sample(t);
    const point = position(t);
    const { x, y } = point;
    const prev = position(t - 0.1);
    const angle = Math.atan2(y - prev.y, x - prev.x);
    const prism = color === palettes[5];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 1.2;
    for (const streak of streaks) {
      const px = ((streak.x + t * 1.35) % 1) * w;
      const py = streak.y * h;
      const length = radius * (4 + 13 * streak.seed);
      const endX = px - Math.cos(angle) * length, endY = py - Math.sin(angle) * length;
      const line = ctx.createLinearGradient(px, py, endX, endY);
      line.addColorStop(0, color.glow + '00');
      line.addColorStop(0.24, color.glow + '88');
      line.addColorStop(1, color.glow + '00');
      ctx.strokeStyle = line;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }
    for (const spark of sparks) {
      const age = t - spark.birth;
      const sx = spark.x + age * spark.dx, sy = spark.y + age * spark.dy;
      const tint = spark.size > 2 ? color.core : prism && spark.size < 1.5 ? '#38bdf8' : color.glow;
      sparkGlow(sx, sy, spark.size * 2.4, tint, (1 - 2 * age) ** 2);
    }
    ribbon(point, color);
    ring(position(time.turn), t - time.turn, color.glow, radius * 20);
    if (prism) ring(position(time.turn), t - time.turn - 0.08, '#38bdf8', radius * 24);
    if (fakeOut) {
      ring(position(time.upgrade), t - time.upgrade, palettes[4].glow, radius * 24);
      if (t === time.crack) {
        ctx.strokeStyle = '#ffdb72';
        ctx.lineWidth = 2;
        for (let i = 0; i < 9; i++) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          for (let j = 1; j <= 8; j++) {
            const a = i * tau / 9 + Math.sin(i + j * 2) * 0.13;
            ctx.lineTo(x + Math.cos(a) * radius * j, y + Math.sin(a) * radius * j);
          }
          ctx.stroke();
        }
      }
    }
    const r = radius * (1 + 0.22 * (color.flare - 1));
    bloom(ctx, x, y, r * 5, color.accent, 0.35);
    bloom(ctx, x, y, r * 1.6, color.glow, 0.95);
    bloom(ctx, x, y, r, color.core, 1);
    ctx.translate(x, y);
    ctx.rotate(angle);
    for (const [width, height] of [[8 * radius * color.flare, 4], [3, 3.5 * radius * color.flare]]) {
      const flare = ctx.createLinearGradient(-width, -height, width, height);
      flare.addColorStop(0, color.glow + '00');
      flare.addColorStop(0.5, color.core);
      flare.addColorStop(1, (prism ? '#38bdf8' : color.glow) + '00');
      ctx.fillStyle = flare;
      ctx.beginPath();
      ctx.ellipse(0, 0, width, height, 0, 0, tau);
      ctx.fill();
    }
    ctx.restore();
  }

  function splash(t: number) {
    const reach = Math.hypot(w, h) / 2;
    const bg = ctx.createRadialGradient(w/2, h/2, 0, w/2, h/2, reach);
    bg.addColorStop(0, '#23243e');
    bg.addColorStop(0.7, '#070a19');
    bg.addColorStop(1, '#02030a');
    ctx.fillStyle = bg;
    ctx.fillRect(-20, -20, w + 40, h + 40);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    bloom(ctx, w/2, h/2, reach * 0.76, target.glow, 0.21);
    for (const { x, y, seed } of embers) {
      const px = x * w + Math.sin(t + seed * 32) * 18;
      const py = h * (1 - ((y + t * (0.03 + seed * 0.06)) % 1));
      const tint = tier === 5 && seed < 0.33 ? '#38bdf8' : seed > 0.75 ? target.accent : target.glow;
      sparkGlow(px, py, seed * 5 + 2, tint, 0.38);
      ctx.fillStyle = tint;
      ctx.fillRect(px, py, 1 + seed, 1 + 3 * seed);
    }
    ctx.translate(w/2, h/2);
    ctx.rotate(t * 0.065);
    const ray = ctx.createRadialGradient(0, 0, 0, 0, 0, reach * 0.93);
    ray.addColorStop(0, target.glow + '55');
    ray.addColorStop(0.66, target.glow + '17');
    ray.addColorStop(1, target.glow + '00');
    ctx.fillStyle = ray;
    for (let i = 0; i < 12; i++) {
      const breadth = reach * (0.045 + stars[i].seed * 0.1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(reach, -breadth);
      ctx.lineTo(reach, breadth);
      ctx.fill();
      ctx.rotate(tau / 12);
    }
    ctx.restore();
  }

  function draw(t: number) {
    if (t >= time.reveal) {
      splash(t - time.reveal);
      return;
    }
    const flight = fakeOut && t >= time.crack && t < time.upgrade ? time.crack : Math.min(t, time.hit);
    const color = t < time.turn ? ice : fakeOut && t < time.upgrade ? palettes[3] : target;
    if (t < time.flash) {
      sky(flight, color);
      if (t >= time.descent) meteor(flight, color);
      return;
    }
    const age = t - time.flash;
    const flash = clamp(1 - age / (time.reveal - time.flash));
    const shake = flash * 18 * Math.min(target.flare / 2, 1);
    const impact = position(time.hit);
    ctx.save();
    ctx.translate(Math.sin(age * 156) * shake, Math.cos(age * 178) * shake);
    splash(0);
    ctx.globalCompositeOperation = 'lighter';
    bloom(ctx, impact.x, impact.y, w * 0.55, target.accent, flash);
    ring(impact, age, target.glow, w * 0.8);
    ring(impact, age - 0.09, target.core, w * 0.65);
    ctx.restore();
    ctx.globalAlpha = flash;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
  return { resize, draw };
}

interface PullReward {
  rarity: string;
  fakeOut?: boolean;
  card: string;
  spotlight?: string;
}

export function playPullAnimation(rewards: PullReward[], onComplete?: () => void) {
  if (pullActive) return;
  if (!rewards.length) { onComplete?.(); return; }
  const dialog = document.createElement('dialog');
  dialog.className = 'pull-overlay';
  dialog.setAttribute('aria-label', 'Pactspirit summon');
  // Load all portraits during the flight, keeping the results out of sight until the reveal.
  dialog.innerHTML = `
    <canvas aria-hidden="true"></canvas>
    <button type="button" class="pull-skip">Skip <kbd>Esc</kbd></button>
    ${rewards.map(r => r.spotlight || '').join('')}
    <section hidden>
      <h1 class="font-arpg">Summon results</h1>
      <div class="pull-scroll"><div class="pull-grid">${rewards.map(r => r.card).join('')}</div></div>
    </section>
    <button type="button" class="pull-next" hidden></button>`;
  const skip = dialog.querySelector<HTMLButtonElement>('.pull-skip');
  const next = dialog.querySelector<HTMLButtonElement>('.pull-next');
  const summary = dialog.querySelector('section');
  const heroes = dialog.querySelectorAll<HTMLElement>('.summon-hero');
  const tier = heroes.length > 1 ? 5 : heroes.length ? 4 : rewards.some(r => r.rarity === 'epic') ? 3 : 2;
  const fakeOut = rewards.some(r => r.fakeOut);
  const scene = createSky(dialog.querySelector('canvas'), tier, fakeOut);
  const events = new AbortController();
  const { signal } = events;
  let frame: number, start: number, sound: ReturnType<typeof startPullAudio>;
  let phase: 'flight' | 'silhouette' | 'portrait' | 'results' = 'flight';
  let index = 0, impacted = false, phaseStart = 0, waitUntil = 0;

  function stopSound() {
    sound?.stopPullAudio();
    sound = undefined;
  }

  function dismiss() {
    cancelAnimationFrame(frame);
    events.abort();
    pullActive = false;
    dialog.close();
    dialog.remove();
    stopSound();
    onComplete?.();
  }

  function showResults() {
    phase = 'results';
    if (heroes[index]) heroes[index].hidden = true;
    summary.hidden = false;
    skip.hidden = true;
    next.textContent = 'Continue';
    next.hidden = false;
    sound?.reveal(Math.min(5, rewards.length), 0.1);
  }

  function showHero(t: number) {
    phase = 'silhouette';
    phaseStart = t;
    waitUntil = t + 3;
    heroes[index].hidden = false;
    next.hidden = true;
  }

  function advance() {
    if (phase === 'results') return dismiss();
    if (phase !== 'portrait') return;
    if (rewards.length === 1) return dismiss();
    if (index + 1 === heroes.length) return showResults();
    heroes[index++].hidden = true;
    showHero((performance.now() - start) / 1000);
  }

  function skipAhead() {
    if (phase === 'results' || (phase === 'portrait' && rewards.length === 1)) return dismiss();
    stopSound();
    dialog.classList.add('pull-skipped');
    start = performance.now() - time.reveal * 1000;
    showResults();
  }

  function animate(now: number) {
    const t = Math.max(0, (now - start) / 1000);
    scene.draw(t);
    if (phase === 'flight') {
      if (!impacted && t >= time.flash) {
        impacted = true;
        sound?.impact();
      }
      if (t >= time.reveal) {
        if (heroes.length) showHero(t);
        else showResults();
      }
    } else if (phase === 'silhouette') {
      const hero = heroes[index];
      // On a slow connection give the art its full silhouette beat once loaded.
      if (!hero.querySelector('img').complete && t < waitUntil) {
        phaseStart = t;
      } else if (t - phaseStart >= 0.68) {
        phase = 'portrait';
        hero.classList.add('in-color');
        sound?.summon();
        skip.hidden = rewards.length === 1;
        next.textContent = rewards.length === 1 ? 'Continue'
          : index + 1 < heroes.length ? `Next Legendary · ${index + 1} / ${heroes.length}`
          : `View all ${rewards.length} rewards`;
        next.hidden = false;
      }
    }
    frame = requestAnimationFrame(animate);
  }

  document.body.append(dialog);
  dialog.showModal();
  pullActive = true;
  dialog.addEventListener('close', dismiss, { signal });
  dialog.addEventListener('click', event => {
    event.stopPropagation();
    if (skip.contains(event.target as Node)) skipAhead();
    else advance();
  });
  dialog.addEventListener('cancel', event => { event.preventDefault(); skipAhead(); });
  window.addEventListener('keydown', event => {
    event.stopImmediatePropagation();
    if (event.code === 'Escape' || event.code === 'Space' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) {
        if (event.code === 'Escape') skipAhead();
        else advance();
      }
    }
  }, { capture: true, signal });
  window.addEventListener('resize', scene.resize, { signal });
  try {
    sound = startPullAudio(tier, fakeOut);
  } catch (error) {
    console.warn('Pactspirit audio unavailable', error);
  }
  start = performance.now();
  frame = requestAnimationFrame(animate);
}
