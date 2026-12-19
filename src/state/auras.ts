import { AURAS } from '../data/skills';
import { AURA_LIMIT, AURA_SOCKET_LIMIT, AURA_SUPPORT_MAX_LEVEL, AURA_SUPPORTS } from '../data/auraSupports';
import type { SaveState } from '../types';

export function normalizeAuras(save: SaveState) {
  const valid = (id: string) => Object.hasOwn(AURAS, id) && save.unlockedAuras[id] > 0;
  const active = Array.isArray(save.activeAuras) ? save.activeAuras.filter(valid) : [];
  const slots = Array.isArray(save.auraSlots) ? save.auraSlots : [...new Set(active)];
  save.auraSlots = Array.from({ length: AURA_LIMIT }, (_, i) => {
    const id = slots[i];
    return id && valid(id) && slots.indexOf(id) === i ? id : null;
  });
  save.activeAuras = [...new Set(active)].filter(id => save.auraSlots.includes(id));
  const links = save.auraSupports;
  save.auraSupports = {};
  for (const id of Object.keys(AURAS)) {
    const list = links?.[id];
    if (valid(id) && Array.isArray(list)) {
      save.auraSupports[id] = [...new Set(list.filter(key => Object.hasOwn(AURA_SUPPORTS, key)))].slice(0, AURA_SOCKET_LIMIT);
    }
  }
  save.auraSupportLevels = Object.fromEntries(Object.keys(AURA_SUPPORTS).map(key =>
    [key, Math.min(AURA_SUPPORT_MAX_LEVEL, Math.max(1, Math.floor(Number(save.auraSupportLevels?.[key])) || 1))]));
}

export function auraCost(save: SaveState, id: string, efficiency: number, granted = false) {
  const links = granted && !save.auraSlots.includes(id) ? [] : save.auraSupports[id] || [];
  const bonus = (key: keyof typeof AURA_SUPPORTS) =>
    links.includes(key) ? AURA_SUPPORTS[key].bonus(
      save.equippedAuraGems?.[id]?.supports.find(g => g?.gemId === key)?.level ?? save.auraSupportLevels[key]
    ) : 0;
  const total = granted ? 0 : Math.max(5, Math.round(AURAS[id].res * (1 - bonus('restrain') / 100) / (1 + Math.max(0, efficiency) / 100)));
  const life = Math.round(total * bonus('conversion') / 100);
  return { mana: total - life, life, multiplier: 1 + bonus('amplification') / 100 };
}

export function resolveAuras(save: SaveState, efficiency: number, granted: string | null, grantedLevel: number, baseLifeReservation: number) {
  const activeAuras = new Set<string>();
  const effectiveAuraLevels: Record<string, number> = {};
  const auraCosts: Record<string, ReturnType<typeof auraCost>> = {};
  let reservedMpPct = 0, reservedLifePct = baseLifeReservation;
  // Equipment takes priority. Keep temporarily unaffordable slots intact for gear swaps.
  if (granted) {
    activeAuras.add(granted);
    effectiveAuraLevels[granted] = Math.max(grantedLevel, save.auraSlots.includes(granted) ? save.unlockedAuras[granted] : 0);
    auraCosts[granted] = auraCost(save, granted, efficiency, true);
  }
  for (const id of save.activeAuras) {
    if (activeAuras.size >= AURA_LIMIT) break;
    if (activeAuras.has(id) || !save.auraSlots.includes(id) || !save.unlockedAuras[id]) continue;
    const cost = auraCost(save, id, efficiency);
    if (reservedMpPct + cost.mana > 90 || (cost.life && reservedLifePct + cost.life > 90)) continue;
    activeAuras.add(id);
    effectiveAuraLevels[id] = save.unlockedAuras[id];
    auraCosts[id] = cost;
    reservedMpPct += cost.mana;
    reservedLifePct += cost.life;
  }
  return { activeAuras, effectiveAuraLevels, auraCosts, reservedMpPct, reservedLifePct };
}
