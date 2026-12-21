import { energyBudget, SOCKET_COSTS } from '../data/energy';
import { gemXpRequired } from '../data/experience';
import type { ActivationMediumId, ActivationMediumInstance, GemItem, SaveState } from '../types';
import { MAX_GEM_LEVEL, MAX_GEM_INVENTORY_SIZE as CAP } from '../data/constants';
import { AURA_SOCKET_LIMIT, AURA_SUPPORTS } from '../data/auraSupports';
import { AURAS, HERALD_SKILLS, gearSkillLevel, SKILLS } from '../data/skills';
import { SUPPORT_GEMS, acceptsMedium, isSupportCompatible } from '../data/supports';
import { clearBladeVortex, nextItemUid, runtime, state } from './store';

export const gemDefinitions = { active: SKILLS, support: SUPPORT_GEMS, aura: AURAS, auraSupport: AURA_SUPPORTS };
export type ShopKind = keyof typeof gemDefinitions;

export function createGem(kind: ShopKind, gemId: string, level = 1): GemItem {
  return normalizeGem({ id: nextItemUid('gem'), kind, gemId, level });
}

export type GemProgress = Pick<GemItem, 'level' | 'xp'> & Partial<Pick<GemItem, 'kind' | 'gemId'>>;

export function gemLevelCap(gem: GemProgress): number {
  if (gem.kind === 'medium') return gem.level || 1;
  if (gem.kind === 'support') return SUPPORT_GEMS[gem.gemId]?.maxLevel || 1;
  return gem.kind === 'auraSupport' ? 1 : MAX_GEM_LEVEL;
}

export function nextGemXp(gem: GemProgress): number {
  if (gem.level >= gemLevelCap(gem)) return 0;
  return gem.kind === 'support' ? SUPPORT_GEMS[gem.gemId].xpPerLevel : gemXpRequired(gem.level);
}

export function effectiveSkillLevel(id: string, stats, links = state.skillSupports[id] || [],
    base = state.unlockedSkills[id] || 1, preview?: GemItem) {
  if (HERALD_SKILLS[id]) return (preview?.level ?? state.unlockedAuras[id] ?? base) + gearSkillLevel(HERALD_SKILLS[id],stats);
  let level = base + gearSkillLevel(SKILLS[id], stats);
  for (const key of links) {
    const bonus = SUPPORT_GEMS[key]?.skillLevelsPerLevel;
    if (!bonus || !isSupportCompatible(SKILLS[id], key, links)) continue;
    const gem = preview?.gemId === key ? preview : state.equippedGems[id]?.supports.find(g => g?.gemId === key);
    if (gem) level += bonus * gem.level;
  }
  return level;
}

function normalizeGem(gem: GemItem) {
  const cap = gemLevelCap(gem);
  // The Cataclysm grants active gems and Heralds one level above the natural XP cap.
  if (!((gem.kind === 'active' || (gem.kind === 'aura' && HERALD_SKILLS[gem.gemId])) && gem.level === 21)) {
    gem.level = Math.min(cap, Math.max(1, Math.floor(gem.level) || 1));
  }
  if (cap === 1) delete gem.xp;
  else gem.xp = Math.max(0, Math.min(nextGemXp(gem) - 1, Math.floor(gem.xp) || 0));
  return gem;
}

export function grantGemXp(hero: SaveState, amount: number): GemItem[] {
  const leveled: GemItem[] = [];
  function grant(gem: GemItem, levels?: Record<string, number>) {
    if (!gem || gem.kind === 'medium') return;
    const cap = gemLevelCap(gem);
    if (gem.level >= cap) return;
    const start = gem.level;
    gem.xp = (gem.xp || 0) + amount;
    while (gem.level < cap && gem.xp >= nextGemXp(gem)) {
      gem.xp -= nextGemXp(gem);
      gem.level++;
    }
    if (gem.level === start) return;
    if (gem.level === cap) gem.xp = 0;
    if (levels) levels[gem.gemId] = gem.level;
    leveled.push(gem);
  }
  for (const id of hero.hotbar) if (id) {
    const links = hero.equippedGems[id];
    grant(links?.active, hero.unlockedSkills);
    for (const support of links?.supports || []) grant(support);
  }
  for (const id of hero.auraSlots) if (id) grant(hero.equippedAuraGems[id]?.active, hero.unlockedAuras);
  return leveled;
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
    delete hero.activationMediumUid[sid];
    return;
  }
  hero.unlockedSkills[sid] = links.active.level;
  hero.skillSockets[sid] = links.active.sockets || 1;
  hero.skillSupports[sid] = links.supports.map(g => g?.gemId ?? null);
  const med = links.supports.slice(0, hero.skillSockets[sid]).find(g => g?.kind === 'medium');
  if (med) hero.activationMediumUid[sid] = med.id;
  else delete hero.activationMediumUid[sid];
}

