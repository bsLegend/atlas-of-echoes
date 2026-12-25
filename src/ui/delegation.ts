import { arcanaAction } from './modals/arcanaModal';
import { editBinding } from './modals/controlsModal';
import { changeGraphic, choosePreset } from './modals/graphicsModal';
import { changeCursor, cursorAction } from './modals/cursorModal';
import { editLootFilter, changeGearCondition } from './modals/lootFilterModal';
import { on } from '../events';
import { enterMirage } from '../engine/leagues/mirage';
import { applyLayout, resetLayout, selectDevice } from './modals/hideoutModal';
import { endDelirium, enterSimulacrum } from '../engine/leagues/delirium';
import { ascend, openAscendancyPicker, initAscendancyToast } from './ascendancyModal';
import { runtime, state } from '../state/store';
import { castSkill } from '../engine/combat';
import { enterBossRealm, type BossRealmId } from '../engine/leagues/bossRealms';
import { craftStrongbox, openStrongbox } from '../engine/mapEvents';
import { toggleHudDrawer } from './hud';
import { craftEcho, launchEcho, launchPinnacle, trackCosmicEye, selectEchoNode, setEchoFilter, showEchoTooltip, socketEcho, toggleEchoLock, travelBack, travelDeeper } from './modals/deepEchoModal';
import { closeModal, openModal } from './modals/modalManager';
import {
  closeOutlawSequenceIndex,
  executeEnterCentralVault,
  executeOutlawApplySequence,
  executeOutlawRerollSequence,
  handleChooseOutlawBounty,
  isOutlawSequenceIndexOpen,
  selectOutlawItem,
  selectOutlawMod,
  selectOutlawVaultTier,
  setOutlawTab,
  toggleOutlawSequenceIndex,
  toggleOutlawTokenBoost,
} from './modals/outlawModal';
import { handleSlotAction } from './modals/charSelectModal';
import { selectClass } from './modals/classModal';
import { enterMapPortal, enterRift, launchSelectedMap, leaveRift } from './modals/mapModal';
import { craftMap, searchMaps, selectMap, setMapFilter, setMapTier, showMapTooltip, toggleAutoUpcycle, toggleMapLock, upcycle } from './modals/mapBag';
import { enterPicked, pickChart, pickStar } from './modals/campaignModal';
import { dismissTip, switchTutorials } from './tutorial';
import { tutorialsOn } from '../state/guidance';
import { revealRift } from './riftAnimation';
import {
  changeSupportSocket,
  closeGemSelectMenu,
  closeSupportPicker,
  cycleSupportPickerSort,
  chooseGem, gemTab, removeGem,
  isGemSelectMenuOpen,
  isSupportPickerOpen,
  openGemPicker,
  pickGemOption,
  selectInspectSkill,
  setGemShopSearch,
  setSkillsTab,
  setSupportPickerSearch,
  setCompatibleWeaponOnly,
  inspectAura, editAura,
  toggleGemSelectMenu,
} from './modals/skillsModal';
import {
  allocateMasteryEffect,
  socketInverseImage, socketJewel,
  centerTree, focusAscendancy, respecAscendancy,
  closeMasteryPicker,
  refundMasteryNode,
  respecTree, saveTreeChanges, discardTreeChanges,
  zoomTree,
} from './modals/treeModal';
import {
  applyHinekoraSelectedOrb,
  cancelVaalConfirm,
  cancelVolatileConfirm,
  closeCraftBench,
  chooseBenchOption,
  purchaseBenchOption,
  openBaseModifierIndex, openModifierIndex,
  confirmVaalCraft,
  confirmVolatileCraft,
  craftItem,
  desecrateItem,
  requestVaalConfirm,
  requestVolatileConfirm,
  rerollDesecratedChoices,
  revealDesecratedMod,
  selectCraftItem,
  selectHinekoraOrb,
  showHinekoraPreviewTooltip,
} from './modals/crafting';
import { confirmDiscardGem, setBackpackTab, closeRingEquipPicker, equipItem, initEquipmentDrag, toggleItemLock, unequipItem } from './modals/invModal';
import { closeConfirmPopup, confirmPopupAccept } from './modals/confirmPopup';
import { toggleUniqueHighlight, setCodexTab, setCodexFamilyFilter, setCodexSlotFilter, setCodexTierFilter, showCodexUniqueTooltip } from './modals/codexModal';
import { selectCard, turnIn } from './modals/divinationModal';
import { moveItem, storeAll } from './modals/stashModal';
import { buyShopItem, buyVault, bulkSell, rollShopStock, sellItem, setVendorTab } from './modals/vendorModal';
import {
  centerAtlasTree,
  discardAtlasChanges,
  respecAtlasTree,
  saveAtlasChanges,
  renameAtlasLoadout,
  selectAtlasLoadout,
  setAtlasFilter,
  setAtlasQuestFilter,
  toggleAtlasQuests,
  zoomAtlasTree,
} from './modals/atlasModal';
import { buyRitualOffer, deferRitualOffer, rerollRitualOffers } from './modals/ritualModal';
import { buyExpeditionOffer, rerollExpeditionShop } from './modals/expeditionModal';
import {
  equipPet,
  getPetFallbackDataUrl,
  pullGacha,
  selectBannerPet,
  selectPactspiritLoadout,
  renamePactspiritLoadout,
  renderPetRoster,
  toggleLoadoutLink,
  setGachaTab,
  unequipPet,
} from './modals/gachaModal';
import { selectStatsSkill, setStatsTab } from './modals/statsModal';
import {
  hideTooltip,
  positionTooltip,
  showBuffTooltip,
  showSkillTooltip, showMediumTooltip, showAuraGemTooltip,
  showSupportTooltip,
  showTooltip,
} from './tooltip';

