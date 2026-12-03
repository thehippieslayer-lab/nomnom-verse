> **Superseded on 2026-12-01** by `docs/nomnom/faces.jsonl`, the double-read sheet with every symbol (notation in `FACE_NOTATION.md`). Kept as the first read.

# Card face reads

Read directly from the 167 images in `public/cards/` on 2026-11-20. **The owner approved this sheet on
2026-11-22 and `scripts/apply-face-reads.mjs --write` wrote it into `src/data/cards.ts`** (1,227 values;
records that were "ask" are now "face"). Correct a card here, then re-run the script.

Still not in the records: the stats printed as "X" on 54 Pitterpat (hearts, move, power) and 56 Acorn Hydra
(power), which need a rule to compute.

Badges: the round "+N" icons beside the art on items, relics and companions repeat the stat effects already in
the card's text (Dino Blood shows +2 power, +2 move, +2 hearts for "Gain +2 hearts / +2 move / +2 power";
Fried Bubble Crab's "+X hearts" is its "Full Heal"). They are not an extra bonus and are not recorded. The
"Badge:" notes below often name only one icon where the face shows two or three; the text is what counts.

## How to read an entry

- **Cost** = pills under the type icon: green (XP), red (DP, Nomster), yellow (Pathfinder).
- **AP** = blue pills above the text box. `(1 AP)` before an ability = a blue pill printed in the text.
- **Move / Power / Pack** = the three stacked numbers (foot, burst, backpack). Nomsters show **XP** in place of Pack.
- **Key** = a key symbol on the class line.
- **Synergy** = the element icon at left, under the cost, on Champions, Nomsters and Bosses. On a Sector it is
  the icon beside the name. Relics, Items and Events print no synergy icon (rulebook p20: only Champions,
  Nomsters and Sectors have one). Every entry that has a synergy now states it.
- **Rarity** is the footer code (C, U, R, SR, SDR, PR, AR), matching the gem at bottom right.
- **Sectors** also print a **Region** and the **Spaces** markers down each side.
- Not transcribed: flavor text, artist name and card number (footer metadata).
- Hearts, power and move icons inside rules text are written as words. Flavor text is left out.
- `?` marks anything I am unsure of.

Keys used, all from the rulebook (`artifacts/rulebook-pages/`):

- Card layout: p03 Card Breakdown. Sector layout: p04 Sector Breakdown.
- Gene icons: p23–p24 Genetics List (Boost, Defense Mechanism, Digger, Focus, Flying, Genius, Hunter,
  Imposing, Long Range, Nimble, Quick Reflex, Reach, Siphon, Tough Skin).
- Synergy icons and rarity gems: p20 (Tundra, Water, Desert, City, Jungle, Mountain).

## Where the faces disagree with the current records

Before the import, 589 values on the faces were missing from the records and 127 of 167 records had no
rules text. Both are now filled.

- Cost colour and Lily's stats were settled by the owner on 2026-11-22; see below.
- Card type on 142, 143, 144, 145, 146, 148 and 160 was settled by the owner on 2026-11-22; see below.

> Since 2026-11-28 the rulings and open questions live in the knowledge web (`node scripts/kg.mjs rulings`, `questions`). The two lists below are the historical copy; new ones go in with `kg.mjs add ruling`.

## Owner rulings, 2026-11-20 (written into the records)

- **23 / 155 Peanut the Runt**: genes are Boost and Reach, not Tough Skin.
- **165 Sir Nameless**: a Champion with Move 5, Power 5, Utility 0 (the record already said so).
- **53 Pöhm and 70 Yokey** have no genes.
- **30 / 76**: "Sword Head" and "Swordhead" are the same card; the difference is a typo.
- **Events (104–107)** have no Calling Cost (recorded as cost 0).
- **Bosses** are always 1 per deck.
- **22 Dawntree Guardian** is a Pathfinder with yellow pips.

## Owner rulings, 2026-11-22 (written into the records)

- **135 Rio** is a Pathfinder, so its cost is yellow.
- **142, 143, 144, 145, 146, 148, 160**: the cost is green.
- **16 Lily**: 18 hearts, 2 AP, power 5.
- **30 / 76**: the spelling is "Sword Head". Card 76 is recorded as "Sword Head's Arena".
- **Card type**: 142 and 143 are Transformations; 144, 145, 146 and 160 are Relics; 148 is a Champion.

## Questions still open

- **32** is printed "Molediga"; the record and file name use the same spelling, so no change needed unless you say otherwise.

## Bodies, bosses, items, events (1–108, 131–167)

### 1 Ralph Branch — 3 per deck
Kaiju Hunter, Key. Cost 2. Hearts 8. AP 3. Move 3 / Power 2 / Pack 2. Rarity SDR. Synergy: City.
Genes: Hunter, Quick Reflex, Reach.
- Lvl.1: Search & Call "Ralph's Arm" from any zone.
- Lvl.2: Gain +4 hearts.
- Lvl.3: (1 AP) If There's a Will!: Roll d6 heal on self.

### 2 Mugi — 2 per deck
Kaiju Hunter, Key. Cost 2. Hearts 6. AP 3. Move 2 / Power 2 / Pack 2. Rarity PR. Synergy: City.
Genes: Boost, Quick Reflex.
- Lvl.1: Evasive Maneuvers (DEFENSE: Roll d6; if evens, cancel the Attack).
- Lvl.2: (1 AP) Raise Shields: Nullify the next Damage dealt to this card.
- Lvl.3: Search your deck for "Big Red".

### 3 Amos Saurus — 3 per deck
Kaiju Hunter, Key. Cost 2. Hearts 8. AP 2. Move 3 / Power 3 / Pack 2. Rarity SDR. Synergy: City.
Genes: Focus, Hunter, Reach.
- Lvl.1: Draw 1
- Lvl.2: Gain +1AP
- Lvl.3: Trained to the Bone (+1 heart / +1 move / +1 power)

### 4 Vincen — 3 per deck
Justicar, Key. Cost 2. Hearts 7. AP 3. Move 3 / Power 2 / Pack 2. Rarity U. Synergy: City.
Genes: Defense Mechanism, Siphon.
- Lvl.1: Draw 1.
- Lvl.2: Draw 1.
- Lvl.3: Evasive Maneuvers (DEFENSE: Roll d6; if evens, cancel the Attack).

### 5 Leroy — 2 per deck
Justicar, Key. Cost 3. Hearts 12. AP 2. Move 2 / Power 4 / Pack 1. Rarity R. Synergy: City.
Genes: Boost, Reach.
- Lvl.1: Fire with Fire (+X Attack Power this turn, where X is the amount of Damage on this card).
- Lvl.2: Gain +1 move.
- Lvl.3: Search and Call "Lenny" from your deck and Attach.

### 6 Zoe Branch — 2 per deck
Artificer, Key. Cost 3. Hearts 7. AP 3. Move 2 / Power 1 / Pack 3. Rarity SDR. Synergy: City.
Genes: Genius, Long Range.
- Lvl.1: Gain +1 power.
- Lvl.2: (1 AP) New Discovery: Reveal the top 3 cards of your deck, place up to 1 Item into your hand and the rest back in any order.
- Lvl.3: Volley from Above (Attack Damage is now AOE Damage to other Locals).

### 7 Kaya — 3 per deck
Artificer, Key. Cost 2. Hearts 6. AP 3. Move 2 / Power 2 / Pack 2. Rarity R. Synergy: City.
Genes: Boost, Long Range.
- Lvl.1: (1 AP) Raise Shields: Nullify the next Damage dealt to this card.
- Lvl.2: Evasive Maneuvers (DEFENSE: Roll d6; if evens, cancel the Attack).
- Lvl.3: Target Explorer Discards 2.

