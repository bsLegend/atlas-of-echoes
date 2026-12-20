import type { ActivationMediumId, ActivationMediumInstance, ActivationMediumTier } from '../types';
import { mediumItem, refillGems, spaceError } from './gems';
import { SKILLS } from '../data/skills';
import { ACTIVATION_MEDIUMS, acceptsMedium, mediumUnits } from '../data/supports';
import { nextItemUid, state } from './store';

export function rollRandomMedium(random = Math.random): ActivationMediumInstance {
  const roll = random();
  const tier: ActivationMediumTier = roll < 0.65 ? 3 : roll < 0.92 ? 2 : 1;
  const types = Object.keys(ACTIVATION_MEDIUMS) as ActivationMediumId[];
  const mediumId = types[Math.floor(random() * types.length)];
  const gem: ActivationMediumInstance = { uid: nextItemUid('medium'), mediumId, tier };
  for (const [key, [min, max]] of Object.entries(ACTIVATION_MEDIUMS[mediumId].tiers[tier])) {
    gem[key] = (min + Math.floor(random() * (max - min + 1))) / mediumUnits(key);
  }
  return gem;
}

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
