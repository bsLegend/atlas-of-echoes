import { SUPPORT_GEMS, isSupportCompatible } from '../data/supports';
import { SKILLS, AURAS } from '../data/skills';
import { AURA_LIMIT, AURA_SOCKET_LIMIT, AURA_SUPPORTS } from '../data/auraSupports';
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
}

export function auraCost(save: SaveState, id: string, efficiency: number, granted = false) {
  const links = granted && !save.auraSlots.includes(id) ? [] : save.auraSupports[id] || [];
  const bonus = (key: keyof typeof AURA_SUPPORTS) =>
    links.includes(key) ? AURA_SUPPORTS[key].bonus : 0;
  const total = granted ? 0 : Math.max(5, Math.round(AURAS[id].res * (1 - bonus('restrain') / 100) / (1 + Math.max(-90, efficiency) / 100)));
  const life = Math.round(total * bonus('conversion') / 100);
  return { mana: total - life, life, multiplier: 1 + bonus('amplification') / 100 };
}

export function resolveAuras(save: SaveState, efficiency: number, granted: string | null, grantedLevel: number, baseLifeReservation: number, bloodMagic=false, supreme=false, gear:Record<string,number>={}) {
  const activeAuras = new Set<string>();
  const effectiveAuraLevels: Record<string, number> = {};
  const auraCosts: Record<string, ReturnType<typeof auraCost>> = {};
  let reservedMpPct = 0, reservedLifePct = baseLifeReservation;
  // Equipment grants do not consume aura slots. Keep temporarily unaffordable slots intact for gear swaps.
  if (granted) {
    activeAuras.add(granted);
    effectiveAuraLevels[granted] = Math.max(grantedLevel, save.auraSlots.includes(granted) ? save.unlockedAuras[granted] : 0);
    auraCosts[granted] = auraCost(save, granted, efficiency, true);
  }
  for (const id of save.activeAuras) {
    if (activeAuras.has(id) || !save.auraSlots.includes(id) || !save.unlockedAuras[id]) continue;
    const manaEfficiency=efficiency+(AURAS[id].stats.herald?gear.heraldEfficiency||0:0);
    const cost = auraCost(save,id,bloodMagic?efficiency+(gear.lifeEfficiency||0):manaEfficiency);
    if (!bloodMagic && cost.life && gear.lifeEfficiency) cost.life=auraCost(save,id,efficiency+gear.lifeEfficiency).life;
    if (supreme) {
      cost.mana=Math.round(cost.mana*1.4);
      cost.multiplier*=1+cost.mana/200;
    }
    if (bloodMagic) { cost.life+=cost.mana; cost.mana=0; }
    if (reservedMpPct + cost.mana > 90 || (cost.life && reservedLifePct + cost.life > 90)) continue;
    activeAuras.add(id);
    effectiveAuraLevels[id] = save.unlockedAuras[id];
    auraCosts[id] = cost;
    reservedMpPct += cost.mana;
    reservedLifePct += cost.life;
  }
  for (const id of save.hotbar || []) {
    if (SKILLS[id]?.type!=='hex') continue;
    const links = (save.skillSupports[id] || []).slice(0,save.skillSockets[id] || 1);
    const key = links.find(k=>SUPPORT_GEMS[k]?.curseReservation && isSupportCompatible(SKILLS[id],k,links));
    if (!key) continue;
    const mana = Math.max(5,Math.round(SUPPORT_GEMS[key].curseReservation/(1+Math.max(-90,efficiency+(gear.curseEfficiency||0)+(bloodMagic?gear.lifeEfficiency||0:0))/100)));
    if ((bloodMagic?reservedLifePct:reservedMpPct)+mana>90) continue;
    if (bloodMagic) reservedLifePct+=mana;
    else reservedMpPct+=mana;
    activeAuras.add(id);
    effectiveAuraLevels[id] = save.unlockedSkills[id] || 1;
    auraCosts[id] = {mana:bloodMagic?0:mana,life:bloodMagic?mana:0,multiplier:1};
  }
  return { activeAuras, effectiveAuraLevels, auraCosts, reservedMpPct, reservedLifePct };
}
