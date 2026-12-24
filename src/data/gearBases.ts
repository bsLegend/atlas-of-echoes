import type { OffhandType } from '../types';

export const baseNames: Record<string, string> = {
  weapon:'Blade', offhand:'Aegis', helm:'Crown', chest:'Plate', gloves:'Gauntlets', boots:'Greaves',
  belt:'Sash', ring:'Band', ring1:'Band', ring2:'Signet', amulet:'Talisman'
};

export const offhandBases: Record<OffhandType, { name:string; implicit:{ stat:string; min:number; max:number } }> = {
  shield:{ name:'Shield', implicit:{ stat:'block', min:8, max:14 } },
  focus:{ name:'Focus', implicit:{ stat:'spellDamage', min:8, max:16 } },
  quiver:{ name:'Quiver', implicit:{ stat:'bowDamage', min:8, max:16 } }
};