### 8 Belmonti — 3 per deck
Nothing Artificer, Key. Cost 3. Hearts 6. AP 3. Move 1 / Power 2 / Pack 3. Rarity SR. Synergy: City.
Genes: Focus, Genius, Long Range.
- Lvl.1: Draw 1.
- Lvl.2: Draw 2.
- Lvl.3: (1 AP) New Discovery: Reveal the top 3 cards of your deck, place up to 1 Item into your hand and the rest back in any order.

### 9 Chikinhead — 3 per deck
Chef, Key. Cost 3. Hearts 10. AP 3. Move 2 / Power 2 / Pack 2. Rarity SR. Synergy: City.
Genes: Tough Skin.
- Lvl.1: Search your deck for a Food.
- Lvl.2: (1 AP) Chef's Kiss: Roll a d6 and heal a Local by the result.
- Lvl.3: Heal your Party by 5 hearts.

### 10 Gordon Bleu — 2 per deck
Fishdon Chef, Key. Cost 3. Hearts 12. AP 2. Move 2 / Power 3 / Pack 1. Rarity SR. Synergy: Water.
Genes: Hunter, Tough Skin.
- Lvl.1: (1 AP) Chef's Kiss: Roll a d6 and heal a Local by the result.
- Lvl.2: Draw 1.
- Lvl.3: Gain +1 power.

### 11 Udoni — 2 per deck
Chef, Key. Cost 3. Hearts 6. AP 3. Move 2 / Power 2 / Pack 3. Rarity PR. Synergy: City.
Genes: Genius, Quick Reflex.
- Lvl.1: (1 AP) Chef's Kiss: Roll a d6 and heal a Local by the result.
- Lvl.2: I Need Backup: Search your deck for a Champion.
- Lvl.3: Evasive Maneuvers (DEFENSE: Roll d6; if evens, cancel the Attack).

