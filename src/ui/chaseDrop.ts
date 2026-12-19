import type { ChaseDrop } from '../engine/loot';
import '../styles/chaseDrop.css';

const pending: ChaseDrop[] = [];
let active: HTMLElement | undefined;
let frame = 0;

export function resetChaseDrops() {
  pending.length = 0;
  cancelAnimationFrame(frame);
  frame = 0;
  active?.remove();
  active = undefined;
}

export function queueChaseDrop(drop: ChaseDrop) {
  const match = pending.find(d => d.name === drop.name && d.category === drop.category);
  if (match) match.count += drop.count;
  else pending.push({ ...drop });
  if (!active && !frame) frame = requestAnimationFrame(revealNext);
}

function revealNext() {
  frame = 0;
  const drop = pending.shift();
  if (!drop) return;

  const root = document.createElement('div');
  root.className = 'chase-reveal';
  root.innerHTML = `
    <div class="chase-halo"></div>
    <div class="chase-dial"></div>
    <div class="chase-ring"></div>
    <div class="chase-bag"></div>
    <div class="chase-caption font-arpg" role="status"><small></small><strong></strong></div>`;
  root.querySelector('small')!.textContent = drop.category;
  root.querySelector('strong')!.textContent = drop.name + (drop.count > 1 ? ' ×' + drop.count : '');

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    for (let i = 0; i < 44; i++) {
      const spark = document.createElement('i');
      spark.style.setProperty('--angle', i * 137.508 + 'deg');
      spark.style.setProperty('--travel', 26 + (i * 13 % 34) + 'vmin');
      spark.style.animationDelay = 430 + i % 9 * 24 + 'ms';
      root.append(spark);
    }
  }

  active = root;
  root.addEventListener('animationend', event => {
    if (event.target !== root || active !== root) return;
    root.remove();
    active = undefined;
    revealNext();
  });
  document.body.append(root);
}
