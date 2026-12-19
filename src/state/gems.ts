import type { ActivationMediumInstance, GemItem, SaveState } from '../types';
import { MAX_GEM_INVENTORY_SIZE as CAP } from '../data/constants';
import { SKILLS } from '../data/skills';
import { SUPPORT_GEMS, isSupportCompatible } from '../data/supports';
import { nextItemUid, state } from './store';

type ShopKind = 'active' | 'support';

function createGem(kind: ShopKind, gemId: string, level = 1): GemItem {
  return { id: nextItemUid('gem'), kind, gemId, level };
}

// The medium UID refers to the original Expedition roll, including all tier stats.
export function mediumItem(g: ActivationMediumInstance): GemItem {
  return { kind: 'medium', id: g.uid, gemId: g.mediumId, level: g.tier };
}

export function refillGems(hero: SaveState) {
  hero.gemInventory.push(...hero.pendingGems.splice(0, Math.max(0, CAP - hero.gemInventory.length)));
}

// Combat indexes are derived from equipped items. Keep holes and dormant links.
function project(hero: SaveState, sid: string) {
  const links = hero.equippedGems[sid];
  if (!links) {
    delete hero.unlockedSkills[sid];
    delete hero.skillSockets[sid];
    delete hero.skillSupports[sid];
    return;
  }
  hero.unlockedSkills[sid] = links.active.level;
  hero.skillSockets[sid] = links.active.sockets || 1;
  hero.skillSupports[sid] = links.supports.map(g => g?.gemId ?? null);
}

export function migrateGems(hero: SaveState) {
  const previous = hero.equippedGems;
  const bag: GemItem[] = [];
  const seen = new Set<string>();
  const valid = (g: GemItem, kind: ShopKind) => g?.kind === kind && typeof g.id === 'string' && g.id &&
    !seen.has(g.id) && Number.isSafeInteger(g.level) && g.level > 0 &&
    Object.hasOwn(kind === 'active' ? SKILLS : SUPPORT_GEMS, g.gemId);
  const sockets = (n: number) => Math.min(5, Math.max(1, Math.floor(n) || 1));
  hero.equippedGems = {};
  hero.hotbar = hero.hotbar.map(sid => {
    if (!sid || !Object.hasOwn(SKILLS, sid) || hero.equippedGems[sid]) return null;
    const saved = previous?.[sid];
    const active = valid(saved?.active, 'active') && saved.active.gemId === sid
      ? saved.active : createGem('active', sid, Math.max(1, Math.floor(hero.unlockedSkills[sid]) || 1));
    seen.add(active.id);
    const used = new Set<string>();
    const raw = Array.isArray(saved?.supports) ? saved.supports :
      (hero.skillSupports[sid] || []).map(id => createGem('support', id));
    const supports = raw.slice(0, 5).map(g => {
      if (!valid(g, 'support') || used.has(g.gemId)) return null;
      used.add(g.gemId);
      seen.add(g.id);
      return g;
    });
    active.sockets = Math.max(sockets(active.sockets ?? hero.skillSockets[sid]), supports.length);
    hero.equippedGems[sid] = { active, supports };
    return sid;
  });
  for (const sid of Object.keys(hero.activationMediumUid)) {
    if (!hero.equippedGems[sid]) delete hero.activationMediumUid[sid];
  }
  const linked = new Set(Object.values(hero.activationMediumUid));
  const loose = new Map(hero.ownedActivationMediums.filter(g => !linked.has(g.uid)).map(g => [g.uid, g]));
  for (const list of [hero.gemInventory, hero.pendingGems]) {
    if (!Array.isArray(list)) continue;
    for (const g of list) {
      if (g?.kind === 'medium' && loose.has(g.id)) {
        bag.push(mediumItem(loose.get(g.id)));
        loose.delete(g.id);
        continue;
      }
      if (!valid(g, 'active') && !valid(g, 'support')) continue;
      seen.add(g.id);
      bag.push(g);
    }
  }
  if (!previous) {
    let linkedCoC = 0;
    for (const [sid, level] of Object.entries(hero.unlockedSkills)) {
      if (!SKILLS[sid]) continue;
      const ids = hero.skillSupports[sid] || [];
      if (ids.includes('coc')) linkedCoC++;
      if (hero.equippedGems[sid]) continue;
      bag.push({ ...createGem('active', sid, level), sockets: sockets(hero.skillSockets[sid]) });
      for (const id of ids) if (id) bag.push(createGem('support', id));
    }
    hero.currencies.coc_gem = Math.max(0, (hero.currencies.coc_gem || 0) - linkedCoC);
  }
  for (const g of loose.values()) bag.push(mediumItem(g));
  hero.gemInventory = bag.slice(0, CAP);
  hero.pendingGems = bag.slice(CAP);
  hero.unlockedSkills = {};
  hero.skillSockets = {};
  hero.skillSupports = {};
  for (const sid of Object.keys(hero.equippedGems)) project(hero, sid);
  return hero;
}

