export const DEFAULT_SKILL_KEYS = ['RMB', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'Space'];

export const definitions = {
  up:['Move up','KeyW'], left:['Move left','KeyA'], down:['Move down','KeyS'], right:['Move right','KeyD'],
  hold:['Hold position','ShiftLeft'], holdAlt:['Hold position (alternate)','ShiftRight'],
  hp:['Life flask','Digit1'], mp:['Mana flask','Digit2'], interact:['Open nearby object','KeyE'],
  activate:['Activate encounter / interact','KeyF'], portal:['Town portal','KeyT'],
  overlay:['Toggle overlay','Tab'], panUp:['Pan up','ArrowUp'], panLeft:['Pan left','ArrowLeft'],
  panDown:['Pan down','ArrowDown'], panRight:['Pan right','ArrowRight'],
  zoomIn:['Zoom in','Equal'], zoomInAlt:['Zoom in (alternate)','NumpadAdd'],
  zoomOut:['Zoom out','Minus'], zoomOutAlt:['Zoom out (alternate)','NumpadSubtract'],
  center:['Center map','Digit0'], centerAlt:['Center map (alternate)','Numpad0'], home:['Center map (alternate 2)','Home'],
  close:['Close / skip reveal','Escape'], inv:['Gear & crafting','KeyI'], skills:['Skills','KeyK'],
  stats:['Character stats','KeyC'], tree:['Passive tree','KeyP'], atlas:['League trees','KeyL'],
  map:['Map device','KeyM'], gacha:['Pactspirits','KeyB'], vendor:['Vendor','KeyV'],
  expedition:['Expedition exchange','KeyX'], realms:['Boss realms','KeyO'], outlaw:['Black market','KeyN'],
  codex:['Unique codex','KeyU'], ritual:['Ritual favors','KeyG'],
  rename:['Confirm loadout name','Enter'],
  advance:['Advance reveal','Space'], advanceAlt:['Advance reveal (alternate)','Enter'], advanceNum:['Advance reveal (numpad)','NumpadEnter'],
  // Last, so in older saves a key the player already assigned wins over this default.
  pickup:['Pick up nearest item','KeyZ']
} as const;

export type Action = keyof typeof definitions;
export type Controls = Record<Action, string>;
export const actions = Object.keys(definitions) as Action[];
export const gameplayActions = actions.filter(id => id !== 'rename' && !id.startsWith('advance'));
export const defaultControls = () => Object.fromEntries(actions.map(a => [a, definitions[a][1]])) as Controls;

const labels: Record<string,string> = {
  Space:'SPC', Escape:'Esc', BracketLeft:'[', BracketRight:']', Backslash:'\\', Semicolon:';', Quote:"'",
  Comma:',', Period:'.', Slash:'/', Backquote:'~', Equal:'=', Minus:'-', ArrowLeft:'←', ArrowRight:'→',
  ArrowUp:'↑', ArrowDown:'↓', ControlLeft:'LCtrl', ControlRight:'RCtrl', ShiftLeft:'LShift', ShiftRight:'RShift',
  AltLeft:'LAlt', AltRight:'RAlt', NumpadAdd:'N+', NumpadSubtract:'N-', Backspace:'Bksp', '':'—'
};
export function skillKeyLabel(code: string) {
  return labels[code] ?? code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num');
}

export function validSkillKey(code: string) {
  return typeof code === 'string' && /^[A-Z][A-Za-z0-9]{0,47}$/.test(code) && code !== 'Unidentified';
}

export function validSkillKeys(keys: unknown): keys is string[] {
  return Array.isArray(keys) && keys.length === DEFAULT_SKILL_KEYS.length &&
    keys.every(k => k === '' || validSkillKey(k)) && new Set(keys.filter(Boolean)).size === keys.filter(Boolean).length;
}

export type Binding = Action | number;
type Layout = { controls: Controls; skillKeys: string[] };
export const bindings: Binding[] = [...actions, ...DEFAULT_SKILL_KEYS.map((_, i) => i)];
export function keyFor(layout: Layout, id: Binding) {
  return typeof id === 'number' ? layout.skillKeys[id] : layout.controls[id];
}

function setKey(layout: Layout, id: Binding, key: string) {
  if (typeof id === 'number') layout.skillKeys[id] = key;
  else layout.controls[id] = key;
}

// Reveal controls operate only inside the pull dialog. Close is active in both contexts.
function overlaps(a: Binding, b: Binding) {
  if (a === 'close' || b === 'close') return true;
  if (a === 'rename' || b === 'rename') return false;
  return String(a).startsWith('advance') === String(b).startsWith('advance');
}

export function conflicts(layout: Layout, id: Binding, key: string) {
  return bindings.filter(other => key && other !== id && overlaps(id, other) && keyFor(layout, other) === key);
}

export function rebind(layout: Layout, id: Binding, key: string) {
  const old = keyFor(layout, id);
  if (old === key || (key && !validSkillKey(key)) || (key === 'RMB' && typeof id !== 'number')) return [];
  const displaced = conflicts(layout, id, key);
  setKey(layout, id, key);
  for (const other of displaced) {
    // Shared defaults (W and E) or RMB may leave no free key to swap.
    const free = !(old === 'RMB' && typeof other !== 'number') && !conflicts(layout, other, old).length;
    setKey(layout, other, free ? old : '');
  }
  return displaced;
}

export function restoreControls(saved: Partial<Controls> | undefined, skillKeys: string[]) {
  const controls = defaultControls();
  for (const id of actions) {
    const key = saved?.[id];
    if (key === '' || (key !== 'RMB' && validSkillKey(key))) controls[id] = key;
  }
  const layout = { controls, skillKeys };
  for (const id of actions) {
    const key = controls[id];
    if (conflicts(layout, id, key).some(other => {
      if (typeof other === 'number') return !(id === 'up' && key === 'KeyW' || id === 'interact' && key === 'KeyE');
      return actions.indexOf(other) < actions.indexOf(id);
    })) controls[id] = '';
  }
  return controls;
}