export function migrateGems(hero: SaveState) {
  const previous = hero.equippedGems;
  const bag: GemItem[] = [];
  const seen = new Set<string>();
  const valid = (g: GemItem, kind: ShopKind) => g?.kind === kind && typeof g.id === 'string' && g.id &&
    !seen.has(g.id) && (kind === 'active' || kind === 'aura' || kind === 'support' || kind === 'auraSupport' || (Number.isSafeInteger(g.level) && g.level > 0)) &&
    Object.hasOwn(gemDefinitions[kind], g.gemId);
  const sockets = (n: number) => Math.min(5, Math.max(1, Math.floor(n) || 1));
  const ownedMediums = new Map((hero.ownedActivationMediums || []).map(g => [g.uid, g]));
  const placedMediums = new Set<string>();
  hero.equippedGems = {};
  hero.hotbar = hero.hotbar.map(sid => {
    if (!sid || !Object.hasOwn(SKILLS, sid) || hero.equippedGems[sid]) return null;
    const saved = previous?.[sid];
    const active = valid(saved?.active, 'active') && saved.active.gemId === sid
      ? normalizeGem(saved.active) : createGem('active', sid, Math.max(1, Math.floor(hero.unlockedSkills[sid]) || 1));
    seen.add(active.id);
    const used = new Set<string>();
    let hasMedium = false;
    const raw = Array.isArray(saved?.supports) ? saved.supports :
      (hero.skillSupports[sid] || []).map(id => createGem('support', id));
    const supports = raw.slice(0, 5).map(g => {
      if (g?.kind === 'medium') {
        const med = ownedMediums.get(g.id);
        if (!med || placedMediums.has(med.uid) || hasMedium) return null;
        placedMediums.add(med.uid);
        hasMedium = true;
        return mediumItem(med);
      }
      if (!valid(g, 'support') || used.has(g.gemId)) return null;
      used.add(g.gemId);
      seen.add(g.id);
      return normalizeGem(g);
    });
    active.sockets = Math.max(sockets(active.sockets ?? hero.skillSockets[sid]), supports.length);
    hero.equippedGems[sid] = { active, supports };
    return sid;
  });
  // Legacy aura supports shared a level across every link. Preserve each equipped copy.
  const priorAuras = hero.equippedAuraGems;
  hero.equippedAuraGems = {};
  const legacySupports = new Set<string>();
  for (const [id, level] of Object.entries(hero.unlockedAuras)) {
    if (!Object.hasOwn(AURAS, id)) continue;
    const equipped = hero.auraSlots.includes(id);
    if (!equipped && priorAuras) continue;
    const saved = priorAuras?.[id];
    const active = valid(saved?.active, 'aura') && saved.active.gemId === id
      ? normalizeGem(saved.active) : createGem('aura', id, Math.max(1, Math.floor(level) || 1));
    seen.add(active.id);
    const raw = Array.isArray(saved?.supports) && saved.supports.length ? saved.supports :
      (hero.auraSupports[id] || []).map(key => createGem('auraSupport', key));
    const linked = new Set<string>();
    const supports = raw.slice(0, AURA_SOCKET_LIMIT).map(g => {
      if (!valid(g, 'auraSupport') || linked.has(g.gemId)) return null;
      linked.add(g.gemId);
      legacySupports.add(g.gemId);
      seen.add(g.id);
      return normalizeGem(g);
    });
    if (equipped) {
      active.sockets = Math.max(sockets(active.sockets), supports.length);
      hero.equippedAuraGems[id] = {active, supports};
      projectAura(hero, id);
    } else {
      hero.unlockedAuras[id] = active.level;
      bag.push(active, ...supports.filter(Boolean));
      delete hero.auraSupports[id];
    }
  }
  const legacyLevels = (hero as unknown as { auraSupportLevels?: Record<string, number> }).auraSupportLevels;
  if (!priorAuras && legacyLevels && typeof legacyLevels === 'object') {
    for (const [key, level] of Object.entries(legacyLevels)) {
      if (Number(level) > 1 && Object.hasOwn(AURA_SUPPORTS, key) && !legacySupports.has(key)) bag.push(createGem('auraSupport', key));
    }
  }
  delete (hero as unknown as { auraSupportLevels?: unknown }).auraSupportLevels;
  for (const [sid, uid] of Object.entries(hero.activationMediumUid || {})) {
    const links = hero.equippedGems[sid];
    const med = ownedMediums.get(uid);
    if (!links || !med || placedMediums.has(uid) || links.supports.some(g => g?.kind === 'medium')) continue;
    if (!acceptsMedium(SKILLS[sid], med.mediumId, links.supports.map(g => g?.gemId))) continue;
    const cap = links.active.sockets || 1;
    let slot = links.supports.findIndex(g => !g);
    if (slot < 0 && links.supports.length < cap) slot = links.supports.length;
    if (slot >= 0 && slot < cap) {
      while (links.supports.length <= slot) links.supports.push(null);
      links.supports[slot] = mediumItem(med);
      placedMediums.add(uid);
    }
  }
  const loose = new Map((hero.ownedActivationMediums || []).filter(g => !placedMediums.has(g.uid)).map(g => [g.uid, g]));
  for (const list of [hero.gemInventory, hero.pendingGems]) {
    if (!Array.isArray(list)) continue;
    for (const g of list) {
      if (g?.kind === 'medium' && loose.has(g.id)) {
        bag.push(mediumItem(loose.get(g.id)));
        loose.delete(g.id);
        continue;
      }
      if (g?.kind === 'medium' || !Object.hasOwn(gemDefinitions, g?.kind) || !valid(g, g.kind)) continue;
      seen.add(g.id);
      bag.push(normalizeGem(g));
    }
  }
  let linkedCoC = 0;
  if (!previous) {
    for (const [sid, level] of Object.entries(hero.unlockedSkills)) {
      if (!SKILLS[sid]) continue;
      const ids = hero.skillSupports[sid] || [];
      if (ids.includes('coc')) linkedCoC++;
      if (hero.equippedGems[sid]) continue;
      bag.push({ ...createGem('active', sid, level), sockets: sockets(hero.skillSockets[sid]) });
      for (const id of ids) if (id) bag.push(createGem('support', id));
    }
  }
  // Before gem inventories, the counter also included socketed copies.
  const copies = Number(hero.currencies.coc_gem);
  delete hero.currencies.coc_gem;
  // Old saves omitted the default Ice Nova choice on non-starter attacks.
  if (Number.isFinite(copies)) {
    for (const [sid, links] of Object.entries(hero.equippedGems)) {
      if (!hero.cocTriggers[sid] && isSupportCompatible(SKILLS[sid], 'coc') && links.supports.some(g => g?.gemId === 'coc')) {
        hero.cocTriggers[sid] = ['ice_nova'];
      }
    }
  }
  if (Number.isSafeInteger(copies) && copies > linkedCoC) {
    // Bound item allocation on imported saves. Excess keeps its full shop value.
    const count = copies - linkedCoC;
    for (let i = 0; i < Math.min(count, CAP); i++) bag.push(createGem('support', 'coc'));
  }
  for (const g of loose.values()) bag.push(mediumItem(g));
  hero.gemInventory = bag.slice(0, CAP);
  hero.pendingGems = bag.slice(CAP);
  hero.unlockedSkills = {};
  hero.skillSockets = {};
  hero.skillSupports = {};
  hero.activationMediumUid = {};
  for (const sid of Object.keys(hero.equippedGems)) project(hero, sid);
  return hero;
}

