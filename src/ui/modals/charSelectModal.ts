import { ASCENDANCIES } from '../../data/ascendancies';
import { CLASSES } from '../../data/classes';
import { copySlot, deleteSlot, getSaveContainer, importCharacter, serializeCharacter, switchToSlot } from '../../state/save';
import { showLootBanner } from '../hud';
import { formatPlaytime } from '../playtime';
import { startCharacterCreation } from './classModal';
import { openConfirmPopup } from './confirmPopup';

function lastPlayed(time: number) {
  const minutes = Math.floor((Date.now() - time) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  return `${Math.floor(minutes / 1440)}d ago`;
}

export function renderCharSelectModal() {
  const { slots, activeSlotIndex } = getSaveContainer();
  const full = !slots.includes(null);
  const countEl = document.getElementById('characterSlotCount');
  if (countEl) countEl.textContent = `${slots.filter(Boolean).length} / ${slots.length} slots used`;
  document.getElementById('characterSlots').innerHTML = slots.map((slot, i) => {
    const action = (arg: string) => `data-action="character-slot" data-arg="${arg}" data-idx="${i}"`;
    const number = `<span class="slot-number">Slot ${i + 1}</span>`;
    if (!slot) return `<section class="save-slot empty">
      <button class="slot-create" ${action('create')}>${number}
        <span><strong>＋ Empty Save Slot</strong><small>Click to create a new character, or import a save</small></span>
      </button>
      <div class="slot-actions"><button ${action('import')}>Import</button></div>
    </section>`;
    const { data, meta } = slot;
    const cls = CLASSES[data.classId];
    const asc = ASCENDANCIES[data.ascendancyId];
    const active = i === activeSlotIndex;
    const amount = (key: string) => Number(data.currencies[key] || 0).toLocaleString();
    return `<section class="save-slot ${active ? 'current' : ''}">${number}
      <div>
        <strong>${cls.icon} ${cls.name}${asc ? ' — ' + asc.name : ''}</strong>
        <small>Lv. ${data.level} · T${Number(data.maxTierUnlocked) || 1} · ${Object.keys(data.petsOwned).length} Pactspirits · ${lastPlayed(meta.lastPlayedAt)}</small>
        <small>${amount('gold')} Gold · ${amount('chaos')} Chaos · ${amount('divine')} Divine</small>
        <small>Time played <span ${active ? 'data-playtime' : ''}>${formatPlaytime(data.playedMs)}</span></small>
      </div>
      <div class="slot-actions">
        ${active ? '<span>Active</span>' : `<button ${action('play')}>Play</button>`}
        <button ${action('copy')} ${full ? 'disabled' : ''}>Copy</button>
        <button ${action('export')}>Export</button>
        <button ${action('delete')}>Delete</button>
      </div>
    </section>`;
  }).join('');
}

function chooseCharacterFile(index: number) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    let json: string;
    try {
      json = await file.text();
    } catch {
      showLootBanner('Could not read the character file.', 'text-red-300');
      return;
    }
    importCharacter(index, json);
  });
  input.click();
}

export function handleSlotAction(action: string, index: number) {
  const { slots, activeSlotIndex } = getSaveContainer();
  const slot = slots[index];
  if (!slot) {
    if (action === 'create' && slot === null) startCharacterCreation(index);
    if (action === 'import' && slot === null) chooseCharacterFile(index);
    return;
  }
  if (action === 'play' && index !== activeSlotIndex) switchToSlot(index);
  if (action === 'copy') {
    const target = slots.indexOf(null);
    if (copySlot(index)) {
      renderCharSelectModal();
      showLootBanner(`Character copied to Slot ${target + 1}.`, 'text-emerald-300');
    }
  }
  if (action === 'export') {
    try {
      const json = serializeCharacter(index);
      if (!json) return;
      const link = document.createElement('a');
      link.download = `atlas-of-echoes-slot-${index + 1}-${slot.data.classId}.json`;
      link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      try {
        link.click();
      } finally {
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      }
    } catch {
      showLootBanner('Could not export character save.', 'text-red-300');
    }
  }
  if (action === 'delete') {
    const { level, classId, ascendancyId } = slot.data;
    const asc = ASCENDANCIES[ascendancyId];
    const label = asc ? `${CLASSES[classId].name} (${asc.name})` : CLASSES[classId].name;
    openConfirmPopup({
      title: 'Delete Character',
      message: `Delete Lv. ${level} ${label} in Slot ${index + 1}? This cannot be undone.`,
      danger: true,
      onConfirm: () => {
        const current = getSaveContainer();
        if (!current.slots[index]) return;
        const wasActive = index === current.activeSlotIndex;
        if (deleteSlot(index) && !wasActive) renderCharSelectModal();
      },
    });
  }
}
