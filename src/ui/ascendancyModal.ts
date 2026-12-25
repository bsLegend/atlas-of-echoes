import type { AscendancyId } from '../types';
import { on } from '../events';
import { optionsFor, chooseAscendancy, getTotalAscendancyPoints, type AscendancyMilestone } from '../engine/ascendancy';
import { audio } from '../render/audio';
import { openModal } from './modals/modalManager';
import { focusAscendancy, treeDraft } from './modals/treeModal';

const crests: Record<AscendancyId,string> = {
  juggernaut:'\uE125', berserker:'\uE101', chieftain:'\uE107', deadeye:'\u25CE', warden:'\uE11C', pathfinder:'\uE129',
  assassin:'\uE11D', saboteur:'\u2726', trickster:'\u2727', inquisitor:'\uE123', guardian:'\uE125', hierophant:'\uE102',
  occultist:'\uE109', necromancer:'\uE113', elementalist:'\u03DF', slayer:'\uE101', champion:'\uE12D', gladiator:'\uE125'
};

export function initAscendancyToast() {
  on<AscendancyMilestone>('ASCENDANCY_MILESTONE_REACHED', id => {
    const toast = document.createElement('div');
    toast.textContent = id === 'trial1'
      ? 'Ascendancy Unlocked! +2 Ascendancy Points — Open the Passive Tree (P) to choose your Ascendancy.'
      : '+2 Ascendancy Points Earned! (' + getTotalAscendancyPoints() + '/8 total)';
    document.getElementById('ascToasts').append(toast);
    setTimeout(() => toast.remove(), 6500);
  });
}

export function openAscendancyPicker() {
  const options = optionsFor(treeDraft().classId);
  if (!getTotalAscendancyPoints(treeDraft()) || treeDraft().ascendancyId || !options.length) return;
  document.getElementById('ascCards').innerHTML = options.map(d => {
    const majors = d.nodes.filter(n => n.type === 'major');
    const paths = majors.map(n=>`<li title="${n.description.replaceAll('"','&quot;')}">${n.name}</li>`).join('');
    return `<article style="--accent:${d.themeColor}">
      <div class="ascCrest"><span>${crests[d.id]}</span></div>
      <h3 class="font-arpg">${d.name}</h3><strong>${d.title}</strong>
      <p>${d.description}</p><ul>${paths}</ul>
      <button class="arpg-btn" data-action="ascend" data-arg="${d.id}">Ascend as ${d.name}</button>
    </article>`;
  }).join('');
  openModal('ascendancy');
}

export function ascend(id: string) {
  const def = optionsFor(treeDraft().classId).find(d => d.id === id);
  if (!def || !chooseAscendancy(def.id, treeDraft())) return;
  audio.playAscendancy();
  openModal('tree');
  focusAscendancy();
}
