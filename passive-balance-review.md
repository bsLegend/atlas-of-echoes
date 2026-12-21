# Passive tree balance review

The main tree now has 1,438 nodes. Of 374 original groups containing a notable, 243 have revised effects or paths, 125 retain their existing effects, and six were removed. The pass also covers minor nodes outside those groups. Keystones, mastery choices, ascendancies and jewel expansions keep their original effects.

| Main tree | Before | After | Effects revised | Removed |
| --- | ---: | ---: | ---: | ---: |
| Notables | 454 | 448 | 208 | 6 |
| Minor nodes | 818 | 778 | 217 | 40 |
| Mastery locations | 130 | 130 | 0 | 1 |

## Second review

Removed 29 minor nodes and linked the remaining wand damage minor directly to Elder Power. Thick Skin now unlocks Life Mastery #91484 for one additional point. Aspect of the Lynx now gives bow damage and Thrill of Battle grants 14% reservation efficiency.

## Prismatic Skin

Prismatic Skin raises all three elemental resistance caps by 3 points. Each minor adds 2 points to its own cap. The full cluster raises the standard caps from 75% to 80% without granting resistance or changing the chaos cap.

## Balance choices

- All 200 minors flagged as conditional were replaced or removed. Ordinary damage minors generally grant 12%, specialised damage minors 14%, attack speed 4%, and armour or evasion 16%.
- The number of notables flagged as conditional fell from 230 to 74. Charge scaling, distinctive triggers and selected ailment interactions remain. This count uses the tree's conditional flag. Stat-based effects can still require a matching weapon, slot or event.
- Longshot grants 30% increased hit damage at 350 units and 60% at 700 or farther. Taking both projectile notables gives a net 10% increased projectile speed, 50% increased projectile damage, one pierce and the distance bonus.
- Entrench grants 46% increased evasion. Both 16% minors bring the group to 78%. Thick Skin and both 5% minors grant 20% maximum life in total.
- Flash Freeze scales chill and brittle magnitude. Freeze retains its existing duration rules. Winter Spirit adds cold from the original physical base before conversion.
- Bannerman and Renowned Deeds scale only the armour and evasion on the specified slots. The optional 14% minor between them was removed. The 14% entry remains.
- Existing saves recover spent points on all 47 retired IDs once. Field Medicine's mastery location was retired with it. Essence Sap keeps one minor and now focuses on mana leech.
- Playtest priorities include stacked projectile damage at range, evasion with high-tier armour bases, and early damage from always-active minors. Automated tests cover mechanics and connectivity. Endgame clear speed and survivability still need playtesting.

## Cluster reference

Groups are alphabetical by the first notable listed. Each row gives the group ID from the tree data. Repeated minor effects show the number of nodes. Changes to ordinary travel connections are omitted.

### Removed groups

| Group | Notable | Before | After |
| --- | --- | --- | --- |
| 518 | **Assured Strike** | Your first melee hit at maximum Endurance charges deals 30% more damage. | Removed |
| 518 | Minors | +20% melee damage against rare or unique enemies. | Removed |
| 692 | **Field Medicine** | +12% Movement speed, Recover 6% life on using a movement skill, once every 3 seconds. | Removed |
| 692 | Minors | +12 Life on kill | Removed |
| 783 | **Natural Remedies** | +40 Life on kill, +12% Movement speed | Removed |
| 783 | Minors | 2 x +12 Life on kill | Removed |
| 696 | **Perfected Formula** | +40 Life on kill, +12% Movement speed | Removed |
| 696 | Minors | +12% Fire damage | Removed |
| 832 | **Practised Reapplication** | +40 Life on kill, +12% Movement speed | Removed |
| 832 | Minors | +20% fire damage for 4 seconds after igniting an enemy.<br>+12 Life on kill | Removed |
| 737 | **Wild Hunger** | +2.6% life leech against rare or unique enemies. | Removed |
| 737 | Minors | +0.7% life leech against bleeding enemies.<br>+0.4% Life leech | Removed |

### Revised groups

