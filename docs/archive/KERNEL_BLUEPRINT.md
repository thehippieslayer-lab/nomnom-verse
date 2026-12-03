# Kernel blueprint

**STALE (Grok era). Do not follow this file.** The current engine design is [ENGINE_BLUEPRINT.md](ENGINE_BLUEPRINT.md) and the project plan is [ROADMAP.md](ROADMAP.md), both written 2026-11-25.

Written 2026-11-03 from the files, not from an older plan. Spec is [GAME_LAW.md](GAME_LAW.md) and the locked plates in [PLAY.md](PLAY.md). Owner beats a read. A null field stays null.

This file is the work order. [KERNEL_REBUILD.md](KERNEL_REBUILD.md) is retired.

## Done

A scripted match of locked cards can be replayed from a seed. Every interaction named in `PLAY.md` either happens in `engine.ts` or is still ASK on the card, and the test name says which. Illegal actions do not change state. No unread plate has an `ops` entry. The table only calls `Kernel.create`, `Kernel.legal`, and `Kernel.apply`.

Not done: all 167 faces encoded, a pretty board, an AI that knows cards.

## Do not

- Rebuild a rule that already has a passing test. Audit first.
- Put a stat on a card because a neighbor has it.
- Default a missing AP to 2 or a missing heart to 1.
- Turn OCR text into an op. Only an owner lock or a face that has been proven the same way Alpha's 10 was proven.
- Encode a card ahead of the slice that needs it.
- Treat a written plan as the work. A slice is done when `npm run kernel` passes and the new test is in `src/engine/kernel.test.ts`.

## Baseline (verified this date)

| Piece | State |
|---|---|
| Facade | `Kernel.create / legal / apply / hash / replay` in `src/engine/kernel.ts` |
| Rules | `src/engine/engine.ts`, 804 lines. Turn phases, call, attach, move, attack, rest, level counter, combat steps |
| Tests | 19 passing in `src/engine/kernel.test.ts` |
| Effects | 3 cards have ops: Peanut `destroy-attach`, one `stun-d6`, Medkit `heal-d6` |
| Response window | `pass_combat` only. Nothing can be played into it |
| Genes in code | Tough Skin, Piercing, Siphon, Focus, Hunter, Boost, Quick Reflexes, Defense Mechanism, Flying, Reach, Long Range (Long Range only as "may hit Flying") |
| Genes named but not checked | Nimble, Digger, Genius, Imposing |
| Board | Spaces `-1`, `0–4`, `5–9`. No regional effect. No relic-under-sector. No transform stack |
| Data | 167 cards in `src/data/cards.ts`. 11 locked hearts. 95 heart reads. 4 bodies with no heart. 13 locked gene lists. 46 locked header AP. 3 measured AP still ask (Game Ghosts) |

Tests that already exist and must keep passing:

- Pathfinder is not a card type. No "Unique Champion" subtype.
- Ralph AP is 3. Mako AP is 3. Unset AP is not 2. Unread hearts are not 1 and block Call.
- Create, legal roll, replay hash. Illegal apply returns the same object.
- XP never exceeds 5. Setup through reveal is deterministic. Reveal enters START, not Waking.
- Declare spends AP and does not deal yet. Piercing ignores Tough Skin.
- Two nomsters cannot share a space. A called champion must leave Entrance and cannot rest there.
- Cactuarnasaur cannot be passed even after an attack.
- Unread cards have empty ops. Peanut's attack destroys an attachment. Medkit heals a d6 for 1 AP.

## Order

Each slice starts with an audit line: the law sentence, the function that already does it, or "absent." If the function exists, add the missing test. Do not write a second function.

```
B0  this file
B1  audit matrix          GAME_LAW section → test name or "absent"
B2  effect language       types only, old 3 ops still run
B3  combat stack          responses, QR timing, cancel, exceptions
B4  genes                 one function each, locked carriers only
B5  explorer abilities    level, stun, search-and-call, release, swap
B6  lanes and the mat     boss phase, pathfinder call, sector, relic, transform
B7  locked plates         one PLAY.md row per test, only when its fields are filled
B8  table                 after one full replay exists
```

Faces are read only when the next slice is blocked on a field. They are not a separate project in front of the kernel.

## B1 — Audit matrix

Write `docs/nomnom/KERNEL_AUDIT.md`. One row per law heading in `GAME_LAW.md` and each plate in `PLAY.md`.

Columns: rule, `engine.ts` function or "absent", test name or "none", blocked by which ASK.

Exit: every row filled from the source. No row says "done" without a function name or a test name. This file is the punch list for B3–B7. Do not start B3 before it exists.

## B2 — Effect language

Replace the six-op union in `src/engine/types.ts` with operations that can say what `PLAY.md` already says. Keep the three existing ops working through the new type so the 19 tests stay green.

An op needs:

