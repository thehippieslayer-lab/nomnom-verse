# Printed game law (rulebook v1.1 + owner)

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

Looked at **all 28 printed pages as pictures** (2026-09-18), plus genetics appendix crops. This file is what the kernel must do. Owner beats a captioner smear. OCR is not the book.

**Captioner lies I will not encode:** “8 phases” (the book has **6**). “Level-Up is a card action” (it is an **Explorer ability**). Evasive Maneuvers as a **gene** (it is a **triggered ability** on cards, not in appendix iii–iv).

## How a match actually flows

Two Explorers. Each: 40+ deck, 5 Sectors, 1 Boss (Boss is **not** in the deck). Shuffle deck and sectors separately; opponent may cut. Roll; **winner chooses** 1st or 2nd. In turn order: draw 8. Soft mulligan: reshuffle, draw 8, **bottom 1 per mulligan this game**. If you keep: a Champion **or Pathfinder** from hand into Party Slot 1, **Resting**. Then reveal all Sectors and both Bosses.

Win: **KO the enemy Boss**, or **KO the entire enemy Party**.

Playmat: Party lane **left** (share spaces; Resting a party member generates XP = calling cost). Five Sectors **center** (party uses **left** spaces of a sector, nomsters **right**). Nomster lane **right** (any space of your 5 sectors; **cannot share**; no XP on Rest; cannot equip items). Called Champion enters at Entrance and **must Move into play that turn**; cannot Move back to Entrance. Nomsters cannot be Passed unless Attacked or out of range (Cactuarnasaur: cannot be Passed — owner).

Turn is **exactly 6 phases**:
1. START OF TURN — start triggers, Active Explorer’s order
2. WAKING — wake resting cards; draw 1 except each explorer’s first turn of the game
3. PARTY — play/act; **no Nomster actions**
4. NOMSTER — play/act; **no Party actions**
5. LAST CALL — Call **Items and/or Events only**
6. END OF TURN — end triggers, Active Explorer’s order

Bosses may act in **either** Party or Nomster, then Rest. Bosses never go to hand/deck.

You lock onto **one ally** until that card is Resting. **Card actions (4):** Move, Attack, Activate, Swap Items. Move / Attack / Swap cost **1 AP even if cancelled**. Activate = inner blue pips. At 0 AP the card **must Rest**. You may Rest earlier. AP refills on the controller’s Waking. Rest does not heal unless an effect says so.

**Explorer abilities** (not card actions; Stun does not stop them): Call, Level-Up, Release, Rest, Respond. Call is always an action even at 0 cost; **Search-and-Call is not an action**. Release to make room is not KO, not an action, cannot be responded. Level-Up: pay calling cost again; starts at 0. Rest: rotate horizontal.

**Combat (page title “3 phases”; the list is 5 steps):**
1. Declare — spend 1 AP, legal target
2. Response window — defender first, then alternate; stack first-in last-out
3. Trigger window — DEFENSE: etc.; attacking explorer’s order
4. Resolve — deal Attack Power
5. Second trigger window — ATTACK: etc. End combat  
Cancel → later steps do not run, **AP not refunded**. Responses only to Actions (Move, Attack, Activate). Triggers cannot be responded.

## Resources

- **XP** (green): party / items / most relics/events/transforms. Pool **max 5**, does not reset EOT. Overflow thrown away. Rest is **not** blocked by a full pool. Owner.
- **DP** (red): nomster lane. Card **holds** its DP while in play. On leave, controller recovers that DP. **Max 5 DP held in play.**
- **Yellow**: Pathfinder. Call as Champion (pay XP, party slot) **or** Nomster (pay DP, nomster slot) as if played normally. Party-pathfinder acts like party (XP on rest, utility if printed). Nomster-pathfinder acts like nomster (no items even if Utility printed).
- **AP** (blue): header AP = **large blues on the text-box frame, top-right of the box**. No pips = no AP. Never default unread AP to 2. Inner blue = activate cost. Inner black = trigger.
- Attack Power ≠ AP. Attack Power = Power stat + modifiers.

Party: **max 3 Champions** in play (printed). Equip **and** pack each up to Utility.

## Triggers (not actions)

ATTACK, DEFENSE, CALL, RELEASE, ENTER, MOVE, DIG, SLAYER, KO’d, REST. Sector triggers fire when **any Local** meets the condition.

## Genetics (appendix iii–iv, printed icons)

| Gene | Effect |
|---|---|
| Boost | Recover 1 AP whenever this card KOs an Enemy |
| Defense Mechanism | Deal 1 to the Attacker each time this card is Attacked |
| Digger | May Dig before actions; while Digging: cannot be Attacked, cannot Attack, may Pass and be Passed, ignores Regional Effects, until the start of your next turn |
| Focus | On resolved Attack, d6; 6 → Attack Power 2× for that Attack |
| Flying | Can only be Attacked by Flying, Reach, or Long Range |
| Genius | Items Called targeting this card cost 1 XP less |
| Hunter | Generate 1 XP whenever this card KOs an Enemy |
| Imposing | 1 AOE to other Locals each time this card resolves an Action |
| Long Range | May Attack targets in **adjacent sectors of their lane** |
| Nimble | +2 Move in Jungle, City, and Mountain sectors |
| Quick Reflex | On a successful Attack declared on this card, d6: evens → deal this card’s Attack Power to the Attacker **before** their Attack resolves; odds → same damage **after**, if able |
| Reach | May Attack Flying |
| Siphon | Heal 1 each time this card deals Damage to an Enemy |
| Tough Skin | Each instance of Damage to this card is reduced by 1. Piercing ignores this. Piercing is a glossary keyword, not a gene |

Stun: disables Genetics and Card Actions until next Rest. Explorer abilities still work.

Piercing, AOE, Local, Pass, and Regional Effects are glossary keywords on pages vi–viii. They are not genes. The fourteen genes are the two appendix spreads and nothing else.

## Types / icons

Labeled plates (Ralph, Big Daddy, Dragon Scale, Yokey):

- **Slot 1** — top-left **icon** = card category: Boss, Champion, Nomster, Item, Event, Relic, …
- **Slot 11** — class line = **additional types** (one or more). `Kaiju Hunter` is one type. `Egg Critter` = Egg **and** Critter. `Boss Kaiju Hunter` = Boss **and** Kaiju Hunter. `Mutation` is Dragon Scale’s slot 11. Slot 1 ≠ slot 11 (Yokey is Nomster in slot 1, Egg+Critter in 11).
- **Slot 9** — synergy icon, separate from class types.
- Key (slot 13) = unique-in-play. Deck limit (slot 12) can still be 3 (Ralph is Key **and** 3 per deck).
- Pathfinder = yellow pips **and** reminder text. Not a CardType.

## Other card types

- Items: green XP, equip to party. Some (Food) effect on Release. Inner AP costs can exist on items; items have **no header AP**.
- Transformations: pay listed XP (champions) or spend the nomster action; new form on top; stats/genes replaced; **damage and rest carry**; Utility drop → Release items down to legal; if the transform leaves, cards under it follow.
- Relics: unique; hearts; red or green cost; slide under a Sector; **not** Ally or Enemy; either side may Attack them.
- Events: often free; Party, Nomster, or Last Call; action even if 0; discard after unless said otherwise.
- KO: 0 hearts → discard with attachments/packed unless said otherwise.

## Owner overrides

See `OWNER_LOCKS.json`.
