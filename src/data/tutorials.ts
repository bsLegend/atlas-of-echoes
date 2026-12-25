// Every first-playthrough tip. `src/ui/tutorial.ts` decides when each one is due and when its action is done.
// `{key}` placeholders become the character's own bindings.
export interface Lesson {
  id: string;
  title: string;
  text: string;
  /** Controls to point at, best first. Without one the tip sits above the action bar. */
  at?: string[];
  /** Panel walkthroughs wait until combat is over. */
  calm?: boolean;
}

const MENU = (id: string) => `[data-action="open-modal"][data-arg="${id}"]`;

/** In order of priority: the first lesson that is due is the one shown. */
export const LESSONS: Lesson[] = [
  // First run
  { id: 'move', title: 'Walk around', text: 'Hold left click to walk to the pointer, or use {up} {left} {down} {right}.' },
  { id: 'chart', title: 'Your path', text: 'Open the Constellation Path. Six constellations lead to the Atlas.', at: [MENU('map')], calm: true },
  { id: 'preview', title: 'Look before you enter', text: 'Click a star to see its objective, monster level and guaranteed reward. Looking never commits you.', at: ['.star.available', '.star.committed'], calm: true },
  { id: 'maps', title: 'Your own journey', text: 'Each star has one of five environments, drawn at random for this character. The choice stays fixed.', at: ['.star-title'], calm: true },
  { id: 'enter', title: 'Begin', text: 'Enter the star when you are ready. If you fail, you can try the same star again as often as you like.', at: ['#enterStar'], calm: true },
  { id: 'fight', title: 'Attack', text: 'Aim with the pointer and use {slot0}. {slot5} dashes away from danger and {hp} drinks a life flask.', at: ['[data-hotbar-slot="0"]'] },
  { id: 'objective', title: 'Your objective', text: 'This panel shows what is left to do. Follow the marker on the map, or open the large one with {overlay}.', at: ['#starObjective'] },
  { id: 'leave', title: 'Star cleared', text: 'Your guaranteed rewards are in the chest beside the portal. Open it, then click the portal or press {activate} to go home.', at: ['#starObjective'], calm: true },
  { id: 'route', title: 'One route only', text: 'Entering a star closes the other one for good. Compare the rewards and maps, then choose.', at: ['.star.available'], calm: true },
  { id: 'retry', title: 'Try again', text: 'Your star is still open and its map has not changed. Better gear or another skill may help.', at: ['#enterStar', MENU('map')], calm: true },

  // First skill
  { id: 'weapon-fix', title: 'Wrong weapon', text: 'A skill with a red ring does not work with your weapon. Equip a fitting weapon, or swap the skill.', at: [MENU('inv')], calm: true },
  { id: 'skill-open', title: 'More skills', text: 'Open Skills to add another attack.', at: [MENU('skills')], calm: true },
  { id: 'skill-weapon', title: 'Check your weapon', text: 'You are holding: {weapon}. A skill only works with the weapons named in its description.', at: ['#skillInspectorPanel'], calm: true },
  { id: 'skill-equip', title: 'Equip a gem', text: 'Click an empty slot and choose a skill gem. That slot is also its key on the action bar.', at: ['#hotbarConfigGrid [data-action="change-active"]:not(.gem-refresh)', '#skillsTabBtn-loadout'], calm: true },
  { id: 'skill-use', title: 'Use your new skill', text: 'Your new skill is on the action bar. Try it on the next monsters.', at: ['{newSkill}'] },

  // First support
  { id: 'support-open', title: 'Link a support', text: 'You own a support gem that fits one of your skills. Open Skills to link it.', at: [MENU('skills')], calm: true },
  { id: 'support-link', title: 'Choose the support', text: 'Select the skill above, then press this button and pick a compatible support.', at: ['#skillInspectorPanel [data-action="open-support-picker"]', '#skillsTabBtn-loadout'], calm: true },
  { id: 'support-check', title: 'See the effect', text: 'The support is linked. Compare the damage and cost shown here before and after a change.', at: ['#skillInspectorPanel'], calm: true },
  { id: 'support-more', title: 'Another link', text: 'You have Energy for one more socket. Add it here, then link a second support.', at: ['#skillInspectorPanel [data-action="change-socket"][data-add="true"]:not(:disabled)', MENU('skills')], calm: true },

  // Passives and Ascendancy
  { id: 'tree-open', title: 'Passive point', text: 'You have a passive point to spend. Open the Passive Tree.', at: [MENU('tree')], calm: true },
  { id: 'tree-node', title: 'Pick a node', text: 'Click any node joined to your start. Hover to read it first, and drag to look around.', at: ['#treePts'], calm: true },
  { id: 'tree-save', title: 'Confirm', text: 'Nothing is spent until you save. Press Save Changes, or Discard to start again.', at: ['#btnSaveTree:not(:disabled)'], calm: true },
  { id: 'asc-open', title: 'Your Ascendancy', text: 'The first trial is complete and you have two Ascendancy points. Open the Passive Tree.', at: [MENU('tree')], calm: true },
  { id: 'asc-nav', title: 'Compare the options', text: 'Open the Ascendancy picker here.', at: ['#ascNav'], calm: true },
  { id: 'asc-pick', title: 'Choose one', text: 'Read what each option is built around and hover its powers. You can switch later for 5 Chaos Orbs.', at: ['#ascCards'], calm: true },
  { id: 'asc-points', title: 'Spend two points', text: 'Choose two connected nodes in your Ascendancy, then press Save Changes.', at: ['#btnSaveTree:not(:disabled)', '#ascNav'], calm: true },
  { id: 'asc-trial2', title: 'Two more points', text: 'The second trial gave you two more Ascendancy points.', at: [MENU('tree')], calm: true },
  { id: 'asc-map6', title: 'Two more points', text: 'Your first T6 map boss gave you two more Ascendancy points.', at: [MENU('tree')], calm: true },
  { id: 'asc-map12', title: 'The last two points', text: 'Your first T12 map boss gave you the last two Ascendancy points.', at: [MENU('tree')], calm: true },

  // Later milestones
  { id: 'penalty', title: 'Resistances dropped', text: 'Fire, cold, lightning and chaos resistance are lower for good: −{penalty}% in total. Rings, amulets and crafting win them back.', at: [MENU('stats')], calm: true },
  { id: 'craft-1', title: 'Your first orbs', text: 'A Transmutation Orb turns a Normal item Magic, and Augmentation adds a second modifier. Click an item to craft on it.', at: [MENU('inv')], calm: true },
  { id: 'craft-11', title: 'Rare items', text: 'Alchemy turns a Normal item Rare. Alteration rolls new modifiers on a Magic one.', at: [MENU('inv')], calm: true },
  { id: 'craft-26', title: 'Chaos and Essence', text: 'Chaos rerolls a Rare item. An Essence guarantees a useful modifier, such as life or a resistance.', at: [MENU('inv')], calm: true },
  { id: 'craft-41', title: 'Finish an item', text: 'Regal turns a good Magic item Rare. Exalted adds a modifier to a Rare item with room for one.', at: [MENU('inv')], calm: true },
  { id: 'defense', title: 'Check your defenses', text: 'The next Gatekeeper tests life and resistances. Aim for as close to 75% as you can.', at: [MENU('stats')], calm: true },
  { id: 'jewels', title: 'Jewel sockets', text: 'Jewels now fit the sockets on the Passive Tree. Reach a socket with passive points, then click it.', at: [MENU('tree')], calm: true },
  { id: 'transition', title: 'The gate to the Atlas', text: 'Beat the last Gatekeeper to open the Atlas. Your resistance penalty then settles at −60% for good.', at: ['.star.boss'], calm: true },
  { id: 'shrine', title: 'A shrine', text: 'Walk up and press {interact} for a strong temporary blessing.' },
  { id: 'strongbox', title: 'A strongbox', text: 'Press {interact} to open it. Its guards appear at once, so make room first.' },
  { id: 'league-breach', title: 'A Breach', text: 'Touch the hand to open it. Kill quickly, because every kill keeps the Breach open for longer.' },
  { id: 'league-abyss', title: 'An Abyss', text: 'Follow the crack and defeat what climbs out. A chest waits where it ends.' },
  { id: 'league-outlaw', title: 'An Outlaw', text: 'Defeat the outlaw before they escape to claim the bounty.' },
  { id: 'league-ritual', title: 'A Ritual', text: 'Activate the altar and survive in its circle. Spend the Tribute on a reward of your choice.' },
  { id: 'league-legion', title: 'A Legion', text: 'Touch the monolith, then hit as many frozen soldiers as you can. Only those you break free drop loot.' },
  { id: 'league-expedition', title: 'An Expedition', text: 'Place your explosives across the markers, then detonate them and fight what you unearth.' },
  { id: 'league-afterlight', title: 'Afterlight', text: 'A first look at an endgame encounter. Step inside its light to begin.' },
  { id: 'league-overrealm', title: 'The Overrealm', text: 'A first look at an endgame encounter. Its door leads to a timed fight and back again.' },
  { id: 'league-delirium', title: 'Delirium', text: 'A first look at an endgame encounter. Walk through the mirror and outrun the fog for better loot.' },
  { id: 'atlas-open', title: 'The Atlas is open', text: 'Your first T1 maps are in your backpack. Take them to the Map Device.', at: [MENU('map')], calm: true },
  { id: 'atlas-map', title: 'Open your first map', text: 'Pick a map beside the device, add modifiers with orbs if you like, then open it. A map has six portals, and its boss always drops another map.', at: ['[data-action="launch-map"]'], calm: true }
];
