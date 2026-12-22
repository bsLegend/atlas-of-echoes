import type { ChaseDrop } from '../engine/loot';
import { flashLootBorder } from './hud';
import icons from '../styles/chaseIcons.svg?raw';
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

function renderIcon(container: HTMLElement, icon: ChaseDrop['icon']) {
  if (typeof icon === 'object' && 'src' in icon) {
    const image = new Image();
    image.dataset.imgFallback = 'next';
    image.alt = '';
    image.src = icon.src;
    const fallback = document.createElement('span');
    fallback.textContent = icon.fallback;
    container.append(image, fallback);
    return;
  }
  container.innerHTML = icons;
  const svg = container.querySelector('svg')!;
  const use = document.createElementNS(svg.namespaceURI, 'use');
  if (typeof icon === 'string') {
    use.setAttribute('href', '#chase-' + icon);
  } else {
    svg.querySelector('#chase-engraving')!.setAttribute('d', icon.cardArt);
    use.setAttribute('href', '#chase-house');
  }
  svg.append(use);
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
    <div class="chase-icon" aria-hidden="true"></div>
    <div class="chase-caption font-arpg" role="status"><small></small><strong></strong></div>`;
  renderIcon(root.querySelector<HTMLElement>('.chase-icon')!, drop.icon);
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
  if (drop.t0) flashLootBorder('unique');
}
