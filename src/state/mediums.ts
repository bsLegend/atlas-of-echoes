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
  if (uid === null) delete links[sid];
  else {
    const gem = state.ownedActivationMediums.find(g => g.uid === uid);
    if (!gem || !acceptsMedium(SKILLS[sid], gem.mediumId) || Object.values(links).includes(uid)) return false;
    links[sid] = uid;
  }
  return true;
}