export function spaceError(count = 1) {
  return state.gemInventory.length + count > CAP
    ? `Not enough space in your Gems tab (need ${count} free slot${count === 1 ? '' : 's'}).` : '';
}

export function buyGem(kind: ShopKind, id: string, redeem = false) {
  if (!Object.hasOwn(kind === 'active' ? SKILLS : SUPPORT_GEMS, id)) return 'Unknown gem.';
  if (redeem && (kind !== 'support' || id !== 'coc')) return 'Invalid reward.';
  const currency = redeem ? 'coc_gem' : 'uncut_gem';
  if (!(state.currencies[currency] >= 1)) return redeem ? 'No reward available.' : 'You need 1 Uncut Gem.';
  if (spaceError()) return spaceError();
  state.currencies[currency]--;
  state.gemInventory.push(createGem(kind, id));
  return '';
}

export function discardGem(index: number) {
  const item = state.gemInventory[index];
  if (!item) return;
  if (item.kind === 'medium') {
    state.ownedActivationMediums = state.ownedActivationMediums.filter(g => g.uid !== item.id);
  }
  state.gemInventory.splice(index, 1);
  refillGems(state);
}

export function collectMedium(g: ActivationMediumInstance) {
  if (spaceError()) return spaceError();
  state.ownedActivationMediums.push(g);
  state.gemInventory.push(mediumItem(g));
  return '';
}

export function changeActive(slot: number, itemId: string | null) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= 6) return 'Invalid slot.';
  const sid = state.hotbar[slot];
  const old = state.equippedGems[sid];
  const bag = state.gemInventory;
  const uid = state.activationMediumUid[sid];
  if (itemId === null) {
    if (!old) return 'Empty slot.';
    const items = [old.active, ...old.supports.filter(Boolean)];
    if (uid) items.push(mediumItem(state.ownedActivationMediums.find(g => g.uid === uid)));
    if (spaceError(items.length)) return spaceError(items.length);
    bag.push(...items);
    state.hotbar[slot] = null;
  } else {
    const index = bag.findIndex(g => g.kind === 'active' && g.id === itemId);
    if (index < 0) return 'Gem unavailable.';
    const active = bag[index];
    const next = active.gemId;
    if (next !== sid && state.equippedGems[next]) return 'That skill is already equipped in another slot.';
    bag.splice(index, 1);
    active.sockets ??= 1;
    // Transfer the socket chain without duplicating paid upgrades.
    if (old) {
      const capacity = old.active.sockets || 1;
      old.active.sockets = Math.min(capacity, active.sockets);
      active.sockets = Math.max(capacity, active.sockets);
      bag.push(old.active);
    }
    state.hotbar[slot] = next;
    state.equippedGems[next] = { active, supports: old?.supports || [] };
    if (uid) state.activationMediumUid[next] = uid;
    project(state, next);
  }
  if (sid && state.hotbar[slot] !== sid) {
    delete state.activationMediumUid[sid];
    delete state.equippedGems[sid];
    project(state, sid);
  }
  refillGems(state);
  return '';
}

export function changeSupport(sid: string, slot: number, itemId: string | null) {
  const links = state.equippedGems[sid];
  if (!links) return 'Choose an active skill first.';
  const { supports } = links;
  if (slot === -1) {
    slot = supports.findIndex(g => !g);
    if (slot < 0) slot = supports.length;
  }
  if (!Number.isInteger(slot) || slot < 0 || slot >= state.skillSockets[sid]) return 'No free support socket. Choose a link to replace.';
  const old = supports[slot];
  const bag = state.gemInventory;
  if (itemId === null) {
    if (!old) return 'Empty socket.';
    if (spaceError()) return spaceError();
    supports[slot] = null;
  } else {
    const index = bag.findIndex(g => g.id === itemId && g.kind === 'support');
    const gem = bag[index];
    if (!gem || !isSupportCompatible(SKILLS[sid], gem.gemId)) return 'Incompatible with current skill.';
    if (supports.some((g, i) => i !== slot && g?.gemId === gem.gemId)) return 'Already linked to this skill.';
    while (supports.length <= slot) supports.push(null);
    supports[slot] = bag.splice(index, 1)[0];
  }
  if (old) bag.push(old);
  project(state, sid);
  refillGems(state);
  return '';
}