export function spaceError(count = 1) {
  return state.gemInventory.length + count > CAP
    ? `Not enough space in your Gems tab (need ${count} free slot${count === 1 ? '' : 's'}).` : '';
}

export function buyGem(kind: ShopKind, id: string) {
  if (!Object.hasOwn(gemDefinitions[kind], id)) return 'Unknown gem.';
  if (gemDefinitions[kind][id].dropOnly) return 'This gem only drops as loot.';
  if (spaceError()) return spaceError();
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
  if (itemId === null) {
    if (!old) return 'Empty slot.';
    const items = [old.active, ...old.supports.filter(Boolean)];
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
    active.sockets = old?.active.sockets || 1;
    if (old) bag.push(old.active);
    state.hotbar[slot] = next;
    state.equippedGems[next] = { active, supports: old?.supports || [] };
    project(state, next);
  }
  if (sid === 'blade_vortex') clearBladeVortex();
  if (sid && state.hotbar[slot] !== sid) {
    delete state.equippedGems[sid];
    project(state, sid);
  }
  refillGems(state);
  return '';
}

function projectAura(hero: SaveState, id: string) {
  const links = hero.equippedAuraGems[id];
  hero.unlockedAuras[id] = links.active.level;
  hero.auraSupports[id] = links.supports.map(g => g?.gemId ?? null);
}

