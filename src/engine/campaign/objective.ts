import { OBJECTIVES } from '../../data/campaign';
import { runtime, state } from '../../state/store';

const { min, round } = Math;

/** Objective line for the header. */
export function objectiveText(run = runtime.campaign) {
  if (!run) return '';
  if (run.cleared) return state.campaign.complete ? 'Atlas unlocked. Enter the portal [T]' : 'Star cleared. Enter the portal [T]';
  if (run.objective === 'cull') return `Slay monsters: ${run.done} of ${run.need}`;
  if (run.objective === 'seals') { const s = run.seals.find(q => q.charge > 0 && !q.broken); return s ? `Breaking the seal: ${round(s.charge * 100)}%` : `Seals broken: ${run.done} of ${run.need}`; }
  if (run.objective === 'trial') return run.trial ? `Trial wave ${min(run.need, run.done + 1)} of ${run.need}` : 'Stand at the trial altar';
  return `Defeat ${run.target?.name || OBJECTIVES[run.objective].name}`;
}
