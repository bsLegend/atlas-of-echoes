import { CLASSES } from '../../data/classes';
import { tutorialDefault } from '../../state/guidance';
import { characterCount, createCharacterInSlot, getSaveContainer } from '../../state/save';
import type { BaseClassId } from '../../types';
import { openModal } from './modalManager';

let pendingCreateSlotIndex = 0;

export function startCharacterCreation(index: number) {
  pendingCreateSlotIndex = index;
  openModal('class');
}

export function needsFirstCharacter() {
  return !getSaveContainer().slots.some(Boolean);
}

export function renderClassModal() {
  document.getElementById('importCharacter').dataset.idx = String(pendingCreateSlotIndex);
  document.querySelector('#modal-class [data-action="close-modal"]').classList.toggle('hidden', needsFirstCharacter());
  (document.getElementById('classTutorials') as HTMLInputElement).checked = tutorialDefault(characterCount());
  document.getElementById('classCards').innerHTML = Object.values(CLASSES).map(c => `
    <div class="bg-black/55 border border-amber-500/35 rounded-xl p-3.5 flex flex-col justify-between hover:border-amber-300 transition">
      <div>
        <div class="flex items-center justify-between mb-1">
          <span class="class-crest" style="--crest:${c.color}" aria-hidden="true">${c.icon}</span>
          <span class="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">LV. 1 START</span>
        </div>
        <div class="font-arpg font-bold text-base text-amber-200">${c.name}</div>
        <p class="text-[11px] text-slate-300 my-1.5">${c.desc}</p>
        <div class="text-[10px] text-slate-400 font-mono">STR ${c.str} • DEX ${c.dex} • INT ${c.int}</div>
        <div class="text-[10px] text-slate-400 font-mono">HP:${c.hp + c.str * 2} • DMG:${c.dmg} • CRIT:${c.crit}%</div>
      </div>
      <button data-action="select-class" data-id="${c.id}" class="mt-3 w-full arpg-btn rounded-lg py-1.5 text-xs font-bold text-amber-300">Start as ${c.name}</button>
    </div>
  `).join('');
}

export function selectClass(cid: string) {
  createCharacterInSlot(pendingCreateSlotIndex, cid as BaseClassId, (document.getElementById('classTutorials') as HTMLInputElement).checked);
}
