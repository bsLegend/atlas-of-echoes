import type { Enemy } from '../types';

const families = {
  vanguard:'husk', stalker:'ravager', juggernaut:'brute', golem:'golem', bats:'ghoul',
  archer:'marksman', revenant:'spitter', cultist:'cultist', weaver:'weaver'
} as const;

const bosses = {
  dunes:'colossus', city_square:'colossus', mesa:'colossus', cemetery:'colossus',
  canyon:'colossus', ashen_wood:'colossus', promenade:'colossus',
  crimson_temple:'harbinger', burial_chambers:'harbinger', defiled_cathedral:'harbinger',
  strand:'harbinger', atoll:'harbinger', shore:'harbinger', underground_sea:'harbinger',
  jungle_valley:'brood', toxic_sewer:'brood', beach:'brood', tropical_island:'brood',
  park:'brood', glacier:'brood', overrealm:'harbinger', echo_fog:'harbinger', echo_pinnacle:'harbinger',
  glasswake_ovrin:'colossus', glasswake_facet:'brood', glasswake_last:'harbinger',
  gate_wanderer:'wanderer', gate_lantern:'lanternkeeper', gate_serpents:'twinserpent', gate_crown:'brokenking', gate_devourer:'stardevourer', gate_atlas:'atlaskeeper'
} as const;

const melee = ['champion','dreadlord','behemoth'] as const;
const ranged = ['soulweaver','soulweaver','dreadlord'] as const;
type Family = typeof families[keyof typeof families] | typeof bosses[keyof typeof bosses]
  | 'imperator' | 'archon' | typeof melee[number] | typeof ranged[number];

// Stable across culling and both renderers, without consuming combat RNG.
export function variation(id: number | string) {
  let n = 2166136261;
  for (const c of String(id)) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  return (n ^ (n >>> 16)) >>> 0;
}

function family(e: Enemy): Family {
  switch(e.tarot?.face){
    case 'Emperor': return 'imperator';
    case 'Devil': return 'ravager';
    case 'Stars': return 'weaver';
    case 'Sun': return 'champion';
    case 'Judgement': return 'cultist';
    case 'Hermit': return 'ghoul';
    case 'Hanged Man': return e.tarotWarden?'behemoth':'brute';
  }
  if (e.isRealmBoss === 'legion') return 'imperator';
  if (e.isRealmBoss === 'breach') return 'archon';
  if (e.rogueExile && e.type==='stalker') return 'husk';
  if (e.isBoss) return bosses[e.biomeId] ?? 'colossus';
  if (e.deliriumBoss) return e.deliriumBoss === 'kosis' ? 'harbinger' : 'colossus';
  if (e.isLegionGeneral || e.ritualWaveId != null && e.isLeagueBoss) return 'champion';
  if (e.isAbyssBoss || e.isAfterlightBoss) return 'soulweaver';
  if (e.mirrorEcho) return bosses[e.biomeId] ?? 'colossus';
  if (e.isLeagueBoss) {
    if (e.isAbyss || e.overrealmRole === 'hunter') return 'behemoth';
    if (e.isBreach || e.overrealmRole === 'keeper') return 'harbinger';
    if (e.outlawRole === 'boss') return 'champion';
    return 'dreadlord';
  }
  if (e.isGoldenWraith) return 'weaver';
  if (e.rarity === 'rare' && !e.rogueExile) {
    const pool = (e.archetype ? e.archetype === 'melee' : !e.ranged) ? melee : ranged;
    return pool[variation(e.id) % pool.length];
  }
  return families[e.type] ?? 'husk';
}

const bossGlow = {
  dunes:0xffb03f, city_square:0xffdc83, mesa:0xff491b, cemetery:0xa7e3ed,
  canyon:0xff711b, ashen_wood:0xff3521, promenade:0xffedd4,
  crimson_temple:0xe256ff, burial_chambers:0x95ffca, defiled_cathedral:0xad72ff,
  strand:0x58efe9, atoll:0x99dbff, shore:0x6cb3ff, underground_sea:0x52d3ff,
  jungle_valley:0xe7d652, toxic_sewer:0xbaff39, beach:0xffb981,
  tropical_island:0xff8653, park:0x65ef72, glacier:0x92edff, overrealm:0xb699ff, echo_fog:0xe9e4ff, echo_pinnacle:0xc4b5fd,
  glasswake_ovrin:0xffb3a0, glasswake_facet:0x8dffe0, glasswake_last:0xf2fffb,
  gate_wanderer:0x8fd0ff, gate_lantern:0x7dffb0, gate_serpents:0xffd76a, gate_crown:0xff4a36, gate_devourer:0xc06bff, gate_atlas:0xffe39a
};

function accent(e: Enemy) {
  if(e.tarot) return ({Emperor:0xffad39,Devil:0xff1934,Sun:0xff690d,Judgement:0x82cfff})[e.tarot.face] ?? 0xca82ff;
  if (e.isRealmBoss) return undefined;
  if (e.isBoss) return bossGlow[e.biomeId];
  if (e.rogueExile) return parseInt(e.rogueExile.color.slice(1),16);
  if (e.isGoldenWraith) return 0xffdb55;
  if (e.isDelirium) return 0xd1afff;
  if (e.isLegion) return e.legionFaction === 'karui' ? 0xff6047 : 0x66cbff;
  if (e.isBreach) return 0xe171ff;
  if (e.isAbyss || e.abyssInfluenced) return 0x8cfe53;
  if (e.ritualWaveId != null || e.ritualGuardId != null) return 0xff364f;
  if (e.isExpedition) return e.isRunic ? 0x4becff : 0xa2d3ff;
  if (e.overrealmRole) return 0xbf9bff;
  if (e.isAfterlight) return e.isAfterlightBoss ? 0xff72c3 : 0x54f6ca;
  if (e.isOutlaw) return 0xf49042;
  if (e.rarity === 'magic') return 0x4ba5ff;
}

export function monsterLook(e: Enemy) {
  const kind = family(e), light = accent(e);
  const motif = e.isRealmBoss ? 0 : e.isBoss ? variation(e.biomeId)%4 : e.isLegion ? 1 : e.isBreach || e.isAbyss ? 2 :
    e.isDelirium ? 3 : e.rogueExile ? 4 : e.isExpedition || e.overrealmRole ? 5 :
    e.ritualWaveId != null || e.ritualGuardId != null ? 6 : 0;
  const floating = ['cultist','weaver','soulweaver','archon','harbinger','ghoul','wanderer','lanternkeeper','twinserpent','atlaskeeper'].includes(kind);
  return { kind, light, motif, floating, key:[kind,light,motif].join('/') };
}
export type MonsterLook = ReturnType<typeof monsterLook>;

export function monsterScale(e: Enemy) {
  return (e.isBoss || e.deliriumBoss==='kosis' ? 2.15 : e.isLeagueBoss ? 1.55 :
    e.rarity==='rare' || e.rogueExile ? 1.28 : 1) * (e.mods?.some(m=>m.id==='gargantuan') ? 1.28 : 1) * (e.bodyScale || 1);
}