export function changeAura(slot: number, itemId: string | null) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= state.auraSlots.length) return 'Invalid aura slot.';
  const id = state.auraSlots[slot];
  const old = state.equippedAuraGems[id];
  const bag = state.gemInventory;
  if (itemId === null) {
    if (!old) return 'Empty slot.';
    const items = [old.active, ...old.supports.filter(Boolean)];
    if (spaceError(items.length)) return spaceError(items.length);
    bag.push(...items);
    state.auraSlots[slot] = null;
  } else {
    const index = bag.findIndex(g => g.kind === 'aura' && g.id === itemId);
    if (index < 0) return 'Aura unavailable.';
    const active = bag[index];
    const next = active.gemId;
    if (next !== id && state.auraSlots.includes(next)) return 'That aura is already equipped.';
    bag.splice(index, 1);
    active.sockets = old?.active.sockets || 1;
    if (old) bag.push(old.active);
    state.auraSlots[slot] = next;
    state.equippedAuraGems[next] = { active, supports: old?.supports || [] };
    projectAura(state, next);
  }
  if (id && state.auraSlots[slot] !== id) {
    state.activeAuras = state.activeAuras.filter(key => key !== id);
    if (id==='herald_agony') runtime.crawler = undefined;
    if (id==='herald_thunder') runtime.storm = undefined;
    delete state.equippedAuraGems[id];
    delete state.unlockedAuras[id];
    delete state.auraSupports[id];
  }
  refillGems(state);
  return '';
}

export function changeSupport(sid: string, slot: number, itemId: string | null, kind: 'support' | 'auraSupport' = 'support') {
  const aura = kind === 'auraSupport';
  const links = (aura ? state.equippedAuraGems : state.equippedGems)[sid];
  if (!links) return 'Choose an active skill first.';
  const { supports } = links;
  if (slot === -1) {
    slot = supports.findIndex(g => !g);
    if (slot < 0) slot = supports.length;
  }
  if (!Number.isInteger(slot) || slot < 0 || slot >= (links.active.sockets || 1)) return 'No free support socket. Choose a link to replace.';
  const old = supports[slot];
  const bag = state.gemInventory;
  if (itemId === null) {
    if (!old) return 'Empty socket.';
    if (spaceError()) return spaceError();
    supports[slot] = null;
  } else {
    const index = bag.findIndex(g => g.id === itemId && (g.kind === kind || (!aura && g.kind === 'medium')));
    const gem = bag[index];
    if (!gem) return 'Incompatible with current skill.';
    const otherLinks = supports.map((g, i) => i === slot ? null : g?.gemId);
    if (gem.kind === 'medium') {
      if (!state.ownedActivationMediums.some(m => m.uid === gem.id)) return 'Gem unavailable.';
      if (supports.some((g, i) => i !== slot && g?.kind === 'medium')) return 'Only one Activation Medium can be linked per skill.';
      if (!acceptsMedium(SKILLS[sid], gem.gemId as ActivationMediumId, otherLinks)) return 'Incompatible with current skill.';
    } else {
      if (!aura && !isSupportCompatible(SKILLS[sid], gem.gemId, otherLinks)) return 'Incompatible with current skill.';
      if (supports.some((g, i) => i !== slot && g?.gemId === gem.gemId)) return 'Already linked to this skill.';
    }
    while (supports.length <= slot) supports.push(null);
    supports[slot] = bag.splice(index, 1)[0];
  }
  if (old) bag.push(old);
  if (aura) projectAura(state, sid);
  else project(state, sid);
  refillGems(state);
  return '';
}

function releaseSocket(hero: SaveState, id: string, aura: boolean) {
  const links = (aura ? hero.equippedAuraGems : hero.equippedGems)[id];
  const index = --links.active.sockets;
  const gem = links.supports[index];
  if (gem) (hero.gemInventory.length < CAP ? hero.gemInventory : hero.pendingGems).push(gem);
  links.supports.splice(index);
  if (aura) projectAura(hero, id);
  else project(hero, id);
}

export function changeSocket(id: string, aura: boolean, add: boolean) {
  const links = (aura ? state.equippedAuraGems : state.equippedGems)[id];
  if (!links) return 'Choose a skill or aura first.';
  const count = links.active.sockets || 1;
  if (add) {
    if (count >= SOCKET_COSTS.length) return 'All sockets are open.';
    if (energyBudget(state).free < SOCKET_COSTS[count]) return 'Not enough free Energy.';
    links.active.sockets = count + 1;
    if (!aura) project(state, id);
  } else {
    if (count <= 1) return 'The first socket is free.';
    releaseSocket(state, id, aura);
  }
  return '';
}

// Process the highest price across both loadouts before touching cheaper links.
export function reconcileEnergy(hero: SaveState) {
  let { free } = energyBudget(hero);
  let removed = 0;
  for (let i = SOCKET_COSTS.length - 1; i > 0 && free < 0; i--) {
    for (const aura of [true, false]) {
      const group = aura ? hero.equippedAuraGems : hero.equippedGems;
      for (const [id, links] of Object.entries(group)) {
        if (links.active.sockets !== i + 1) continue;
        releaseSocket(hero, id, aura);
        removed++;
        free += SOCKET_COSTS[i];
        if (free >= 0) return removed;
      }
    }
  }
  return removed;
}
