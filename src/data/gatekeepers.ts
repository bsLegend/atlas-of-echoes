// The six Gatekeepers of the Celestial Crucible. Engine and renderer read everything about a fight from here.

export type MoveId = 'slam' | 'chain' | 'dash' | 'fan' | 'cross' | 'cleave' | 'wave' | 'pull' | 'pools' | 'beam' | 'pattern' | 'adds';
export interface GatekeeperPhase {
  /** Share of life at which the phase begins. */
  at: number;
  /** Seconds between two moves. */
  rest: number;
  moves: readonly MoveId[];
  /** Shown once when the phase begins. */
  line?: string;
}
export interface GatekeeperDef {
  id: string; name: string; title: string;
  /** Colours of its attacks and of the arena around it. */
  color: string; glow: string;
  dmgType: 'phys' | 'fire' | 'cold' | 'light' | 'chaos';
  /** Life against an ordinary T1 map boss of the same level, body size and speed. */
  life: number; r: number; scale: number; speed: number;
  phases: readonly GatekeeperPhase[];
  hint: string;
}

export const GATEKEEPERS: readonly GatekeeperDef[] = [
  { id: 'gate_wanderer', name: 'Orrin', title: 'the First Wanderer', color: '#7dd3fc', glow: '#dbeafe', dmgType: 'phys',
    life: 1.6, r: 34, scale: .95, speed: 88, hint: 'Leave the marked circles before they close.',
    phases: [{ at: 1, rest: 2.3, moves: ['slam', 'dash'] }, { at: .5, rest: 1.9, moves: ['dash', 'slam', 'slam'], line: 'Orrin quickens his stride' }] },
  { id: 'gate_lantern', name: 'Verdane', title: 'the Lantern Keeper', color: '#34d399', glow: '#d1fae5', dmgType: 'fire',
    life: 1.5, r: 32, scale: .95, speed: 80, hint: 'Keep moving while the lantern fires follow you.',
    phases: [{ at: 1, rest: 2.1, moves: ['chain', 'fan'] }, { at: .55, rest: 1.9, moves: ['chain', 'adds', 'fan', 'slam'], line: 'The lantern calls its moths' }] },
  { id: 'gate_serpents', name: 'Ophira', title: 'the Twin Serpent', color: '#fbbf24', glow: '#fef3c7', dmgType: 'chaos',
    life: 1.2, r: 36, scale: 1, speed: 96, hint: 'Step through the gap of each golden ring.',
    phases: [{ at: 1, rest: 2, moves: ['wave', 'cross', 'fan'] }, { at: .5, rest: 1.7, moves: ['wave', 'pools', 'cross', 'wave'], line: 'Both heads awaken' }] },
  { id: 'gate_crown', name: 'Vorrak', title: 'the Broken King', color: '#ef4444', glow: '#fecaca', dmgType: 'fire',
    life: 1, r: 42, scale: 1.12, speed: 104, hint: 'Stand beside his blade, never in front of it.',
    phases: [{ at: 1, rest: 1.9, moves: ['cleave', 'dash', 'slam'] }, { at: .6, rest: 1.7, moves: ['cross', 'cleave', 'wave'], line: 'The crown cracks' },
      { at: .3, rest: 1.4, moves: ['dash', 'cleave', 'cross', 'slam'], line: 'The Broken King rages' }] },
  { id: 'gate_devourer', name: 'Nhal', title: 'the Devourer of Stars', color: '#a855f7', glow: '#ede9fe', dmgType: 'cold',
    life: .7, r: 46, scale: 1.15, speed: 84, hint: 'Run from the pull before the star collapses.',
    phases: [{ at: 1, rest: 1.9, moves: ['pull', 'fan', 'pools'] }, { at: .6, rest: 1.7, moves: ['beam', 'chain', 'pull'], line: 'Nhal opens a second mouth' },
      { at: .3, rest: 1.5, moves: ['pull', 'wave', 'adds', 'beam'], line: 'The dark is hungry' }] },
  { id: 'gate_atlas', name: 'Astraeon', title: 'the Atlas Gatekeeper', color: '#f5c451', glow: '#f3e8ff', dmgType: 'light',
    life: 1, r: 46, scale: 1.2, speed: 100, hint: 'He draws the constellation. Stand between its lines.',
    phases: [{ at: 1, rest: 1.9, moves: ['pattern', 'slam', 'dash'] }, { at: .7, rest: 1.7, moves: ['beam', 'wave', 'cleave', 'pattern'], line: 'The monuments answer him' },
      { at: .35, rest: 1.4, moves: ['pattern', 'pull', 'wave', 'cross', 'beam'], line: 'The gate begins to open' }] }
];
export const CRUCIBLE_RADIUS = 760;
