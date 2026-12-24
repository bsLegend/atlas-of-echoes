export const PACTSPIRITS = {
  // Featured Legendary League Pactspirits (3)
  nyx_breach: {
    id:'nyx_breach', name:'Nyx, Rift Temptress', title:'Breach Pactspirit', category:'league', league:'breach', rarity:'legendary',
    desc:'+35% Breach Density, +40% Splinters & +30% Breach T0/T1 Weight. C2:+2s Dur • C4:+2 Hands • C6:+1 Extra Breach (if map has Breach)',
    pal:{ hair:'#a855f7', hairHi:'#f0abfc', eyes:'#f43f5e', skin:'#fde7df', outfit:'#3b0764', accent:'#e879f9', motif:'horns' },
    mods:{ breachDensity:0.35, breachSplinter:0.40, breachTierBoost:0.30 },
    milestones:{ c2:'+2s Breach Duration', c4:'+2 Clasped Hands', c6:'+1 Extra Breach (if map has Breach)' }
  },
  vespera_abyss: {
    id:'vespera_abyss', name:'Vespera, Chasm Empress', title:'Abyss Pactspirit', category:'league', league:'abyss', rarity:'legendary',
    desc:'+35% Abyss Pack Size, +45% Abyss Eyes & Energy Cores, +1 Trove Roll. C2:+30% Abyss XP • C4:+1 Pit • C6:Gem Troves',
    pal:{ hair:'#10b981', hairHi:'#a7f3d0', eyes:'#fde047', skin:'#f7e5dc', outfit:'#052e16', accent:'#4ade80', motif:'wings' },
    mods:{ abyssDensity:0.35, abyssEyeBonus:0.45, abyssTroveRolls:1 },
    milestones:{ c2:'+30% Abyss XP', c4:'+1 Extra Abyss Pit', c6:'Guaranteed Gem/Energy Core Troves' }
  },
  carmilla_ritual: {
    id:'carmilla_ritual', name:'Carmilla, Blood Oracle', title:'Ritual Pactspirit', category:'league', league:'ritual', rarity:'legendary',
    desc:'+40% Ritual Tribute, -12% Favor Cost, +35% Ritual Unique Odds. C2:+25% Pack • C4:+1 Free Reroll • C6:+2 Slots & T0/T1',
    pal:{ hair:'#dc2626', hairHi:'#fda4af', eyes:'#fbbf24', skin:'#fdece8', outfit:'#450a0a', accent:'#fb7185', motif:'crown' },
    mods:{ ritualTribute:0.40, ritualDiscount:0.12, ritualUniqueBoost:0.35 },
    milestones:{ c2:'+25% Ritual Pack Size', c4:'+1 Free Favor Reroll', c6:'+2 Favor Slots & T0/T1 Boost' }
  },
  valkyria_legion: {
    id:'valkyria_legion', name:'Valkyria, Timeless Warmaiden', title:'Legion Pactspirit', category:'league', league:'legion', rarity:'legendary',
    desc:'+35% Legion Army Size, +45% Timeless Splinters & +30% Legion T0/T1 Odds. C2:+2s Stasis • C4:+1 Hoard • C6:+1 Extra Monolith (if map has Legion)',
    pal:{ hair:'#e2e8f0', hairHi:'#fef08a', eyes:'#a855f7', skin:'#fde8de', outfit:'#3b0764', accent:'#f59e0b', motif:'crown' },
    mods:{ legionDensity:0.35, legionSplinter:0.45, legionTierBoost:0.30 },
    milestones:{ c2:'+2s Stasis Duration', c4:'+1 War Hoard', c6:'+1 Extra Monolith (if map has Legion)' }
  },
  freya_expedition: {
    id:'freya_expedition', name:'Freya, Runic Demolitionist', title:'Expedition Pactspirit', category:'league', league:'expedition', rarity:'legendary',
    desc:'+45% Kalguuran Artifacts, +25% Blast Radius & +30% Expedition T0/T1 Odds. C2:+1 Runic & +20% Pack • C4:+1 Chest & +25% Coinage • C6:+1 Extra Dig Site (if map has Expedition)',
    pal:{ hair:'#bae6fd', hairHi:'#e0f2fe', eyes:'#fbbf24', skin:'#fde8de', outfit:'#0f172a', accent:'#38bdf8', motif:'crown' },
    mods:{ expeditionArtifacts:0.45, expeditionRadius:0.25, expeditionTierBoost:0.30 },
    milestones:{ c2:'+1 Runic Marker & +20% Pack', c4:'+1 Chest & +25% Coinage', c6:'+1 Extra Dig Site (if map has Expedition)' }
  },
  seraphina_afterlight: {
    id:'seraphina_afterlight', name:'Seraphina, Vigil Abbess', title:'Afterlight Pactspirit', category:'league', league:'afterlight', rarity:'legendary',
    desc:'+35% Wraith Density, +40% Noble Coffin Odds & +30% Afterlight T0/T1 Odds. C2:+25% Golden Wraiths & +15% IIQ • C4:+1 Roll & +4s Timer • C6:+1 Extra Procession (if map has Afterlight)',
    pal:{ hair:'#e2e8f0', hairHi:'#ccfbf1', eyes:'#2dd4bf', skin:'#fdebe4', outfit:'#f8fafc', accent:'#5eead4', motif:'halo' },
    mods:{ afterlightDensity:0.35, afterlightNobleChance:0.40, afterlightTierBoost:0.30 },
    milestones:{ c2:'+25% Golden Wraiths & +15% Vigil IIQ', c4:'+1 Reliquary Roll & +4s Vigil Timer', c6:'+1 Extra Procession (if map has Afterlight)' }
  },
  // Standard Legendary Drop Pactspirits (4 — also the 50/50 loss pool!)
  aurelia_unique: {
    id:'aurelia_unique', name:'Aurelia, Gilded Seraph', title:'Relic Hunter', category:'standard', rarity:'legendary',
    desc:'+45% Unique Drop Chance & +40% T0/T1 Weight. C2:+20% IIR • C4:+35% Boss Unique • C6:2× T0 Weight',
    pal:{ hair:'#f59e0b', hairHi:'#fef08a', eyes:'#38bdf8', skin:'#fde8de', outfit:'#78350f', accent:'#fde047', motif:'halo' },
    mods:{ uniqueChance:0.45, uniqueTierBoost:0.40 },
    milestones:{ c2:'+20% Item Rarity', c4:'+35% Boss Unique Chance', c6:'2× T0 Chase Weight' }
  },
  celeste_currency: {
    id:'celeste_currency', name:'Celeste, Vault Siren', title:'Currency Sovereign', category:'standard', rarity:'legendary',
    desc:'+35% Currency Drops & +40% Exalted/Divine Weight. C2:+25% Chaos/Alch • C4:+15% IIQ • C6:+60% Divine Weight',
    pal:{ hair:'#0284c7', hairHi:'#bae6fd', eyes:'#f472b6', skin:'#fce8e2', outfit:'#0c4a6e', accent:'#38bdf8', motif:'ribbons' },
    mods:{ currencyMult:0.35, highCurBoost:0.40 },
    milestones:{ c2:'+25% Chaos/Alch Drops', c4:'+15% Global IIQ', c6:'+60% Divine Weight' }
  },
  kuroha_gem: {
    id:'kuroha_gem', name:'Kuroha, Prism Kitsune', title:'Gem Maiden', category:'standard', rarity:'legendary',
    desc:'+60% Energy Core Weight, +12% Global IIQ & +12% Bonus Rolls. C2:+20% XP Gain • C4:+30% Item Rarity • C6:+1 Boss Loot Roll',
    pal:{ hair:'#f43f5e', hairHi:'#fbcfe8', eyes:'#22d3ee', skin:'#fdf0ed', outfit:'#500724', accent:'#f472b6', motif:'fox' },
    mods:{ coreDropBoost:0.60, iiq:12, rollBonus:0.12 },
    milestones:{ c2:'+20% XP Gain', c4:'+30% Item Rarity', c6:'+1 Extra Boss Loot Roll' }
  },
  lyra_fortune: {
    id:'lyra_fortune', name:'Lyra, Astral Muse', title:'Fortune Weaver', category:'standard', rarity:'legendary',
    desc:'+25% Global IIQ, +35% IIR & +15% Rare/Boss Rolls. C2:+15% Unique Chance • C4:+15% XP • C6:+1 Boss Roll',
    pal:{ hair:'#6366f1', hairHi:'#c7d2fe', eyes:'#fde047', skin:'#fce8e4', outfit:'#1e1b4b', accent:'#a5b4fc', motif:'halo' },
    mods:{ iiq:25, iir:35, rollBonus:0.15 },
    milestones:{ c2:'+15% Unique Chance', c4:'+15% XP Gain', c6:'+1 Extra Boss Loot Roll' }
  },
  // Epic Drop Pactspirits (5)
  mira_breach: {
    id:'mira_breach', name:'Mira, Dusk Sprite', title:'Breach Acolyte', category:'league', league:'breach', rarity:'epic',
    desc:'+20% Breach Splinters & +2s Breach Duration.',
    pal:{ hair:'#9333ea', hairHi:'#d8b4fe', eyes:'#38bdf8', skin:'#fde8e4', outfit:'#2e1065', accent:'#c084fc', motif:'horns' },
    mods:{ breachSplinter:0.20, breachDur:2 },
    milestones:{ c2:'+10% Breach Density', c4:'+1s Duration', c6:'+1 Clasped Hand' }
  },
  jade_abyss: {
    id:'jade_abyss', name:'Jade, Spore Maiden', title:'Abyss Acolyte', category:'league', league:'abyss', rarity:'epic',
    desc:'+20% Abyssal XP & +20% Abyssal Eye Drops.',
    pal:{ hair:'#22c55e', hairHi:'#bbf7d0', eyes:'#fb923c', skin:'#f7e8e0', outfit:'#14532d', accent:'#86efac', motif:'wings' },
    mods:{ abyssXp:0.20, abyssEyeBonus:0.20 },
    milestones:{ c2:'+10% Abyss Pack Size', c4:'+15% Trove Rarity', c6:'+1 Trove Roll' }
  },
  ruby_ritual: {
    id:'ruby_ritual', name:'Ruby, Crimson Dancer', title:'Ritual Acolyte', category:'league', league:'ritual', rarity:'epic',
    desc:'+20% Ritual Tribute & +15% Ritual Pack Size.',
    pal:{ hair:'#e11d48', hairHi:'#fecdd3', eyes:'#fde047', skin:'#fde8e4', outfit:'#4c0519', accent:'#fb7185', motif:'crown' },
    mods:{ ritualTribute:0.20, ritualPack:0.15 },
    milestones:{ c2:'-5% Favor Cost', c4:'+10% Tribute', c6:'+1 Favor Slot' }
  },
  sera_legion: {
    id:'sera_legion', name:'Sera, Maraketh Lancer', title:'Legion Acolyte', category:'league', league:'legion', rarity:'epic',
    desc:'+25% Timeless Splinters & +2s Legion Stasis Duration.',
    pal:{ hair:'#d97706', hairHi:'#fde68a', eyes:'#fef08a', skin:'#fce8de', outfit:'#451a03', accent:'#f59e0b', motif:'ribbons' },
    mods:{ legionSplinter:0.25, legionDur:2 },
    milestones:{ c2:'+10% Legion Density', c4:'+1 Reward Sergeant', c6:'+1 War Hoard' }
  },
  astrid_expedition: {
    id:'astrid_expedition', name:'Astrid, Kalguuran Scout', title:'Expedition Acolyte', category:'league', league:'expedition', rarity:'epic',
    desc:'+25% Kalguuran Artifacts & +15% Blast Radius.',
    pal:{ hair:'#d97706', hairHi:'#fde68a', eyes:'#38bdf8', skin:'#fde8de', outfit:'#1e293b', accent:'#22d3ee', motif:'ribbons' },
    mods:{ expeditionArtifacts:0.25, expeditionRadius:0.15 },
    milestones:{ c2:'+15% Expedition Pack', c4:'+1 Remnant Pillar', c6:'+1 Chest & +20% Pack' }
  },
  claire_afterlight: {
    id:'claire_afterlight', name:'Claire, Lantern Novice', title:'Afterlight Acolyte', category:'league', league:'afterlight', rarity:'epic',
    desc:'+20% Afterlight Wraith Density & +15% Afterlight IIQ.',
    pal:{ hair:'#fef3c7', hairHi:'#ffffff', eyes:'#5eead4', skin:'#fdece8', outfit:'#f1f5f9', accent:'#2dd4bf', motif:'ribbons' },
    mods:{ afterlightDensity:0.20, afterlightIiq:0.15 },
    milestones:{ c2:'+20% Noble Coffin Chance', c4:'+3s Vigil Timer', c6:'+1 Reliquary Roll & +15% IIQ' }
  },
  lucia_arcana: {
    id:'lucia_arcana', name:'Lucia, Fool of Fate', title:'Arcana Pactspirit', category:'league', league:'arcana', rarity:'legendary', imgExt:'png',
    desc:'Start Tarot Path with an extra dice card. Each original Court chest has a 24% chance to split into two of the same rarity when opened.',
    pal:{ hair:'#ede9fe', hairHi:'#ffffff', eyes:'#c084fc', skin:'#ede9fe', outfit:'#371460', accent:'#eab65d', motif:'crown' },
    mods:{}, milestones:{ c2:'24% double chest chance', c4:'24% double chest chance', c6:'4–5 map trials, two starting dice cards and 38% chance to triple arena chests' }
  },
  morwen_delirium: {
    id:'morwen_delirium', name:'Morwen, Mirror Wraith', title:'Delirium Pactspirit', category:'league', league:'delirium', rarity:'legendary',
    desc:'+35% Splinters, +30% Reward Progress & +25% Delirium Orb Chance.',
    pal:{ hair:'#e2e8f0', hairHi:'#ffffff', eyes:'#c084fc', skin:'#ede9fe', outfit:'#1e1b4b', accent:'#c084fc', motif:'crown' },
    mods:{"deliriumSplinterMult":0.35,"deliriumProgress":0.3,"deliriumOrbChance":0.25},
    milestones:{ c2:'35% chance for an extra Mirror tile', c4:'+50% Boss Chance & +25% Splinters', c6:'40% slower fog & +1 Mirror tile' }
  },
  veyra_delirium: {
    id:'veyra_delirium', name:'Veyra, Fog Echo', title:'Delirium Acolyte', category:'league', league:'delirium', rarity:'epic',
    desc:'+20% Splinters & 15% slower fog.',
    pal:{ hair:'#94a3b8', hairHi:'#ffffff', eyes:'#c084fc', skin:'#ede9fe', outfit:'#1e1b4b', accent:'#c084fc', motif:'ribbons' },
    mods:{"deliriumSplinterMult":0.2,"deliriumPersist":0.15},
    milestones:{ c2:'+15% Reward Progress', c4:'+20% Delirium Orb Chance', c6:'+25% Splinters & +4s Fog Delay' }
  },
  kira_outlaw: {
    id:'kira_outlaw', name:'Kira, Cipher Outlaw', title:'TOWER Hacker', category:'league', league:'outlaw', rarity:'legendary',
    desc:'+30% TOWER Coin/Token Drops & +20% Experimental Sequence Mod Weight.',
    pal:{ hair:'#c2410c', hairHi:'#fb923c', eyes:'#38bdf8', skin:'#fde8e0', outfit:'#18181b', accent:'#fbbf24', motif:'crown' },
    mods:{ outlawCoinBonus:0.30, outlawTokenBonus:0.30, outlawExpModBoost:0.20 },
    milestones:{ c2:'+20% Seq High-Roll & +25% IIQ', c4:'+1 Bounty Chest & +25% Keycards', c6:'+1 Extra Carjack Convoy' }
  },
  tessa_outlaw: {
    id:'tessa_outlaw', name:'Tessa, Contraband Runner', title:'Outlaw Acolyte', category:'league', league:'outlaw', rarity:'epic', imgExt:'png',
    desc:'+25% Outlaw Cargo IIQ & +20% Vault Keycard Drop Odds.',
    pal:{ hair:'#991b1b', hairHi:'#f87171', eyes:'#facc15', skin:'#fde8de', outfit:'#27272a', accent:'#f59e0b', motif:'ribbons' },
    mods:{ outlawIiq:0.25, outlawKeycardBoost:0.20 },
    milestones:{ c2:'+15% TOWER Coin Drops', c4:'+1 Rare Enforcer', c6:'+1 Bounty Chest & +30% Exp. Mods' }
  },
  ione_overrealm: {
    id:'ione_overrealm', name:'Ione, Keeper of Keys', title:'Overrealm Pactspirit', category:'league', league:'overrealm', rarity:'legendary',
    desc:'+16% Overrealm IIQ & +8% chance to upgrade Bottled Shadows one tier. Duplication rolls independently for each drop.',
    pal:{ hair:'#818cf8', hairHi:'#e0e7ff', eyes:'#67e8f9', skin:'#fde8e0', outfit:'#1e1b4b', accent:'#a5b4fc', motif:'crown' },
    mods:{ overrealmIiq:16, overrealmEmpower:8 },
    milestones:{ c2:'+4% chance to advance', c4:'+1 reward roll per contained floor', c6:'First Bottled Shadow is Orange or better' }
  },
  nera_overrealm: {
    id:'nera_overrealm', name:'Nera, Clockmaker', title:'Overrealm Acolyte', category:'league', league:'overrealm', rarity:'epic',
    desc:'+16% Overrealm IIR & +4% chance to advance after Containment.',
    pal:{ hair:'#581c56', hairHi:'#c084fc', eyes:'#fbbf24', skin:'#fde8de', outfit:'#3b164c', accent:'#67e8f9', motif:'ribbons' },
    mods:{ overrealmIir:16, overrealmAdvance:4 },
    milestones:{ c2:'+2s per floor', c4:'+10% chance to upgrade Bottled Shadows one tier', c6:'+10% Overrealm IIQ & +1 Doorkeeper roll' }
  },
  pip_gold: {
    id:'pip_gold', name:'Pip, Gilded Neko', title:'Treasure Sprite', category:'standard', rarity:'epic',
    desc:'+35% Gold & +15% Global IIQ.',
    pal:{ hair:'#fbbf24', hairHi:'#fef9c3', eyes:'#10b981', skin:'#fdebe4', outfit:'#713f12', accent:'#facc15', motif:'fox' },
    mods:{ goldBoost:0.35, iiq:15 },
    milestones:{ c2:'+10% IIR', c4:'+10% Currency Drops', c6:'+15% Global IIQ' }
  },
  lumi_prism: {
    id:'lumi_prism', name:'Lumi, Crystal Fairy', title:'Gem Sprite', category:'standard', rarity:'epic',
    desc:'+25% Energy Core Drop Rate.',
    pal:{ hair:'#38bdf8', hairHi:'#e0f2fe', eyes:'#c084fc', skin:'#fdecf0', outfit:'#082f49', accent:'#7dd3fc', motif:'ribbons' },
    mods:{ gemDropBoost:0.25 },
    milestones:{ c2:'+10% Currency Drops', c4:'+15% Energy Core Drop Rate', c6:'+15% Energy Cores' }
  }
};

