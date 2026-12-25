// Name banners of the Gatekeepers, and the notice that the Atlas is open.
import { GATEKEEPERS } from '../data/gatekeepers';
import { on } from '../events';
import { runtime } from '../state/store';

function show(title: string, line: string, color: string, final = false) {
  document.getElementById('gateIntro')?.remove();
  const el = document.createElement('div');
  el.id = 'gateIntro';
  el.setAttribute('role', 'status');
  el.classList.toggle('final', final);
  el.style.setProperty('--gate', color);
  el.innerHTML = `<strong>${title}</strong><span>${line}</span>`;
  document.body.append(el);
  setTimeout(() => el.remove(), final ? 6000 : 3000);
}

export function initGateNotices() {
  on<typeof GATEKEEPERS[number]>('gatekeeper-intro', def => show(def.name, def.title, def.glow));
  on<{ star: string; finished: boolean }>('campaign-cleared', r => {
    // The last gate has its own notice, once it is open.
    if (!r.finished) show(r.star === 'I' ? 'Constellation cleared' : 'Star cleared', 'Your rewards wait in the chest by the portal', '#ffe08a');
  });
  on('atlas-gate-open', () => { if (runtime.campaign?.chart === GATEKEEPERS.length - 1) show('Atlas unlocked', 'Your first T1 map awaits beyond the gate', '#ffe08a', true); });
  on('character-loaded', () => document.getElementById('gateIntro')?.remove());
}
