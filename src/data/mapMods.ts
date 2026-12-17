export const MAP_MOD_POOL = [
  { id:'pack1',   text:'+30% Monster Pack Size',                    pack:30, iiq:15, iir:10 },
  { id:'pack2',   text:'+45% Monster Pack Size, +20% Monster Dmg',  pack:45, dmg:20, iiq:22, iir:15 },
  { id:'life',    text:'+45% Monster Life',                         hp:45,   iiq:18, iir:20 },
  { id:'dmg',     text:'+35% Monster Damage',                       dmg:35,  iiq:20, iir:15 },
  { id:'turbo',   text:'Turbo: Monsters have +25% Move & Atk Speed',turbo:25,iiq:20, iir:18 },
  { id:'multi',   text:'Multiproj: Monsters fire +2 Projectiles',   multiproj:2, iiq:24, iir:20 },
  { id:'elem',    text:'Added Elemental: +35% Extra Elem Dmg',      extraElem:'fire', iiq:20, iir:18 },
  { id:'rares',   text:'Extra Rares: +5 Additional Rare Packs',     extraRares:5, pack:15, iiq:22, iir:30 },
  { id:'twinned', text:'Twinned: Area contains Two Unique Bosses!', twinned:true, iiq:30, iir:45 },
  { id:'burn',    text:'Burning Ground: Fiery hazard zones',        ground:'burn', iiq:16, iir:14 },
  { id:'chill',   text:'Chilled Ground: Freezing hazard zones',     ground:'chill', iiq:16, iir:14 },
  { id:'weak',    text:'Elemental Weakness: -15% All Resistances',  elemWeak:15, iiq:20, iir:20 },
  { id:'crit',    text:'Monster Crit: +30% Crit Chance & Multi',    mobCrit:30, iiq:22, iir:20 }
];

export const MAP_VAAL_IMPLICITS = [
  { id:'vimp_iir',   text:'Vaal Implicit: +45% Item Rarity (IIR)', iir:45 },
  { id:'vimp_iiq',   text:'Vaal Implicit: +28% Item Quantity (IIQ)', iiq:28 },
  { id:'vimp_pack',  text:'Vaal Implicit: +24% Monster Pack Size', pack:24 },
  { id:'vimp_cuniq', text:'Vaal Implicit: Rare Monsters have 12% chance to drop a Corrupted Unique', rareCorruptUniqChance:0.12, iir:15 }
];

export function computeMapTotals(mods, vaalImplicit = null) {
  const s = { pack:0, hp:0, dmg:0, turbo:0, multiproj:0, extraElem:null, extraRares:0, twinned:false, ground:null, elemWeak:0, mobCrit:0, iiq:0, iir:0, rareCorruptUniqChance:0 };
  mods.forEach(m => {
    s.pack += m.pack||0; s.hp += m.hp||0; s.dmg += m.dmg||0; s.turbo += m.turbo||0;
    s.multiproj += m.multiproj||0; if (m.extraElem) s.extraElem = m.extraElem;
    s.extraRares += m.extraRares||0; if (m.twinned) s.twinned = true;
    if (m.ground) s.ground = m.ground; s.elemWeak += m.elemWeak||0; s.mobCrit += m.mobCrit||0;
    s.iiq += m.iiq||0; s.iir += m.iir||0;
  });
  if (vaalImplicit) {
    s.pack += vaalImplicit.pack || 0;
    s.iiq += vaalImplicit.iiq || 0;
    s.iir += vaalImplicit.iir || 0;
    s.rareCorruptUniqChance += vaalImplicit.rareCorruptUniqChance || 0;
  }
  return s;
}