| Field | Why |
|---|---|
| `when` | ATTACK, DEFENSE, CALL, RELEASE, ENTER, MOVE, DIG, SLAYER, KO'd, REST, START, or activate |
| `costAP` | Inner blue pips. Separate from `baseAP` |
| `level` | Line is inert until `inst.level` is at least this. Level-up is not a card action |
| `notAnAction` | Search-and-Call, Release |
| `who` / `n` / `filter` | Target and amount. Filter is a type or synergy (`kaiju`, `jungle`, `water`), not a card id copied from Ralph |

A card with `source: "ask"` or an empty owner text gets `ops: []`. The existing test "unread cards still have empty ops" stays.

Exit: the three current ops are expressed in the new shape, `npm run kernel` is 19 passing, and a type test rejects an op whose `when` is not in the list. No new card is encoded in this slice.

## B3 — Combat stack

Law: declare (1 AP, no refund if cancelled) → responses, defender first, then alternate, first in last out → DEFENSE triggers → resolve attack power → ATTACK triggers. Triggers cannot be responded to. Responses are only to Move, Attack, and Activate.

Already true: declare spends AP and does not deal yet. Piercing ignores Tough Skin. Peanut's ATTACK op fires. Quick Reflexes, Focus, Defense Mechanism, and Boost are branched inside `advanceCombat`.

Build:

- A stack on `GameState` during the response step. Pass advances. A legal response pushes. Resolving pops.
- Quick Reflexes: even die deals this card's attack power before resolve; odd deals it after, if the attacker is still there. One test with a fixed seed for each.
- Cancel: a response that removes the attack skips later steps and does not give the AP back.
- Sabregryph's attacks do not open Quick Reflexes or Evasive Maneuvers. Evasive Maneuvers is a card trigger, not a gene.
- Regulos's Quick Reflexes also answers Long Range.
- Focus: on a resolved attack, a 6 doubles that attack's power. Seeded test.

Cards allowed: Peanut, Power Porpoise, Nomkey, Feather Wings, Sabregryph (the exception text is an owner lock), Regulos (power 7 and the QR exception are owner locks; hearts stay a read of 15 until locked).

Exit: new tests named for those sentences. Old combat tests still pass.

## B4 — Genes

One function per gene, called from damage, targeting, move, call, and KO. Do not add another `if` in the middle of `advanceCombat`.

| Gene | Rule | Carrier already locked |
|---|---|---|
| Boost | KO an enemy → +1 AP | Sir Nameless |
| Defense Mechanism | Attacked → 1 damage to the attacker | Televine, Shrompy |
| Digger | May dig; while digging cannot be attacked or attack, may pass and be passed, ignores regional, until this explorer's next turn | none locked — do not invent a carrier |
| Focus | Resolved attack, d6, 6 doubles power | Doka, Sir Nameless, Meowdew, Bubble Crab |
| Flying | Only Flying, Reach, or Long Range may attack it | Sir Nameless, Feather Wings |
| Genius | Items called onto this card cost 1 XP less | none locked — do not invent a carrier |
| Hunter | KO an enemy → +1 XP | Ralph, Doka |
| Imposing | Resolved action → 1 to other locals | none locked — do not invent a carrier |
| Long Range | May attack the adjacent sector in the same lane | none locked as a gene on a finished plate — do not invent a carrier |
| Nimble | +2 move in Jungle, City, or Mountain | Nomkey, Televine |
| Piercing | Ignores Tough Skin | Power Porpoise, Waggz, Lenny (companion text) |
| Quick Reflexes | See B3 | Ralph, Doka, Regulos |
| Reach | May attack Flying | Ralph, Nomkey |
| Siphon | Heal 1 when this card deals damage to an enemy | Televine |
| Tough Skin | Each damage instance −1 | Peanut, Agobo |

Stun turns genes and the four card actions off. Call, Level-Up, Release, Rest, and Respond still work. Test with a stunned Ralph: no attack, Rest still legal.

Exit: a test per gene that has a locked carrier. The four with no carrier stay absent and the audit row says so.

## B5 — Explorer abilities

These are not card actions.

- Level-up pays the calling cost again. Champions start at level 0. A level line in `ops` does not fire early. Resting a party member adds XP equal to the calling cost, cap 5, extra thrown away, and a full pool does not block the rest.
- At 0 AP the only card action left is none; the card must Rest. Rest does not heal.
- One ally stays active until it rests.
- Swap equipped ↔ packed costs 1 AP. Each side caps at Utility. Doka is 0, so he cannot pack. Udoni is 3 and 3.
- Search-and-Call resolves during the trigger. It is not in `getLegalActions` as a Call.
- Release removes the card, returns a nomster's DP, and is not a KO. It does not give prize XP.

Exit: tests for Ralph rest → +3 XP and stop at 5; a level-1 line silent at level 0; Doka cannot pack; a search-and-call op is not offered as Call.

## B6 — Lanes and the mat

