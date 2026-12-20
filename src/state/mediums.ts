import type { ActivationMediumId, ActivationMediumInstance, ActivationMediumTier, GemItem } from '../types';
import { changeSupport } from './gems';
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

export function linkedMedium(sid: string, customSupps?: (string | null | undefined)[] | null, preview?: GemItem) {
  if (preview?.kind === 'medium') {
    const gem = state?.ownedActivationMediums?.find(g => g.uid === preview.id);
    return gem && acceptsMedium(SKILLS[sid], gem.mediumId, customSupps || []) ? gem : undefined;
  }
  const links = state?.equippedGems?.[sid];
  const maxSock = links?.active?.sockets || state?.skillSockets?.[sid] || 1;
  const supps = customSupps ?? (state?.skillSupports?.[sid] || []).slice(0, maxSock);
  const uid = links
    ? links.supports.slice(0, maxSock).find(g => g?.kind === 'medium')?.id
    : state?.activationMediumUid?.[sid];
  if (!uid) return undefined;
  const gem = state?.ownedActivationMediums?.find(g => g.uid === uid);
  if (!gem) return undefined;
  if (customSupps && !customSupps.includes(gem.mediumId)) return undefined;
  if (acceptsMedium(SKILLS[sid], gem.mediumId, supps)) return gem;
}

export function socketMedium(sid: string, uid: string | null) {
  const links = state.equippedGems?.[sid];
  if (!links) return false;
  const current = links.supports.findIndex(g => g?.kind === 'medium');
  if (uid === null) return current >= 0 && changeSupport(sid, current, null) === '';
  if (current >= 0 && links.supports[current]?.id === uid) return true;
  return changeSupport(sid, current >= 0 ? current : -1, uid) === '';
}
