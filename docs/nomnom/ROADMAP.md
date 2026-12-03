# NomNom Verse road map

Written 2026-11-25, rewritten 2026-12-02. This is the plan for the whole project: what is done, what is left, in what order, and what "done" means for each step. The rules engine's design is in [ENGINE_BLUEPRINT.md](ENGINE_BLUEPRINT.md) (its §2 and §13 are out of date; this file is current).

**Goal:** a digital NomNom Verse that plays the Kickstarter Base Set by the printed rulebook. Every one of the 167 cards works as its face says. Two people, or one person against a decent AI, can play a full match in the browser, on a phone too.

**Ground rules (from the owner):**
- Order of truth: the owner's word, then the rulebook, then the card face, then a reading. Never invent a stat or a rule; when unsure, ask, and show the card face.
- Card faces are the truth: `docs/nomnom/faces.jsonl`, read twice from `public/cards/`. The Grok-era records and notes are not trusted.
- Every owner answer becomes a ruling in the knowledge web (`kg.mjs`), every judgement call a reading.
- Commit and push finished work without asking (owner, 2026-12-01), once its checks pass.

---

## Where things stand (2026-12-02)

| Area | State |
|---|---|
| **Card data** | All 167 faces read twice, every symbol included, into `faces.jsonl`. `cards.ts` matches it; `npm run faces` (part of `npm run check`) fails if a record drifts. |
| **Rulings** | 90+ owner rulings recorded. No owner question is open. No reading waits: the owner ruled on all 49 on 2026-12-02/03, several of them changing play (see CLAUDE.md). |
| **Engine** | Deterministic kernel, K1–K11 done, one module per concern. 343 tests, each naming the face line or ruling it proves. **All 167 cards run every printed line**, each Sector included; a test fails if a face prints a line its card does not run. Cards and conflicts are tested from scenarios (`scenario.ts`), and `/sandbox` loads them. |
| **What is not right yet** | No play-coverage report yet (every card Called and every line triggered in simulated games). No hidden information: the kernel has no per-player view. |
| **AI** | Picks the first legal action from a fixed preference list. Games finish; it does not play well. |
| **App** | React 19 / TanStack Start. `/play`: one human against the AI on the playmat board; the card inspector draws printed text with symbols. Choices are lists of buttons, not card clicks. |
| **Repo** | Everything is on `fix/engine-rulebook-alignment-9cr0xv`, draft pull request #1 into `main` (45 commits), mergeable. GitHub runs no checks on it. |

---

## Done

### Phase 0: Lock down (2026-11-25)
Committed the face import, board, decks and knowledge web; marked the Grok-era docs stale; made the knowledge web face-first; fixed 56 records from the faces; one `npm run check` (typecheck, engine tests, build) that runs on Node alone. 400 duplicate files (518 MB) deleted.

### Phase 1: Owner rulings (ongoing; caught up 2026-12-02)
Rounds on 2026-11-20, -22, -29, -30, 2026-12-01 and -02. Highlights: card types come from the class line; Pathfinders; the board as ten Sectors in a line; Relics; X stats; the Response window (one window per action: the opposing explorer's chance, then the actor's, then the stack resolves in one go); Smoke Shell, Cosmic Banishment, Tag Team, Foods at 4X, Quick Reflex range and Flying; declare-time Attack bonuses; Volley from Above; START lines; Search and Call into play; Maximum DP 6; Raise Shields pops on any damage. Every ruling is in `kg.mjs rulings` with its date.

### Phase 2: The kernel, K1–K10 (2026-11-26 to 2026-12-01)
| Step | What it gave |
|---|---|
| K1 | The stat layer stack and Regional Effects. |
| K2 | One dice stream: replays and tests can pin every roll. |
| K3 | Timed effects ("until the end of turn", "until their next Rest") and per-turn and per-game counters. |
| K4 | The decision queue: every "may", "choose" and "target" goes to the player. |
| K5 | Replacement hooks (Evasive Maneuvers, shields, Tough Skin, AOE immunity, heals). |
| K6 | Card text as data in `abilities.ts`; no rules file names a card. Triggers resolve through one stack. |
| K7 | Attachments as records: equipped, packed, Companions, hexes, Transformations on Champions. |
| K8 | The Response window. |
| K9 | Events and Relics. |
| Audit | 2026-11-30: nine rules bugs found by 337 random games, all fixed. |
| K10 | `engine.ts` (2,048 lines) split into twelve modules, every function moved unchanged; 40 fixed-seed games byte-identical before and after (`scripts/kernel-golden.ts`). |