### 12 Ziegler — 2 per deck
Adventurer, Key. Cost 3. Hearts 6. AP 3. Move 3 / Power 2 / Pack 3. Rarity SDR. Synergy: City.
Genes: Focus, Genius.
- Lvl.1: Evasive Maneuvers ("DEFENSE: roll d6; if evens, cancel the Attack).
- Lvl.2: Gain +4 hearts.
- Lvl.3: Trained to the Bone (+1 heart / +1 move / +1 power).

### 13 Zara Deena — 2 per deck
Biologist, Key. Cost 3. Hearts 6. AP 2. Move 3 / Power 1 / Pack 2. Rarity SR. Synergy: Water.
Genes: Genius, Defense Mechanism.
- Lvl.1: Gain +1AP.
- Lvl.2: (1 AP) New Discovery: Reveal the top 3 cards of your deck, place up to 1 Item into your hand and the rest back in any order.
- Lvl.3: Your Max DP is now 6.

### 14 Waggz — 3 per deck
Companion Dino (no Key). Cost 1. Hearts 4. AP 2. Move 3 / Power 2 / Pack 1. Rarity C. Synergy: City.
Genes: Nimble, Quick Reflex.
- Piercing (Damage dealt by this card ignores [Tough Skin icon]).
- Companion: Draw 1, Gain +1 power and Piercing. (You may Call this card into play Attached to a Party Ally).

### 15 Lenny — 2 per deck
Companion Snake, Key. Cost 3. Hearts 9. AP 2. Move 2 / Power 3 / Pack 0. Rarity R. Synergy: Mountain.
Genes: Quick Reflex, Tough Skin.
- Demolishing Strike (+2 Attack Power to this card's 1st Attack each turn).
- Companion: +1 move / +2 power / + [Tough Skin icon] (You may Call this card into play Attached to a Party Ally).

### 16 Lily — 1 per deck (BOSS)
Boss Plant Kaiju. No cost. Hearts 18. AP 2. Power 5. Rarity SR. Synergy: Jungle.
Genes: Defense Mechanism, Imposing, Reach.
- Immune to Regional Effects.
- REST: Roll a d6; Heal all Local and Adjacent Allies by the result.

### 17 Asterex — 1 per deck (BOSS)
Boss King Dino. No cost. Hearts 15. AP 2. Power 6. Rarity PR. Synergy: Mountain.
Genes: Imposing, Reach, Tough Skin.
- Immune to Regional Effects.
- Other Dino Allies have +1 power.
- START: You may Warp 1 Adjacent Party Member into this Sector.

### 18 Big Daddy Battleship — no "per deck" line printed (BOSS)
Boss Kaiju Hunter. No cost. Hearts 16. AP 2. Power 5. Rarity PR. Synergy: City.
Genes: Boost, Reach.
- Immune to Regional Effects.
- (2 AP) Inspiring Words: +1 power / +1 move to Kaiju Hunter Allies until the end of the turn.
- Demolishing Strike (+2 Attack Power to this card's 1st Attack each turn).

### 19 King Regulos — 1 per deck (BOSS)
Boss King Kaiju. No cost. Hearts 15. AP 1. Power 7. Rarity AR. Synergy: City.
Genes: Boost, Quick Reflex, Reach.
- Immune to Regional Effects.
- (1 AP) Primal Roar: +1 Attack Power to Kaiju Allies until the end of turn.
- [Quick Reflex icon] will trigger on Long Range Attacks targeting this card.

### 20 The Dawn Tree — no "per deck" line printed (BOSS)
Boss Ancient Plant. No cost. Hearts 20. AP 2. Power 0. Rarity PR. Synergy: Jungle.
Genes: Imposing, Reach, Siphon.
- Immune to Regional Effects.
- (1 AP) Rejuvenate: Heal 1 heart on any Ally.
- The 1st time this card is damaged each turn, you may Search any Zone for "Dawntree Guardian".

> From here on: **yellow** cost pills = Pathfinder, **red** cost pills = DP (Nomster).
> Nomsters show **Move / Power / XP** (an "XP" label sits on the third number) instead of Pack.

### 21 Alpha Horned Fly — no "per deck" line printed (BOSS)
Boss Bug Critter. No cost. Hearts 10. AP 2. Power 5. Rarity PR. Synergy: Jungle.
Genes: Reach, Siphon, Defense Mechanism.
- Immune to Regional Effects.
- "Horned Fly" have +1 power. If a Horned Fly Ally is located in an Adjacent Sector, this card may Warp to that Sector for 1AP.
- ATTACK: Search and Call a "Horned Fly" from your Discard.

### 22 Dawntree Guardian — 2 per deck
God Sprite, Key. Cost 2 yellow. Hearts 8. AP 3. Move 2 / Power 2 / Pack 1. Rarity SR. Synergy: Jungle. Type icon: person.
Genes: Boost, Quick Reflex, Reach.
- Pathfinder (this card may be played as either a Party Member or a Nomster).
- Piercing (Damage dealt by this card ignores [Tough Skin icon].)
- Demolishing Strike (+2 Attack Power to this card's 1st Attack each turn).

### 23 Peanut the Runt — 2 per deck
Kaiju Hunter, Key. Cost 3 yellow. Hearts 13. AP 1. Move 4 / Power 5 / Pack 1. Rarity PR. Synergy: Mountain. Type icon: person.
Genes: Boost, Reach.
- Pathfinder (this card may be played as either a Party Member or a Nomster).
- Cannot equip Mutations.
- +1 Attack Power (vs) Kaiju.
- ATTACK: Roll a d6; if evens, Destroy an Item equipped to the target.

### 24 Sabregryph — 3 per deck
Beast Critter (no Key). Cost 2 yellow. Hearts 8. AP 2. Move 3 / Power 2 / Pack 1. Rarity C. Synergy: Tundra. Type icon: egg.
Genes: Flying.
- Pathfinder (this card may be played as either a Party Member or a Nomster).
- This card will not trigger Evasive Maneuvers or [Quick Reflex icon] with Attacks.
- +2 Attack Power (vs) Jungle and Water Types.

### 25 Bell Dragon — 2 per deck
God Sprite, Key. Cost 3 yellow. Hearts 6. AP 3. Move 3 / Power 0 / XP 3. Rarity PR. Synergy: City. Type icon: egg.
Genes: Flying.
- Pathfinder (this card may be played as either a Party Member or a Nomster).
- Evasive Maneuvers (DEFENSE: roll a d6, if evens, Cancel the Attack)
- +1 heart / +1 power / +1 move to Local and Adjacent Allies.

### 26 Truth Seeker — 1 per deck
Jungle God, Key. Cost 3 red. Hearts 12. AP 1. Move 3 / Power 5 / XP 4. Rarity SDR. Synergy: Jungle.
Genes: Focus, Quick Reflex, Reach.
- Local Enemies must roll a d6 whenever they declare an Action; if odds, Cancel that Action.

### 27 Dragon of Aeons — 1 per deck
Mountain God, Key. Cost 3 red. Hearts 12. AP 3. Move 3 / Power 4 / XP 4. Rarity PR. Synergy: Mountain.
Genes: Flying, Siphon.
- Can only be Called into Sectors containing "Egg of Aeons".
- Heartlink: "Egg of Aeons" (Healing or Damage that affects one will affect both instead).

### 28 Rain Master — 2 per deck
Water God, Key. Cost 3 red. Hearts 8. AP 2. Move 3 / Power 3 / XP 3. Rarity SDR. Synergy: Water.
Genes: Boost, Flying, Long Range.
- Evasive Maneuvers (DEFENSE: Roll a d6; if evens, Cancel the Attack).
- (2 AP) Rainsong: Roll a d6... If 1-5: Deal 3 Damage to any Enemy in this Sector. If 6: Deal 7 Piercing Damage to any Enemy in this Sector.

### 29 Grand Azura — 1 per deck
Tundra God, Key. Cost 3 red. Hearts 12. AP 3. Move 2 / Power 3 / XP 4. Rarity SDR. Synergy: Tundra.
Genes: Focus, Hunter, Reach.
- REST: If located in a Non-Tundra Sector, Warp this card to the nearest Tundra Sector.
- Local Enemies have -1AP (minimum 1)

### 30 Sword Head — 1 per deck
Mountain God, Key. Cost 3 red. Hearts 14. AP 2. Move 0 / Power 2 / XP 4. Rarity SR. Synergy: Mountain.
Genes: Reach, Tough Skin.
- May only be Called into Sectors that contain "Sword Head's Arena".
- When a Local Enemy enters, this card may Attack them as a Response for 0 AP, even while resting.

### 31 Beta 3 — 1 per deck
Mecha Kaiju, Key. Cost 3 red. Hearts 10. AP 2. Move 2 / Power 3 / XP 4. Rarity SDR. Synergy: City.
Genes: Boost, Long Range.
- ATTACK: Roll a d6... if 3-4, +1 Attack Power; if 5-6, +2 Attack Power.

### 32 Moldiga (printed "Molediga") — 4 per deck
Beast Kaiju (no Key). Cost 2 red. Hearts 6. AP 2. Move 2 / Power 2 / XP 2. Rarity C. Synergy: Mountain.
Genes: Digger.
- CALL: Search your Deck for a "Molediga".

### 33 Gamma Bat — 4 per deck
Beast Kaiju (no Key). Cost 2 red. Hearts 6. AP 2. Move 3 / Power 1 / XP 2. Rarity R. Synergy: Mountain.
Genes: Flying, Siphon.
- ATTACK: Roll a d6; if 5 or 6, Stun the target (Disable target's Actions & Genetics until their next Rest).

### 34 Tsunomigator — 1 per deck
Water Kaiju, Key. Cost 3 red. Hearts 14. AP 2. Move 3 / Power 5 / XP 5. Rarity PR. Synergy: Water.
Genes: Boost, Imposing.
- ENTER: Local Sector loses all effects and is now a Water Sector with Regional Effect, "-2 move (minimum 1) to Non-Water Locals", until this card leaves.

### 35 Power Porpoise — 1 per deck
Kaiju Athlete, Key. Cost 3 red. Hearts 14. AP 2. Move 3 / Power 3 / XP 5. Rarity PR. Synergy: Water.
Genes: Boost, Reach.
- Piercing (Damage dealt by this card ignores [Tough Skin icon]).
- Gain +3 power while at 7 hearts or less.

### 36 Kangoroh — 1 per deck
Kaiju Athlete, Key. Cost 3 red. Hearts 11. AP 2. Move 3 / Power 4 / XP 4. Rarity SDR. Synergy: Desert.
Genes: Focus, Quick Reflex, Reach.
- If this card Attacks the same Enemy 2X on your turn, you may Destroy an Artifact, Mod, or Food equipped to the target.
- Cannot be Healed.

### 37 Voltaraptor — 6 per deck
Predator Dino. Cost 2 red. Hearts 6. AP 2. Move 3 / Power 2 / XP 1. Rarity R. Synergy: Jungle.
Genes: Hunter, Quick Reflex.
- If this card Attacks the same target 2X on your turn, recover 1AP.

### 38 Tankylosaurus — 2 per deck
Plated Dino. Cost 2 red. Hearts 8. AP 1. Move 1 / Power 2 / XP 3. Rarity U. Synergy: Mountain.
Genes: Boost, Long Range, Tough Skin.
- Volley from Above (Attack Damage is now AOE Damage to other Locals).

### 39 Scytheratops — 4 per deck
Worker Dino. Cost 2 red. Hearts 8. AP 2. Move 2 / Power 3 / XP 3. Rarity U. Synergy: Jungle.
Genes: Tough Skin.
- Gain +2 move while in Jungle Sectors.

### 40 Bugadon — 8 per deck
Bug Dino. Cost 1 red. Hearts 2. AP 2. Move 2 / Power 1 / XP 1. Rarity C. Synergy: Jungle.
Genes: Digger.
- CALL: You may Search and Call a "Bugadon" from your deck
- KO'd: Deal 2 AOE Damage to all Locals

### 41 Hammerdactyl — 4 per deck
Worker Dino. Cost 2 red. Hearts 6. AP 2. Move 3 / Power 2 / XP 2. Rarity U. Synergy: Mountain.
Genes: Flying.
- Artifacts and Mods equipped to your Allies cannot be Destroyed while Hammerdactyl is in the same Sector.

### 42 Cactuarnasaur — 1 per deck
Predator Dino (no Key printed). Cost 3 red. Hearts 10. AP 2. Move 2 / Power 5 / XP 4. Rarity SR. Synergy: Desert.
Genes: Defense Mechanism, Tough Skin.
- This card cannot be Passed and must be the target of Local Enemy Attacks.

### 43 Dino Wolf — 6 per deck
Predator Dino. Cost 1 red. Hearts 6. AP 2. Move 3 / Power 1 / XP 2. Rarity R. Synergy: Mountain.
Genes: Boost, Quick Reflex.
- ATTACK: Gain +1 Attack Power for each other Local Dino under your control.

### 44 Meowdew — 4 per deck
Beast Critter. Cost 2 red. Hearts 6. AP 2. Move 3 / Power 1 / XP 2. Rarity U. Synergy: Water.
Genes: Focus.
- (1 AP) Charge Up: Gain 3 power until the end of turn.

### 45 Nomkey — 6 per deck
Ape Critter. Cost 1 red. Hearts 4. AP 3. Move 4 / Power 1 / XP 1. Rarity C. Synergy: Jungle.
Genes: Nimble, Reach.
- -1 move (minimum 1) to Local Enemies.

### 46 Televine — 4 per deck
Plant Critter. Cost 3 red. Hearts 7. AP 3. Move 2 / Power 2 / XP 3. Rarity C. Synergy: Jungle.
Genes: Nimble, Siphon, Defense Mechanism.
- (2 AP) Channel Surf: Reveal the top 5 cards of your deck, place 1 into your hand and the rest on the bottom of your deck in any order.

### 47 Bubble Crab — 8 per deck
Crustacean Critter. Cost 1 red. Hearts 3. AP 2. Move 1 / Power 1 / XP 1. Rarity C. Synergy: Water.
Genes: Focus.
- KO'd: Heal 2 hearts on any Ally.
- RELEASE: Heal 2 hearts on any Ally.

### 48 Sand Turtle — 2 per deck
Plant Critter. Cost 2 red. Hearts 10. AP 1. Move 2 / Power 3 / XP 4. Rarity U. Synergy: Desert.
Genes: Digger, Tough Skin.
- ATTACK: Roll a d6; if 5-6, Stun the target (Disable target's Actions & Genetics until their next Rest).

### 49 Scorpion Cactus — 6 per deck
Plant Critter. Cost 1 red. Hearts 2. AP 3. Move 2 / Power 1 / XP 1. Rarity C. Synergy: Desert.
Genes: Defense Mechanism, Quick Reflex.
- KO'd: Attach this card to a Local Enemy and deal 1 Damage each time they Rest. Once Attached, this card cannot be Released; if that Enemy Heals, send this card to Discard.

### 50 KuKu Goblin — 8 per deck
Goblin Critter. Cost 1 red. Hearts 5. AP 2. Move 3 / Power 1 / XP 1. Rarity R. Synergy: Mountain.
Genes: Digger.
- Immune to AOE damage.
- DIG: Deal 1 AOE damage to other Locals.

### 51 Agobo — 8 per deck
Sprite Critter. Cost 1 red. Hearts 4. AP 2. Move 2 / Power 2 / XP 1. Rarity U. Synergy: Mountain.
Genes: Tough Skin.
- CALL: Reveal the top card of your deck, if an "Agobo" is revealed, you may Call it into Play.

### 52 Traccoon — 4 per deck
Beast Critter. Cost 1 red. Hearts 4. AP 2. Move 2 / Power 1 / XP 1. Rarity C. Synergy: City.
Genes: Nimble, Tough Skin.
- ENTER: Deal 1 AOE Damage to other Locals.

### 53 Pöhm — 4 per deck
Ghost Sprite. Cost 2 red. Hearts 1. AP 2. Move 2 / Power 1 / XP 1. Rarity C. Synergy: City.
Genes: none (strip is empty).
- -2 move (minimum 1) on Local Enemies.
- DEFENSE: Roll a d6, if odds, Release this card.
- Nullify Attack Damage dealt to this card.

### 54 Pitterpat — 6 per deck
Pawling Critter. Cost 1 red. Hearts X. AP 2. Move X / Power X / XP 2. Rarity C. Synergy: Jungle.
Genes: Nimble.
- This card's hearts / power / move stats are equal to the number of cards named "Pitterpat" under your control.

### 55 Prowlumbra — 4 per deck
Predator Beast. Cost 2 red. Hearts 6. AP 2. Move 2 / Power 3 / XP 3. Rarity U. Synergy: Jungle.
Genes: Boost, Focus, Quick Reflex.
- Piercing (Damage dealt by this card ignores [Tough Skin icon]).
- While in City Sectors, this card has Evasive Maneuvers (DEFENSE: Roll a d6; if evens, Cancel the Attack).

### 56 Acorn Hydra — 8 per deck
Hydra Critter. Cost 1 red. Hearts 3. AP 1. Move 2 / Power X / XP 1. Rarity SR. Synergy: Mountain.
Genes: Siphon, Tough Skin.
- This card's power is equal to the number of cards named "Acorn Hydra" under your control.

### 57 Garden Sprites — 2 per deck
Sprite Critter. Cost 2 red. Hearts 4. AP 1. Move 3 / Power 1 / XP 2. Rarity SR. Synergy: Jungle.
Genes: Defense Mechanism, Siphon.
- (1 AP) Regen: Heal Local Allies by 4 hearts.
- REST: Heal 1 heart.

### 58 Canoppi — 4 per deck
Beast Critter. Cost 2 red. Hearts 6. AP 2. Move 3 / Power 2 / XP 2. Rarity R. Synergy: Jungle.
Genes: Nimble, Defense Mechanism.
- SLAYER: Draw 2.

### 59 Crocopossum — 5 per deck
Beast Critter. Cost 2 red. Hearts 5. AP 2. Move 2 / Power 2 / XP 2. Rarity C. Synergy: Mountain.
Genes: Tough Skin.
- CALL: Search and Call a "Crocopossum" from your deck.

### 60 Misthowler — 6 per deck
Beast Critter. Cost 1 red. Hearts 3. AP 2. Move 2 / Power 1 / XP 1. Rarity C. Synergy: Tundra.
Genes: Flying.
- Evasive Maneuvers (DEFENSE: roll a d6: if evens, Cancel the Attack)
- If you Rest 3 or more "Misthowler" in the same turn, you may Search and Call "Misthowler Pack" from your deck.

### 61 Misthowler Pack — 2 per deck
Beast Critter. Cost 2 red. Hearts 7. AP 3. Move 2 / Power 3 / XP 3. Rarity R. Synergy: Tundra.
Genes: Quick Reflex, Defense Mechanism.
- REST: Release Misthowler Pack if you have no "Misthowler" under your control.
- ATTACK: Roll a d6; if 5-6, Stun the target (Disable target's Actions & Genetics until their next Rest).

### 62 Horned Fly — 8 per deck
Bug Critter. Cost 1 red. Hearts 2. AP 2. Move 3 / Power 1 / XP 1. Rarity C. Synergy: Jungle.
Genes: Flying, Siphon.
- ATTACK: Other "Horned Fly" deal +1 Damage to the target until the end of turn.

### 63 Vox — 3 per deck
Beast Critter. Cost 2 red. Hearts 5. AP 2. Move 3 / Power 2 / XP 2. Rarity R. Synergy: City.
Genes: Boost.
- Evasive Maneuvers (DEFENSE: roll a d6, if evens, Cancel the Attack).
- Piercing (Damage dealt by this card ignores [Tough Skin icon]).
- ATTACK: Deal 1 Damage to up to 2 other Locals.

### 64 Smandergeist — 2 per deck
Ghost Critter. Cost 3 red. Hearts 8. AP 2. Move 1 / Power 1 / XP 2. Rarity SDR. Synergy: Tundra.
Genes: Siphon.
- DEFENSE: Roll a d6; if evens, Reflect Attack Damage back to the Attacker.
- KO'd: Respawn at the same location, Resting, with 4 hearts; this may only be done once per game.

### 65 Blitzen — 6 per deck
Beast Critter. Cost 1 red. Hearts 5. AP 2. Move 2 / Power 2 / XP 2. Rarity U. Synergy: Tundra.
Genes: Reach.
- Evasive Maneuvers (DEFENSE: Roll a d6; if evens, Cancel the Attack).

### 66 Catana — 4 per deck
Beast Critter. Cost 2 red. Hearts 4. AP 3. Move 2 / Power 1 / XP 2. Rarity R. Synergy: City.
Genes: Focus, Quick Reflex.
- ATTACK: Destroy a Food equipped to the target to gain +1 power until the end of turn.

### 67 Kittersnat — 5 per deck
Beast Critter. Cost 2 red. Hearts 4. AP 3. Move 3 / Power 1 / XP 1. Rarity U. Synergy: City.
Genes: Quick Reflex.
- ATTACK: Destroy a Food equipped to the target and resolve it's RELEASE effects on this card.

### 68 Elecko — 4 per deck
Lizard Critter. Cost 1 red. Hearts 4. AP 3. Move 2 / Power 1 / XP 1. Rarity U. Synergy: Jungle.
Genes: Nimble, Defense Mechanism.
- ATTACK: Destroy an Artifact or Mod on the target after this Attack resolves.

### 69 Purreocelium — 2 per deck
Fungus Critter. Cost 2 red. Hearts 7. AP 2. Move 1 / Power 2 / XP 3. Rarity R. Synergy: Jungle.
Genes: Focus, Defense Mechanism, Quick Reflex.
- If an Enemy Enters this Sector, reduce their move to 0 until the end of turn.

### 70 Yokey — 4 per deck
Egg Critter. Cost 1 red. Hearts 2. AP 1. Move 0 / Power 1 / XP 1. Rarity U. Synergy: City.
Genes: none (strip is empty).
- If an Enemy enters this Sector, you may Release this card and Attach it to that Enemy; deal 1 Damage to that Enemy at each Rest.
- This card cannot be unattached.

> Relics (71–78): relic type icon, green cost, a heart value, no AP or Move/Power/Pack. Some show a single bonus badge at right.

### 71 The Golden Fish — 1 per deck (RELIC)
Golden Idol, Key. Cost 4 green. Hearts 4. Badge: +1 power. Rarity SDR. No genes.
- Water Type Allies have +1 power while Local or Adjacent.
- ENTER: Local Sector loses all effects and is now a Water Sector with Regional Effect, "-1 move (minimum 1) to Non-Water Locals".

### 72 The Golden Eagle — 1 per deck (RELIC)
Golden Idol, Key. Cost 5 green. Hearts 4. Badge: "+" with a wing (grants Flying). Rarity SDR. Gene strip: Flying.
- Party Allies have [Flying icon] while Local or Adjacent.

### 73 The Golden Boar — 1 per deck (RELIC)
Golden Idol, Key. Cost 3 green. Hearts 8. No badge. Rarity SDR.
- Local and Adjacent Foods will Heal 2X hearts.

### 74 The Golden Wolf — 1 per deck (RELIC)
Golden Idol, Key. Cost 5 green. Hearts 3. Badge: +2 power. Rarity PR.
- Party Allies have +2 power while Local.

### 75 The Golden Turtle — 1 per deck (RELIC)
Golden Idol, Key. Cost 3 green. Hearts 5. No badge. Rarity SDR.
- Enemies have -1 move (minimum 0) while Local or Adjacent.

### 76 Sword Head's Arena — 1 per deck (RELIC)
Structure, Key. Cost 3 green. Hearts 15. Rarity R.
- CALL: Search your deck for a card named "Sword Head".
- If a card named "Sword Head" is KO'd while here, Return it to their owner's hand.
- Owner confirmed: the face prints "Swordhead" (one word); the correct spelling is "Sword Head", used here.

### 77 Egg of Aeons — 3 per deck (RELIC)
Ancient Egg, Key. Cost 4 green. Hearts 12. Rarity R.
- Search and Call a card named, "Dragon of Aeons" from any zone.
- Heartlink: "Dragon of Aeons" (Healing or Damage that affects one will affect both instead).

### 78 Glaring Obelisk — 3 per deck (RELIC)
Structure (no Key). Cost 3 green. Hearts 6. Rarity R.
- Disable [Long Range icon] Genetics while Local or Adjacent

### 79 Big Red — 1 per deck (TRANSFORMATION)
Transform: Champion, Key. Cost 5 green. Hearts 14. AP 3. Move 4 / Power 5 / Pack 0. Rarity PR. Synergy: City.
Genes: Boost, Quick Reflex, Reach.
- Only for cards named "Mugi".
- CALL: Release all Items and other attachments from the target. Cards cannot be equipped or attached to this card.
- This card cannot be Stunned.

> Items (80 onward): item type icon, green cost, and a bonus badge at right showing what the item adds.

### 80 Kaiju Cookies — 4 per deck
Food: Sweet. Cost 3 green. Badge: +5 hearts. Rarity C.
- RELEASE: Heal 5 hearts.
- May be Released as a Response.

### 81 Bubble Crab Chips — 5 per deck
Food: Salty. Cost 1 green. Badge: +2 hearts. Rarity C.
- RELEASE: Heal 2 hearts and gain Water Synergy until the end of turn.
- May be Released as a Response.

### 82 Howler Bar — 4 per deck
Food: Sweet. Cost 2 green. Badge: +2 hearts. Rarity C.
- RELEASE: Heal 2 hearts and Gain +2 move until the end of turn.
- May be Released as a Response.

### 83 Spicy Swoodlez — 4 per deck
Food: Spicy. Cost 2 green. Badge: +3 hearts. Rarity U.
- RELEASE: Target Local Heals 3 hearts and gains +1 power until the end of turn.

### 84 Shroom Burger — 2 per deck
Food: Delicacy. Cost 4 green. Badge: +3 hearts. Rarity R.
- RELEASE: Heal 3 hearts and gain +3 power until the end of turn.

### 85 Clown Shark Taiyaki — 3 per deck
Food: Sweet. Cost 3 green. Badge: +3 hearts. Rarity U.
- RELEASE: Heal 3 hearts and gain +1AP until the end of turn.

### 86 Fried Bubble Crab — 3 per deck
Food: Delicacy. Cost 4 green. Badge: +X hearts. Rarity SR.
- RELEASE: Full Heal; Gain +2 power and +1 move until the end of turn.

### 87 Ralph's Arm — 1 per deck
Combat Mod. Cost 3 green. Badge: +1 power. Rarity SR.
- May be Called into Play for 1XP if the target is a card named "Ralph".
- Gain +1 power and +1 Attack Power (vs) Kaiju while this card is equipped.

### 88 Med-kit — 6 per deck
Medical Mod. Cost 2 green. No badge. Rarity C.
- Gain, "(1 AP) If There's a Will: Roll a d6 heal on self", while this card is equipped.

### 89 Megaphone — 2 per deck
Combat Mod. Cost 3 green. No badge. Rarity SR.
- Gain, "Cannot be Passed and must be the target of Local Enemy Attacks", while this card is Equipped.

### 90 Dino Blood — 3 per deck
Mutation. Cost 4 green. Badge: +2 hearts. Rarity SR.
- Gain +2 hearts / +2 move / +2 power while this card is equipped.

### 91 Dragon Scale — 3 per deck
Mutation. Cost 4 green. Badge: "+" Tough Skin. Rarity R.
- Gain [Tough Skin icon] and +2 hearts while this card is equipped.

### 92 Snake Skin — 4 per deck
Mutation. Cost 3 green. No badge. Rarity R.
- Gain, "REST: Heal 2 hearts", while this card is equipped.

### 93 Strong Heart — 4 per deck
Mutation. Cost 3 green. Badge: +1 hearts. Rarity C.
- Gain, "Ignore Regional Effects" and +1 heart / +1 move while this card is equipped.

### 94 Feather Wings — 2 per deck
Mutation. Cost 4 green. Badge: "+" Flying. Rarity R.
- Gain +2 move and [Flying icon] while this card is equipped.

### 95 Grandpa Acorn — 1 per deck
Mutation. Cost 5 green. Badge: "+" Focus. Rarity SDR.
- Gain [Focus icon] / +2 hearts / +1AP and generate +1XP at each Rest, while this card is equipped.

### 96 Rocket Pack — 2 per deck
Artifact. Cost 2 green. Badge: "+" Flying. Rarity C.
- Gain +1 move and [Flying icon] while this Item is equipped.

### 97 Zoe's Holo Ring — 1 per deck
Artifact. Cost 3 green. Badge: "+" Focus. Rarity SR.
- May be Called into Play for 1XP if the target is a card named "Zoe".
- Gain [Focus icon] and generate +1XP at each Rest, while this card is equipped.

### 98 Dino Gauntlets — 1 per deck
Artifact. Cost 5 green. Badge: +2 power. Rarity SR.
- Gain +2 power and Demolishing Strike (+2 Attack Power to this card's 1st Attack each turn), while this card is equipped.
- If Equipped to a card named "Leroy", their "Fire with Fire" is always active, while equipped.

### 99 Chef's Knife — 3 per deck
Artifact. Cost 3 green. Badge: +1 power. Rarity C.
- Gain +1 power while this card is Equipped. Gain an additional +1 power while Equipped to a Chef.
- SLAYER: Search your deck for a Food.

### 100 Saw Blade — 3 per deck
Weapon Mod. Cost 3 green. Badge: +2 power. Rarity U.
- Gain +2 power while this Item is equipped.
- Gain +1 additional power while located in Jungle Sectors.

### 101 Belmonti's Scepter — 1 per deck
Artifact. Cost 4 green. No badge. Rarity SR.
- While this card is Equipped, Gain:
- (1 AP) Tool-a-Port: Warp 1 Item from one Party Ally to another and Equip it, if able.
- (2 AP) Teleport: Warp a Local 5 Spaces backward.

### 102 Chatterbox — 3 per deck
Artifact. Cost 2 green. No badge. Rarity C.
- RELEASE: Search your deck for a Champion.

### 103 Smoke Shell — 4 per deck
Artifact. Cost 3 green. No badge. Rarity C.
- You may Release this card in Response to a Local Attack; if you do, Cancel that Attack.

> Events (104–107): event icon, **no cost pills printed anywhere**, no class line.

### 104 Adrenaline Rush — 2 per deck (EVENT)
No cost printed. Rarity SR.
- Target Ally recovers 1AP and Gains +2 power / +2 move until the end of turn.

### 105 Rampant Research — 2 per deck (EVENT)
No cost printed. Rarity U.
- You may Discard X to Draw X+1.

### 106 Cosmic Banishment — 2 per deck (EVENT)
No cost printed. Rarity R.
- Release an Ally you control to K.O. target Nomster with Calling Cost 3 or higher.

### 107 Tag Team — 2 per deck (EVENT)
No cost printed. Rarity SR.
- Return a Party Ally to your hand to Call a Champion or Pathfinder into the same location for free.

## Sectors (108–130)

Sector cards are printed sideways. **Spaces** = the round markers down each side (count is per side).
A line starting with a synergy icon is shown as `[Jungle]:` etc.

### 109 Cliffview Labs
Synergy: City. Region: Mt. City. Spaces: 2 per side. Rarity SR.
- Artifacts and Mods cost 1 less to Call into this Sector.

### 110 Dino Mart
Synergy: City. Region: Mt. City. Spaces: 3 per side. Rarity C.
- Dinos have +1 heart while Local.
- START: Reveal the top card of your deck. If a Dino is revealed this way, Draw 1.

### 111 Zoe's Garage
Synergy: City. Region: Mt. City. Spaces: 3 per side. Rarity R.
- Once per turn, Active Explorer may pay to Call an Artifact or Mod from Discard into play.
- When you Rest a card named "Zoe" here, you may Draw 1 and Discard 1.

### 112 Hush Street Alley
Synergy: City. Region: Mt. City. Spaces: 3 per side. Rarity U.
- Once per turn, Active Explorer may Discard 1 to deal X Damage to any Local, where X is the Calling Cost of the discard.

### 113 Street Top Marketplace
Synergy: City. Region: Mt. City. Spaces: 2 per side. Rarity U.
- Once per turn, Active Explorer may pay 5XP to Search their Deck for any Item or Relic.

### 114 Restful Bonfire
Synergy: City. Region: Mt. City. Spaces: 1 per side. Rarity U.
- REST: Heal 2 hearts.
- Local Enemies may be Passed without Combat.

### 115 Hunger's Edge Lumber Co.
Synergy: Jungle. Region: The Hunger. Spaces: 2 per side. Rarity U.
- [Jungle]: Local Critters have +1 power.
- Equipped Locals generate 1 additional XP at each Rest.

### 116 Rain Master's Canopy
Synergy: Jungle. Region: The Hunger. Spaces: 3 per side. Rarity SDR.
- [Jungle]: Local Critters have +1 power.
- Once per game, Active Explorer may deal 3 Damage to up to 2 Locals.

### 117 Whispering Swamplands
Synergy: Jungle. Region: The Hunger. Spaces: 3 per side. Rarity C.
- [Jungle]: Local Critters have +1 power.
- ENTER: Roll a d6; if odds, that Local cannot Move further this turn.
- REST: Take 1 Damage.

### 118 Tangleroot Ravine
Synergy: Jungle. Region: The Hunger. Spaces: 3 per side. Rarity C.
- [Jungle]: Local Critters have +1 power.
- MOVE: Roll a d6, if odds; Cancel that Move.

### 119 Grove of Silence
Synergy: Jungle. Region: The Hunger. Spaces: 3 per side. Rarity R.
- [Jungle]: Local Critters have +1 power.
- REST: Heal 1 heart.
- Disable Artifacts and Mods while Local.

### 120 Dock City Market
Synergy: Water. Region: Sunken Harbor. Spaces: 2 per side. Rarity C.
- [Water]: -2 move (minimum 1) to Non-Water Locals.
- Active Explorer may pay 2XP to Search a Food or Artifact from their Deck.

### 121 The Dark and Deep
Synergy: Water. Region: Sunken Harbor. Spaces: 3 per side. Rarity U.
- [Water]: -2 move (minimum 1) to Non-Water Locals.
- Disable [Quick Reflex icon] and [Digger icon] while Local.

### 122 The Dockside Kraken
Synergy: Water. Region: Sunken Harbor. Spaces: 1 per side (owner ruling 2026-12-01; first read said 2). Rarity U.
- [Water]: -2 move (minimum 1) to Non-Water Locals.
- Local Foods will heal 2X hearts on their targets.

### 123 Slippery Caverns
Synergy: Tundra. Region: Northern Frost. Spaces: 3 per side. Rarity U.
- [Tundra]: ENTER: Take 1 Damage if Non-Tundra Local.
- MOVE: Roll a d6, if 1, Warp backwards 4 spaces; if 6, Warp forwards 4 spaces.

### 124 Northstar Barrier
Synergy: Tundra. Region: Northern Frost. Spaces: 2 per side. Rarity U.
- [Tundra]: ENTER: Take 1 Damage if Non-Tundra Local.
- Locals cannot be targeted by [Long Range icon] Attacks.
- Disable [Digger icon] while Local.

### 125 Rockslide Pass
Synergy: Mountain. Region: The Spine. Spaces: 3 per side. Rarity C.
- [Mountain]: -1 power to all Non-Mountain Locals.
- MOVE: Roll a d6; if odds, Deal 2 AOE Damage to all Locals.

### 126 Lightning Jaw Chasm
Synergy: Mountain. Region: The Spine. Spaces: 3 per side. Rarity U.
- [Mountain]: -1 power to all Non-Mountain Locals.
- ATTACK: Roll a d6... if 1, KO the Attacker; if 6, KO the Attack Target.

### 127 Drakkenspear Peak
Synergy: Mountain. Region: The Spine. Spaces: 3 per side. Rarity U.
- [Mountain]: -1 power to all Non-Mountain Locals.
- REST: Take 1 Damage.
- Disable Genetics while Local.

### 128 Gemstone Oasis
Synergy: Desert. Region: Lost Sands. Spaces: 2 per side. Rarity R.
- [Desert]: Desert Locals have Piercing (Piercing Damage ignores [Tough Skin icon]).
- Whenever you Level-Up a Local Ally, Draw 1.

### 129 Spiny Gardens
Synergy: Desert. Region: Lost Sands. Spaces: 3 per side. Rarity U.
- [Desert]: Desert Locals have Piercing (Piercing Damage ignores [Tough Skin icon]).
- MOVE: Take 1 Damage unless that card is a Desert Local.

### 130 Serpent's Ruins
Synergy: Desert. Region: Lost Sands. Spaces: 3 per side. Rarity C.
- [Desert]: Desert Locals have Piercing (Piercing Damage ignores [Tough Skin icon]).
- Locals have [Defense Mechanism icon]. [Defense Mechanism icon] will deal 2 Damage when triggered, while Local.

### 108 Belmonti's Arcanum (SECTOR — listed here out of order)
Synergy: City. Region: Mt. City. Spaces: 1 per side. Rarity U.
- Discard 1 at the end of your turn.
- Whenever you Discard an Artifact, Mod or Relic, Draw 1.

## Cards 131–167

### 131 Light Marin — 4 per deck
Ape Critter. Cost 2 red. Hearts 6. AP 2. Move 2 / Power 1 / XP 2. Rarity SDR. Synergy: Jungle.
Genes: Nimble, Defense Mechanism.
- ATTACK: Roll a d6; if evens, Disable Artifacts and Mods on the target until their next Rest; if the result is a 6, you may additionally Destroy 1 Item on the target.

### 132 Leo Draxis — 2 per deck
Adventurer, Key. Cost 3 green. Hearts 12. AP 2. Move 3 / Power 3 / Pack 1. Rarity SR. Synergy: Mountain.
Genes: Tough Skin.
- SLAYER: Local Allies gain +3 power until the end of turn.
- KO'd: Local Allies Heal 3 hearts.

### 133 Cathulhu — 2 per deck
Critter God (no Key). Cost 2 red. Hearts 5. AP 3. Move 2 / Power 1 / XP 2. Rarity SR. Synergy: Water.
Genes: Nimble, Flying, Defense Mechanism.
- (2 AP) Mastermind: Warp 1 Nomster Ally to the same Sector as another Nomster Ally.
- (2 AP) Null Field: Disable Local Mutations until the end of turn.

### 134 Amplicat — 2 per deck
Beast Kaiju, Key. Cost 3 red. Hearts 7. AP 2. Move 3 / Power 3 / XP 3. Rarity SR. Synergy: City.
Genes: Flying, Quick Reflex.
- ATTACK: Disable Local Items until the end of this turn.
- (2 AP) Turn Up: Roll a d6; if 4 or higher, Stun target Local (Disable target's Actions and Genetics until their next Rest.

### 135 Rio — 2 per deck
Friendly Beast, Key. Cost 2 yellow. Hearts 6. AP 2. Move 3 / Power 2 / XP 2. Rarity SR. Synergy: City. Type icon: egg.
Genes: Hunter, Quick Reflex.
- Pathfinder (this card may be played as either a Party Member or a Nomster).
- START: Choose 1 Local Ally; that card has +1 power until the end of turn.

### 136 Roland-1 — 2 per deck
Mecha Adventurer, Key. Cost 3 green. Hearts 7. AP 3. Move 3 / Power 1 / Pack 3. Rarity SDR. Synergy: City.
Genes: Focus, Genius.
- Cannot be Stunned.
- (1 AP) Raise Shields (the next damage dealt to this card is reduced to 0).
- Gain +1 heart for each Item equipped to this card.

### 137 Mako — 2 per deck
Adventurer, Key. Cost 2 green. Hearts 8. AP 3. Move 2 / Power 1 / Pack 3. Rarity SR. Synergy: Water.
Genes: Siphon, Tough Skin.
- Immune to Regional Effects.
- Lvl.1: I Need Backup! (Search your Deck for a Champion or Pathfinder).
- Lvl.2: Evasive Maneuvers (DEFENSE: Roll a d6; if evens, Cancel the Attack).
- Lvl.3: Draw 2 to Discard 1.

### 138 Rocksnout — 3 per deck
Beast Critter. Cost 2 red. Hearts 8. AP 2. Move 2 / Power 2 / XP 3. Rarity SR. Synergy: Mountain.
Genes: Digger, Tough Skin.
- This card cannot be Passed and must be the target of Local Enemy Attacks.

### 139 Shrompy — 3 per deck
Fungus Critter. Cost 1 yellow. Hearts 5. AP 2. Move 2 / Power 1 / Pack 1. Rarity SR. Synergy: Jungle. Type icon: person.
Genes: Defense Mechanism.
- Pathfinder (this card may be played as either a Party Member or a Nomster).
- When this card leaves Play, you may Generate 1XP and Heal any Ally by 3 hearts.

### 140 Alpha Bugadon — 1 per deck (TRANSFORMATION)
Transform: Dino, Key. Cost 3 red. Hearts 6. AP 3. Move 3 / Power 2 / XP 3. Rarity SDR. Synergy: Jungle.
Genes: Digger, Long Range.
- Only for cards named "Bugadon".
- Volley From Above (Attack Damage is now AOE Damage to other Locals).
- KO'd: Deal 4 AOE Damage to All Local and Adjacent cards.

### 141 Nomkey Lord — 2 per deck (TRANSFORMATION)
Transform: Critter (no Key). Cost 3 red. Hearts 9. AP 1. Move 2 / Power 3 / XP 4. Rarity SR. Synergy: Jungle.
Genes: Nimble, Tough Skin.
- Only for cards named "Nomkey".
- Whenever an Enemy declares a Move into this Sector, Roll a d6; if 5-6, Cancel that Move.
- This card cannot be Passed.

### 142 Voltaraptor Amos — 2 per deck (TRANSFORMATION)
Transform: Champion, Key. Cost 3 green. Hearts 8. AP 2. Move 4 / Power 4 / Pack 1. Rarity PR. Synergy: City.
Genes: Boost, Quick Reflex, Reach.
- Only for cards named "Amos".
- If this card would roll for [Quick Reflex icon], the roll is automatically evens.
- This card will not trigger Evasive Maneuvers with Attacks.
- SLAYER: Draw 1.

### 143 Molediga Ralph — 2 per deck (TRANSFORMATION)
Transform: Champion, Key. Cost 3 green. Hearts 9. AP 3. Move 2 / Power 2 / Pack 2. Rarity AR. Synergy: Mountain.
Genes: Digger, Tough Skin.
- Only for cards named "Ralph".
- Whenever this card passes an Enemy while Digging, Deal 2 Damage to that Enemy.
- Gain +2 move while Digging.

### 144 Game Ghost (blue) — 1 per deck (RELIC)
Ancient Database, Key. Cost 3 green. Hearts 2. Rarity R.
- You may only have 1 card named "Game Ghost" under your control.
- CALL: Draw 2.
- Champion Allies gain +1 move while this card is in Play.

### 145 Game Ghost (yellow) — 1 per deck (RELIC)
Ancient Database, Key. Cost 3 green. Hearts 2. Rarity R.
- You may only have 1 card named "Game Ghost" under your control.
- CALL: Return 1 card from Discard to your Hand.
- Champion Allies have +1 heart while this card is in Play.

### 146 Game Ghost (red) — 1 per deck (RELIC)
Ancient Database, Key. Cost 3 green. Hearts 2. Rarity R.
- You may only have 1 card named "Game Ghost" under your control.
- CALL: Reveal target Explorer's hand, that Explorer must Discard 1.
- Champion Allies have +1 power.

### 147 Game Ghost (Volta) — 1 per deck
Dino Predator, Key. Cost 3 red. Hearts 5. AP 2. Move 2 / Power 2 / XP 2. Rarity SDR. Synergy: Jungle. Type icon: egg.
Genes: Quick Reflex, Siphon.
- You may only have 1 card named "Game Ghost" under your control.
- ATTACK: Roll a d6; if 1-2: Warp the target 3 Spaces backward. if 3-4: Destroy up to 1 Item on the target. if 5-6: Stun the target (Disable target's Actions & Genetics until their next Rest).

### 148 Game Ghost (BDB) — 1 per deck
Kaiju Hunter, Key. Cost 5 green. Hearts 7. AP 2. Move 2 / Power 1 / Pack 1. Rarity PR. Synergy: City. Type icon: person.
Genes: Boost, Reach.
- You may only have 1 card named "Game Ghost" under your control.
- SLAYER: Gain +1 move / +1 power / +1 heart.

### 149 Döka the Wild — 3 per deck
Dino Tamer, Key. Cost 3 green. Hearts 5. AP 3. Move 3 / Power 1 / Pack 0. Rarity PR. Synergy: Jungle.
Genes: Focus, Hunter, Quick Reflex.
- Once per game during your Party Phase, you may pay XP equal to the Calling Cost of a Dino in this Sector to attach them to this card as a Companion.
- This card gains +X hearts, +X power; where X is the Calling Cost of that Dino, while attached.

> Alternate-art cards (150–164): each should match its original. Differences are called out.

### 150 Bugadon (ALT of 40) — 8 per deck
Bug Dino. Cost 1 red. Hearts 2. AP 2. Move 2 / Power 1 / XP 1. Rarity R (original: C). Synergy: Jungle. Genes: Digger.
- Same text as 40.

### 151 Beta 3 (ALT of 31) — 1 per deck
Mecha Kaiju, Key. Cost 3 red. Hearts 10. AP 2. Move 2 / Power 3 / XP 4. Rarity PR (original: SDR). Synergy: City. Genes: Boost, Long Range.
- Same text as 31.

### 152 Gamma Bat (ALT of 33) — 4 per deck
Beast Kaiju. Cost 2 red. Hearts 6. AP 2. Move 3 / Power 1 / XP 2. Rarity SDR (original: R). Synergy: Mountain. Genes: Flying, Siphon.
- Same text as 33.

### 153 Amos Saurus (ALT of 3) — 3 per deck
Kaiju Hunter, Key. Cost 2 green. Hearts 8. AP 2. Move 3 / Power 3 / Pack 2. Rarity SDR. Synergy: City. Genes: Focus, Hunter, Reach.
- Same text as 3.

### 154 Kangoroh (ALT of 36) — 1 per deck
Kaiju Athlete, Key. Cost 3 red. Hearts 11. AP 2. Move 3 / Power 4 / XP 4. Rarity PR (original: SDR). Synergy: Desert. Genes: Focus, Quick Reflex, Reach.
- Same text as 36.

### 155 Peanut the Runt (ALT of 23) — 2 per deck
Kaiju Hunter, Key. Cost 3 yellow. Hearts 13. AP 1. Move 4 / Power 5 / Pack 1. Rarity AR (original: PR). Synergy: Mountain. Genes: Boost, Reach.
- Same text as 23.

### 156 Voltaraptor (ALT of 37) — 6 per deck
Predator Dino. Cost 2 red. Hearts 6. AP 2. Move 3 / Power 2 / XP 1. Rarity SDR (original: R). Synergy: Jungle. Genes: Hunter, Quick Reflex.
- Same text as 37.

### 157 Big Daddy Battleship (ALT of 18) — no "per deck" line (BOSS)
Boss Kaiju Hunter. Hearts 16. AP 2. Power 5. Rarity AR (original: PR). Synergy: City. Genes: Boost, Reach.
- Same text as 18.

### 158 Truth Seeker (ALT of 26) — 1 per deck
Jungle God, Key. Cost 3 red. Hearts 12. AP 1. Move 3 / Power 5 / XP 4. Rarity PR (original: SDR). Synergy: Jungle. Genes: Focus, Quick Reflex, Reach.
- Same text as 26.

### 159 Nomkey (ALT of 45) — 6 per deck
Ape Critter. Cost 1 red. Hearts 4. AP 3. Move 4 / Power 1 / XP 1. Rarity SDR (original: C). Synergy: Jungle. Genes: Nimble, Reach.
- Same text as 45.

### 160 The Last 3 Acorns — 1 per deck (RELIC)
Ancient Myth (no Key). Cost 4 green. Hearts 9. Rarity PR.
- If your final Party Ally is KO'd while this card is in Play, you do not lose the Game. Instead, Release this card- Search and Call a Champion from your Deck into any Space in your Party Lane.

### 161 Rain Master (ALT of 28) — 2 per deck
Water God, Key. Cost 3 red. Hearts 8. AP 2. Move 3 / Power 3 / XP 3. Rarity AR (original: SDR). Synergy: Water. Genes: Boost, Flying, Long Range.
- Same text as 28.

### 162 Ralph Branch (ALT of 1) — 3 per deck
Kaiju Hunter, Key. Cost 2 green. Hearts 8. AP 3. Move 3 / Power 2 / Pack 2. Rarity PR (original: SDR). Synergy: City. Genes: Hunter, Quick Reflex, Reach.
- Same text as 1.

### 163 Smandergeist (ALT of 64) — 2 per deck
Ghost Critter. Cost 3 red. Hearts 8. AP 2. Move 1 / Power 1 / XP 2. Rarity PR (original: SDR). Synergy: Tundra. Genes: Siphon.
- Same text as 64.

### 164 Cactuarnasaur (ALT of 42) — 1 per deck
Predator Dino. Cost 3 red. Hearts 10. AP 2. Move 2 / Power 5 / XP 4. Rarity PR (original: SR). Synergy: Desert. Genes: Defense Mechanism, Tough Skin.
- Same text as 42.

### 165 Sir Nameless — 1 per deck
Local Legend, Key. Cost 5 green. Hearts 10. AP 2. Move 5 / Power 5 / Pack 0. Rarity AR. Synergy: City.
Genes: Boost, Flying, Focus.
- CALL: You may Return a Party Ally to your hand to Warp this card to their location.
- REST: Release this card.
- Owner confirmed 2026-11-20: Champion, Move 5 / Power 5 / Utility 0.

### 166 The Poji King — 1 per deck
Local Legend, Key. Cost 3 green. Hearts 11. AP 2. Move 3 / Power 1 / Pack 3. Rarity AR. Synergy: Jungle.
Genes: Nimble, Defense Mechanism.
- (1 AP) Inspiration: Create a Poji Token Nomster with 1 heart / 0AP and place them on any space in this Sector. Roll a d6; if 1, Release this card.
- Poji Tokens have [Defense Mechanism icon].

### 167 Tamer T — 1 per deck
Local Legend, Key. Cost 2 green. Hearts 7. AP 2. Move 3 / Power 2 / Pack 1. Rarity AR. Synergy: Mountain.
Genes: Quick Reflex.
- (1 AP) Befriend: Target Local Enemy cannot declare Attacks until their next Rest. Roll a d6; if 1, Release this card.
- Cards with the "Companion" Ability will Attach to this card for 1XP less.