| Group | Notable | Before | After |
| --- | --- | --- | --- |
| 357 | **Acrimony** | +38% Damage over time, +18% Damage over time multiplier | Unchanged |
| 357 | Minors | +20% damage over time for 4 seconds after inflicting a damaging ailment. | +12% Damage over time |
| 813 | **Acuity** | +13% Attack speed, +24% Melee damage | +10% Attack speed, +20% Attack critical multiplier |
| 813 | Minors | +4% Attack speed | Unchanged |
| 456 | **Adamant** | +67% armour for 4 seconds after using a movement skill. | +44% Armour |
| 456 | Minors | +16% Armour | Unchanged |
| 687 | **Adder's Touch** | +61% poison damage for 4 seconds after a critical strike. | +30% Dagger damage, +20% Poison chance |
| 687 | Minors | 2 x +14% Dagger damage | +14% Dagger damage |
| 393 | **Admonisher** | +61% slam damage while leeching life. | +38% Slam damage |
| 393 | Minors | +23% slam damage while leeching life. | +14% Slam damage |
| 140 | **Aggressive Bastion** | +9% block chance for 4 seconds after hitting a rare or unique enemy. | +6% Block chance |
| 140 | Minors | 2 x +2% Block chance | Unchanged |
| 329 | **Agility** | +22% Movement skill cooldown recovery | +30 Dexterity, +8% Movement speed |
| 248 | **Amplify** | +30% Area of effect | Unchanged |
| 248 | Minors | 2 x +17% melee area while you have a Frenzy charge. | 2 x +10% Melee area |
| 335 | **Anointed Flesh** | +36% Elemental damage, +12% Elemental resistances | Unchanged |
| 335 | Minors | +20% elemental damage for 4 seconds after dealing damage with a different element.<br>+12% Fire damage<br>+20% lightning damage while above half mana. | +12% Elemental damage<br>+12% Fire damage<br>+12% Lightning damage |
| 503 | **Arcane Chemistry** | +24% Maximum mana, +12% Reduced mana cost | +8% Maximum life, +10% Reduced mana cost |
| 503 | Minors | +8% Maximum mana<br>+12 Life on kill | +8% Maximum mana<br>+14% Mana regeneration |
| 549 | **Arcane Conservation** | +52% spell damage for 4 seconds after hitting with an attack. | +32% Spell damage |
| 549 | Minors | +8% Maximum mana | Unchanged |
| 287 | **Arcane Guarding** | +6% Block chance, +16% Elemental resistances | Unchanged |
| 287 | Minors | +8% Maximum energy shield<br>+3% block chance for 4 seconds after using a movement skill. | +2% Block chance, +5% Elemental resistances |
| 236 | **Arcane Retaliation** | +10% block chance while you have a Frenzy charge. | +6% Block chance |
| 236 | Minors | +23% slam damage for 4 seconds after using a movement skill. | +2% Block chance |
| 413 | **Arcane Sanctuary** | +16% Cast speed | Unchanged |
| 413 | Minors | +12% Spell damage<br>+3% Block chance | +12% Spell damage, +3% Block chance |
| 802 | **Arcing Blows** | +38% Lightning damage, +22% Shock chance | Unchanged |
| 802 | Minors | +20% lightning damage against shocked enemies. | +12% Lightning damage |
| 233 | **Arsonist** | +55% fire damage while a fire aura is active. | +34% Fire damage |
| 233 | **Magmatic Strikes** | +36% Physical damage, +18% Bleed chance | +30% Fire damage, +8% Attack speed |
| 233 | Minors | +12% Fire damage | Unchanged |
| 108 | **As The Thunder** | +61% slam damage for 4 seconds after using a movement skill. | +38% Slam damage |
| 108 | Minors | +23% slam damage while fortified. | +14% Slam damage |
| 420 | **Ash, Frost and Storm** | +52% elemental damage for 4 seconds after dealing damage with a different element. | +32% Elemental damage |
| 707 | **Aspect of the Eagle** | +52% bow damage for 4 seconds after using a movement skill. | +34% Bow damage |
| 707 | Minors | +4% Attack speed<br>+20% bow damage for 4 seconds after a critical strike.<br>+6% Attack speed | +4% Attack speed<br>+12% Bow damage<br>+6% Attack speed |
| 762 | **Aspect of the Lynx** | +38% Melee damage, +28% Physical critical multiplier | +38% Bow damage, +28% Physical critical multiplier |
| 571 | **Avatar of the Hunt** | +6% Projectile damage per Frenzy charge. | Unchanged |
| 571 | Minors | +20% bow damage against rare or unique enemies.<br>+4% Attack speed | +12% Bow damage |
| 161 | **Awe and Terror** | +36% Physical damage, +24% Physical damage against bosses | Unchanged |
| 161 | Minors | +17% melee area for 4 seconds after blocking. | +10% Melee area |
| 835 | **Backstabbing** | +55% dagger damage against enemies above 80% life. | +28% Dagger damage, +20% Critical multiplier |
| 835 | **Flaying** | +49% attack damage while leeching life. | +30% Attack damage |
| 835 | Minors | +14% Dagger damage<br>+4% Attack speed | Unchanged |
| 665 | **Ballistics** | +16% Attack speed | +24% Projectile damage, +20% Projectile speed |
| 547 | **Bannerman** | +55% armour and evasion for 4 seconds after a critical strike. | +50% Armour and evasion from boots and gloves |
| 547 | **Renowned Deeds** | +55% armour and evasion for 4 seconds after using a movement skill. | +100% Armour and evasion from body armour |
| 547 | Minors | 2 x +14% Armour and evasion | +14% Armour and evasion |
| 162 | **Barbarism** | +12% Maximum life, +2% Life regeneration per second | Unchanged |
| 162 | Minors | +12% Elemental damage<br>+20% elemental damage against cursed enemies. | 2 x +5% Maximum life |
| 155 | **Battle Trance** | Gain 8% more damage per second spent channelling, up to 32%. | Unchanged |
| 155 | Minors | +20% melee damage while fortified.<br>+20% melee damage for 4 seconds after using a movement skill. | 2 x +12% Melee damage |
| 234 | **Blacksmith's Clout** | +52% physical damage while leeching life. | +32% Mace damage, +8% Attack speed |
| 234 | Minors | +14% Mace damage<br>+23% mace damage for 4 seconds after using a movement skill. | 2 x +14% Mace damage |
| 97 | **Blade Master** | +16% Attack speed | Unchanged |
| 97 | **Razor's Edge** | +36% Physical damage, +24% Physical damage against bosses | Unchanged |
| 97 | Minors | +12% Sword damage<br>+20% sword damage for 4 seconds after using a movement skill.<br>+6% Attack speed | 2 x +12% Sword damage<br>+6% Attack speed |
| 327 | **Blade of Cunning** | 20% more area of effect while wielding a one-handed weapon. | Unchanged |
| 327 | Minors | +20% sword damage against enemies below half life.<br>+20% sword damage while leeching life. | 2 x +12% Sword damage |
| 632 | **Bladedancer** | +49% attack damage against enemies below half life. | +30% Sword damage, +8% Attack speed |
| 632 | Minors | +20% sword damage while fortified. | +12% Sword damage |
| 469 | **Blast Radius** | +30% Area of effect | Unchanged |
| 469 | **Annihilation** | +34% Critical multiplier, +2% Base critical chance | Unchanged |
| 469 | **Deep Wisdom** | +26% Maximum energy shield, +24% Spell damage | Unchanged |
| 469 | **Heart and Soul** | +12% Maximum life, +12 Life on hit | +10% Maximum life, +16% Maximum mana |
| 469 | **Lord of the Dead** | +12% Maximum life, +12 Life on hit | +28% Totem damage, +10% Totem attack and cast speed |
| 469 | **Arcanist's Dominion** | +42% Totem damage, +28% Physical critical multiplier | +28% Spell damage, +8% Cast speed |
| 469 | **Practical Application** | +52% elemental damage against cursed enemies. | +32% Elemental damage |
| 469 | Minors | 2 x +10% Melee area<br>+10% Area of effect<br>+20% spell damage while a brand is attached.<br>2 x +8% Maximum energy shield<br>2 x +8% Maximum mana<br>2 x +14% Totem damage<br>+23% totem damage against cursed enemies.<br>+20% critical multiplier for 4 seconds after using a movement skill.<br>+12% Critical multiplier<br>+20% critical multiplier while at maximum Power charges.<br>2 x +12% Spell damage<br>+12% Elemental damage<br>+20% elemental damage for 4 seconds after dealing damage with a different element. | 2 x +12% Area damage<br>+10% Area of effect<br>3 x +12% Spell damage<br>2 x +8% Maximum energy shield<br>2 x +8% Maximum mana<br>3 x +14% Totem damage<br>2 x +10% Critical multiplier<br>+12% Critical multiplier<br>2 x +12% Elemental damage |
| 380 | **Bloodletting** | Bleeding foes take 35% increased damage from melee hits. | Unchanged |
| 380 | Minors | +23% bleed damage for 4 seconds after a critical strike.<br>+23% bleed damage against cursed enemies. | 2 x +14% Bleed damage |
| 188 | **Blunt Trauma** | +34% Critical multiplier, +2% Base critical chance | Unchanged |
| 188 | **One with the River** | +22% Movement skill cooldown recovery | +26% Staff damage, +16% Elemental damage |
| 188 | Minors | +8% Movement skill cooldown recovery<br>+12% Critical multiplier<br>+14% Staff damage, +2% Block chance with a staff | Unchanged |
| 109 | **Bone Breaker** | +52% physical damage against rare or unique enemies. | +32% Mace damage, +25% Stun duration |
| 109 | **Skull Cracking** | +36% Physical damage, +24% Physical damage against bosses | Unchanged |
| 109 | Minors | +14% Mace damage<br>+23% slam damage while fortified. | +14% Mace damage<br>+14% Slam damage |
| 444 | **Breath of Flames** | +55% fire damage against cursed enemies. | +24% Fire damage, +24% Ignite damage |
| 444 | **Heart of Flame** | Ignites on cursed enemies deal damage 30% faster. | Unchanged |
| 444 | Minors | 2 x +12% Fire damage<br>+20% fire damage for 4 seconds after igniting an enemy. | 3 x +12% Fire damage |
| 504 | **Breath of Rime** | +55% cold damage for 4 seconds after shattering an enemy. | +26% Cold damage, +24% Cold ailment effect |
| 504 | **Heart of Ice** | Cold hits against chilled enemies have 30% increased critical multiplier. | Unchanged |
| 504 | Minors | +20% cold damage against chilled enemies.<br>2 x +12% Cold damage | 3 x +12% Cold damage |
| 839 | **Brutal Blade** | +9% block chance for 4 seconds after using a movement skill. | +24% Sword attack damage with hits and ailments, +20% Frenzy charge chance on blocking attack damage |
| 839 | **Fatal Blade** | +38% Sword damage, +28% Physical critical multiplier | Unchanged |
| 839 | Minors | +12% Sword damage<br>+20% sword damage against rare or unique enemies.<br>+2% Block chance | 2 x +12% Sword damage<br>+2% Block chance |
| 394 | **Brutal Skewering** | +58% attack physical damage while leeching life. | +36% Attack physical damage |
| 394 | Minors | +4% Attack speed | Unchanged |
| 563 | **Burning Brutality** | +55% fire damage against burning enemies. | +28% Fire damage, +8% Attack speed |
| 563 | Minors | +20% fire damage against burning enemies.<br>+7% attack speed for 4 seconds after blocking. | +12% Fire damage |
| 811 | **Burst of Energy** | +40 Life on kill, +12% Movement speed | +35 Life on kill, +20 Mana on kill |
| 811 | Minors | +20% fire damage while a fire aura is active.<br>+12 Life on kill | +12 Life on kill |
| 226 | **Butchery** | +36% Physical damage, +12% Attack speed | Unchanged |
| 226 | **Strong Arm** | +36% Physical damage, +24% Physical damage against bosses | Unchanged |
| 226 | **Warrior Training** | +51% melee area for 4 seconds after blocking. | +30% Melee area |
| 226 | Minors | +7% attack speed while you have a Frenzy charge.<br>+20% one-handed damage while leeching life.<br>+10% Physical damage, Gain another 12% physical damage while leeching with a two-handed weapon.<br>+6% Attack speed | +4% Attack speed<br>+12% One-handed damage<br>+12% Physical damage<br>+6% Attack speed |
| 173 | **Cannibalistic Rite** | +24% Maximum mana, +24 Mana on kill | Unchanged |
| 173 | Minors | +20% melee damage against rare or unique enemies.<br>+12% Melee damage | 2 x +8% Maximum mana |
| 810 | **Careful Conservationist** | +40 Life on kill, +12% Movement speed | +10% Reduced mana cost, +30% Mana regeneration |
| 810 | Minors | +12 Life on kill | Unchanged |
| 333 | **Champion of the Cause** | +35% Melee area, +24% Physical damage against bosses | +10% Reservation efficiency, +12% Aura effect |
| 333 | Minors | +4% Reservation efficiency | Unchanged |
| 817 | **Circle of Life** | +55% melee damage while leeching life. | +10% Maximum life, +10 Life on hit |
| 817 | Minors | +5% Maximum life | Unchanged |
| 734 | **Claws of the Falcon** | +36% Claw damage, +12% Attack speed | Unchanged |
| 734 | Minors | +10% Attack critical multiplier<br>+12% Claw damage | +12% Claw damage |
| 836 | **Claws of the Hawk** | +52% claw damage against bleeding enemies. | +30% Claw damage, +18% Attack critical multiplier |
| 836 | **Claws of the Magpie** | +36% Claw damage, +8% Maximum life | Unchanged |
| 836 | Minors | +20% claw damage for 4 seconds after a critical strike.<br>+20% claw damage while below half life. | 2 x +12% Claw damage |
| 98 | **Cleaving** | +52% physical damage against bleeding enemies. | +34% Axe damage, +15% Bleed chance |
| 98 | **Slaughter** | +16% Attack speed | Unchanged |
| 98 | Minors | +6% Attack speed | Unchanged |
| 838 | **Clever Construction** | +58% area damage against cursed enemies. | +36% Area damage |
| 838 | **Unstable Munitions** | +58% area damage against cursed enemies. | +28% Area damage, +16% Area of effect |
| 838 | **High Explosives** | +30% Area of effect | Unchanged |
| 838 | Minors | +23% area damage for 4 seconds after using a movement skill.<br>2 x +14% Area damage<br>+10% Area of effect | 3 x +14% Area damage<br>+10% Area of effect |
| 797 | **Clever Thief** | +2.6% life leech for 4 seconds after a critical strike. | +1% Life leech, +1% Mana leech |
| 797 | Minors | 2 x +8% Maximum mana | Unchanged |
| 455 | **Cloth and Chain** | +61% armour and evasion while leeching life. | +30% Armour and evasion, +12% Elemental resistances |
| 455 | Minors | +14% Armour and evasion<br>+23% armour and evasion for 4 seconds after a critical strike. | +14% Armour and evasion<br>+5% Elemental resistances |
| 768 | **Coldhearted Calculation** | +55% cold damage against chilled enemies. | +34% Cold damage |
| 708 | **Colloidal Mixture** | +40 Life on kill, +12% Movement speed | +28% Poison damage, +18% Ailment duration |
| 406 | **Command of Steel** | +9% block chance for 4 seconds after blocking. | +6% Block chance |
| 406 | Minors | +2% Block chance | Unchanged |
| 651 | **Conjured Barrier** | +42% Slam damage, +24% Slam area | +20% Maximum energy shield, +4% Block chance |
| 651 | Minors | +23% slam damage against bleeding enemies. | +8% Maximum energy shield |
| 264 | **Contemplative Meditation** | +14% Reservation efficiency, +16% Aura effect | Unchanged |
| 264 | Minors | 2 x +4% Reservation efficiency | +4% Reservation efficiency |
| 683 | **Coordination** | +19% attack speed while leeching life. | +12% Attack speed, +12% Cast speed |
| 718 | **Cornered Prey** | +45% Bleed damage, +18% Damage over time multiplier | Unchanged |
| 718 | Minors | +14% Bleed damage<br>+23% bleed damage against rare or unique enemies. | +14% Bleed damage |
| 176 | **Crushing Reply** | +61% slam damage against bleeding enemies. | +38% Slam damage |
| 176 | Minors | +3% block chance while leeching life.<br>+23% slam damage against bleeding enemies. | +2% Block chance<br>+14% Slam damage |
| 625 | **Crystal Skin** | +52% elemental damage for 4 seconds after applying an elemental ailment. | +14% Elemental resistances, +6% Maximum life |
| 625 | Minors | +12% Fire damage<br>+12% Lightning damage<br>+12% Damage over time | 3 x +5% Maximum life |
| 598 | **Dance of Blades** | +55% melee damage while fortified. | +32% Melee damage |
| 594 | **Dark Arts** | +6% Block chance, +36% Armour | +32% Dual wield damage, +10% Attack speed while dual wielding |
| 594 | Minors | +12% Dual wield damage<br>+3% block chance for 4 seconds after blocking. | +12% Dual wield damage |
| 609 | **Dazzling Strikes** | +49% critical multiplier for 4 seconds after using a movement skill. | +28% Critical multiplier |
| 609 | Minors | +12% Critical multiplier | Unchanged |
| 537 | **Deadly Draw** | 30% increased bow damage if you used a movement skill in the last 4 seconds. | +26% Bow damage, +8% Attack speed |
| 537 | **Heavy Draw** | +52% physical damage while fortified. | +34% Bow damage, +18% Projectile speed |
| 537 | Minors | +17% melee area while leeching life.<br>+12% Bow damage | +12% Projectile damage<br>+12% Bow damage |
| 346 | **Death Attunement** | +61% totem damage while you are moving. | +30% Totem damage, +8% Cast speed |
| 346 | Minors | +14% Totem damage<br>+23% totem damage for 4 seconds after placing a totem. | +14% Totem damage |
| 259 | **Deep Breaths** | +22% Movement skill cooldown recovery | +24% Slam area, +12% Cooldown recovery |
| 259 | Minors | +14% Slam damage<br>+8% Movement skill cooldown recovery | Unchanged |
| 461 | **Defiance** | +6% Block chance, +16% Elemental resistances | Unchanged |
| 461 | Minors | +3% block chance while leeching life.<br>+2% Block chance | 2 x +2% Block chance |
| 317 | **Defiant Stand** | +55% armour and evasion while you have a Frenzy charge. | +36% Armour and evasion |
| 317 | Minors | +2% Physical damage reduction<br>+14% Armour and evasion | Unchanged |
| 545 | **Deflection** | +6% Block chance, +36% Armour | Unchanged |
| 545 | **Swagger** | +9% block chance while leeching life. | +6% Block chance |
| 545 | Minors | +3% block chance while leeching life. | +2% Block chance |
| 818 | **Depth Perception** | +44% attack critical multiplier against rare or unique enemies. | +26% Attack critical multiplier |
| 818 | Minors | +10% Attack critical multiplier | Unchanged |
| 530 | **Destructive Apparatus** | +58% area damage while a brand is attached. | +36% Area damage |
| 530 | Minors | +23% area damage for 4 seconds after using a movement skill.<br>+23% area damage while a brand is attached. | 2 x +14% Area damage |
| 647 | **Dire Torment** | +34% Critical multiplier, +2% Base critical chance | +14% Damage over time multiplier, +20% Critical multiplier |
| 274 | **Discipline and Training** | +12% Maximum life, +2% Life regeneration per second | Unchanged |
| 274 | **Precision** | +52% spell damage while a brand is attached. | +24% Attack critical multiplier, +6% Attack speed |
| 274 | Minors | +17% attack critical multiplier for 4 seconds after using a movement skill.<br>+10% Attack critical multiplier<br>2 x +5% Maximum life | 2 x +10% Attack critical multiplier<br>2 x +5% Maximum life |
| 156 | **Disemboweling** | +52% bow damage against enemies at close range. | +26% Critical multiplier, +1% Base critical chance |
| 156 | Minors | +20% critical multiplier while at maximum Power charges.<br>+12% Critical multiplier | +10% Critical multiplier<br>+12% Critical multiplier |
| 375 | **Dismembering** | +49% critical multiplier against rare or unique enemies. | +28% Critical multiplier |
| 375 | Minors | +12% Critical multiplier<br>+20% critical multiplier against rare or unique enemies. | +12% Critical multiplier<br>+10% Critical multiplier |
| 232 | **Divine Fervour** | +16% Cast speed | Unchanged |
| 232 | **Holy Dominion** | +61% totem damage while you are channelling. | +38% Totem damage |
| 232 | **Light of Divinity** | +16% Cast speed | Unchanged |
| 232 | Minors | 2 x +6% Cast speed<br>2 x +12% Elemental damage | Unchanged |
| 95 | **Divine Judgement** | +36% Elemental damage, +12% Elemental resistances | Unchanged |
| 95 | **Divine Fury** | +52% physical damage against enemies below half life. | +30% Fire damage, +8% Fire penetration |
| 95 | **Divine Wrath** | +52% physical damage while leeching life. | +30% Lightning damage, +8% Lightning penetration |
| 95 | Minors | +12% Lightning damage<br>+12% Fire damage<br>+20% elemental damage while above half mana.<br>+20% elemental damage for 4 seconds after applying an elemental ailment.<br>+12% Elemental damage<br>+20% fire damage against cursed enemies. | +12% Lightning damage<br>2 x +12% Fire damage<br>3 x +12% Elemental damage |
| 669 | **Druidic Rite** | +24% Maximum mana, +24 Mana on kill | +20% Maximum mana, +32% Mana regeneration |
| 669 | Minors | 2 x +12 Life on kill | 2 x +8% Maximum mana |
| 353 | **Eagle Eye** | +44% attack critical multiplier for 4 seconds after using a movement skill. | +26% Attack critical multiplier |
| 659 | **Efficient Explosives** | +58% area damage while channelling. | +30% Area damage, +8% Cast speed |
| 659 | Minors | +23% area damage for 4 seconds after hitting with an attack. | +14% Area damage |
| 613 | **Elder Power** | +1 Maximum power charges, +8% Wand damage per Power charge. | Unchanged |
| 613 | **Fusillade** | +19% attack speed for 4 seconds after using a movement skill. | +14% Wand attack speed, +20% Projectile speed |
| 613 | **Disintegration** | +61% wand damage for 4 seconds after applying an elemental ailment. | +34% Wand damage, +16% Critical multiplier |
| 613 | Minors | 2 x +9% Wand attack speed<br>+23% wand damage for 4 seconds after dealing damage with a different element.<br>+14% Wand damage | 2 x +9% Wand attack speed<br>+14% Wand damage |
| 245 | **Empowered Bond** | +42% Totem damage, +12% Attack speed | +30% Totem damage, +10% Totem attack and cast speed |
| 245 | Minors | +23% totem damage for 4 seconds after placing a totem. | +14% Totem damage |
| 334 | **Enigmatic Reach** | +30% Area of effect | +22% Area of effect, +16% Elemental damage |
| 334 | Minors | +10% Area of effect<br>+10% Melee area | Unchanged |
| 710 | **Entrench** | +52% spell damage against cursed enemies. | +46% Evasion |
| 710 | Minors | 2 x +12 Life on kill | 2 x +16% Evasion |
| 725 | **Entropy** | +18% Damage over time multiplier | Unchanged |
| 725 | **Will of Blades** | +49% critical multiplier while at maximum Power charges. | +28% Critical multiplier |
| 725 | **Sleight of Hand** | +52% one-handed damage against bleeding enemies. | +32% One-handed damage |
| 725 | Minors | 2 x +6% Damage over time multiplier<br>+12% One-handed damage<br>+20% one-handed damage for 4 seconds after using a movement skill.<br>+18% physical damage while leeching life.<br>+11% Physical damage | 2 x +6% Damage over time multiplier<br>2 x +12% One-handed damage<br>+12% Physical damage<br>+11% Physical damage |
| 386 | **Essence Extraction** | +40 Life on kill, +12% Movement speed | +20% Maximum mana, +20 Mana on kill |
| 767 | **Essence Sap** | +2.6% life leech for 4 seconds after a critical strike. | +1.5% Mana leech, +10% Reduced mana cost |
| 767 | Minors | +0.7% life leech against bleeding enemies.<br>+8% Maximum mana | +0.4% Mana leech |
| 791 | **Ethereal Feast** | +26% Maximum energy shield, +40% Shield recharge rate | +20% Maximum energy shield, +1% Life leech |
| 791 | Minors | 2 x +8% Maximum energy shield | Unchanged |
| 685 | **Excess Sustenance** | +55% melee damage while leeching life. | +8% Maximum life, +1.2% Life leech |
| 772 | **Expeditious Munitions** | +35% Melee area, +24% Melee damage | +30% Area damage, +12% Cooldown recovery |
| 730 | **Expert Hunter** | +29% curse effect while at maximum Power charges. | +18% Curse effect |
| 730 | Minors | +6% Curse effect | Unchanged |
| 166 | **Faith and Steel** | +67% armour while leeching life. | +32% Armour, +16% Maximum energy shield |
| 166 | Minors | 2 x +8% Maximum energy shield | Unchanged |
| 662 | **Fangs of Frost** | +55% cold damage for 4 seconds after shattering an enemy. | +28% Cold damage, +10% Cold penetration |
| 662 | Minors | +20% cold damage against chilled enemies. | +12% Cold damage |
| 649 | **Farsight** | +52% bow damage while at maximum Frenzy charges. | +30% Bow damage, +20% Projectile critical multiplier |
| 649 | Minors | +10% Attack critical multiplier<br>+17% attack critical multiplier against rare or unique enemies. | +10% Attack critical multiplier |
| 837 | **Fatal Toxins** | +61% poison damage against cursed enemies. | Unchanged |
| 837 | Minors | +23% poison damage against cursed enemies.<br>+23% poison damage for 4 seconds after inflicting a damaging ailment. | +14% Poison damage |
| 222 | **Fearsome Force** | +49% critical multiplier against enemies above 80% life. | +28% Critical multiplier |
| 222 | Minors | +20% critical multiplier against rare or unique enemies.<br>+20% critical multiplier while at maximum Power charges. | +10% Critical multiplier |
| 351 | **Feller of Foes** | +49% attack damage while fortified. | +36% Axe damage, +15% Attack critical multiplier |
| 351 | Minors | 2 x +14% Axe damage | Unchanged |
| 261 | **Fending** | +55% melee damage against enemies below half life. | +32% Melee damage |
| 261 | Minors | +20% melee damage against enemies below half life. | +12% Melee damage |
| 574 | **Fingers of Frost** | +55% cold damage against chilled enemies. | Unchanged |
| 574 | Minors | +12% Cold damage<br>+20% cold damage for 4 seconds after using a movement skill. | +12% Cold damage |
| 433 | **Fire Walker** | +55% fire damage against cursed enemies. | +30% Fire damage, +15% Ignite chance |
| 433 | **Frost Walker** | +38% Cold damage, +18% Freeze chance | Unchanged |
| 433 | **Lightning Walker** | +22% Movement skill cooldown recovery | +30% Lightning damage, +15% Shock chance |
| 433 | Minors | +12% Elemental damage<br>+8% Movement skill cooldown recovery | 2 x +12% Elemental damage |
| 784 | **Flash Freeze** | +55% cold damage against cursed enemies. | +30% Cold damage, +15% Freeze chance, +30% Cold ailment effect |
| 784 | **Winter Spirit** | +52% physical damage while fortified. | +20% Physical damage as extra cold |
| 784 | Minors | +12% Cold damage | Unchanged |
| 764 | **Fleetfoot** | +22% Movement skill cooldown recovery | Unchanged |
| 764 | Minors | +4% Movement speed<br>+8% Movement skill cooldown recovery | +4% Movement speed |
| 242 | **Flow of Battle** | +14% Attack speed, +20% Melee area | Unchanged |
| 242 | **Cruel Retort** | +10% block chance for 4 seconds after hitting a rare or unique enemy. | +6% Block chance |
| 242 | Minors | +3% block chance while you have a Frenzy charge.<br>+2% Block chance | 2 x +2% Block chance |
| 803 | **Force Shaper** | +52% physical damage for 4 seconds after using a movement skill. | +32% Physical damage |
| 521 | **Forceful Skewering** | +58% attack physical damage against bleeding enemies. | +36% Attack physical damage |
| 780 | **Forces of Nature** | +52% elemental damage while above half mana. | +32% Elemental damage |
| 506 | **Fury Bolts** | +32% Projectile damage, +26% Projectile speed | Unchanged |
| 506 | Minors | +20% projectile damage for 4 seconds after a critical strike.<br>+12% Projectile damage | 2 x +12% Projectile damage |
| 149 | **Galvanic Hammer** | +44% attack critical multiplier against enemies above 80% life. | +24% Mace damage, +20% Attack critical multiplier |
| 149 | **Pain Forger** | +58% mace damage against bleeding enemies. | +36% Mace damage |
| 149 | Minors | +14% Mace damage | Unchanged |
| 614 | **Glacial Cage** | +38% Cold damage, +32% Damage against chilled foes | Unchanged |
| 614 | **Winter's Embrace** | +55% cold damage for 4 seconds after using a movement skill. | +30% Cold damage, +15% Freeze chance |
| 555 | **Gladiator's Perseverance** | +19% attack speed for 4 seconds after blocking. | +1.2% Life leech, +8% Attack speed |
| 555 | Minors | +0.7% life leech against rare or unique enemies.<br>+0.4% Life leech | +0.4% Life leech |
| 305 | **Glory of Command** | +44% attack critical multiplier for 4 seconds after using a movement skill. | +26% Attack critical multiplier |
| 305 | Minors | +17% attack critical multiplier while at maximum Power charges.<br>+10% Attack critical multiplier | 2 x +10% Attack critical multiplier |
| 532 | **Golem Commander** | +61% totem damage for 4 seconds after placing a totem. | +38% Totem damage |
| 532 | Minors | +23% totem damage while you are moving. | +14% Totem damage |
| 254 | **Goliath** | +61% slam damage against enemies below half life. | +38% Slam damage |
| 254 | Minors | +14% Slam damage<br>+23% slam damage while leeching life. | 2 x +14% Slam damage |
| 770 | **Growth and Decay** | +55% damage over time for 4 seconds after a critical strike. | +34% Damage over time |
| 770 | Minors | +5% Maximum life<br>+6% Damage over time multiplier | +6% Damage over time |
| 152 | **Harpooner** | +1 Chain | +32% Two-handed damage, +20% Melee area |
| 152 | Minors | +14% Two-handed damage | Unchanged |
| 551 | **Harsh Lessons** | +55% damage over time against cursed enemies. | +34% Damage over time |
| 551 | Minors | +12% Damage over time<br>+20% damage over time for 4 seconds after a critical strike. | 2 x +12% Damage over time |
| 239 | **Harvester of Foes** | +52% physical damage against bleeding enemies. | +30% Axe damage, +8% Attack speed |
| 359 | **Hasty Demise** | +55% damage over time for 4 seconds after inflicting a damaging ailment. | +26% Damage over time, +10% Faster ailments |
| 572 | **Hatchet Master** | +49% attack damage against rare or unique enemies. | +32% Axe damage, +8% Attack speed |
| 377 | **Heart of Darkness** | Poison deals 35% more damage to enemies affected by a curse. | Unchanged |
| 377 | **Corruption** | +55% chaos damage for 4 seconds after applying a curse. | +28% Chaos damage, +8% Chaos penetration |
| 377 | Minors | +20% chaos damage against enemies affected by damage over time.<br>+12% Chaos damage<br>+20% chaos damage against poisoned enemies. | 3 x +12% Chaos damage |
| 675 | **Heart of Oak** | +10% Maximum life, Recover 4% life when you evade a hit, once per second. | Unchanged |
| 675 | **Primal Spirit** | +24% Maximum mana, +24 Mana on kill | +18% Maximum mana, +24 Intelligence |
| 675 | Minors | 2 x +12 Life on kill<br>+5% Maximum life<br>+16% Evasion | Unchanged |
| 280 | **Heart of the Warrior** | +2% Maximum life per Endurance charge. | Unchanged |
| 280 | **Versatility** | +22% Movement skill cooldown recovery | +24 Dexterity, +24 Intelligence, +6% Attack speed |
| 280 | Minors | +8% Movement skill cooldown recovery<br>+17% attack critical multiplier while at maximum Power charges.<br>2 x +5% Maximum life | +8% Movement skill cooldown recovery<br>+10% Attack critical multiplier<br>2 x +5% Maximum life |
| 812 | **Heartseeker** | +49% critical multiplier while at maximum Power charges. | +28% Critical multiplier |
| 812 | Minors | +12% Critical multiplier | Unchanged |
| 414 | **Hematophagy** | +2.6% life leech against bleeding enemies. | Unchanged |
| 414 | Minors | +0.7% life leech against rare or unique enemies.<br>+0.7% life leech for 4 seconds after a critical strike. | 2 x +0.4% Life leech |
| 794 | **Herbalism** | +12% Maximum life, +12 Life on hit | +12% Maximum life, +1% Life regeneration per second |
| 794 | Minors | 2 x +5% Maximum life | Unchanged |
| 695 | **High Voltage** | +49% critical multiplier against enemies above 80% life. | +28% Critical multiplier |
| 695 | Minors | +20% critical multiplier against enemies above 80% life. | +10% Critical multiplier |
| 524 | **Hired Killer** | +12% Maximum life, +12 Life on hit | +8% Maximum life, +18% Critical multiplier |
| 174 | **Holy Fire** | +55% fire damage for 4 seconds after igniting an enemy. | +34% Fire damage |
| 174 | Minors | +12% Fire damage<br>+20% fire damage against cursed enemies. | 2 x +12% Fire damage |
| 778 | **Hunter's Gambit** | +38% Chaos damage, +10% Chaos penetration | +24% Projectile damage, +10% Chaos penetration |
| 778 | Minors | +12% Chaos damage<br>+14% Poison damage, +10% Bow damage | Unchanged |
| 121 | **Indiscriminate Revenge** | +51% melee area for 4 seconds after using a movement skill. | +30% Melee area |
| 121 | Minors | +17% melee area for 4 seconds after a critical strike. | +10% Melee area |
| 559 | **Indomitable Army** | +44% Armour, +5% Block chance | Unchanged |
| 559 | Minors | +23% totem damage while you are moving.<br>+16% Armour | +14% Totem damage<br>+16% Armour |
| 177 | **Inexorable** | +1 Maximum endurance charges, +12 Life on block per Endurance charge. | Unchanged |
| 177 | Minors | +26% armour while you have a Frenzy charge. | +16% Armour |
| 388 | **Inspiring Bond** | +26% Maximum energy shield, +18% Maximum mana | Unchanged |
| 388 | Minors | +20% spell damage against cursed enemies. | +12% Spell damage |
| 728 | **Instinct** | +36% Spell damage, +10% Elemental penetration | +30% Evasion, +16% Maximum energy shield |
| 728 | Minors | +8% Maximum energy shield | Unchanged |
| 763 | **Intuition** | +36% Spell damage, +10% Elemental penetration | +24% Elemental damage with attacks, +10% Elemental penetration |
| 805 | **Inveterate** | +52% spell damage for 4 seconds after using a movement skill. | +36% Evasion, +4% Dodge chance |
| 805 | Minors | +16% Evasion | Unchanged |
| 160 | **Juggernaut** | +67% armour for 4 seconds after blocking. | +36% Armour, +6% Maximum life |
| 160 | Minors | +2% Physical damage reduction<br>+16% Armour | Unchanged |
| 378 | **Last Rites** | +29% curse effect against bosses. | +16% Curse effect, +18% Skill duration |
| 378 | Minors | 2 x +6% Curse effect | Unchanged |
| 153 | **Lava Lash** | +38% Fire damage, +12% Fire penetration | Unchanged |
| 153 | **Settling Ash** | +55% fire damage for 4 seconds after igniting an enemy. | +34% Fire damage |
| 153 | **Concussive Force** | Your first slam after a dash deals 35% more damage. | Unchanged |
| 153 | Minors | +12% Fire damage<br>2 x +14% Slam damage | Unchanged |
| 529 | **Leadership** | +51% melee area for 4 seconds after hitting a rare or unique enemy. | +30% Melee area |
| 752 | **Lethality** | +34% Critical multiplier, +10% Attack and cast speed | +30% Projectile critical multiplier, +20% Projectile damage |
| 752 | Minors | +12% Critical multiplier<br>+20% critical multiplier for 4 seconds after using a movement skill. | +12% Critical multiplier<br>+10% Critical multiplier |
| 740 | **Life Raker** | +19% attack speed for 4 seconds after a critical strike. | +1% Life leech, +10% Attack speed |
| 740 | Minors | +4% Attack speed | Unchanged |
| 753 | **Longshot** | +36% Projectile damage, +1 Projectile pierces | +30% Projectile speed, Up to +60% projectile hit damage at 700 units, +1 Projectile pierces |
| 753 | **Adjacent Animosity** | +52% projectile damage for 4 seconds after using a movement skill. | -20% Projectile speed, +50% Projectile damage |
| 753 | Minors | +20% projectile damage against rare or unique enemies. | +12% Projectile damage |
| 192 | **Lust for Carnage** | +13% Attack speed, +24% Melee damage | Unchanged |
| 192 | Minors | +7% attack speed while leeching life. | +4% Attack speed |
| 515 | **Malicious Intent** | 40% increased spell damage against cursed enemies. | Unchanged |
| 515 | Minors | +10% curse effect while at maximum Power charges.<br>+6% Curse effect | +6% Curse effect |
| 834 | **Mark the Prey** | +20% Curse effect, +25% Poison chance | Unchanged |
| 834 | Minors | +10% curse effect while a brand is attached. | +6% Curse effect |
| 644 | **Marked for Death** | +29% curse effect while a brand is attached. | +18% Curse effect |
| 374 | **Martial Experience** | +16% Attack speed | Unchanged |
| 374 | Minors | +23% two-handed damage against rare or unique enemies.<br>+6% Attack speed | +14% Two-handed damage<br>+6% Attack speed |
| 844 | **Master Fletcher** | Fire one additional arrow while at maximum Frenzy charges. | Unchanged |
| 844 | **King of the Hill** | Bow critical hits against slowed enemies deal 40% more damage. | Unchanged |
| 844 | Minors | +12% Bow damage<br>+4% Attack speed<br>+20% bow damage for 4 seconds after using a movement skill. | 2 x +12% Bow damage<br>+4% Attack speed |
| 777 | **Master of Blades** | +64% armour for 4 seconds after hitting a rare or unique enemy. | +28% Sword damage, +4% Block chance |
| 180 | **Measured Fury** | +38% Melee damage, +24% Melee area | Unchanged |
| 180 | Minors | +12% Melee damage<br>+23% slam damage against enemies below half life. | +12% Melee damage<br>+14% Slam damage |
| 382 | **Merciless Skewering** | +58% attack physical damage for 4 seconds after using a movement skill. | +36% Attack physical damage |
| 382 | Minors | +18% physical damage for 4 seconds after using a movement skill.<br>+21% attack physical damage against enemies below half life. | +12% Physical damage<br>+12% Attack physical damage |
| 493 | **Mystic Bulwark** | +6% Block chance, +65 Life on block | Unchanged |
| 493 | **Prodigal Perfection** | +24% Maximum mana, +12% Reduced mana cost | Unchanged |
| 493 | Minors | +3% block chance for 4 seconds after hitting a rare or unique enemy.<br>+8% Maximum mana | +2% Block chance<br>+8% Maximum mana |
| 697 | **Mysticism** | +38% Dual wield damage, +24% Melee area | +28% Dual wield damage, +18% Elemental damage with attacks |
| 697 | Minors | +20% dual wield damage against bleeding enemies.<br>+4% Movement speed | +12% Dual wield damage<br>+4% Movement speed |
| 184 | **Natural Authority** | +61% slam damage against bleeding enemies. | +38% Slam damage |
| 184 | **Escalation** | +42% Slam damage, +24% Physical damage against bosses | Unchanged |
| 184 | Minors | +10% Melee area<br>+14% Slam damage | Unchanged |
| 694 | **Nightstalker** | +55% dagger damage for 4 seconds after using a movement skill. | +36% Dagger damage |
| 694 | Minors | +23% dagger damage while at maximum Power charges.<br>+23% dagger damage against rare or unique enemies. | 2 x +14% Dagger damage |
| 185 | **Nomadic Teachings** | +36% Elemental damage, +12% Elemental resistances | +32% Armour, +12% Elemental resistances |
| 185 | Minors | +20% cold damage for 4 seconds after shattering an enemy.<br>+12% Fire damage<br>+20% lightning damage for 4 seconds after casting a spell. | +12% Cold damage<br>+12% Fire damage<br>+12% Lightning damage |
| 774 | **Overprepared** | +58% area damage for 4 seconds after using a movement skill. | +36% Area damage |
| 774 | Minors | +14% Area damage | Unchanged |
| 779 | **Perfectionist** | +17% movement speed for 4 seconds after hitting a rare or unique enemy. | +10% Movement speed |
| 749 | **Poisonous Fangs** | +61% poison damage against rare or unique enemies. | +32% Poison damage, +20% Poison chance |
| 749 | Minors | +12% Claw damage<br>+4% Attack speed | Unchanged |
| 505 | **Potent Connections** | +17% movement speed for 4 seconds after using a movement skill. | +10% Movement speed |
| 408 | **Prepared Response** | +10% block chance for 4 seconds after a critical strike. | +6% Block chance |
| 408 | Minors | +2% Block chance<br>+3% block chance for 4 seconds after using a movement skill. | 2 x +2% Block chance |
| 492 | **Presage** | +35% Melee area, +12% Attack speed | +10% Reservation efficiency, +20% Skill duration |
| 492 | **Discord Artisan** | +14% Reservation efficiency, +16% Aura effect | Unchanged |
| 492 | Minors | 2 x +4% Reservation efficiency | Unchanged |
| 787 | **Primeval Force** | +40 Life on kill, +12% Movement speed | +34% Elemental damage with attacks, +8% Attack speed |
| 787 | Minors | +12% Elemental damage<br>+20% damage over time against rare or unique enemies. | +12% Elemental damage with attacks |
| 356 | **Prism Weave** | +19% attack speed for 4 seconds after hitting a rare or unique enemy. | +30% Wand damage, +10% Wand attack speed |
| 356 | Minors | +9% Wand attack speed<br>+14% Wand damage | Unchanged |
| 349 | **Prismatic Skin** | +36% Elemental damage, +10% Elemental penetration | +3% Maximum elemental resistances |
| 349 | Minors | +12% Cold damage<br>+20% fire damage against burning enemies.<br>+12% Elemental damage | +2% Maximum lightning resistance<br>+2% Maximum fire resistance<br>+2% Maximum cold resistance |
| 714 | **Quickstep** | +1 Maximum frenzy charges, +5% Dash cooldown recovery per Frenzy charge. | Unchanged |
| 714 | **One With Nature** | +52% elemental damage against cursed enemies. | +30% Elemental damage with attacks, +10% Elemental resistances |
| 714 | Minors | +7% movement speed for 4 seconds after blocking.<br>+4% Movement speed<br>+12% Elemental damage<br>+20% elemental damage against cursed enemies. | 2 x +4% Movement speed<br>2 x +12% Elemental damage |
| 390 | **Rallying Icon** | +55% armour and evasion for 4 seconds after hitting a rare or unique enemy. | +36% Armour and evasion |
| 409 | **Rampart** | +1 Maximum endurance charges, +1% Block chance per Endurance charge. | Unchanged |
| 409 | Minors | +23% slam damage against rare or unique enemies.<br>+14% Armour and evasion | +2% Physical damage reduction<br>+14% Armour and evasion |
| 556 | **Ravenous Horde** | +12% Movement speed, +5% Dodge chance | +12% Totem attack and cast speed, +8% Movement speed |
| 556 | Minors | +23% totem damage while you are channelling. | +14% Totem damage |
| 809 | **Relentless Pursuit** | +13% Attack speed, +24% Melee damage | +30% Chaos damage, +8% Attack speed |
| 809 | Minors | 2 x +6% Curse effect | +12% Chaos damage<br>+14% Poison damage |
| 688 | **Replenishing Remedies** | +40 Life on kill, +12% Movement speed | +2% Life regeneration per second, +30 Life on kill |
| 688 | Minors | 2 x +12 Life on kill | Unchanged |
| 447 | **Retaliation** | +7% Block chance, +16% Elemental resistances | Unchanged |
| 447 | **Testudo** | +10% Damage after blocking per Endurance charge. | Unchanged |
| 447 | Minors | +3% block chance for 4 seconds after hitting a rare or unique enemy. | +2% Block chance |
| 495 | **Revelry** | +24% Maximum mana, +12% Reduced mana cost | Unchanged |
| 495 | Minors | 2 x +10% Melee area | 2 x +8% Maximum mana |
| 733 | **Revenge of the Hunted** | +67% evasion for 4 seconds after hitting a rare or unique enemy. | +36% Evasion, +6% Maximum life |
| 733 | Minors | +16% Evasion<br>+26% evasion for 4 seconds after a critical strike. | 2 x +16% Evasion |
| 418 | **Ribcage Crusher** | +34% Attack damage, +12% Attack speed | Unchanged |
| 418 | Minors | +4% Attack speed<br>+17% melee area for 4 seconds after using a movement skill. | +4% Attack speed<br>+10% Melee area |
| 122 | **Righteous Army** | +42% Totem damage, +24% Physical damage against bosses | +30% Totem damage, +6% Maximum life |
| 122 | **Redemption** | +61% totem damage against cursed enemies. | +38% Totem damage |
| 122 | **Spiritual Aid** | +42% Totem damage, +12% Attack speed | +30% Totem damage, +8% Attack and cast speed |
| 122 | Minors | +23% totem damage while you are moving.<br>2 x +14% Totem damage<br>+23% totem damage while you are channelling. | 4 x +14% Totem damage |
| 257 | **Righteous Fury** | +55% melee damage for 4 seconds after using a movement skill. | +32% Melee damage |
| 427 | **Roaring Challenge** | +61% slam damage while fortified. | +38% Slam damage |
| 427 | Minors | +14% Slam damage<br>+23% slam damage for 4 seconds after using a movement skill. | 2 x +14% Slam damage |
| 724 | **Saboteur** | +40% Area damage, +16% Cooldown recovery | Unchanged |
| 724 | **Assassination** | +49% critical multiplier against rare or unique enemies. | +28% Critical multiplier |
| 724 | **Elemental Focus** | +52% elemental damage for 4 seconds after applying an elemental ailment. | +32% Elemental damage |
| 724 | Minors | +20% critical multiplier for 4 seconds after using a movement skill.<br>+20% critical multiplier against enemies above 80% life.<br>2 x +12% Elemental damage<br>2 x +14% Area damage | 2 x +10% Critical multiplier<br>2 x +12% Elemental damage<br>2 x +14% Area damage |
| 289 | **Sacrifice** | +12% Maximum life, +2% Life regeneration per second | Unchanged |
| 289 | Minors | 2 x +14% Totem damage | 2 x +5% Maximum life |
| 201 | **Safeguard** | +6% Block chance, +40% Shield armour | Unchanged |
| 201 | Minors | +3% block chance while you have a Frenzy charge.<br>+2% Block chance | +2% Block chance, +40% Shield armour |
| 275 | **Sanctity** | +67% armour for 4 seconds after hitting a rare or unique enemy. | +30% Armour, +1% Life regeneration per second |
| 231 | **Sanctuary** | +9% block chance for 4 seconds after a critical strike. | +6% Block chance |
| 231 | Minors | 2 x +2% Block chance | Unchanged |
| 165 | **Sanctum of Thought** | +49% critical multiplier for 4 seconds after using a movement skill. | +20% Maximum energy shield, +30% Shield recharge rate |
| 165 | Minors | 2 x +8% Maximum energy shield | Unchanged |
| 568 | **Savage Skewering** | +58% attack physical damage against rare or unique enemies. | +36% Attack physical damage |
| 568 | Minors | +21% attack physical damage while fortified. | +12% Attack physical damage |
| 588 | **Searing Heat** | +55% fire damage while a fire aura is active. | +34% Fire damage |
| 588 | Minors | +20% fire damage against cursed enemies.<br>+20% fire damage for 4 seconds after igniting an enemy. | 2 x +12% Fire damage |
| 808 | **Season of Ice** | +55% cold damage for 4 seconds after using a movement skill. | +28% Cold damage, +18% Freeze chance |
| 808 | Minors | +20% cold damage against cursed enemies.<br>+12% Cold damage | 2 x +12% Cold damage |
| 538 | **Seasoned Swordplay** | +55% sword damage against bleeding enemies. | +36% Sword damage |
| 538 | Minors | +12% Melee damage<br>+7% attack speed for 4 seconds after a critical strike. | +12% Melee damage<br>+4% Attack speed |
| 483 | **Sentinel** | +67% armour for 4 seconds after using a movement skill. | +44% Armour |
| 307 | **Serpent Stance** | +61% staff damage for 4 seconds after applying an elemental ailment. | +38% Staff damage |
| 307 | Minors | +23% staff damage while above half mana. | +14% Staff damage |
| 750 | **Serpentine Spellslinger** | +1 Chain | +26% Poison damage, +10% Cast speed |
| 750 | Minors | +23% poison damage for 4 seconds after a critical strike.<br>+23% poison damage for 4 seconds after inflicting a damaging ailment. | 2 x +14% Poison damage |
| 399 | **Shaman's Dominion** | +61% totem damage against cursed enemies. | Unchanged |
| 399 | Minors | +12% Critical multiplier<br>+20% critical multiplier against rare or unique enemies. | +12% Critical multiplier |
| 150 | **Shining Justice** | +44% attack critical multiplier against enemies above 80% life. | +26% Attack critical multiplier |
| 150 | Minors | 2 x +10% Attack critical multiplier | Unchanged |
| 785 | **Silent Steps** | +22% Movement skill cooldown recovery | +28% Evasion, +8% Movement speed |
| 785 | Minors | +26% evasion for 4 seconds after using a movement skill.<br>+8% Movement skill cooldown recovery | +16% Evasion<br>+8% Movement skill cooldown recovery |
| 429 | **Skittering Runes** | Cursed enemies spread their curses on death to enemies within melee range. | Unchanged |
| 429 | Minors | +17% melee area for 4 seconds after hitting a rare or unique enemy.<br>+4% Reservation efficiency | +6% Curse effect<br>+4% Reservation efficiency |
| 105 | **Smashing Strikes** | +49% attack damage for 4 seconds after using a movement skill. | +30% Staff damage, +8% Attack speed |
| 105 | **Counterweight** | +42% Staff damage, +14% Cooldown recovery | Unchanged |
| 105 | **Whirling Barrier** | +6% Block chance, +36% Armour | Unchanged |
| 105 | Minors | +3% block chance for 4 seconds after a critical strike.<br>+23% staff damage against cursed enemies.<br>+14% Staff damage<br>+23% slam damage while leeching life. | +2% Block chance<br>2 x +14% Staff damage<br>+14% Slam damage |
| 702 | **Snowforged** | +55% fire damage against burning enemies. | +34% Fire damage |
| 702 | Minors | +12% Fire damage<br>+20% fire damage while a fire aura is active. | 2 x +12% Fire damage |
| 293 | **Soul of Steel** | +67% armour while you have a Frenzy charge. | +40% Armour, +3% Physical reduction |
| 175 | **Sovereignty** | +14% Reservation efficiency, +16% Aura effect | Unchanged |
| 175 | Minors | +10% Melee area<br>+4% Reservation efficiency | +5% Aura effect<br>+4% Reservation efficiency |
| 227 | **Spiked Bulwark** | +46% Armour, +4% Physical reduction | Unchanged |
| 227 | **Robust** | +67% armour for 4 seconds after a critical strike. | +44% Armour |
| 227 | **Diamond Skin** | +52% elemental damage while above half mana. | +28% Armour, +12% Elemental resistances |
| 227 | Minors | 2 x +12% Elemental damage<br>+26% armour for 4 seconds after a critical strike.<br>+5% Maximum life | 2 x +12% Elemental damage<br>+16% Armour<br>+5% Maximum life |
| 219 | **Spinecruncher** | +52% physical damage against rare or unique enemies. | +32% Physical damage |
| 219 | Minors | +23% slam damage against rare or unique enemies.<br>+14% Slam damage | 2 x +14% Slam damage |
| 412 | **Spirit of War** | +1.5% Mana leech, +12% Attack speed | Unchanged |
| 412 | Minors | +12% Melee damage<br>+20% melee damage while leeching life. | 2 x +12% Melee damage |
| 554 | **Static Blows** | +38% Lightning damage, +12% Lightning penetration | Unchanged |
| 554 | Minors | +20% lightning damage for 4 seconds after a critical strike. | +12% Lightning damage |
| 251 | **Steadfast** | +55% armour and evasion for 4 seconds after using a movement skill. | +30% Armour and evasion, +2% Physical reduction |
| 251 | Minors | +2% Physical damage reduction<br>+14% Armour and evasion | Unchanged |
| 230 | **Steelwood Stance** | +49% attack damage against bleeding enemies. | +28% Staff damage, +5% Block chance with a staff |
| 230 | Minors | +2% Block chance<br>+14% Staff damage | Unchanged |
| 288 | **Storm Weaver** | +1 Chain | Unchanged |
| 288 | Minors | +12% Cold damage<br>+20% lightning damage for 4 seconds after a critical strike. | +12% Cold damage, +12% Lightning damage |
| 726 | **Successive Detonations** | +49% critical multiplier for 4 seconds after using a movement skill. | +28% Critical multiplier |
| 726 | Minors | +12% Critical multiplier<br>+20% critical multiplier against enemies above 80% life. | +12% Critical multiplier<br>+10% Critical multiplier |
| 599 | **Surveillance** | +19% attack speed while you have a Frenzy charge. | +12% Attack speed |
| 793 | **Survivalist** | +67% evasion for 4 seconds after using a movement skill. | +32% Evasion, +12% Elemental resistances |
| 793 | Minors | +3% Dodge chance | Unchanged |
| 804 | **Swift Venoms** | +16% Attack speed | Unchanged |
| 804 | Minors | +14% Poison damage<br>+6% Attack speed | +4% Attack speed |
| 689 | **Taste for Blood** | +2.6% life leech against bleeding enemies. | +1.6% Life leech |
| 590 | **Tempest Blast** | +1 Chain | +1 Chain, +15% Projectile speed |
| 590 | Minors | +11% Physical damage<br>+7% attack speed for 4 seconds after blocking. | +12% Projectile damage<br>+4% Attack speed |
| 657 | **Thick Skin** | +10% Maximum life, Regenerate 2% of maximum life per second while you are leeching. | Unchanged |
| 657 | Life Mastery #91484 | None | Choose one Life effect after allocating Thick Skin |
| 657 | Minors | +20% damage over time for 4 seconds after a critical strike.<br>+20% damage over time against cursed enemies. | 2 x +5% Maximum life |
| 507 | **Thrill Killer** | +24% Maximum mana, +24 Mana on kill | Unchanged |
| 507 | Minors | 2 x +8% Maximum mana | +8% Maximum mana |
| 831 | **Thrill of Battle** | +24% Maximum mana, +40% Mana regeneration | +14% Reservation efficiency |
| 831 | Minors | +20% melee damage while fortified.<br>+12% Melee damage | 2 x +8% Maximum mana |
| 611 | **Throatseeker** | +49% critical multiplier against rare or unique enemies. | +28% Critical multiplier |
| 191 | **Tireless** | +12% Maximum life, +45 Life on kill | +10% Maximum life, +10% Reduced mana cost |
| 512 | **Titanic Impacts** | +61% two-handed damage against bleeding enemies. | +38% Two-handed damage |
| 512 | Minors | +10% Attack critical multiplier | Unchanged |
| 621 | **Tolerance** | +20% Chaos resistance, +36% Armour | +18% Chaos resistance, +18% Critical multiplier |
| 621 | Minors | 2 x +6% Chaos resistance<br>+23% poison damage against rare or unique enemies. | 2 x +6% Chaos resistance |
| 246 | **Trial of the Faith** | +9% block chance for 4 seconds after blocking. | +5% Block chance, +40 Life on block |
| 290 | **Tribal Fury** | +1 Additional melee targets, +25% Melee area | Unchanged |
| 290 | Minors | +20% melee damage against enemies below half life. | +12% Melee damage |
| 843 | **Trick Shot** | +1 Chain | +1 Chain, +15% Projectile speed |
| 843 | **Split Shot** | +1 Chain | +1 Chain, +16% Projectile damage |
| 843 | **Piercing Shots** | +2 Projectile pierces, +32% Projectile damage | Unchanged |
| 843 | Minors | 2 x +20% projectile damage against enemies at close range.<br>+20% projectile damage while at maximum Frenzy charges. | 3 x +12% Projectile damage |
| 682 | **Trickery** | +49% critical multiplier against enemies above 80% life. | +28% Critical multiplier, +20 Dexterity, +20 Intelligence |
| 745 | **Twin Terrors** | +38% Dual wield damage, +12% Attack speed while dual wielding | Unchanged |
| 745 | Minors | +20% dual wield damage for 4 seconds after using a movement skill. | +12% Dual wield damage |
| 605 | **Undertaker** | +61% totem damage while you are moving. | +28% Totem damage, +18% Skill duration |
| 605 | Minors | 2 x +14% Totem damage | +14% Totem damage |
| 296 | **Unfaltering** | +61% slam damage for 4 seconds after using a movement skill. | +38% Slam damage |
| 296 | Minors | +23% slam damage against enemies below half life. | +14% Slam damage |
| 544 | **Vampirism** | +12% Maximum life, +2% Life regeneration per second | +10% Maximum life, +1.2% Life leech |
| 168 | **Vanquisher** | +52% physical damage for 4 seconds after using a movement skill. | +32% Physical damage |
| 168 | Minors | +11% Physical damage<br>+18% physical damage against rare or unique enemies. | +11% Physical damage<br>+12% Physical damage |
| 402 | **Vengeance** | +49% melee damage for 4 seconds after using a movement skill. | +32% Melee damage |
| 402 | Minors | +12% Melee damage<br>+20% melee damage for 4 seconds after using a movement skill. | 2 x +12% Melee damage |
| 404 | **Veteran Soldier** | +36% Physical damage, +24% Physical damage against bosses | Unchanged |
| 404 | **Relentless** | +42% Slam damage, +24% Slam area | Unchanged |
| 404 | Minors | +18% physical damage against enemies below half life. | +12% Physical damage |
| 194 | **Veteran's Wrath** | +49% melee damage against bleeding enemies. | Unchanged |
| 194 | Minors | +20% melee damage while leeching life.<br>+20% melee damage against bleeding enemies. | 2 x +12% Melee damage |
| 566 | **Vitality Void** | +2.6% life leech against rare or unique enemies. | +1.5% Life leech, +6% Maximum life |
| 566 | **Spirit Void** | Leech 1% of attack damage as mana. Mana leech is instant. | Unchanged |
| 566 | Minors | +0.4% Life leech | Unchanged |
| 828 | **Volatile Mines** | +40% Area damage, +10% Elemental penetration | Unchanged |
| 828 | **Devastating Devices** | +49% critical multiplier while at maximum Power charges. | +28% Critical multiplier |
| 828 | **Explosive Elements** | +58% area damage for 4 seconds after hitting with an attack. | +24% Area damage, +20% Lightning damage |
| 828 | Minors | 2 x +23% area damage while channelling.<br>+23% area damage against cursed enemies.<br>+12% Critical multiplier | 3 x +14% Area damage<br>+12% Critical multiplier |
| 211 | **Wall of Steel** | +9% block chance for 4 seconds after using a movement skill. | +5% Block chance, +24% Armour |
| 211 | Minors | 2 x +2% Block chance | Unchanged |
| 519 | **Wandslinger** | +16% Attack speed | +16% Wand attack speed, +24% Wand damage |
| 281 | **Warrior's Blood** | +61% slam damage against rare or unique enemies. | +38% Slam damage |
| 827 | **Watchtowers** | +42% Totem damage, +12% Attack speed | Unchanged |
| 827 | Minors | +23% totem damage against cursed enemies.<br>+23% totem damage for 4 seconds after placing a totem. | +14% Totem damage |
| 747 | **Weapon Artistry** | +6% Block chance, +36% Armour | Unchanged |
| 747 | Minors | +12% Melee damage<br>+20% melee damage while fortified. | 2 x +12% Melee damage |
| 604 | **Weathered Hunter** | +44% attack critical multiplier while at maximum Power charges. | +26% Attack critical multiplier |
| 735 | **Whispers of Doom** | +1 Maximum curses | Unchanged |
| 735 | Minors | 3 x +6% Curse effect<br>+17% melee area for 4 seconds after a critical strike.<br>+4% Reservation efficiency | 4 x +6% Curse effect<br>+4% Reservation efficiency |
| 392 | **Wicked Blade** | +45% Bleed damage, +25% Bleed chance | Unchanged |
| 392 | Minors | +23% bleed damage for 4 seconds after inflicting a damaging ailment. | +14% Bleed damage |