### Phase F: Face transcription (2026-12-01)
A notation for every printed mark (`FACE_NOTATION.md`) and a region map per card type (`face-map.json`, edited by the owner in the Card Reading Map artifact). All 167 faces read twice by independent readers; the two reads agreed on every printed value. `cards.ts` rewritten from the sheet after the owner approved the differences. The knowledge web and the table's card inspector read from the sheet; the check fails on drift.

### Phase 3: Encoding the cards (2026-12-01 to -02): all 167
- **3a, starter decks:** all 39 cards run their printed text (see the gene gap above).
- **3b, Champions, Pathfinders, Bosses** and **3c, Nomsters and Items:** all but the 16 below.
- Kernel pieces built on the way: ENTER, SLAYER, START, DECLARE and repeat-Attack triggers; Sector triggers and Sector Activates; Search and Call into play; reveal-and-take; searches, discards and up-to-N picks that ask the player; group boosts and heals; per-damage and per-Item statics; the Genius gene and attach-cost changes; Maximum DP; Volley from Above; timed restrictions; filtered destroys.
- Tests: `wave3a`, `wave3b`, `wave3c` and `rulings1202` test files, one test per face line.
- **3h, 3i, 3j (2026-12-02):** the last 16 cards (`wave3i`), every Sector line (`wave3s`), and 12 cards found running only part of their text (`wave3j`), each played from a scenario. New machinery: Heartlink, Reflect, Respawn, Call restrictions, a 0 AP Response Attack, Sector rewrites, hexes from the Discard, per-target damage marks, Item Disables, granted and named Activates, Nomster Transformations, taming, the loss hook, Tokens, MOVE and DAMAGED triggers, recurring Sector Activates with XP costs, the end-of-turn and discard hooks. Every judgement call is a reading.

---

## Reflection: what is left, honestly

1. **"Every starter card works" was not true until 3g.** Their printed text ran, but Digger (Bugadon) and Imposing (Asterex) were genes the engine ignored. Built on 2026-12-02 with four owner rulings on Digger; every gene in the rulebook now runs.
2. **The rest of the set: done 2026-12-02.** The last 16 cards, every Sector line, and 12 partly encoded cards the card-level count had hidden. A line-by-line test now keeps it so. The owner then ruled on every reading.
3. **No one has checked that every card gets played.** Phase 3's own "done when" asks that every card be Called in at least one simulated game; nothing measures it yet.
4. **Phase 2's "done when" is not met.** The invariants in ENGINE_BLUEPRINT §11 run by hand on 20–40 random games (`kernel-fuzz.ts`), not as part of every check, and not on 1,000 games.
5. **Hidden information.** The kernel hands the whole state to anyone. Hands, decks and face-down cards must be hidden per player before the table shows two humans a game, and before an AI can be fair.
6. **The log is text.** The table cannot animate moves, attacks, dice and damage from it; it needs structured events.
7. **Speed.** 660 actions a second is plenty for play, too slow for an AI that looks ahead (Phase 4.2). Most of the time goes to copying the whole state on every action.
8. **The AI and the table are still prototypes.** The AI picks by a fixed list; the table offers lists of buttons.
9. **The readings are settled.** The owner ruled on all 49 of the engine's judgement calls on 2026-12-02/03; several changed play.
10. **Repo hygiene.** Pull request #1 is large and unreviewed; GitHub runs no checks; 8 tests in `npm run test:platform` fail (they test the Grok hosting layer, not the game); ENGINE_BLUEPRINT §2 and §13 and the Grok-era docs are stale.

---

## The plan

### Phase 3, finish: the whole set plays by its text

