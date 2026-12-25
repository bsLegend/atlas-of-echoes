import { OBJECTIVES } from '../../data/campaign';
import { runtime, state } from '../../state/store';
import type { CampaignRun } from '../../types';

const { min, max, ceil } = Math;

/** The objective as the player reads it. `share` runs from 0 to 1. */
export interface ObjectiveView { title: string; text: string; count: string; share: number }
export function objectiveView(run: CampaignRun): ObjectiveView {
  if (run.cleared) {
    const text = run.chest && !run.chest.opened ? 'Open the reward chest [F]' : runtime.portalPos ? 'Enter the portal [F]' : 'The gate is opening';
    return { title: state.campaign.complete ? 'Atlas unlocked' : run.gatekeeper ? 'Constellation cleared' : 'Star cleared', text, count: '✓', share: 1 };
  }
  const { name: title } = OBJECTIVES[run.objective], { done, need, target } = run;
  if (run.objective === 'cull') return { title, text: 'Slay monsters', count: `${done} / ${need}`, share: done / need };
  if (run.objective === 'trial') return run.trial ? { title, text: 'Survive the waves', count: `Wave ${min(need, done + 1)} / ${need}`, share: done / need }
    : { title, text: 'Stand at the trial altar', count: '', share: 0 };
  const life = target ? max(0, target.hp / target.maxHp) : 1;
  return { title, text: `Defeat ${target?.name || title}`, count: ceil(100 * life) + '%', share: 1 - life };
}

/** Objective line for the header. */
export function objectiveText(run = runtime.campaign) {
  if (!run) return '';
  const { title, text, count } = objectiveView(run);
  return run.cleared ? `${title}. ${text}` : run.objective === 'cull' || run.trial ? `${text}: ${count}` : text;
}