export const EPIC_PITY_LIMIT = 10;
export const FEATURED_EPIC_CHANCE = 0.5;
export const EPIC_PACTSPIRITS = Object.values(PACTSPIRITS).filter(p => p.rarity === 'epic');

export function getFeaturedEpic(featuredId: string) {
  const league = PACTSPIRITS[featuredId]?.league;
  return EPIC_PACTSPIRITS.find(p => 'league' in p && p.league === league);
}

export const PET_TRIGGER_CHANCES = [0.10, 0.15, 0.20, 0.25, 0.30, 0.35, 0.45];

export const PET_MOD_LABELS = {
  breachDensity: ['+', '% Breach Density'],
  breachSplinter: ['+', '% Splinters'],
  breachTierBoost: ['+', '% Breach T0/T1 Weight'],
  breachDur: ['+', 's Duration'],
  abyssDensity: ['+', '% Abyss Density'],
  abyssEyeBonus: ['+', '% Abyss Eyes'],
  abyssTroveRolls: ['+', ' Trove Rolls'],
  abyssXp: ['+', '% Abyss XP'],
  ritualTribute: ['+', '% Tribute'],
  ritualDiscount: ['-', '% Favor Cost'],
  ritualUniqueBoost: ['+', '% Ritual Uniques'],
  ritualPack: ['+', '% Ritual Pack'],
  legionDensity: ['+', '% Legion Army Size'],
  legionSplinter: ['+', '% Timeless Splinters'],
  legionTierBoost: ['+', '% Legion T0/T1 Weight'],
  legionDur: ['+', 's Stasis'],
  expeditionArtifacts: ['+', '% Kalguuran Artifacts'],
  expeditionRadius: ['+', '% Blast Radius'],
  expeditionTierBoost: ['+', '% Expedition T0/T1 Weight'],
  expeditionExplosives: ['+', ' Explosive Charges'],
  expeditionRunicMarkers: ['+', ' Runic Skull Markers'],
  expeditionRemnants: ['+', ' Remnant Pillars'],
  expeditionChests: ['+', ' Excavated Chests'],
  expeditionPack: ['+', '% Expedition Pack Size'],
  expeditionCoinage: ['+', '% Exotic Coinage'],
  extraExpeditions: ['+', ' Extra Expedition Site'],
  afterlightDensity: ['+', '% Wraith Density'],
  afterlightNobleChance: ['+', '% Noble Coffin Odds'],
  afterlightTierBoost: ['+', '% Afterlight T0/T1 Weight'],
  afterlightGoldenChance: ['+', '% Golden Wraith Odds'],
  afterlightIiq: ['+', '% Afterlight IIQ'],
  afterlightRolls: ['+', ' Reliquary Rolls'],
  afterlightDur: ['+', 's Vigil Timer'],
  extraAfterlights: ['+', ' Extra Afterlight Procession'],
  deliriumSplinterMult: ['+', '% Simulacrum Splinters'],
  deliriumProgress: ['+', '% Delirium Progress'],
  deliriumOrbChance: ['+', '% Delirium Orb Chance'],
  deliriumPersist: ['+', '% Slower Fog'],
  outlawCoinBonus: ['+', '% TOWER Coins'],
  outlawTokenBonus: ['+', '% TOWER Tokens'],
  outlawExpModBoost: ['+', '% Experimental Mod Weight'],
  outlawIiq: ['+', '% Outlaw IIQ'],
  outlawKeycardBoost: ['+', '% Vault Keycard Odds'],
  outlawSeqHighRoll: ['+', '% Sequence High-Roll'],
  outlawExtraChests: ['+', ' Bonus Bounty Chests'],
  outlawExtraEnforcers: ['+', ' Rare Enforcers'],
  extraOutlawConvoys: ['+', ' Extra Carjack Convoy'],
  overrealmIiq: ['+', '% Overrealm IIQ'],
  overrealmIir: ['+', '% Overrealm IIR'],
  overrealmEmpower: ['+', '% Shadow upgrade chance'],
  overrealmAdvance: ['+', '% chance to advance'],
  uniqueChance: ['+', '% Unique Chance'],
  uniqueTierBoost: ['+', '% T0/T1 Weight'],
  currencyMult: ['+', '% Currency Drops'],
  highCurBoost: ['+', '% Exalt/Divine Weight'],
  coreDropBoost: ['+', '% Energy Core Weight'],
  gemDropBoost: ['+', '% Energy Cores'],
  iiq: ['+', '% IIQ'],
  iir: ['+', '% IIR'],
  rollBonus: ['+', '% Bonus Rolls'],
  goldBoost: ['+', '% Gold Drops']
};
