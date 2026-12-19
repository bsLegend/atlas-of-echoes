import { mediumItem, refillGems, spaceError } from './gems';
import { SKILLS } from '../data/skills';
import { acceptsMedium } from '../data/supports';
import { state } from './store';

export function linkedMedium(sid: string) {
  const uid = state?.activationMediumUid?.[sid];
  if (!uid) return;
  const gem = state.ownedActivationMediums.find(g => g.uid === uid);
  if (gem && acceptsMedium(SKILLS[sid], gem.mediumId)) return gem;
}

export function socketMedium(sid: string, uid: string | null) {
  if (!state.unlockedSkills[sid] || !SKILLS[sid]) return false;
  const links = state.activationMediumUid;
  const old = state.ownedActivationMediums.find(g => g.uid === links[sid]);
  if (uid === null) {
    if (!old || spaceError()) return false;
    delete links[sid];
  } else {
    const gem = state.ownedActivationMediums.find(g => g.uid === uid);
    if (!gem || !acceptsMedium(SKILLS[sid], gem.mediumId) || Object.values(links).includes(uid)) return false;
    const index = state.gemInventory.findIndex(g => g.kind === 'medium' && g.id === uid);
    if (index >= 0) state.gemInventory.splice(index, 1);
    else if (state.pendingGems.some(g => g.id === uid)) return false;
    links[sid] = uid;
  }
  if (old) state.gemInventory.push(mediumItem(old));
  refillGems(state);
  return true;
}
