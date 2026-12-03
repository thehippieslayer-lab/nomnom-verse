# Engine vs printed rules (2026-09-17)

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](nomnom/ROADMAP.md), [ENGINE_BLUEPRINT](nomnom/ENGINE_BLUEPRINT.md), [FACE_READS](nomnom/FACE_READS.md), and `node scripts/kg.mjs`.

Verdict: **not an accurate NomNom match.** It is a setup + turn-shell with stub combat.
Faces and a few owner locks are real. `ops: []` on every card. Tests prove the shell, not the game.

## Matches printed law

- Win: KO enemy boss, or empty enemy party in play
- Setup shape: roll, winner chooses first, draw 8, soft mulligan (reshuffle, draw 8, bottom 1 per mulligan), starter champion or Pathfinder resting in party 1, then reveal
- Turn order: Waking → Party → Nomster → Last Call → End (Start of Turn exists as a type, is skipped)
- First-turn no draw
- Party 3 / Nomster 6 / hand 8 / 5 sectors / XP cap 5 / DP in play cap 5
- Pathfinder is a flag, not a CardType; yellow can call party (XP) or nomster (DP)
- Resting a party champion/pathfinder yields XP = calling cost, overflow thrown away
- One ally at a time until Rest (`activeAlly`)
- Starter is free from hand (not paid as a Call)
- Illegal `apply` is a no-op (same object)

## Wrong vs rules (bugs, not just missing FACE)

| Printed | Engine |
|---|---|
| START OF TURN then Waking | Reveal jumped to Waking | **Fixed:** ack_reveal → start; pass → waking; end pass → opponent start |
| Nomsters block Pass unless Attacked or out of range; Cactuarnasaur never | Move ignored blockers | **Partial:** beyond-blocker + never-pass cactus. Abstract 0–9 not left/right lanes. |
| Nomsters cannot share a space | No occupancy |
| Called champion starts at Entrance and **must Move into play that turn**; cannot go back to Entrance | Space -1, no forced move, no entrance lock |
| Nomster marker: any space on **your** 5 sectors | Dumped on space 0 or 9 |
| Sector = multiple spaces + local/region effects | 10 abstract indices, no locals |
| Combat: declare → responses → resolve; QR / EM / Tough Skin / Hunter dice | Instant subtract | **Partial:** windows + Tough Skin + QR/DM/Focus/Hunter/Siphon/Boost/Flying. No response cards. EM not a gene. |
| Attack Power ≠ AP | Named right in types; genetics unused except `reach` |
| 0 AP must Rest | Can pass the phase still holding the ally |
| Utility = equipped + packed item cap | Attach ignores utility |
| Level-up unlocks printed Lvl abilities | Counter only |
| Unread hearts are ASK | `hearts ?? 1` invents a body | **Fixed:** no hearts → no spawn, not callable |
| Relics call into a sector | Not callable |
| Events/items have printed effects | Discard/attach, `ops` never run |
| Hunters vs Hunger are official lists | Reconstructed 40-counts, not verified lists |

## Missing systems (not stubbed)

Response stack, combat phases, activate (inner blue pips), genetics as dice/keywords (Focus, Flying, Hunter, QR, Nimble, Siphon, DM, Boost, Piercing, Tough Skin), sector locals, pass rules, packed items, transformations, START/REST/ENTER/ATTACK/KO triggers from FACE text, Rival that plays the game (first-legal clicker).

## Catalog honesty

| | n |
|---|---|
| Cards | 167 |
| `ops: []` | 167 |
| Owner source | 58 |
| ASK source | 109 |
| `baseAP` set | 45 |
| `hearts` set | **5** |
| `callingCost` set | **6** |
| `power` set | 8 |

Unread AP is not defaulted to 2 (good). Unread hearts become 1 at spawn (bad).

## Table

Shows 1630-ish faces, legal buttons, inspect. It is not the playmat: no party lane vs nomster lane vs sector spaces, no location markers, no blocking, no dice genetics. Rival is a button.

## Accurate enough to ship when

FACE plates exist for anything that can enter play, `apply()` runs printed ops, combat stack + pass rules + sector spaces match the map, genetics fire, START exists, no `?? 1` hearts.
