import type { AscendancyId } from '../types';
import { on } from '../events';
import { optionsFor, chooseAscendancy, getTotalAscendancyPoints } from '../engine/ascendancy';
import { audio } from '../render/audio';
import { openModal } from './modals/modalManager';
import { focusAscendancy, treeDraft } from './modals/treeModal';

export const crests: Record<AscendancyId, string> = { titan:'\uE125', warbringer:'\uE101', deadeye:'◎', pathfinder:'\uE129',
  stormweaver:'ϟ', chronomancer:'\uE123', nightblade:'\uE101', acolyte_of_chayula:'\uE121',
  infernalist:'\uE107', blood_mage:'\uE113', shaman:'\uE102', oracle:'✧' };

export function initAscendancyToast() {
  on<number>('ASCENDANCY_MILESTONE_REACHED', level => {
    const toast = document.createElement('div');
    toast.textContent = level === 25
      ? 'Ascendancy Unlocked! +2 Ascendancy Points — Open the Passive Tree (P) to choose your Ascendancy.'
      : '+2 Ascendancy Points Earned! (' + getTotalAscendancyPoints(level) + '/8 total)';
    document.getElementById('ascToasts').append(toast);
    setTimeout(() => toast.remove(), 6500);
  });
}

export function openAscendancyPicker() {
  const options = optionsFor(treeDraft().classId);
  if (!getTotalAscendancyPoints(treeDraft().level) || treeDraft().ascendancyId || !options.length) return;
  document.getElementById('ascCards').innerHTML = options.map(d => {
    const majors = d.nodes.filter(n => n.type === 'major');
    const paths = majors.filter(n => n.tier === 2).map(n => {
      const end = majors.find(x => x.branch === n.branch && x.tier === 4);
      return `<li title="${n.description}&#10;${end.description}">${n.name} <span>→</span> ${end.name}</li>`;
    }).join('');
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