### Unchanged groups

| Group | Notable | Before | After |
| --- | --- | --- | --- |
| 612 | **Alacrity** | +36 Dexterity, +5% Dodge chance | Unchanged |
| 496 | **Ambidexterity** | Gain 25% more off-hand damage for 3 seconds after a main-hand critical hit. | Unchanged |
| 496 | **Blade Barrier** | +10% Block chance while dual wielding, +26% Dual wield damage | Unchanged |
| 496 | Minors | +2% Block chance | Unchanged |
| 225 | **Ancestral Knowledge** | +36 Intelligence, +24 Mana on kill | Unchanged |
| 158 | **Arcane Capacitor** | +1 Maximum power charges, +5% Maximum mana per Power charge. | Unchanged |
| 158 | Minors | 2 x +8% Maximum mana | Unchanged |
| 620 | **Arcane Expanse** | +5% Spell area per Power charge. | Unchanged |
| 517 | **Arcane Focus** | While channelling, gain 5% damage reduction per stage, up to 25%. | Unchanged |
| 517 | **Arcane Will** | +2% Reduced mana cost per Power charge. | Unchanged |
| 517 | Minors | +8% Maximum energy shield<br>+8% Maximum mana | Unchanged |
| 198 | **Arcane Potency** | +2% Elemental penetration per Power charge. | Unchanged |
| 198 | Minors | +12% Critical multiplier | Unchanged |
| 501 | **Art of the Gladiator** | +16% Attack speed, +10% Movement speed | Unchanged |
| 179 | **As The Mountain** | +6% Block chance, +16% Elemental resistances | Unchanged |
| 179 | Minors | +2% Block chance | Unchanged |
| 345 | **Asylum** | +20% Chaos resistance, +7% Maximum life | Unchanged |
| 786 | **Atrophy** | +18% Damage over time multiplier | Unchanged |
| 358 | **Bastion Breaker** | +36% Physical damage, +28% Physical critical multiplier | Unchanged |
| 358 | Minors | +11% Physical damage | Unchanged |
| 448 | **Battle Rouse** | +24% Maximum mana, +40% Mana regeneration | Unchanged |
| 448 | Minors | 2 x +8% Maximum mana | Unchanged |
| 610 | **Beef** | +36 Strength, +6% Maximum life | Unchanged |
| 424 | **Berserking** | +16% Attack speed | Unchanged |
| 661 | **Blast Waves** | +30% Area of effect | Unchanged |
| 661 | Minors | +10% Area of effect | Unchanged |
| 801 | **Blood Drinker** | +12% Maximum life, +45 Life on kill | Unchanged |
| 801 | Minors | 2 x +5% Maximum life | Unchanged |
| 706 | **Blood Siphon** | +10% Maximum life, Recover 2% life on a critical strike, up to 3 times per second. | Unchanged |
| 256 | **Bloodless** | +10% Maximum life, Recover 2% life when you inflict bleeding, once per second. | Unchanged |
| 256 | Minors | 2 x +5% Maximum life | Unchanged |
| 279 | **Born to Fight** | +16% Attack speed | Unchanged |
| 396 | **Brand Equity** | One additional brand can attach to the same enemy. | Unchanged |
| 396 | Minors | 2 x +14% Brand damage | Unchanged |
| 474 | **Bravery** | +7% Physical damage per Endurance charge. | Unchanged |
| 474 | **Mana Flows** | +24% Maximum mana, +24 Mana on kill | Unchanged |
| 474 | Minors | 2 x +5% Maximum life<br>2 x +8% Maximum mana | Unchanged |
| 464 | **Breath of Lightning** | +55% lightning damage against shocked enemies. | Unchanged |
| 464 | **Heart of Thunder** | +7% Shock effect per Power charge. | Unchanged |
| 464 | Minors | +12% Lightning damage | Unchanged |
| 252 | **Brink of Death** | +10% Maximum life, Regenerate 4% of maximum life per second while below half life. | Unchanged |
| 252 | Minors | +5% Maximum life | Unchanged |
| 352 | **Brinkmanship** | +30% Area of effect | Unchanged |
| 195 | **Careful Counterattack** | +38% Melee damage, +10% Attack speed | Unchanged |
| 195 | Minors | 2 x +2% Block chance | Unchanged |
| 238 | **Cauterisation** | +45% Bleed damage, +18% Damage over time multiplier | Unchanged |
| 238 | Minors | +14% Bleed damage | Unchanged |
| 636 | **Charisma** | +14% Reservation efficiency, +16% Aura effect | Unchanged |
| 260 | **Combat Stamina** | +1 Maximum endurance charges, +32% Armour | Unchanged |
| 260 | Minors | +16% Armour<br>+5% Maximum life | Unchanged |
| 422 | **Constitution** | +12% Maximum life, +2% Life regeneration per second | Unchanged |
| 422 | **Path of the Warrior** | +46% Armour, +4% Physical reduction | Unchanged |
| 422 | Minors | 2 x +5% Maximum life | Unchanged |
| 578 | **Courage** | +30% Onslaught effect | Unchanged |
| 578 | **Graceful Assault** | 25% chance on kill to gain Onslaught for 5 seconds. Onslaught grants 15% attack, cast and movement speed before effect bonuses. | Unchanged |
| 578 | Minors | 2 x +12% Onslaught effect | Unchanged |
| 391 | **Crackling Speed** | +16% Cast speed | Unchanged |
| 426 | **Cruel Preparation** | +12% Maximum life, +12 Life on hit | Unchanged |
| 426 | Minors | 2 x +5% Maximum life | Unchanged |
| 439 | **Decay Ward** | +6% Block chance, +16% Elemental resistances | Unchanged |
| 441 | **Deep Thoughts** | +24% Maximum mana, +24 Mana on kill | Unchanged |
| 441 | Minors | 2 x +8% Maximum mana | Unchanged |
| 318 | **Defiled Forces** | Refresh damaging ailments when you curse an enemy. | Unchanged |
| 487 | **Dervish** | Gain 20% more attack speed for 3 seconds after blocking while dual wielding. | Unchanged |
| 487 | Minors | 2 x +12% Dual wield damage | Unchanged |
| 445 | **Destroyer** | +36% Physical damage, +24% Physical damage against bosses | Unchanged |
| 445 | Minors | +14% Two-handed damage<br>+10% Area of effect | Unchanged |
| 167 | **Devotion** | +10% Maximum life, Recover 3% life on block, once per second. | Unchanged |
| 167 | Minors | 2 x +5% Maximum life | Unchanged |
| 491 | **Dirty Techniques** | +18% Damage over time multiplier | Unchanged |
| 395 | **Disciple of the Forbidden** | +4% Chance to gain a Power charge on crit per Power charge. Gain a Power charge when a spell hits a cursed enemy. | Unchanged |
| 395 | Minors | +18% Power charge duration | Unchanged |
| 485 | **Disciple of the Unyielding** | +5% Chance to gain an Endurance charge when hit per Endurance charge. Gain an Endurance charge when you block. | Unchanged |
| 485 | **Disciple of the Slaughter** | +2% Chance to gain another Frenzy charge on hit per Frenzy charge. Gain a Frenzy charge after using a movement skill. | Unchanged |
| 485 | Minors | +18% Endurance duration<br>+18% Frenzy duration | Unchanged |
| 790 | **Doom Cast** | +16% Cast speed | Unchanged |
| 790 | Minors | +12% Critical multiplier<br>+6% Cast speed | Unchanged |
| 389 | **Dynamo** | +24% Maximum mana, +12% Reduced mana cost | Unchanged |
| 389 | Minors | 2 x +8% Maximum mana | Unchanged |
| 164 | **Endurance** | +1 Maximum endurance charges, +3% Elemental resistances per Endurance charge. | Unchanged |
| 164 | **Overcharge** | +1 Maximum power charges, +6% Critical multiplier per Power charge. | Unchanged |
| 164 | Minors | +12 Intelligence<br>+12 Strength | Unchanged |
| 405 | **Enduring Bond** | +32% Skill duration, +18% Damage over time multiplier | Unchanged |
| 460 | **Enigmatic Defence** | +42% Staff damage, +14% Cooldown recovery | Unchanged |
| 460 | Minors | +14% Staff damage<br>+2% Block chance | Unchanged |
| 384 | **Essence Infusion** | +1 Maximum power charges, 50% more energy shield from your equipped helmet. | Unchanged |
| 384 | Minors | +8% Maximum energy shield | Unchanged |
| 561 | **Essence Surge** | +26% Maximum energy shield, +40% Shield recharge rate | Unchanged |
| 561 | Minors | +8% Maximum energy shield | Unchanged |
| 370 | **Executioner** | +75% Damage against low-life enemies, +10% Attack speed | Unchanged |
| 370 | **Wrecking Ball** | +32% Two-handed damage, Deal 24% increased attack damage against bleeding enemies. | Unchanged |
| 370 | Minors | +12% Attack damage | Unchanged |
| 224 | **Expertise** | +36 Dexterity, +10% Attack speed | Unchanged |
| 215 | **Explosive Impact** | +30% Area of effect | Unchanged |
| 215 | Minors | +10% Area of effect<br>+12% Fire damage | Unchanged |
| 364 | **Explosive Runes** | When a brand expires, it hits nearby enemies for 100% of its last hit. | Unchanged |
| 769 | **Fangs of the Viper** | +55% chaos damage against poisoned enemies. | Unchanged |
| 536 | **Feline Swiftness** | +1 Maximum frenzy charges, +7% Evasion per Frenzy charge. | Unchanged |
| 536 | Minors | +4% Attack speed | Unchanged |
| 792 | **Fervour** | +1 Maximum frenzy charges, +3% Attack speed per Frenzy charge. | Unchanged |
| 792 | Minors | +12 Dexterity<br>+18% Frenzy duration | Unchanged |
| 635 | **Finesse** | +1 Maximum frenzy charges, +6% Projectile speed per Frenzy charge. | Unchanged |
| 479 | **Foresight** | +26% Maximum energy shield, +18% Maximum mana | Unchanged |
| 479 | **Path of the Savant** | +36% Spell damage, +14% Cooldown recovery | Unchanged |
| 479 | Minors | 2 x +8% Maximum energy shield | Unchanged |
| 419 | **Forethought** | +24% Maximum mana, +24 Mana on kill | Unchanged |
| 419 | **Dreamer** | +24% Maximum mana, +12% Reduced mana cost | Unchanged |
| 419 | Minors | +8% Maximum mana | Unchanged |
| 624 | **Freedom of Movement** | +22% Movement skill cooldown recovery | Unchanged |
| 800 | **Frenetic** | +1 Maximum frenzy charges, +3% Cast speed per Frenzy charge. | Unchanged |
| 800 | **Infused** | +1 Maximum power charges, +9% Mana regeneration per Power charge. | Unchanged |
| 800 | Minors | +12 Dexterity<br>+12 Intelligence | Unchanged |
| 814 | **From the Shadows** | Critical strikes grant Elusive while you do not have it. Start at 30% dodge and 20% movement speed, fading over 4 seconds. | Unchanged |
| 435 | **Golem's Blood** | +0.25% Life leech per Endurance charge. | Unchanged |
| 435 | Minors | 2 x +5% Maximum life | Unchanged |
| 543 | **Grave Intentions** | +20% Chaos resistance, +16% Elemental resistances | Unchanged |
| 311 | **Gravepact** | +20% Chaos resistance, +16% Elemental resistances | Unchanged |
| 360 | **Hard Knocks** | +36 Intelligence, +24 Mana on kill | Unchanged |
| 525 | **Harrier** | +13% Attack speed, +24% Melee damage | Unchanged |
| 159 | **Hearty** | +12% Maximum life, +45 Life on kill | Unchanged |
| 159 | Minors | +5% Maximum life | Unchanged |
| 719 | **Influence** | +14% Reservation efficiency, +16% Aura effect | Unchanged |
| 719 | Minors | +4% Reservation efficiency | Unchanged |
| 459 | **Infused Flesh** | +10% Maximum life, Recover 12% of hit damage taken as life over 3 seconds. | Unchanged |
| 459 | Minors | +5% Maximum life | Unchanged |
| 336 | **Insightfulness** | +26% Maximum energy shield, +24% Spell damage | Unchanged |
| 465 | **Instability** | +1 Maximum power charges, +7% Spell damage per Power charge. | Unchanged |
| 465 | Minors | 2 x +12 Intelligence<br>2 x +18% Power charge duration | Unchanged |
| 313 | **Invigorating Blaze** | +55% fire damage against burning enemies. | Unchanged |
| 313 | Minors | 2 x +12% Fire damage | Unchanged |
| 300 | **Kinetic Impacts** | +30% Area of effect | Unchanged |
| 300 | Minors | +14% Slam damage<br>+10% Area of effect | Unchanged |
| 631 | **Leader of the Pack** | +35% Melee area, +24% Melee damage | Unchanged |
| 589 | **Light Eater** | +26% Maximum energy shield, +40% Shield recharge rate | Unchanged |
| 589 | Minors | +8% Maximum energy shield | Unchanged |
| 449 | **Master of the Arena** | +30% Area of effect | Unchanged |
| 221 | **Master of Wounds** | +45% Bleed damage, +25% Bleed chance | Unchanged |
| 221 | Minors | 2 x +14% Bleed damage | Unchanged |
| 564 | **Master Sapper** | +40% Area damage, +14% Cooldown recovery | Unchanged |
| 564 | Minors | +14% Area damage | Unchanged |
| 580 | **Melding** | +10% Maximum life, Regenerate 2% of maximum life per second while you have energy shield. | Unchanged |
| 580 | Minors | +8% Maximum energy shield | Unchanged |
| 415 | **Mental Rapidity** | +16% Cast speed | Unchanged |
| 344 | **Might** | +36 Strength, +45 Life on kill | Unchanged |
| 799 | **Mind Drinker** | +24% Maximum mana, +40% Mana regeneration | Unchanged |
| 799 | Minors | 2 x +8% Maximum mana | Unchanged |
| 816 | **Multishot** | +36% Projectile damage, +12% Attack speed | Unchanged |
| 602 | **Nature's Concoction** | +40 Life on kill, +12% Movement speed | Unchanged |
| 602 | Minors | 2 x +12 Life on kill | Unchanged |
| 562 | **Nimbleness** | +16% Cast speed | Unchanged |
| 565 | **Overcharged** | +7% Damage after moving per Frenzy charge. | Unchanged |
| 565 | Minors | +18% Frenzy duration | Unchanged |
| 528 | **Path of the Hunter** | +30% Attack critical multiplier, +10% Attack speed | Unchanged |
| 528 | **Reflexes** | 100% more evasion rating from your equipped body armour. | Unchanged |
| 528 | Minors | 2 x +3% Dodge chance | Unchanged |
| 629 | **Physique** | +36 Strength, +45 Life on kill | Unchanged |
| 443 | **Potency of Will** | Channelling skills gain +3 maximum stages. | Unchanged |
| 147 | **Powerful Bond** | +29% curse effect against bosses. | Unchanged |
| 147 | Minors | +10% Skill duration | Unchanged |
| 157 | **Primal Manifestation** | While a totem is active, your attacks grant it 8% attack speed for 3 seconds, up to 40%. | Unchanged |
| 157 | Minors | 2 x +14% Totem damage | Unchanged |
| 527 | **Profane Chemistry** | +12% Maximum life, +12 Life on hit | Unchanged |
| 348 | **Proficiency** | +36 Dexterity, +5% Dodge chance | Unchanged |
| 742 | **Prowess** | +36 Strength, +12 Life on hit | Unchanged |
| 186 | **Purity of Flesh** | +26% Maximum energy shield, +40% Shield recharge rate | Unchanged |
| 186 | Minors | 2 x +8% Maximum energy shield | Unchanged |
| 376 | **Quick Recovery** | +10% Maximum life, Regenerate 2% of maximum life per second while affected by an aura. | Unchanged |
| 765 | **Resourcefulness** | +36% Spell damage, +25% Area of effect | Unchanged |
| 273 | **Retribution** | After blocking, your next spell repeats once at 65% damage. | Unchanged |
| 249 | **Righteous Decree** | +24% Maximum mana, +24 Mana on kill | Unchanged |
| 249 | Minors | 2 x +8% Maximum mana | Unchanged |
| 183 | **Runesmith** | Brands activate 25% faster while attached to a rare or unique enemy. | Unchanged |
| 183 | Minors | 2 x +14% Brand damage | Unchanged |
| 326 | **Savage Intensity** | Gain Adrenaline for 3 seconds on hitting a rare or unique enemy, once every 10 seconds. While active, gain 25% damage, 15% speed and 5% physical damage reduction. | Unchanged |
| 326 | Minors | +12% Melee damage | Unchanged |
| 151 | **Savage Wounds** | +45% Bleed damage, +18% Damage over time multiplier | Unchanged |
| 151 | Minors | 2 x +14% Bleed damage | Unchanged |
| 154 | **Shamanistic Fury** | Totems fire an extra projectile while you have a brand attached to an enemy. | Unchanged |
| 154 | **Ironwood** | Your totems share 20% of the damage you would take, split between them. | Unchanged |
| 154 | Minors | +14% Totem damage | Unchanged |
| 425 | **Shaper** | +24% Maximum mana, +12% Reduced mana cost | Unchanged |
| 660 | **Soul Siphon** | +12 Mana on kill, +10% Cast speed | Unchanged |
| 796 | **Soul Thief** | +46% Evasion, +5% Dodge chance | Unchanged |
| 796 | Minors | 2 x +8% Maximum energy shield | Unchanged |
| 247 | **Spiritual Command** | +16% Cast speed | Unchanged |
| 247 | Minors | +14% Totem damage<br>+6% Cast speed | Unchanged |
| 163 | **Stamina** | +1 Maximum endurance charges, +0.4% Life regeneration per second per Endurance charge. | Unchanged |
| 163 | Minors | 2 x +18% Endurance duration<br>2 x +12 Strength | Unchanged |
| 570 | **Steeped in the Profane** | +20% Curse effect, +30% Damage against cursed foes | Unchanged |
| 570 | Minors | +6% Curse effect | Unchanged |
| 146 | **Surge of Vigour** | +12% Maximum life, +2% Life regeneration per second | Unchanged |
| 146 | Minors | +5% Maximum life | Unchanged |
| 743 | **Thief's Craft** | +36 Intelligence, +16% Maximum mana | Unchanged |
| 453 | **Totemic Zeal** | Gain 10% cast speed per active totem, up to 30%. | Unchanged |
| 723 | **Toxic Strikes** | +42% Poison damage, +25% Poison chance | Unchanged |
| 723 | Minors | +14% Poison damage | Unchanged |
| 548 | **True Strike** | Gain 40% critical multiplier at maximum Power charges. | Unchanged |
| 373 | **Unnatural Calm** | +26% Maximum energy shield, +18% Maximum mana | Unchanged |
| 373 | Minors | 2 x +8% Maximum energy shield | Unchanged |
| 576 | **Utmost Intellect** | +36 Intelligence, Add 1 to 3 cold damage to attacks and spells per 10 Intelligence. | Unchanged |
| 576 | Minors | +12 Intelligence | Unchanged |
| 200 | **Utmost Might** | +36 Strength, Add 1 to 3 fire damage to attacks and spells per 10 Strength. | Unchanged |
| 200 | Minors | +12 Strength | Unchanged |
| 698 | **Utmost Swiftness** | +36 Dexterity, Add 1 to 3 lightning damage to attacks and spells per 10 Dexterity. | Unchanged |
| 698 | Minors | +12 Dexterity | Unchanged |
| 486 | **Vigour** | +1 Maximum endurance charges, +8% Armour per Endurance charge. | Unchanged |
| 486 | **Savagery** | +1 Maximum frenzy charges, +2% Movement speed per Frenzy charge. | Unchanged |
| 486 | Minors | +12 Dexterity<br>+12 Strength | Unchanged |
| 720 | **Void Barrier** | +46% Evasion, +10% Attack speed | Unchanged |
| 720 | Minors | +8% Maximum energy shield | Unchanged |
| 646 | **Wasting** | +18% Damage over time multiplier | Unchanged |
| 497 | **Window of Opportunity** | +22% Movement skill cooldown recovery | Unchanged |
| 497 | **Exceptional Performance** | +32% Skill duration, +18% Damage over time multiplier | Unchanged |
| 597 | **Wisdom of the Glade** | +36 Intelligence, +12% Reduced mana cost | Unchanged |
| 771 | **Written in Blood** | +26% Maximum energy shield, +18% Maximum mana | Unchanged |
| 771 | Minors | 2 x +8% Maximum energy shield | Unchanged |