let activeTipEl: HTMLElement | null = null;
let initialized = false;

let lastTipEvent: MouseEvent;
let skillDetailsHeld = false;
function triggerTooltip(el: HTMLElement, ev: MouseEvent): void {
  lastTipEvent = ev;
  const kind = el.dataset.tip;
  if (!kind) return;
  if (kind === 'skill') {
    const sid = el.dataset.sid;
    if (sid) showSkillTooltip(ev, sid, Number(el.dataset.level) || 0, Number(el.dataset.idx), skillDetailsHeld);
  } else if (kind === 'aura' || kind === 'auraSupport') {
    showAuraGemTooltip(ev, kind, el.dataset.gid, Number(el.dataset.level) || 0, Number(el.dataset.idx));
  } else if (kind === 'medium') {
    showMediumTooltip(ev, Number(el.dataset.idx), el.dataset.uid);
  } else if (kind === 'support') {
    const gid = el.dataset.gid;
    const rawSlot = el.dataset.slotIdx;
    const slotIdx = rawSlot !== undefined && rawSlot !== '' ? Number(rawSlot) : null;
    if (gid) showSupportTooltip(ev, gid, el.dataset.sid || undefined, Number.isInteger(slotIdx) ? slotIdx : null, Number(el.dataset.idx));
  } else if (kind === 'buff') {
    const buffKey = el.dataset.buffKey || '';
    if (buffKey) showBuffTooltip(ev, buffKey);
  } else if (kind === 'hinekora') {
    showHinekoraPreviewTooltip(ev);
  } else if (kind === 'item-eq') {
    const slot = el.dataset.slot;
    const item = slot ? state?.equipped?.[slot] : null;
    if (item) showTooltip(ev, item, { compare: false, hint: 'Click to Unequip • \uE10F to Craft' });
  } else if (kind === 'item-inv') {
    const idx = Number(el.dataset.idx);
    const item = state?.inventory?.[idx];
    if (item) showTooltip(ev, item, { compare: true, compareSlot: el.dataset.compareSlot, hint: el.dataset.hint || 'Click card to Equip • \uE103 to Lock • \uE10F to Craft' });
  } else if (kind === 'item-stash') {
    const item = state.stash[Number(el.dataset.idx)];
    if (item) showTooltip(ev, item, { compare: true, hint: 'Click to take' });
  } else if (kind === 'deepecho') {
    showEchoTooltip(ev, el.dataset.uid);
  } else if (kind === 'map') {
    showMapTooltip(ev, el.dataset.uid);
  } else if (kind === 'item-codex') {
    showCodexUniqueTooltip(ev, el.dataset.uid || '');
  } else if (kind === 'item-shop') {
    const idx = Number(el.dataset.idx);
    const entry = state?.shopStock?.[idx];
    if (entry?.item) showTooltip(ev, entry.item, { compare: true, shopCost: entry.cost });
  } else if (kind === 'item-expedition') {
    const idx = Number(el.dataset.idx);
    const entry = state?.expeditionShop?.[idx];
    if (entry?.item) showTooltip(ev, entry.item, { compare: true });
  } else if (kind === 'item-ritual') {
    const idx = Number(el.dataset.idx);
    const entry = runtime?.ritual?.offerings?.[idx];
    if (entry?.kind==='item') showTooltip(ev, entry.item, { compare: true });
  }
}

