import { mix } from '../render/stageAudio';

export function initAudioControls(container: HTMLElement, changed: () => void) {
  for (const key of ['effects', 'playerEffects', 'drops', 'music', 'ambience'] as const) {
    const channel = mix[key];
    const label = key === 'effects' ? 'General Effects' : key === 'playerEffects' ? 'Player Effects' :
      key[0].toUpperCase() + key.slice(1);
    const row = document.createElement('div');
    row.className = 'mix-row';
    row.innerHTML = `<label><input type="checkbox" aria-label="Enable ${label}"> ${label}</label>
      <input type="range" min="0" max="100" aria-label="${label} volume"><output></output>`;
    const [toggle, slider] = row.querySelectorAll('input');
    const output = row.querySelector('output');
    toggle.checked = channel.enabled;
    slider.value = String(Math.round(channel.volume * 100));
    const refresh = () => {
      slider.disabled = !toggle.checked;
      output.value = toggle.checked ? slider.value + '%' : 'Off';
    };
    refresh();
    row.addEventListener('input', () => {
      channel.enabled = toggle.checked;
      channel.volume = slider.valueAsNumber / 100;
      refresh();
      changed();
    });
    container.append(row);
  }
}
