import type { AscendancyDef, AscendancyId, AscendancyNodeDef, BaseClassId } from '../types';

const minors = {
  area: ['Expanse', '+10% Area of Effect', { aoe:10 }],
  power: ['Power', '+10% Damage', { dmgPct:10 }],
  life: ['Vitality', '+6% Maximum Life', { hpPct:6 }],
  armour: ['Iron', '+12% Armour', { armorPct:12 }],
  speed: ['Alacrity', '+4% Attack and Cast Speed', { atkSpd:4 }],
  evasion: ['Agility', '+12% Evasion', { evaPct:12 }],
  crit: ['Insight', '+1% Base Critical Strike Chance', { crit:1 }],
  multi: ['Precision', '+12% Critical Strike Multiplier', { critMulti:12 }],
  chaos: ['Corruption', '+10% Chaos Damage', { chaosDmgPct:10 }],
  dot: ['Affliction', '+8% Damage over Time Multiplier', { dotMulti:8 }],
  mana: ['Clarity', '+4 Mana per second', { mpRegen:4 }],
  recovery: ['Renewal', '+5% Cooldown Recovery Rate', { cdr:5 }],
  shield: ['Barrier', '+6% Maximum Energy Shield', { esPct:6 }],
  leech: ['Siphon', '+0.5% Life Leech', { leech:0.5 }],
} as const;

type Step = [minor: keyof typeof minors, flag: string, name: string, description: string];
type Branch = [name: string, first: Step, second: Step];

function define(id: AscendancyId, baseClass: BaseClassId, name: string, title: string,
  themeColor: string, description: string, branches: [Branch, Branch, Branch, Branch]): AscendancyDef {
  const origin: AscendancyNodeDef = { id: id + '_origin', ascendancyId:id, name, description,
    type:'origin', branch:0, tier:0, x:0, y:0, connections:[] };
  const nodes = [origin];
  branches.forEach(([branchName, first, second], i) => {
    let parent = origin;
    const angle = Math.PI / 4 + i * Math.PI / 2;
    function append(tier: AscendancyNodeDef['tier'], fields: Pick<AscendancyNodeDef, 'id'|'name'|'description'|'stats'|'effectFlag'>) {
      const r = tier * 64;
      const node: AscendancyNodeDef = { ...fields, ascendancyId:id, branch:i+1, tier,
        type: tier % 2 ? 'small' : 'major', x: Math.cos(angle)*r, y: Math.sin(angle)*r, connections:[parent.id] };
      parent.connections.push(node.id);
      nodes.push(node);
      parent = node;
    }
    for (const [minor, flag, major, desc] of [first, second]) {
      const [label, bonus, stats] = minors[minor];
      append(parent === origin ? 1 : 3, { id:id+'_'+flag+'_path', name:branchName+' · '+label, description:bonus, stats });
      append(parent.tier === 1 ? 2 : 4, { id:id+'_'+flag, name:major, description:desc, effectFlag:flag });
    }
  });
  return { id, baseClass, name, title, themeColor, description, nodes };
}