export function initDelegation(): void {
  if (initialized) return;
  let refreshPending = false;
  on('gem-xp', () => {
    const target = activeTipEl;
    if (refreshPending || !target?.isConnected || target.dataset.level ||
        (target.dataset.tip !== 'skill' && target.dataset.tip !== 'aura')) return;
    refreshPending = true;
    requestAnimationFrame(() => {
      refreshPending = false;
      if (target === activeTipEl && target.isConnected) triggerTooltip(target, lastTipEvent);
    });
  });
  initAscendancyToast();
  initEquipmentDrag();
  window.addEventListener('blur',()=>{
    skillDetailsHeld=false;
    activeTipEl=null;
    hideTooltip();
  });
  const toggleSkillDetails = (e:KeyboardEvent) => {
    if (e.key!=='Alt' || e.repeat) return;
    skillDetailsHeld=e.type==='keydown';
    const box=document.getElementById('itemTooltip');
    if (activeTipEl?.isConnected && activeTipEl.dataset.tip==='skill' && !box.classList.contains('hidden')) {
      e.preventDefault();
      triggerTooltip(activeTipEl,lastTipEvent);
    }
  };
  window.addEventListener('keydown',toggleSkillDetails);
  window.addEventListener('keyup',toggleSkillDetails);
  // The hover card ignores pointer events so it cannot steal hover from the gem.
  document.addEventListener('wheel',e=>{
    if (!skillDetailsHeld || activeTipEl?.dataset.tip!=='skill' || e.ctrlKey) return;
    const body=document.querySelector<HTMLElement>('#itemTooltip:not(.hidden) .skill-details-body');
    if (!body) return;
    e.preventDefault();
    e.stopPropagation();
    body.scrollTop+=e.deltaY*(e.deltaMode===1 ? 16 : e.deltaMode===2 ? body.clientHeight : 1);
  },{capture:true, passive:false});
  initialized = true;

  document.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (target instanceof HTMLDialogElement && target.id === 'modifierIndex') {
      target.close();
      return;
    }
    if (isGemSelectMenuOpen() && !target?.closest('#gemSelectMenu') && !target?.closest('[data-action="toggle-gem-menu"]')) {
      closeGemSelectMenu();
    }
    if (
      isSupportPickerOpen()
      && !target?.closest('#supportPickerPanel')
      && !target?.closest('[data-action="open-support-picker"]')
    ) {
      closeSupportPicker();
      return;
    }
    if (
      isOutlawSequenceIndexOpen()
      && !target?.closest('#outlawSequenceIndexPanel')
      && !target?.closest('[data-action="outlaw-toggle-index"]')
    ) {
      closeOutlawSequenceIndex();
      return;
    }
    const el = target?.closest('[data-action]') as HTMLElement | null;
    if (!el) return;
    if (el.dataset.stop === '1') e.stopPropagation();

    const action = el.dataset.action;
    const arg = el.dataset.arg || '';
    const id = el.dataset.id || '';
    const idx = Number(el.dataset.idx);

    switch (action) {
      case 'arcana': arcanaAction(arg); break;
      case 'open-strongbox': {
        const box = (runtime.strongboxes || []).find(b => b.id === id);
        if (box) openStrongbox(box);
        break;
      }
      case 'craft-strongbox':
        craftStrongbox(id, el.dataset.orb || '');
        break;
      case 'hideout-select': selectDevice(arg); break;
      case 'hideout-reset': resetLayout(); break;
      case 'hideout-save': if (applyLayout()) closeModal(); break;
      case 'stash-move': moveItem(arg, idx); break;
      case 'stash-all': storeAll(); break;
      case 'loot-filter': editLootFilter(el); break;
      case 'open-modal': openModal(arg); break;
      case 'enter-mirage': enterMirage(); break;
      case 'close-modal': closeModal(); break;
      case 'toggle-buffs': {
        const opening = el.getAttribute('aria-expanded') !== 'true';
        toggleHudDrawer(null);
        el.setAttribute('aria-expanded', String(opening));
        break;
      }
      case 'toggle-hud-drawer': toggleHudDrawer(arg); break;
      case 'character-slot': handleSlotAction(arg, idx); break;
      case 'select-class': selectClass(id); break;
      case 'craft-map': craftMap(arg); break;
      case 'end-delirium': endDelirium(); break;
      case 'enter-simulacrum': if (enterSimulacrum()) closeModal(); break;
      case 'launch-map': launchSelectedMap(); break;
      case 'map-enter': enterMapPortal(); break;
      case 'map-select': selectMap(arg); break;
      case 'map-filter': setMapFilter(arg); break;
      case 'map-lock': toggleMapLock(arg); break;
      case 'map-upcycle': upcycle(Number(arg)); break;
      case 'map-auto-upcycle': toggleAutoUpcycle('autoUpcycle'); break;
      case 'map-auto-special': toggleAutoUpcycle('autoUpcycleSpecial'); break;
      case 'tutorial-next': dismissTip(id); break;
      case 'tutorial-off': switchTutorials(false); break;
      case 'tutorial-toggle': switchTutorials(!tutorialsOn()); break;
      case 'campaign-pick': pickStar(el.dataset.id); break;
      case 'campaign-chart': pickChart(Number(el.dataset.idx)); break;
      case 'campaign-enter': enterPicked(el.dataset.id, Number(el.dataset.chart)); break;
      case 'travel-deeper': travelDeeper(); break;
      case 'travel-back': travelBack(); break;
      case 'echo-node': selectEchoNode(arg); break;
      case 'echo-craft': craftEcho(arg); break;
      case 'echo-enter': launchEcho(); break;
      case 'echo-eye': launchPinnacle(); break;
      case 'echo-socket': socketEcho(arg); break;
      case 'echo-filter': setEchoFilter(arg); break;
      case 'echo-lock': toggleEchoLock(arg); break;
      case 'open-rift': revealRift(); break;
      case 'leave-rift': leaveRift(); break;
      case 'enter-secret-realm': enterRift(); break;
      case 'highlight-unique': toggleUniqueHighlight(id, el); break;
      case 'set-skills-tab': setSkillsTab(arg); break;
      case 'discard-gem': confirmDiscardGem(idx); break;
      case 'select-card': selectCard(arg); break;
      case 'turn-in': turnIn(arg); break;
      case 'turn-in-all': turnIn(arg, true); break;
      case 'backpack-tab': setBackpackTab(arg); break;
      case 'change-active': openGemPicker('active', idx); break;
      case 'gem-tab': gemTab(arg); break;
      case 'choose-gem': chooseGem(id, idx); break;
      case 'remove-gem': removeGem(id, idx); break;
      case 'select-inspect-skill':
        selectInspectSkill(Number(arg));
        break;
      case 'open-support-picker':
        openGemPicker('support', Number(el.dataset.slot ?? -1), el.dataset.sid || id);
        break;
      case 'close-support-picker':
        closeSupportPicker();
        break;
      case 'cycle-support-picker-sort':
        cycleSupportPickerSort();
        break;
      case 'clear-gem-shop-search':
        setGemShopSearch('');
        document.getElementById('gemShopSearch')?.focus();
        break;
      case 'toggle-gem-menu':
        toggleGemSelectMenu(el.dataset.kind || '', el, {
          slot: Number(el.dataset.slot),
          sid: el.dataset.targetSid || el.dataset.sid || '',
          idx,
        });
        break;
      case 'pick-gem-option':
        if (el.dataset.disabled === '1') break;
        pickGemOption(el.dataset.kind || '', el.dataset.val ?? '', {
          slot: Number(el.dataset.slot),
          sid: el.dataset.targetSid || el.dataset.sid || '',
          idx,
        });
        break;
      case 'change-socket': changeSupportSocket(id, el.dataset.aura === 'true', el.dataset.add === 'true'); break;
      case 'edit-binding': editBinding(el); break;
      case 'graphics-preset': choosePreset(el.dataset.arg); break;
      case 'cursor-import':
      case 'cursor-export':
      case 'cursor-load':
      case 'cursor-save':
      case 'cursor-preset':
      case 'cursor-shape':
      case 'cursor-color': cursorAction(action, el); break;
      case 'inspect-aura': inspectAura(idx); break;
      case 'change-aura': inspectAura(idx, true); break;
      case 'choose-aura-support': openGemPicker('auraSupport', idx, id); break;
      case 'remove-aura':
      case 'remove-aura-support':
      case 'toggle-aura': editAura(action, id, idx); break;
      case 'cast-skill': castSkill(id, runtime.mouse.wx, runtime.mouse.wy); break;
      case 'open-skills-slot':
        openModal('skills');
        selectInspectSkill(idx);
        break;
      case 'zoom-tree': zoomTree(Number(arg)); break;
      case 'ascend': ascend(arg); break;
      case 'pick-ascendancy': openAscendancyPicker(); break;
      case 'focus-ascendancy': focusAscendancy(); break;
      case 'respec-ascendancy': respecAscendancy(); break;
      case 'center-tree': centerTree(); break;
      case 'save-tree': saveTreeChanges(); break;
      case 'discard-tree': discardTreeChanges(); break;
      case 'respec-tree': respecTree(); break;
      case 'close-mastery-picker': closeMasteryPicker(); break;
      case 'socket-jewel': socketJewel(Number(el.dataset.node),Number(el.dataset.idx)); break;
      case 'socket-image': socketInverseImage(Number(el.dataset.node), Number(el.dataset.idx)); break;
      case 'allocate-mastery':
        allocateMasteryEffect(Number(el.dataset.node), el.dataset.eff || '');
        break;
      case 'refund-mastery':
        refundMasteryNode(Number(el.dataset.node));
        break;
      case 'modifier-index': openModifierIndex(); break;
      case 'base-modifier-index': openBaseModifierIndex(arg); break;
      case 'close-craft-bench': closeCraftBench(); break;
      case 'select-craft-item': {
        const loc = el.dataset.loc || '';
        const rawKey = el.dataset.key || '';
        selectCraftItem(loc, loc === 'inv' ? Number(rawKey) : rawKey);
        break;
      }
      case 'reroll-desecrated': rerollDesecratedChoices(); break;
      case 'reveal-desecrated': revealDesecratedMod(idx); break;
      case 'desecrate-item': desecrateItem(el.dataset.ancient === '1'); break;
      case 'select-hinekora-orb': selectHinekoraOrb(id); break;
      case 'apply-hinekora-orb': applyHinekoraSelectedOrb(); break;
      case 'confirm-vaal': confirmVaalCraft(); break;
      case 'cancel-vaal': cancelVaalConfirm(); break;
      case 'confirm-volatile': confirmVolatileCraft(); break;
      case 'cancel-volatile': cancelVolatileConfirm(); break;
      case 'bench-jump': document.querySelector('.bench-recipes')?.scrollIntoView({block:'nearest'}); break;
      case 'bench-option': chooseBenchOption(arg,id); break;
      case 'bench-purchase': purchaseBenchOption(id); break;
      case 'craft-item': craftItem(arg); break;
      case 'request-vaal': requestVaalConfirm(); break;
      case 'request-volatile': requestVolatileConfirm(); break;
      case 'equip-item': equipItem(idx, el.dataset.slot); break;
      case 'close-ring-picker': closeRingEquipPicker(); break;
      case 'confirm-popup-yes': confirmPopupAccept(); break;
      case 'confirm-popup-no': closeConfirmPopup(); break;
      case 'unequip-item': unequipItem(el.dataset.slot || ''); break;
      case 'toggle-item-lock': toggleItemLock(idx); break;
      case 'set-codex-tab': setCodexTab(arg); break;
      case 'set-codex-family': setCodexFamilyFilter(arg); break;
      case 'set-codex-tier': setCodexTierFilter(arg); break;
      case 'set-codex-slot': setCodexSlotFilter(arg); break;
      case 'set-vendor-tab': setVendorTab(arg); break;
      case 'roll-shop-stock': rollShopStock(arg === '1'); break;
      case 'buy-vault': buyVault(arg); break;
      case 'buy-shop-item': buyShopItem(idx); break;
      case 'sell-item': sellItem(idx); break;
      case 'bulk-sell': bulkSell(arg); break;
      case 'zoom-atlas': zoomAtlasTree(Number(arg)); break;
      case 'center-atlas': centerAtlasTree(); break;
      case 'toggle-atlas-quests':
        toggleAtlasQuests(arg === 'false' ? false : null);
        break;
      case 'respec-atlas': respecAtlasTree(); break;
      case 'select-atlas-loadout': selectAtlasLoadout(idx); break;
      case 'save-atlas': saveAtlasChanges(); break;
      case 'discard-atlas': discardAtlasChanges(); break;
      case 'set-atlas-quest-filter': setAtlasQuestFilter(arg); break;
      case 'set-atlas-filter': setAtlasFilter(arg); break;
      case 'reroll-ritual': rerollRitualOffers(); break;
      case 'defer-ritual': deferRitualOffer(idx); break;
      case 'buy-ritual': buyRitualOffer(idx); break;
      case 'reroll-expedition': rerollExpeditionShop(); break;
      case 'buy-expedition': buyExpeditionOffer(idx); break;
      case 'enter-boss-realm':
        if (enterBossRealm(id as BossRealmId)) closeModal();
        break;
      case 'set-gacha-tab': setGachaTab(arg); break;
      case 'toggle-loadout-link': toggleLoadoutLink(); break;
      case 'select-pactspirit-loadout': selectPactspiritLoadout(idx); break;
      case 'select-banner-pet': selectBannerPet(id); break;
      case 'pull-gacha': {
        const count = Number(el.dataset.count);
        const cur = el.dataset.currency;
        pullGacha(count, cur ? { currency: cur } : {});
        break;
      }
      case 'unequip-pet': unequipPet(el.dataset.kind || '', idx); break;
      case 'equip-pet': equipPet(id); break;
      case 'set-stats-tab': setStatsTab(arg); break;
      case 'select-stats-skill': selectStatsSkill(id); break;
      case 'outlaw-tab': setOutlawTab(arg); break;
      case 'outlaw-pick-item': selectOutlawItem(id); break;
      case 'outlaw-pick-mod': selectOutlawMod(id); break;
      case 'outlaw-toggle-boost': toggleOutlawTokenBoost(); break;
      case 'outlaw-apply-seq': executeOutlawApplySequence(); break;
      case 'outlaw-reroll-seq': executeOutlawRerollSequence(); break;
      case 'outlaw-toggle-index': toggleOutlawSequenceIndex(); break;
      case 'outlaw-close-index': closeOutlawSequenceIndex(); break;
      case 'outlaw-vault-tier': selectOutlawVaultTier(idx); break;
      case 'outlaw-vault-enter': executeEnterCentralVault(); break;
      case 'outlaw-choose-bounty': handleChooseOutlawBounty(id); break;
    }
  });

  document.addEventListener('contextmenu', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    // Keep the browser menu only where it is useful: copy/paste in text fields.
    if (!target?.closest('textarea, input:not([type="range"], [type="checkbox"], [type="radio"], [type="color"])')) e.preventDefault();
    const el = target?.closest('[data-context]') as HTMLElement | null;
    if (!el) return;
    if (el.dataset.context === 'unequip-item') {
      unequipItem(el.dataset.slot || '');
    }
  });

  document.addEventListener('mouseover', (e) => {
    if (activeTipEl && !activeTipEl.isConnected) {
      activeTipEl = null;
      hideTooltip();
    }
    const target = e.target instanceof Element ? e.target : null;
    const tipEl = target?.closest('[data-tip]') as HTMLElement | null;
    if (tipEl === activeTipEl) return;
    skillDetailsHeld=e.altKey;
    activeTipEl = tipEl;
    if (activeTipEl) triggerTooltip(activeTipEl, e);
    else hideTooltip();
  });

  document.addEventListener('mousemove', (e) => {
    if (activeTipEl && !activeTipEl.isConnected) {
      activeTipEl = null;
      hideTooltip();
      return;
    }
    if (activeTipEl) { lastTipEvent = e; positionTooltip(e); }
  });
  document.addEventListener('mousemove', trackCosmicEye);

  document.addEventListener('mouseout', (e) => {
    if (!activeTipEl) return;
    if (!activeTipEl.isConnected) {
      activeTipEl = null;
      hideTooltip();
      return;
    }
    const rel = e.relatedTarget instanceof Node ? e.relatedTarget : null;
    if (rel && activeTipEl.contains(rel)) return;
    const nextTip = rel instanceof Element ? (rel.closest('[data-tip]') as HTMLElement | null) : null;
    if (nextTip && nextTip !== activeTipEl) {
      skillDetailsHeld=e.altKey;
      activeTipEl = nextTip;
      triggerTooltip(activeTipEl, e);
      return;
    }
    activeTipEl = null;
    hideTooltip();
  });

  document.addEventListener('change', e => {
    const el = e.target;
    if (el instanceof HTMLSelectElement && el.dataset.change === 'map-tier') setMapTier(Number(el.value));
    if (el instanceof HTMLInputElement && el.dataset.change === 'compatible-weapon') setCompatibleWeaponOnly(el.checked);
    if ((el instanceof HTMLSelectElement || el instanceof HTMLInputElement) && el.dataset.graphic) changeGraphic(el, true);
    if (el instanceof HTMLInputElement && el.dataset.cursor) changeCursor(el, true);
    if (el instanceof HTMLSelectElement && el.closest('#gearConditions, #gearTarget')) changeGearCondition(el);
    if (el instanceof HTMLSelectElement && el.id === 'petSort') renderPetRoster();
    if (el instanceof HTMLInputElement && el.id === 'pactspiritLoadoutName') renamePactspiritLoadout(el.value);
  });

  document.addEventListener('input', (e) => {
    const el = e.target instanceof HTMLInputElement ? e.target : null;
    if (!el) return;
    if (el.dataset.graphic && el.type === 'range') changeGraphic(el, false);
    if (el.dataset.cursor && el.type !== 'checkbox') changeCursor(el, false);
    if (el.id === 'petSearch') renderPetRoster();
    if (el.dataset.input === 'map-search') searchMaps(el.value);
    if (el.id === 'atlasLoadoutName') renameAtlasLoadout(el.value);
    if (el.dataset.input === 'support-picker-search') {
      setSupportPickerSearch(el.value);
    }
    if (el.dataset.input === 'gem-shop-search') {
      setGemShopSearch(el.value);
    }
  });

  document.addEventListener(
    'error',
    (e) => {
      const img = e.target as HTMLImageElement | null;
      if (!img || img.tagName !== 'IMG' || img.dataset.fallbackApplied) return;
      if (img.dataset.imgFallback === 'next') {
        img.dataset.fallbackApplied = '1';
        img.style.display = 'none';
        const next = img.nextElementSibling as HTMLElement | null;
        if (next) next.style.display = 'flex';
      } else if (img.dataset.petFallback) {
        img.dataset.fallbackApplied = '1';
        img.src = getPetFallbackDataUrl(img.dataset.petFallback);
      }
    },
    true
  );
}
