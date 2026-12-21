import { COC_SPELLS, SKILLS } from '../data/skills';
import { isSupportCompatible } from '../data/supports';
import { TICK_RATE } from './clock';

// 150 ms = 4.5 ticks at 30 Hz. Minimum CDR | ticks | ms | max procs/s per ID
//   0% | 5 | 166 2/3 |  6
//  12.5% | 4 | 133 1/3 |  7.5
//  50% | 3 | 100     | 10
// 125% | 2 |  66 2/3 | 15
// 350% | 1 |  33 1/3 | 30
export function cocTiming(cdrMult: number) {
  const ticks = Math.max(1, Math.ceil(0.15 * TICK_RATE / cdrMult));
  return { ticks, ms: ticks * 1000 / TICK_RATE, maxAPS: TICK_RATE / ticks };
}

const spellIds = new Set(COC_SPELLS.map(sp => sp.id));

export function cocLinks(source: string, value: unknown): string[] {
  if (!isSupportCompatible(SKILLS[source], 'coc') && !isSupportCompatible(SKILLS[source], 'cwc')) return [];
  return (Array.isArray(value) ? value : [value]).filter(id => spellIds.has(id));
}

// Keep the attack cadence when a held attack falls between simulation ticks.
// Only an immediate recast can use that offset. Spell deadlines stay integral.
export function attackInterval(deadlines: Record<string, number>, id: string, tick: number, seconds: number) {
  const previous = deadlines[id];
  const start = Math.ceil(previous - 1e-9) === tick ? previous : tick;
  deadlines[id] = start + seconds * TICK_RATE;
  return (Math.ceil(deadlines[id] - 1e-9) - tick) / TICK_RATE;
}

type Rotation = { cocNext: Record<string, number>, cocCds: Record<string, number> };

export function nextCocSpell(player: Rotation, source: string, links: string[], tick: number, cdrMult: number, cooldowns?: Record<string,number>) {
  const start = player.cocNext[source] || 0;
  for (let offset = 0; offset < links.length; offset++) {
    const index = (start + offset) % links.length;
    const id = links[index];
    if (id==='frostblink' && cooldowns?.[id]>0) continue;
    if (tick < (player.cocCds[id] || 0)) continue;
    player.cocCds[id] = tick + cocTiming(cdrMult).ticks;
    player.cocNext[source] = (index + 1) % links.length;
    return id;
  }
}