export const ASCENDANCIES: Record<AscendancyId, AscendancyDef> = {
  titan: define('titan', 'berserker', 'Titan', 'Heart of the Mountain', '#ffa75e',
    'Split the ground with repeated slams. Crush stunned enemies and turn small passives into lasting strength.', [
      ["Earthshaker",
        ['area', 'earthbreaker', "Earthbreaker", "Slam and Melee AoE skills have a 35% chance to trigger an Aftershock (0.4s delay, 100% damage in the same area)."],
        ['power', 'mountainSplitter', "Mountain Splitter", "Every 3rd Slam you use creates 3 additional Aftershocks fanning forward and to each side."]],
      ["Breaker of Bones",
        ['power', 'crushingImpacts', "Crushing Impacts", "Hits build 50% more Stun, and Hits against Stunned/Slowed enemies are Crushing Blows (25% more Damage)."],
        ['area', 'ancestralEmpowerment', "Ancestral Empowerment", "Every 2nd Slam or Heavy Melee skill is Ancestrally Boosted (+40% Area of Effect and +30% more Hit Damage)."]],
      ["Colossus",
        ['life', 'hulkingForm', "Hulking Form", "50% increased effect of all Small Passive Skills allocated on the main Passive Skill Tree."],
        ['armour', 'colossalCapacity', "Colossal Capacity", "+20 Inventory Slots and +15% increased Item Quantity from slain Rare/Boss monsters."]],
      ["Living Mountain",
        ['life', 'mysteriousLineage', "Mysterious Lineage", "15% more Maximum Life."],
        ['armour', 'stoneSkin', "Stone Skin", "50% more Armour from equipped Body Armour, and +2% Max Physical Damage Reduction."]],
    ]),
  warbringer: define('warbringer', 'berserker', 'Warbringer', 'Voice of the Ancestors', '#52dfbc',
    'Shatter armour and detonate corpses with warcries. Jade and ancestral spirits protect you on the front line.', [
      ["Shatterer",
        ['power', 'anvilsWeight', "Anvil's Weight", "Hits Break Enemy Armour equal to 10% of hit damage dealt (stacking debuff, reducing enemy physical mitigation)."],
        ['speed', 'implodingImpacts', "Imploding Impacts", "You can Break enemy Armour below 0 (down to -50%), causing enemies with Fully Broken Armour to take 25% increased Damage from ALL Hits."]],
      ["Jade Bastion",
        ['armour', 'jadeHeritage', "Jade Heritage", "Gain 1 stack of Jade every second (max 10). Each stack grants +1.5% Physical Damage Reduction. Taking a heavy hit (>20% max HP) consumes all stacks to grant a temporary Jade Guard shield equal to 4% Max Life per stack for 3s."],
        ['life', 'turtleCharm', "Turtle Charm", "+20% Block Chance (can block spells & attacks, max Block 75%), blocked hits only deal 15% damage."]],
      ["Warcry & Carnage",
        ['area', 'warcallersBellow', "Warcaller's Bellow", "Using a movement/buff skill or hitting a Rare triggers a Warcry Pulse (3s internal cooldown) that explodes nearby corpses for 25% of their Max Life as Physical Damage."],
        ['recovery', 'renlysFury', "Renly's Fury", "+25% Cooldown Recovery Rate for all skills, and killing an enemy within 2s of a Warcry Pulse grants 15% increased Attack & Move Speed for 4s."]],
      ["Ancestral Vanguard",
        ['power', 'answeredCall', "Answered Call", "Every 5s in combat (or on dash), summon an Ancestral Spirit (max 2) that slams nearby enemies for 65% of your Weapon/Skill Damage."],
        ['life', 'woodenWall', "Wooden Wall", "25% of Hit Damage taken is redirected to your active Ancestral Spirits instead of you, and you can sustain +1 additional Spirit (max 3)."]],
    ]),
  deadeye: define('deadeye', 'ranger', 'Deadeye', 'Eye of the Gale', '#fcd66c',
    'Scatter volleys through marked targets. Build speed with every skill and leave a mirage firing behind you.', [
      ["Barrage",
        ['power', 'endlessMunitions', "Endless Munitions", "Skills fire +1 Additional Projectile (stacks with GMP/gear)."],
        ['crit', 'farShot', "Far Shot / Point Blank Mastery", "Projectiles deal up to +25% more Hit Damage scaling with distance travelled (peaks at 450px+)."]],
      ["Gale Force",
        ['speed', 'gatheringWinds', "Gathering Winds", "Using any skill grants Tailwind (stacks up to 10, +2% Movement Speed, +2% Attack/Cast Speed, and +3% Evasion per stack, decays after 4s without skill use)."],
        ['evasion', 'mirageDeadeye', "Mirage Deadeye", "Using a Dash skill leaves behind a Mirage Archer for 4s (5s internal cooldown) that continuously fires your primary projectile skill at 50% damage."]],
      ["Frenzy",
        ['speed', 'avidity', "Avidity", "25% chance on Hit against Rares/Bosses (and 100% on kill) to gain a Frenzy Charge (max 4, each grants +6% more Damage and +5% Attack/Cast Speed). 50% chance to gain an extra charge."],
        ['power', 'thrillingChase', "Thrilling Chase", "+2 Maximum Frenzy Charges (max 6) and +50% Frenzy Charge effect."]],
      ["Sniper's Mark",
        ['crit', 'calledShots', "Called Shots", "Your first hit on a Rare or Boss automatically applies Deadeye's Mark (enemies take +15% increased Projectile Damage and split 2 additional projectiles on hit)."],
        ['multi', 'bullseye', "Bullseye", "Hitting a Marked enemy stacks Critical Weakness (up to 10 stacks, +1% Base Crit Chance per stack against that target)."]],
    ]),
  pathfinder: define('pathfinder', 'ranger', 'Pathfinder', 'Keeper of Venoms', '#99e264',
    'Spread poison through packs while on the move. Turn flasks into a steady supply of acidic projectiles.', [
      ["Venomous",
        ['chaos', 'overwhelmingToxicity', "Overwhelming Toxicity", "Double the maximum Poison stacks targets can have from you, with 35% faster Poison damage tick rate (35% less duration while keeping full total damage per stack)."],
        ['dot', 'contagiousBlight', "Contagious Blight", "When a Poisoned enemy dies, it proliferates its strongest Poison stacks to all enemies within 220px."]],
      ["Relentless Motion",
        ['speed', 'runningAssault', "Running Assault", "+15% Movement Speed and 50% less movement slowdown while firing/using skills."],
        ['evasion', 'relentlessPursuit', "Relentless Pursuit", "You are immune to Slows, Chill, and Maim, your movement speed cannot drop below base."]],
      ["Master Alchemist",
        ['life', 'enduringElixirs', "Enduring Elixirs", "Life & Mana Flask effects do not end when your Life/Mana reaches full, and Flasks gain +1 charge per second passively."],
        ['recovery', 'brewConcoction', "Brew Concoction", "Using a Flask hurls an Acidic Concoction at your cursor (1.5s internal cooldown) dealing AoE Chaos damage and guaranteeing Poison + Wither (+15% Chaos Damage Taken)."]],
      ["Nature's Resilience",
        ['evasion', 'sustainablePractices', "Sustainable Practices", "50% of your Evasion Rating also applies as Elemental Damage Reduction (capped at 40% reduction)."],
        ['life', 'travellersWisdom', "Traveller's Wisdom", "Every allocated Attribute / Small Passive node on the main tree also grants +2% increased Damage and +2% increased Evasion."]],
    ]),
  stormweaver: define('stormweaver', 'elementalist', 'Stormweaver', 'Heart of the Tempest', '#63dafa',
    'Sustain Arcane Surge, summon storms with spell criticals and stack elemental ailments on any hit.', [
      ["Arcane Current",
        ['mana', 'constantGale', "Constant Gale", "You permanently have Arcane Surge (+15% Cast Speed, +30% Mana Regeneration Rate)."],
        ['speed', 'forceOfWill', "Force of Will", "20% of Damage is taken from Mana before Life, and Arcane Surge effect increases by +20% per 10% missing Mana."]],
      ["Tempest",
        ['crit', 'tempestCaller', "Tempest Caller", "Critical Hits with Spells trigger an Elemental Storm at the target's location (1.2s internal cooldown), pulsing elemental damage in a 160px radius for 3s."],
        ['area', 'multiplyingSqualls', "Multiplying Squalls", "+2 Maximum simultaneous Elemental Storms, and Elemental Storms have +35% Area of Effect and +25% more Damage."]],
      ["Master of Lightning",
        ['power', 'shaperOfStorms', "Shaper of Storms", "All Damage from your Hits can Shock, and your Shocks have a minimum of +15% increased Damage Taken."],
        ['speed', 'strikeTwice', "Strike Twice", "Enemies can be affected by 2 of your Shocks simultaneously (25% less magnitude per individual shock, net +50% peak Shock scaling)."]],
      ["Master of Winter",
        ['area', 'shaperOfWinter', "Shaper of Winter", "All Damage from your Hits can Chill, and Chilled enemies deal 15% less Damage."],
        ['power', 'heavySnows', "Heavy Snows", "Enemies can be affected by 2 of your Chills simultaneously (up to 45% slow), and Shatter combo explosions deal +40% more Damage."]],
    ]),
  chronomancer: define('chronomancer', 'elementalist', 'Chronomancer', 'Keeper of Lost Seconds', '#b6a4ff',
    'Rewind damage, freeze nearby enemies and repeat spells. Store damage on powerful enemies for a delayed burst.', [
      ["Temporal Manipulation",
        ['mana', 'footprintsInTheSand', "Footprints in the Sand", "Pressing your Dash skill (8s cooldown) triggers Temporal Rift, restoring your Life & Mana to their highest value from the last 3 seconds."],
        ['recovery', 'ultimateCommand', "Ultimate Command", "Every 6th spell cast emits a Time Freeze pulse (260px radius) that completely freezes all non-Boss enemies in time for 2.5s (Bosses slowed by 60%)."]],
      ["Temporal Stagger",
        ['life', 'phasedForm', "Phased Form", "You take 30% less direct Hit Damage, instead, that 30% is dealt to you gradually over 4 seconds (prevents one-shots)."],
        ['area', 'quicksandHourglass', "Quicksand Hourglass", "Every 10s, alternate for 5s between Haste (+35% Cast Speed & +25% Cooldown Recovery) and Focus (+40% Area of Effect & +25% Spell Damage)."]],
      ["Echoes of Time",
        ['speed', 'nowAndAgain', "Now and Again", "Spells have a 25% chance to Echo (automatically repeat once for 0 Mana after 0.15s)."],
        ['power', 'apexOfTheMoment', "Apex of the Moment", "Enemies within 300px of you are Temporally Slowed by 20% (movement and attack speed)."]],
      ["Inevitable Fate",
        ['power', 'inevitability', "Inevitability", "Hits apply a Temporal Curse to Rares & Bosses that stores 15% of all damage you deal to them over 3 seconds, then detonates all stored damage in a single burst."],
        ['recovery', 'unboundCooldowns', "Unbound Cooldowns", "33% chance when using any skill with a cooldown to immediately reset its cooldown (2s internal safety cap per skill)."]],
    ]),
  nightblade: define('nightblade', 'assassin', 'Nightblade', 'Knife in the Dark', '#fa799f',
    'Open with an ambush, strike alongside a shadow clone and finish bleeding enemies in explosive chains.', [
      ["Lethal Ambush",
        ['crit', 'firstStrike', "First Strike", "Hits against enemies at Full Life (or >90% Life) have +100% Critical Strike Chance and +50% Critical Strike Multiplier."],
        ['multi', 'coupDeGrace', "Coup de Grâce", "Enemies below 20% Life are Executed (Culled) instantly on hit (12% for Bosses), triggering a +20% Move/Attack Speed surge for 3s."]],
      ["Phantom Step",
        ['recovery', 'shadowClone', "Shadow Clone", "Using your Dash skill leaves a Shadow Clone at your departure point for 3s that mimics your next active skill cast at 60% damage."],
        ['crit', 'flickeringTempo', "Flickering Tempo", "Scoring a Critical Strike reduces your Dash skill cooldown by 0.4s (0.5s internal cooldown), and using a Dash grants +25% Crit Chance for 2s."]],
      ["Elusive Veil",
        ['evasion', 'mistwalker', "Mistwalker", "On Critical Strike, gain Elusive (starts at 100% effect, decaying over 5s: up to +25% Movement Speed and +20% Chance to Avoid Damage)."],
        ['multi', 'phantomPrecision', "Phantom Precision", "While Elusive, gain +40% Critical Strike Multiplier and cannot take Extra Damage from Enemy Critical Strikes."]],
      ["Crimson Edge",
        ['dot', 'arterialRupture', "Arterial Rupture", "Critical Strikes inflict Deep Bleed (deals 45% of hit damage per second over 3s, stacks up to 3 times)."],
        ['power', 'bloodletting', "Bloodletting", "You deal +25% more Hit Damage against Bleeding enemies, and Bleeding enemies explode on death for 15% of Max Life as Physical Damage."]],
    ]),
  acolyte_of_chayula: define('acolyte_of_chayula', 'assassin', 'Acolyte of Chayula', 'Bearer of the Void', '#cf8cff',
    'Gather breach flames and channel Darkness into chaos damage. Recover both life and energy shield with each hit.', [
      ["Breach Flames",
        ['chaos', 'wakingDream', "Waking Dream", "In combat, Flames of Chayula (purple/red/blue breach orbs) periodically spawn near enemies (2.5s interval). Collecting them grants +8% Extra Chaos Damage per stack (max 5 stacks, 8s duration) and restores 8% Life/Mana."],
        ['speed', 'lucidDreaming', "Lucid Dreaming", "Double the effect and duration of Flames of Chayula, and Flames are automatically pulled toward you from 220px away."]],
      ["Reality Rending",
        ['power', 'realityRending', "Reality Rending", "Hits have a 25% chance to gain 30% of Damage as Extra Chaos Damage, 12% chance to gain 60%, and 5% chance to gain 100%."],
        ['chaos', 'consumingQuestions', "Consuming Questions", "Your Chaos Damage can apply Shock or Poison, and you gain +15% Chaos Penetration."]],
      ["Embrace the Darkness",
        ['shield', 'embraceTheDarkness', "Embrace the Darkness", "Grants a Darkness Shield equal to 35% of your Max Life + Energy Shield that absorbs damage before Life/ES and regenerates cleanly after 3s of not taking Darkness damage."],
        ['life', 'graspOfTheVoid', "Grasp of the Void", "Gain +1% Extra Chaos Damage for every 40 unspent Darkness currently protecting you."]],
      ["Soul Siphon",
        ['leech', 'sapOfNightmares', "Sap of Nightmares", "Life Leech also applies to Energy Shield at 100% value, and Chaos Damage can Leech."],
        ['shield', 'ravenousDoubt', "Ravenous Doubt", "35% of your Leech is Instant, and you gain +25% Chaos Resistance and +5% Maximum Chaos Resistance."]],
    ]),
};
