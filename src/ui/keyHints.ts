import { actions, definitions, skillKeyLabel, type Action } from '../data/controls';
import { state, runtime } from '../state/store';

const shortcuts = new Map(actions.map(id => [skillKeyLabel(definitions[id][1]), id]));

export function hint(id: Action) {
  return '[' + skillKeyLabel(state.controls[id]) + ']';
}

// World labels and notices use the original bracketed shortcut as a placeholder.
export function keyHints(text: string) {
  if (!text?.includes('[') || !state?.controls) return text;
  return text.replace(/\[([A-Z12]|Esc)\]/g, (original, label) => {
    const id = shortcuts.get(label);
    return id ? hint(id) : original;
  });
}

export function refreshKeyHints() {
  document.querySelectorAll<HTMLElement>('[data-key-hint]').forEach(el => {
    el.textContent = hint(el.dataset.keyHint as Action);
  });
  document.querySelectorAll<HTMLElement>('[data-key-title]').forEach(el => {
    el.title = keyHints(el.dataset.keyTitle);
  });
  document.getElementById('btnPortal').title = (runtime.mirage ? 'Leave Mirage ' : 'Town Portal ') + hint('portal');
  document.getElementById('minimapCanvas').title = 'Minimap ' + hint('zoomOut') + ' / ' + hint('zoomIn');
}
