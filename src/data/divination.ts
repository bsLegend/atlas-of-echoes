type Reward =
  | { kind: 'unique', id?: string, corrupted?: boolean, implicits?: number, level?: number }
  | { kind: 'currency', id?: string, amount: number }
  | { kind: 'card', id: string }
  | { kind: 'skill', level: number }
  | { kind: 'medium' };

export interface Card {
  id: string;
  name: string;
  size: number;
  weight: number;
  reward: Reward;
  art: string;
  source?: 'expedition';
}

export const EXPEDITION_MEDIUM_CARD_ID = 'mechanism';

// Art is an engraved SVG path in a 48 × 64 frame. IDs persist in character saves.
export const cards: Card[] = [
  { id:'doctor', name:'The Doctor', size:8, weight:12, reward:{kind:'unique', id:'headhunter'},
    art:'M6 22H42L34 18L36 6H14L16 18Z M14 13H34 M12 24Q10 41 22 44L20 50L8 59M30 23L44 43L25 36L24 45L39 59M17 29a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z' },
  { id:'fiend', name:'The Fiend', size:11, weight:8, reward:{kind:'unique', id:'headhunter', corrupted:true},
    art:'M18 20Q2 19 6 4Q11 14 24 11Q37 14 42 4Q46 19 30 20L40 25L34 44L24 58L14 44L8 25Z M13 28L22 32L18 35ZM35 28L26 32L30 35ZM18 42H30L27 49L24 44L21 49Z' },
  { id:'demon', name:'The Demon', size:10, weight:4, reward:{kind:'unique', id:'headhunter', corrupted:true, implicits:2},
    art:'M24 7L31 24Q44 19 44 10L41 40L30 34L24 57L18 34L7 40L4 10Q4 19 17 24Z M13 43L8 55L20 51M35 43L40 55L28 51M21 27L24 23L27 27L24 34Z' },
  { id:'apothecary', name:'The Apothecary', size:5, weight:7, reward:{kind:'unique', id:'mageblood'},
    art:'M16 7H32V13H16ZM19 14V27Q-7 54 24 57Q55 54 29 27V14M11 39Q19 33 25 39T37 39M20 46L24 42L28 46L24 51Z M9 17V27M4 22H14M37 24V32M33 28H41' },
  { id:'cat', name:'The Insane Cat', size:9, weight:6, reward:{kind:'unique', id:'mageblood', corrupted:true},
    art:'M9 29L6 8L18 19Q24 17 30 19L42 8L39 29Q44 45 24 52Q4 45 9 29ZM12 29Q23 27 21 35ZM36 29Q25 27 27 35ZM21 38H27L24 41ZM17 41Q24 49 31 41M14 37L3 34M14 40L3 44M34 37L45 34M34 40L45 44' },
  { id:'devotion', name:'The Price of Devotion', size:7, weight:3, reward:{kind:'unique', id:'mageblood', corrupted:true, implicits:2},
    art:'M24 49Q-9 16 15 18L24 25L33 18Q57 16 24 49ZM24 6V40M17 12H31M9 53L24 58L39 53M7 12L3 7M41 12L45 7' },
  { id:'blueprint', name:'Eternity Blueprint', size:5, weight:7, reward:{kind:'unique', id:'eternity'},
    art:'M6 6H32L42 16V58H6ZM32 6V16H42M11 18H24M11 22H18M24 34C4 10 4 58 24 34S44 58 24 34ZM11 50H37M11 47V53M37 47V53M18 48V52M24 48V52M30 48V52' },
  { id:'fire', name:'Fire of Unknown Origin', size:7, weight:15, reward:{kind:'unique', id:'nimis'},
    art:'M24 57Q-3 49 14 23L16 33Q26 23 19 5Q36 16 32 34L39 25Q48 50 24 57ZM24 53Q12 48 25 32Q36 48 24 53Z' },
  { id:'house', name:'House of Mirrors', size:9, weight:2, reward:{kind:'currency', id:'mirror', amount:1},
    art:'M6 54V16L24 5L42 16V54ZM11 49V19L24 11L37 19V49ZM16 44V23L24 18L32 23V44ZM20 39V27H28V39ZM3 59H45' },
  { id:'immortal', name:'The Immortal', size:10, weight:22, reward:{kind:'card', id:'house'},
    art:'M9 8H39M9 56H39M13 9C13 34 35 30 35 55M35 9C35 34 13 30 13 55M16 18H32L24 28ZM16 52L24 45L32 52ZM24 32V40' },
  { id:'chaos', name:'Chaotic Disposition', size:1, weight:3300, reward:{kind:'currency', id:'chaos', amount:5},
    art:'M24 6V58M5 32H43M8 16L40 48M8 48L40 16M19 11L24 6L29 11M19 53L24 58L29 53M10 27L5 32L10 37M38 27L43 32L38 37M24 18L38 32L24 46L10 32Z' },
  { id:'wager', name:'Demigods Wager', size:7, weight:580, reward:{kind:'currency', id:'annulment', amount:1},
    art:'M24 6V53M12 56H36L24 50L12 56M5 18L43 13M11 18L3 36H19L11 18M37 14L29 32H45L37 14M3 36Q11 48 19 36M29 32Q37 44 45 32' },
  { id:'luck', name:'Emperors Luck', size:5, weight:3700, reward:{kind:'currency', amount:5},
    art:'M6 17L16 29L24 10L32 29L42 17L37 45H11ZM10 39H38M21 32L24 27L27 32L24 37ZM14 51H34M19 56H29' },
  { id:'history', name:'History', size:5, weight:33, reward:{kind:'currency', id:'hinekora', amount:2},
    art:'M24 19Q16 10 5 13V46Q16 43 24 51Q32 43 43 46V13Q32 10 24 19V51M10 21L19 24M10 28L19 31M10 35L19 38M38 21L29 24M38 28L29 31M38 35L29 38' },
  { id:'brothers', name:'I See Brothers', size:2, weight:75, reward:{kind:'currency', id:'fracturing', amount:2},
    art:'M3 31Q24 6 45 31Q24 56 3 31ZM14 31a10 10 0 1 0 20 0a10 10 0 1 0-20 0M24 24L28 31L24 38L20 31ZM12 10L17 16M36 10L31 16M24 47V57' },
  { id:'jack', name:'Jack in the Box', size:4, weight:1900, reward:{kind:'unique'},
    art:'M8 35H40V56H8ZM8 35L40 56M40 35L8 56M16 34L30 30L18 27L27 23M16 15Q24 32 32 15L38 7L28 11L24 4L20 11L10 7ZM21 16H22M26 16H27' },
  { id:'cataclysm', name:'The Cataclysm', size:13, weight:340, reward:{kind:'skill', level:21},
    art:'M30 5L8 35H20L14 59L40 26H27ZM6 18L13 22M8 10L16 16M34 44L43 49M31 49L37 57' },
  { id:EXPEDITION_MEDIUM_CARD_ID, name:'The Buried Mechanism', size:5, weight:0, source:'expedition', reward:{kind:'medium'},
    art:'M24 6L41 24L24 42L7 24ZM24 13L34 24L24 35L14 24ZM24 19L29 24L24 29L19 24ZM24 4V11M24 37V45M4 24H11M37 24H44M12 12L17 17M36 12L31 17M12 36L17 31M36 36L31 31M10 49H38M15 54H33M20 58H28' }
];

const globalCards = cards.filter(c => !c.source && c.weight > 0);
const totalWeight = globalCards.reduce((sum, c) => sum + c.weight, 0);
export function rollCard(random = Math.random, increasedDropPct = 0) {
  if (random() >= 0.03 * (1 + increasedDropPct / 100)) return;
  let roll = random() * totalWeight;
  return globalCards.find(c => (roll -= c.weight) < 0);
}

export function cardRarity(card: Card) {
  if (card.weight <= 15) return { label:'Chase', color:'#ffce73', tier:6 };
  if (card.weight <= 100) return { label:'Rare', color:'#e4aaff', tier:5 };
  if (card.weight <= 1000) return { label:'Uncommon', color:'#67e8f9', tier:4 };
  return { label:'Common', color:'#b6c8e8', tier:3 };
}
