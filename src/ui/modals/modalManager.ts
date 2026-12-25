import { TAROT_PATH_COST } from '../../data/arcana';
import { renderArcana } from './arcanaModal';
import { renderCampaignModal } from './campaignModal';
import { ATLAS_LOCKED, atlasOpen } from '../../engine/campaign/progress';
import { emit } from '../../events';
import { renderControls } from './controlsModal';
import { renderCursorModal } from './cursorModal';
import { renderGraphics } from './graphicsModal';
import { openLootFilter } from './lootFilterModal';
import { wishes } from '../../data/mirage';
import { openHideoutEditor } from './hideoutModal';
import { cancelPendingOutlawBounty } from '../../engine/leagues/outlaw';

import { clearGameplayInput, runtime, state } from '../../state/store';

import { showLootBanner, toggleHudDrawer } from '../hud';

import { discardAtlasChanges, hasUnsavedAtlasChanges, openAtlasModal } from './atlasModal';

import { renderCharSelectModal } from './charSelectModal';
import { needsFirstCharacter, renderClassModal } from './classModal';

import { renderCodexModal } from './codexModal';

import { renderDeathModal } from './deathModal';
import { mapDeviceView, renderDeepEchoModal } from './deepEchoModal';

import { renderExpeditionModal } from './expeditionModal';

import { renderGachaModal } from './gachaModal';

import { renderInvModal } from './invModal';
import { closeConfirmPopup } from './confirmPopup';

import { renderMapModal } from './mapModal';
import { clearRift, revealRift } from '../riftAnimation';

import { renderRealmsModal } from './realmsModal';

import { closeOutlawSequenceIndex, renderOutlawBountyModal, renderOutlawModal } from './outlawModal';

import { renderRitualModal } from './ritualModal';

import { closeGemSelectMenu, closeSupportPicker, renderSkillsModal } from './skillsModal';

import { renderStatsModal } from './statsModal';

import { renderTreeCanvas, discardTreeChanges, resetTreeDraft } from './treeModal';

import { renderCollection } from './divinationModal';
import { renderStash } from './stashModal';
import { renderVendorModal } from './vendorModal';



function leavingTree(next?: string) {
  if ((runtime.modalOpen === 'tree' || runtime.modalOpen === 'ascendancy') && next !== 'tree' && next !== 'ascendancy')
    discardTreeChanges(true);
}

export function openModal(id) {
  if ((id === 'hideout' || id === 'navali' || id === 'stash') && runtime.mode !== 'hideout') return;
  // Everything that starts from the Atlas waits for the last Gatekeeper.
  if (['map', 'deepEcho', 'arcana', 'atlas', 'realms'].includes(id) && !atlasOpen(state)) {
    if (runtime.mode === 'map' && !runtime.campaign?.cleared) return;
    if (id !== 'map') showLootBanner(ATLAS_LOCKED, 'text-amber-300');
    id = 'campaign';
  }
  if (id === 'map') id = mapDeviceView();
  leavingTree(id);
  if (id === 'tree' && runtime.modalOpen !== 'tree' && runtime.modalOpen !== 'ascendancy') resetTreeDraft();
  clearRift();
  if (runtime.modalOpen === 'atlas' && id !== 'atlas') {
    if (hasUnsavedAtlasChanges()) {
      discardAtlasChanges(true);
      showLootBanner('\uE11A Unsaved Atlas changes discarded.', 'text-slate-300');
    } else {
      discardAtlasChanges(true);
    }
  }
  toggleHudDrawer(null);
  closeGemSelectMenu();
  closeSupportPicker();
  closeOutlawSequenceIndex();
  closeConfirmPopup();
  if (id !== 'outlaw_bounty') cancelPendingOutlawBounty();
  document.getElementById('ringEquipPicker')?.classList.add('hidden');
  clearGameplayInput();
  runtime.modalOpen = id;
  document.getElementById('modalBackdrop').classList.remove('hidden');
  document.getElementById('modalBackdrop').classList.add('flex');
  document.querySelectorAll('.modal-box').forEach(b => b.classList.add('hidden'));
  document.getElementById('modal-'+id).classList.remove('hidden');
  if (id === 'arcana') renderArcana();
  if (id === 'campaign') renderCampaignModal();
  if (id === 'controls') renderControls();
  if (id === 'graphics') renderGraphics();
  if (id === 'cursor') renderCursorModal();
  if (id === 'hideout') openHideoutEditor();
  if (id === 'characters') renderCharSelectModal();
  if (id === 'class') renderClassModal();
  if (id === 'mirage') {
    document.getElementById('mirageWish').textContent = wishes[runtime.leagues.mirage.wish];
    document.getElementById('acceptWish').focus();
  }
  if (id === 'map') {
    const arcana = state.arcana;
    document.getElementById('arcanaButton').textContent = arcana?.path ? '✧ Resume Tarot Path' : '✧ Tarot Path · '+(arcana?.notes || 0)+'/'+TAROT_PATH_COST;
    renderMapModal();
    if (state.secretRealm && !state.secretRealm.seen && runtime.mode === 'hideout') revealRift();
  }
  if (id === 'skills') renderSkillsModal();
  if (id === 'tree') renderTreeCanvas();
  if (id === 'inv') renderInvModal();
  if (id === 'navali') {
    document.getElementById('navaliReceipt').textContent = '';
    renderCollection();
  }
  if (id === 'vendor') renderVendorModal();
  if (id === 'stash') renderStash();
  if (id === 'atlas') openAtlasModal();
  if (id === 'ritual') renderRitualModal();
  if (id === 'expedition') renderExpeditionModal();
  if (id === 'realms') renderRealmsModal();
  if (id === 'gacha') renderGachaModal();
  if (id === 'death') renderDeathModal();
  if (id === 'deepEcho') renderDeepEchoModal();
  if (id === 'stats') renderStatsModal();
  if (id === 'lootFilter') openLootFilter();
  if (id === 'codex') renderCodexModal();
  if (id === 'outlaw') renderOutlawModal();
  if (id === 'outlaw_bounty') renderOutlawBountyModal();
  emit('modal-opened', id);
}

export function closeModal() {
  leavingTree();
  if (runtime.modalOpen === 'class' && needsFirstCharacter()) return;
  if (runtime.modalOpen === 'atlas') {
    const hadUnsaved = hasUnsavedAtlasChanges();
    discardAtlasChanges(true);
    if (hadUnsaved) {
      showLootBanner('\uE11A Unsaved Atlas changes discarded.', 'text-slate-300');
    }
  }
  clearRift();
  clearGameplayInput();
  runtime.modalOpen = null;
  runtime.craftOpen = false;
  runtime.craftTarget = null;
  runtime.vaalConfirmPending = false;
  runtime.volatileConfirmPending = false;
  runtime.hinekoraSelectedOrb = null;
  const drawer = document.getElementById('craftDrawer');
  if (drawer) drawer.classList.add('hidden');
  document.getElementById('masteryPicker')?.classList.add('hidden');
  closeGemSelectMenu();
  closeSupportPicker();
  closeOutlawSequenceIndex();
  closeConfirmPopup();
  cancelPendingOutlawBounty();
  document.getElementById('ringEquipPicker')?.classList.add('hidden');
  document.getElementById('modalBackdrop').classList.add('hidden');
  document.getElementById('modalBackdrop').classList.remove('flex');
  document.getElementById('itemTooltip').classList.add('hidden');
}