- A boss may act in Party or in Nomster, then must Rest. Bosses never enter hand or deck.
- A pathfinder may be called as a champion (XP, party slot) or a nomster (DP, nomster slot). In the nomster lane it cannot equip, even if Utility is printed. Shrompy is the locked example.
- DP held in play is the sum of nomster DP, max 5. Nomkey 1 + Televine 3 = 4. A 2 DP card does not fit until one leaves, and leaving returns that DP. Test this with the locked costs.
- Nomsters cannot share a space (already tested). Party can share. A called champion enters at Entrance and must move in that turn (already tested). The starter is placed resting and does not have to move.
- Sector: five per explorer, shuffled separately from the deck. A regional effect fires for a Local in that sector. "Ignore regional" (Strong Heart, Regulos, Dawn Tree) skips it. Do not invent Arcanum's regional text; it is ASK.
- Tsunomigator's ENTER (sector becomes Water, −2 move minimum 1 to non-Water locals) waits until that sentence is a lock, not an OCR line.
- Relic: unique, sits under a sector, is neither ally nor enemy, either side may attack it. No relic is encoded until its hearts and cost are locked.
- Transformation: pay the cost, new form on top, damage and rest carry, Utility drop releases items down to the new cap, and if the form leaves the cards under it follow. Big Red stays out until hearts and AP are locked.

Exit: boss-phase test, Shrompy called both ways, DP 4-then-blocked, starter does not have to leave Entrance. Regional, relic, and transform tests are written only for plates that are no longer ASK.

## B7 — Locked plates

After B3–B6, encode one `PLAY.md` row at a time. The test name is the card and the sentence. Skip the row if any field the sentence uses is ASK.

First cluster, because the fields are already owner-locked:

1. Ralph — level 1 search Ralph's Arm, level 2 +4 hearts, level 3 the 1 AP d6 heal. Rest pays 3.
2. Medkit, Feather Wings, Strong Heart, Saw Blade — attach mods and the one activate. Saw Blade's jungle bonus needs the sector synergy from B6.
3. Nomkey and Televine — Nimble in a jungle sector, Channel Surf at 2 AP, Siphon, Defense Mechanism.
4. Doka — once per game, pay a local dino's calling cost, attach as companion, gain that much hearts and attack.
5. Sir Nameless — CALL warp, REST release, Flying, Boost.
6. Yokey — move 0, no genes, enemy ENTER may release and attach, 1 damage at each rest, cannot unattach.
7. Cactuarnasaur — already refuses Pass. Taunt (must be the target of local enemy attacks) is the remaining sentence.
8. Gamma Bat — stun on 5–6, and stun means B4's rule.
9. Alpha Horned Fly — Horned Fly +1 attack, 1 AP warp to an adjacent Horned Fly, ATTACK search-and-call from discard. Hearts are now locked at 10.

Do not encode Mugi, Vincen, Ziegler, Leo, or the unread nomsters to fill a hole.

## Faces, only when a slice is blocked

The reader that matched locked digits (hole count, then match to a locked glyph) is the method. A number is stored as a read when it clears that bar. It becomes a lock only when you confirm it.

Open, and blocking some plates:

| Card | Conflict | What uses it |
|---|---|---|
| Dawn Tree | stored read 2, glyph match 20 | boss hearts |
| Sword Head | stored 4, glyph 14 | hearts |
| Power Porpoise | stored 4, glyph 14 | Piercing carrier's hearts |
| Sand Turtle | stored 1, glyph 10 | hearts |
| Big Red | stored 4, glyph 14 | transform is blocked until hearts and AP are locked |
| Peanut | faces disagreed, 13 and 1, both discarded | Tough Skin carrier has no heart total |
| Prowlumbra | locked at 6 | done |

Four bodies still have no heart at all: Dawntree Guardian, Peanut, Scytheratops, Pitterpat. Genes are locked on 13 cards. Do not match gene chips until a method passes the locked 13 the way the digit matcher passed the locked hearts. The last chip match failed that test.

## B8 — Table

`GameTable.tsx` already asks the kernel for legal actions. After one replay from starter through a boss KO exists as a test, the table may show sectors, entrance, party, and nomster lanes from that same state. No rules in the component.

## Passes

| Slice | Realistic passes | Grows if |
|---|---|---|
| B1 audit | 1 | a law line was skipped |
| B2 effect language | 1–2 | the old 3 ops do not survive the type change |
| B3 combat | 2–3 | response timing fights the current `advanceCombat` |
| B4 genes | 1–2 | a locked carrier's plate is wrong |
| B5 explorer | 2 | level lines need B2 first |
| B6 lanes | 2 | sector text is still ASK, so those tests wait |
| B7 plates | 1 per cluster above | you have to settle a heart first |
| Faces | only the blocking rows | the glyph method cannot separate a digit |

About 15 passes if the open hearts stay reads and those plates are skipped. More if a slice is rewritten instead of audited. Each pass ends with `npm run kernel` and the new test name in the file. A pass that only updates this document is not a slice.