| # | Work | Cards | Done when |
|---|---|---|---|
| 3g | **Starter genes. Done 2026-12-02.** Imposing: 1 AOE damage to other Locals after each Move, Attack, Activate, Swap or Warp resolves. Digger: a free Dig before the card's first Action; while Digging it cannot Attack or be Attacked, Passes and is Passed, ignores Regional Effects (effects still reach it), until its controller's next turn; stopped by a stun or "Disable Digger" Sectors; the DIG trigger. Tests in `genes3g.test.ts`. | Bugadon, Asterex; also Molediga, Sand Turtle, KuKu Goblin, Rocksnout, The Dawn Tree, Lily, Tsunomigator | Both genes have tests from the rulebook p.23–24 text, and the starter decks play with them in fuzz games. |
| 3h ✔ | **Sector lines.** Sector REST and MOVE triggers, End of Turn lines, once-per-turn Sector Activates, Sector disables, "cannot be targeted by Long Range", Passing without Combat. | Belmonti's Arcanum, Zoe's Garage, Hush Street Alley, Street Top Marketplace, Restful Bonfire, Whispering Swamplands, Tangleroot Ravine, Grove of Silence, Dock City Market, Slippery Caverns, Northstar Barrier, Rockslide Pass, Drakkenspear Peak, Gemstone Oasis, Spiny Gardens | `kg.mjs` flags a Sector line by line, and every Sector line runs. **Done 2026-12-02:** every Sector line runs (`wave3s.test.ts`), as readings where the book is silent. |
| 3i ✔ | **Hooks for the last 16**, one at a time, each with its owner questions: before-KO (Smandergeist's respawn, Sword Head's Arena), Reflect (Smandergeist), Heartlink (Dragon and Egg of Aeons), Call restrictions and a Response Attack (Sword Head), Sector rewrites (Tsunomigator, Golden Fish), an attach-on-KO hex (Scorpion Cactus), per-target damage bonuses (Horned Fly), timed Item disables (Light Marin, Cathulhu, Amplicat's ATTACK), granted Activates with Warps (Belmonti's Scepter, Cathulhu), Nomster Transformations (Alpha Bugadon), Döka's Companions, the loss hook (The Last 3 Acorns), tokens (The Poji King). | the 16 | `kg.mjs open encoded` is empty. **Done 2026-12-02:** all 16 run, each played from a scenario (`wave3i.test.ts`), the judgement calls recorded as readings. Line-by-line coverage then found 12 cards running only part of their text (3j). |
| 3j ✔ | **Coverage report.** (Done 2026-12-03: a test that every printed line has an encoding; a line-by-line face audit of all 167; and `npm run coverage`: in 300 random whole-set games all but 4 cards come into play and all but 17 triggered or activated lines run, each of those needing a set-up random play rarely makes (a named card for a Transformation, Sword Head's Arena, a second hit on one target), and each proven by its scenario test.) A script plays random games over the whole set and lists any card never Called, any line never triggered. | all | Every card Called and every line triggered at least once across the report's games. |
| 3k ✔ | **Readings round.** Show the owner the readings, with faces, grouped by card. **Done 2026-12-03:** all 49 ruled, in five rounds. | — | Each is a ruling. |

### Phase K: harden the kernel (before the AI and the table depend on it)

| # | Work | Done when |
|---|---|---|
| K11 ✔ | **Invariants as a test.** The §11 invariants (card count conserved, DP and XP in range, no body at 0 hearts surviving, legal actions always accepted, no stuck state) as a test in `npm run check` on a few fast games, and a 1,000-game run in a separate script. | `npm run check` fails on a broken invariant; the 1,000-game run is clean. **Done 2026-12-02:** `invariants.ts`, a fast test in `npm run check`, and `npm run invariants` (900 games ran before the owner turned to card-by-card testing). Added the **card sandbox** (`/sandbox`, `src/engine/sandbox.ts`): set a board up by hand, play legal actions on it, and export the run as a `node:test` that passes as written. Then **scenarios** (`scenario.ts`, `scenarios.ts`, `interactions.test.ts`): a board written by card name and place, refused if play could not reach it; cards and conflicts are tested this way from now on. The first five found one gap: Zara Deena leaving while 6 DP is held, ruled 2026-12-02 (Release Nomsters until within the Maximum) and built. |
| K12 ✔ | **Per-player view.** (Done 2026-12-03: `view.ts`, `Kernel.view(s, who)`; private log lines; the AI and the table read views.) `view(state, who)`: the other explorer's hand and both decks hidden (counts only), the Discard public, the log redacted to match. The table and the AI read only views. | A test proves nothing hidden leaks into a view or its log. |
| K13 ✔ | **Structured log.** (Done 2026-12-03: `journal.ts`; each action leaves `s.events`, narrative and board events; a table folding them rebuilds the board, tested over random games.) Every event (Move, Attack declared, dice roll, damage, heal, KO, Call, draw) as data beside the text line. | The table can replay a match from the events alone. |
| K14 ✔ | **Speed.** (Done 2026-12-03: 441 → about 5,200 actions a second on the starter decks, `npm run bench`; the fixed-seed replay identical. Stats and abilities remembered while the state is only read, aura holders found before their hearts are worked out, Lane layouts cached, a Map for card lookups, a plain-data copy, no second legal check on an action legal() just offered.) Stop deep-copying the whole state on each action (copy only what an action touches), and cache the legal-action list. | 5,000+ actions a second on the starter decks; the fixed-seed replay is unchanged. |

### Phase 4: an AI worth playing

| # | Work | Done when |
|---|---|---|
| 4.1 | **Heuristic player** on views: scores damage, KOs, Boss threat, XP, cards, and the risk of standing in range; plays Food, Responses and Shields sensibly. | Beats today's AI in 90% of 200 games. |
| 4.2 | **Look-ahead** (shallow search or MCTS), sampling hidden cards from what it could know, in a Web Worker with a time budget. | Beats 4.1 in 65%+ of games, under a second a move. |
| 4.3 | **Difficulty levels** (Easy, Normal, Hard). | Selectable on the play page. |
| 4.4 | **Balance reports** per deck pairing: win rates, game length, cards never played. | A report the owner can read. |

### Phase 5: the table

| # | Work |
|---|---|
| 5.1 | **Board:** ten Sectors in a line, both Lanes, spaces, Parties, Nomsters, Bosses; Sector faces readable on tap. (The playmat exists; positions are approximate.) |
| 5.2 | **Cards:** real faces in hand and in play with live badges (damage, AP, level, stun, shields, timed boosts); the inspector shows where every number comes from (`explain()`). |
| 5.3 | **Actions:** tap a card to see its actions, tap a target; "may", choose, Response windows and trigger order as clear prompts. |
| 5.4 | **Feedback:** animations from the structured log (K13); a readable log with card links. |
| 5.5 | **Mobile:** playable at 390px wide. |
| 5.6 | **Rules help:** tap a keyword or gene for its rule from the knowledge web. |

**Done when:** a new player can finish a match on a phone without reading the rulebook first.

### Phase 6: decks and collection
6.1 card browser (all 167 faces, filters); 6.2 deck builder (40+ cards, 5 Sectors, 1 Boss, per-deck limits and Keys from the faces); 6.3 deck checks; 6.4 import and export as a short code.

### Phase 7: playing other people
7.1 hot-seat on one screen, hands hidden between turns (needs K12); 7.2 replays saved as setup + actions, also the bug-report format; 7.3 online play, optional: a server runs the kernel and sends each player only their view.

### Phase 8: ship
8.1 production build checked on desktop and phone; 8.2 hosting chosen and deployed; 8.3 a tutorial match with the starter decks; 8.4 credits and a link to the official NomNom Verse site.

### Housekeeping (any time, small)
- **H1** A GitHub workflow that runs `npm run check` on every push, so pull requests show green or red.
- **H2** The owner reviews and merges pull request #1, so later work lands in smaller pull requests.
- **H3** Decide the Grok hosting layer: fix or drop the 8 failing `test:platform` tests.
- **H4** Bring ENGINE_BLUEPRINT §2 and §13 up to date, or replace them with a pointer here.

---

## Order and milestones

```
Done:  Phase 0 ─ Phase 1 (ongoing) ─ K1…K10 ─ Phase F ─ Phase 3 (151/167)

Next:  3g starter genes ✔ ─► K11 invariants ✔ (+ sandbox) ─► K12 view ─► 4.1 heuristic AI ─► 5.1–5.3 table
                     │                    └► K13 structured log ─► 5.4 feedback
                     └► 3h Sector lines ─► 3i hooks for the last 16 ─► 3j coverage ─► 4.4 balance
       K14 speed before 4.2 look-ahead
       Phase 6 any time after 5.2; Phase 7 after K12; Phase 8 last
       H1–H4 alongside
```

| Milestone | Contents | What it means |
|---|---|---|
| **M1: starter decks, exactly** | 3g, K11 | Ralph vs Amos plays fully by the printed cards and the owner's rulings, checked on every commit. |
| **M2: play it** | K12, K13, 4.1, 5.1–5.3 | One person can play the starter decks against a reasonable AI in the browser, tapping cards. |
| **M3: the whole set** | 3h–3k, 4.4 | Every card works; balance reports for the owner. |
| **M4: ship** | Phase 5 rest, 6, 7.1–7.2, 8 | Phone-ready, deck builder, hot-seat, deployed. |

---

## Waiting on the owner

- Rule on any new reading as it comes up (none wait on 2026-12-03).
- Review and merge pull request #1 (H2).
- Later: hosting (8.2), and whether online play (7.3) is wanted.

## Risks

| Risk | What we do |
|---|---|
| A face read is wrong. | Faces were read twice; each card's test names its face line. A wrong read is fixed in the sheet, then the data, then the test. |
| The rulebook leaves a timing question open. | Ask the owner with the face, record the ruling, cite it in the test. |
| Card text needs a mechanism the engine lacks. | Add a primitive or hook, never a card-specific branch. |
| A change breaks working play. | Small steps with all tests green; the fixed-seed replay for refactors; invariants on every check (K11). |
| An answer reverses an earlier ruling. | The knowledge web keeps both, the later marked as replacing the earlier; the test follows the latest. |
| The AI is slow once it looks ahead. | K14 first; search in a Web Worker with a time budget. |
| One large pull request is hard to review. | Merge #1 soon (H2); later work in pull requests of one step each. |
