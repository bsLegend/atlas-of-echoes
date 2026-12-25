import { atlasOpen } from '../campaign/progress';
import { GLASSWAKE, SECRET_REALM_CHANCE, SECRET_REALM_COLOR, SECRET_REALM_LOOT } from '../../data/secretRealm';
import { audio } from '../../render/audio';
import { saveGame } from '../../state/save';
import { runtime, state } from '../../state/store';
import { showLootBanner, updateHUD } from '../../ui/hud';
import { generateEndgameMap } from '../mapGen';

/** Called once per completed map. An unopened realm waits instead of being rerolled. */
export function rollSecretRealm(tier: number) {
  if (state.secretRealm || Math.random() >= SECRET_REALM_CHANCE) return false;
  state.secretRealm = { tier, seen: false };
  showLootBanner('\uE10D Glass cracks in the distance. Something waits in your Map Device.', 'text-teal-200');
  audio.playMirrorReflect();
  return true;
}

/** Consumes the waiting realm and generates it at the tier of the map that revealed it. */
export function enterSecretRealm() {
  const offer = state?.secretRealm;
  if (!atlasOpen(state) || !offer || runtime.mode !== 'hideout') return false;
  state.secretRealm = null;
  generateEndgameMap(GLASSWAKE, offer.tier, [], { rarity: 'rare', secretRealm: true });
  updateHUD();
  saveGame();
  showLootBanner(`\uE10D THE GLASSWAKE · Item Quantity and Rarity ×${SECRET_REALM_LOOT}`, 'text-teal-200');
  return true;
}

export function onSecretRealmBossKilled(boss: { x: number; y: number; name: string }) {
  const left = runtime.enemies.filter(e => e !== boss && e.isBoss && !e.dead).length;
  runtime.effects.push({ type: 'nova', x: boss.x, y: boss.y, r: 190, life: .6, maxLife: .6, color: SECRET_REALM_COLOR });
  audio.playMirrorReflect();
  document.getElementById('zoneSub').textContent = secretRealmStatus(left);
  if (left) return showLootBanner(`${boss.name} shatters. ${left} boss${left > 1 ? 'es' : ''} left.`, 'text-teal-200');
  runtime.mapCompleted = true;
  // The way home opens where the last boss fell.
  runtime.portalPos = { x: boss.x, y: boss.y - 68 };
  showLootBanner('\uE10D THE GLASSWAKE FALLS SILENT', 'text-teal-200');
}

export function secretRealmStatus(bosses: number) {
  return `Monster Lv. ${runtime.monsterLevel} • ${bosses ? `${bosses} boss${bosses > 1 ? 'es' : ''} left` : 'All bosses slain'}`;
}