### Revised minors outside notable groups

| Node ID | Before | After |
| --- | --- | --- |
| 30335 | +20% melee damage against bleeding enemies. | +12% Melee damage |
| 32480 | +20% melee damage against rare or unique enemies. | +12% Melee damage |
| 63048 | +26% armour while leeching life. | +16% Armour |
| 420 | +23% totem damage while you are channelling. | +14% Totem damage |
| 38450 | +17% melee area while leeching life. | +10% Melee area |
| 39725 | +7% attack speed for 4 seconds after using a movement skill. | +4% Attack speed |
| 47389 | +18% physical damage while fortified. | +12% Physical damage |
| 15144 | +7% attack speed for 4 seconds after using a movement skill. | +4% Attack speed |
| 48828 | +18% physical damage against bleeding enemies. | +12% Physical damage |
| 7903 | +3% block chance for 4 seconds after a critical strike. | +2% Block chance |
| 36881 | +20% cold damage against cursed enemies. | +12% Cold damage |
| 35503 | +20% lightning damage while above half mana. | +12% Lightning damage |
| 43162 | +20% projectile damage for 4 seconds after a critical strike. | +12% Projectile damage |
| 39773 | +20% projectile damage while at maximum Frenzy charges. | +12% Projectile damage |
| 23122 | +20% projectile damage for 4 seconds after using a movement skill. | +12% Projectile damage |
| 9009 | +7% movement speed for 4 seconds after a critical strike. | +4% Movement speed |
| 3992 | +17% attack critical multiplier against rare or unique enemies. | +10% Attack critical multiplier |
| 37575 | +17% attack critical multiplier against enemies above 80% life. | +10% Attack critical multiplier |
| 45456 | +20% spell damage while channelling. | +12% Spell damage |
| 11688 | +20% spell damage for 4 seconds after hitting with an attack. | +12% Spell damage |
| 38129 | +8% Maximum energy shield | +8% Maximum energy shield, +12% Spell damage |
| 2094 | +26% evasion for 4 seconds after blocking. | +16% Evasion |
| 465 | +7% attack speed for 4 seconds after hitting a rare or unique enemy. | +4% Attack speed |
| 45272 | +20% chaos damage for 4 seconds after applying a curse. | +12% Chaos damage |
| 63639 | +8% Maximum energy shield | +8% Maximum energy shield, +12% Spell damage |
| 1600 | +20% elemental damage for 4 seconds after applying an elemental ailment. | +12% Elemental damage |
| 65033 | +7% attack speed for 4 seconds after hitting a rare or unique enemy. | +4% Attack speed |
| 60803 | +26% evasion while you have a Frenzy charge. | +16% Evasion |
| 48477 | +20% spell damage for 4 seconds after using a movement skill. | +12% Spell damage, +12% Cast speed |
| 41689 | +12% Chaos damage | +12% Chaos damage, +12% Physical damage |
| 27276 | +20% chaos damage against cursed enemies. | +12% Chaos damage, +12% Physical damage |
