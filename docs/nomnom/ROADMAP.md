# NomNom Verse road map

Written 2026-11-25, last updated 2026-12-01. This is the plan for the whole project. The rules engine is designed in detail in [ENGINE_BLUEPRINT.md](ENGINE_BLUEPRINT.md); this file says what gets built, in what order, and what "done" means for each step.

**Goal:** a digital NomNom Verse that plays the Kickstarter Base Set by the printed rulebook. Every one of the 167 cards works as its face says. Two people, or one person against a decent AI, can play a full match in the browser.

**Ground rules (from the owner):**
- Card faces are the truth. The Grok-era records and notes are not trusted. The owner's word beats the rulebook, which beats any read.
- Never invent a stat. An unread or "X" value stays unset and blocks that card until ruled.
- When a card raises a question, show its face.
- Commit only when the owner says so.

---

## Where things stand (2026-12-02)

| Area | State |
|---|---|
| **Card data** | All 167 faces read twice, with every symbol, into `docs/nomnom/faces.jsonl` (Phase F). `src/data/cards.ts` matches it; `npm run faces` (part of `npm run check`) fails if a record drifts. |
| **Knowledge web** | `node scripts/kg.mjs`: cards from the new sheet with their symbols, genes, rule terms, rulebook pages, the 53-icon legend, every owner ruling. No owner question is open; 18 engine readings wait for confirmation (`kg.mjs readings`). |
| **Decks** | The official Ralph Branch and Amos Saurus starter lists (40 cards each), Big Daddy Battleship vs Asterex. Every starter card runs its text. |
| **Engine** | Kernel K1–K10 done, split into one module per concern. 254 tests pass. 151 of 167 cards run their text; the 16 left each need a new hook (Phase 3 below). |
| **AI** | Picks the first legal action from a fixed list. Games finish, but it does not play well. |
| **App** | React 19 / TanStack Start. `/play` shows the playmat board; the card inspector draws printed text with its symbols; picks are still lists, not card clicks. |
| **Repo** | Everything is committed and pushed; draft pull request #1 into `main` (43 commits), mergeable. |

## What comes next, in order

1. **Phase F** (face transcription) and **K10** (engine split): done on 2026-12-01.
2. **Phase 3: encode the cards.** 151 of 167 done; the 16 left need the hooks listed under Phase 3.
3. **The kernel items deferred to after wave 3a:** the §11 invariants as a test, a per-player `view()`, a structured log, and speed. The AI and the table both need them.
4. **Phase 4 (AI)** can start now: every starter card works.
5. Phases 5–8 (table, decks, play with others, ship).

---

## Phase 0: Lock down what we have

Small, quick, and it protects everything after it.

**Done 2026-11-25.**
- 0.1–0.4 are committed. `kg.mjs open differ` is now empty.
- 0.5: `npm run check` (typecheck, the 74 engine tests, build) passes on this machine.
- The npm scripts run Vite through Node, so they work on Windows.
- The Grok template's own tests moved to `npm run test:platform`. 8 of them fail: they expect no baked share card, but the app has one ("NomNom Verse"). They test the Grok hosting layer, not the game.

| # | Task | Done when |
|---|---|---|
| 0.1 | **Commit** the face import, board, decks, knowledge web and the dedupe, in a few logical commits on `fix/engine-rulebook-alignment`. | Owner says go; branch pushed; nothing important left untracked. |
| 0.2 | **Retire the Grok-era docs.** Put a "stale, do not follow" line at the top of `KERNEL_BLUEPRINT.md`, `KERNEL_REBUILD.md`, `REBUILD.md`, `ASKS.md`, `SYMBOLS.md`, `LANDMARKS.md`, `GAME_LAW.md`, `PLAY.md` (or move them to `docs/nomnom/grok-era/`). | A new reader lands on ROADMAP, ENGINE_BLUEPRINT, FACE_READS and the knowledge web, nothing else. |
| 0.3 | **Face-first knowledge web.** Parse the FACE_READS headers into structured face stats (cost, colour, hearts, AP, move, power, utility, synergy, genes, rarity). The card view shows the face stats; the record shows only where it differs. | `kg.mjs 23` shows Peanut from the face; `kg.mjs open differs` lists every record field that disagrees. |
| 0.4 | **Fix the records from the faces.** Replace the 37 differing texts with the face wording; correct stats that disagree; fix the two alt-art Champions stored as Nomsters (Amos Saurus ALT 153, Ralph Branch ALT 162). | `open differs` is empty, or each remaining row has an owner note. |
| 0.5 | **CI basics.** `npm run typecheck`, the engine tests and `npm run build` as one script (`npm run check`), run before each commit. The Python backup step and the Python `backup`/`restore` scripts are gone (git is the backup); `debug.test.ts` is included. | One command, green, on this machine. |

## Phase 1: Owner rulings

Questions only the owner can answer. Each one gets the card face attached. They do not block Phase 2; they block the specific cards in Phase 3.

1. Pitterpat (54) and Acorn Hydra (56): the "X" rules.
2. Grok chat #312, "Does not start Resting".
3. The unruled engine readings (`kg.mjs readings`).
4. Timing details listed in ENGINE_BLUEPRINT §13, asked as each card comes up.
5. K7 readings, to confirm with the faces (`kg.mjs readings`, from=K7).
6. Card 20's face title "The Dawn Tree" vs the record "Dawn Tree"; Molediga's spelling.

Status 2026-11-29: every open ask was answered and recorded (`kg.mjs rulings`); the engine changes they need are listed in `kg.mjs rulings` dated 2026-11-29.

Status 2026-12-01: the owner ruled on all ten unruled engine readings and four more questions (14 rulings). Eight confirmed the engine; six changed it, and those changes are built and tested (Smoke Shell's Local Attack, Cosmic Banishment's XP, Tag Team's different card, Foods at 4X, Quick Reflex against Flying, one Response window per action: the opposing explorer's chance, then the actor's, then the stack resolves in one go; this replaced an earlier ruling of the same day that reopened the window between Responses). Phase 1 stays open for the questions that Phase F and Phase 3 will raise. Done when: every answer is a ruling in the knowledge web (`node scripts/kg.mjs settle <reading> "answer"`), which marks the reading it settles. New readings go in with `kg.mjs add reading "…" about=… from=K8`.

## Phase 2: Rebuild the kernel (ENGINE_BLUEPRINT §12)

Ten steps, each one merged with all tests passing. No big-bang rewrite.

| Step | What | Why it matters |
|---|---|---|
| K1 | Stats layer, Regional Effects, immunity | The five starter Sectors start doing something. |
| K2 | One dice stream | Replays and logs show every roll. |
| K3 | Timed effects and counters | "until end of turn", "until their next Rest", once per turn/game. |
| K4 | Event queue and player choices | Every "may", "choose" and "target" goes to the player, not auto-picked. |
| K5 | Replacement hooks | Evasive Maneuvers, Raise Shields, Smoke Shell, Heartlink, respawn. |
| K6 | Abilities as data | Card text lives in data; no card names in rules code. |
| K7 | Attachments as instances | Food, Companions, Transformations, hexes. |
| K8 | Response window | Food and Smoke Shell played mid-combat. |
| K9 | Events and Relics | The 4 Events and the 12 Relics. |
| K10 | Split `engine.ts` | Files small enough to read in one go. |

**Progress (2026-12-02):** K1–K10 are done and pushed. Phase 2's step list is complete; its "done when" (the §11 invariants on 1,000 simulated games per commit) is not yet met: the fuzz script checks invariants on 20–40 games by hand.

| Step | Status |
|---|---|
| K1 | Done. `stats.ts` holds the stat layers; the Regional Effects of 20 Sectors are written as data in `src/data/abilities.ts`. |
| K2 | Done. All dice come from one stream, and the turn-order roll rerolls ties. |
| K3 | Done. `effects.ts` handles timed effects and the per-turn and per-game counters. |
| K4 | Done. The decision queue and the `choose` action replace the Yokey-only prompt; since K6, triggers go on a stack (active explorer first) and one explorer with two at once picks the order. |
| K5 | Done. `replace.ts` holds the replacement hooks, and Evasive Maneuvers is on the 12 cards that print it. |
| K6 | Done. `ops`, `mods`, `aura`, `warpTo`, `sticky`, `demolishing`, `quietAttack` and `piercing` are gone from the card records. Trigger, activate and warp abilities plus ten effect primitives replace them, and no rules file names a card. The "cannot be Passed" and "must be the target" text checks are keywords now. |
| K7 | Done. Attached cards are records with a role (equipped, packed, Companion, hex) and a controller. Foods resolve when Released, Waggz and Lenny can be Called as Companions, and Big Red goes on top of Mugi as a Transformation. The seven Foods, Waggz, Lenny, Big Red, Leroy Lvl.2–3 and Mugi Lvl.3 are encoded. |
| Audit | 2026-11-30: a full kernel audit and 337 random games found nine rules bugs, all fixed (Level-Up cap, Pathfinders at the Entrance, heart loss KO, Search and Call needing room, Peanut's face, unencoded Items and Events not offered, the mulligan choice, ATTACK triggers after a KO, exact class types). |
| K8 | Done. An Attack's Response window runs Defender first and closes when both explorers pass in a row; a declared Move or Activate waits in a window when the other explorer can respond. Kaiju Cookies, Bubble Crab Chips and Howler Bar may be Released as a Response, and Smoke Shell cancels a Local Attack. Not built: Sword Head's Response Attack (it needs the ENTER trigger). |
| Rulings | 2026-12-01: the six engine changes from the owner's rulings of that day (see Phase 1). |
| K10 | Done 2026-12-01. `engine.ts` (2,048 lines) split into twelve modules of 90–330 lines (ENGINE_BLUEPRINT §10), every function moved unchanged. All tests pass, and 40 fixed-seed games (`scripts/kernel-golden.ts`, half starter decks, half random cards) gave byte-identical states before and after. |
| K9 | Done. The four Events resolve when Called. Relics are Called in the Party phase under any of the ten Sectors, are Local to both Lanes there, can be Attacked by either side and take AOE (owner rulings 2026-11-30). Ten of the twelve Relics are encoded; Egg of Aeons and Last 3 Acorns wait for Heartlink and the loss hook, and two lines wait for Sector state (Golden Fish's ENTER) and the KO hook (Sword Head's Arena). |

**Still missing in the kernel after K9** (from the 2026-11-30 audit; each is built in the Phase 3 wave that first needs it): the Digger, Genius and Imposing genes; the START, End of Turn, ENTER, MOVE, DIG, SLAYER and DEFENSE triggers, and Sector triggers; the before-KO, before-move and before-loss hooks, Heartlink and reflect; cost changes and Call restrictions; Sector rewrites; tokens; Nomster Transformations and the Utility drop on Transform; Raise Shields, once per turn or game, and Sector activates; a per-player `view()` and a structured log; the §11 invariants as a test, and speed (about 100 actions a second).

**Done when:** all invariants in ENGINE_BLUEPRINT §11 run on 1,000 simulated games per commit without a failure, and the 8 already-encoded cards behave exactly as before.

## Phase F: Face transcription, with symbols

**Progress (2026-12-01): Phase F done (F1–F6).** All 167 faces are in `docs/nomnom/faces.jsonl`, each read twice by independent readers. The two reads agreed on every printed value; their doubts became conventions in `FACE_NOTATION.md` or notes in `face-reads/settled.json`. The owner approved the notation and ruled on Dockside Kraken's spaces, the Boss symbol on the class plate, Sabregryph, and the record changes. `cards.ts` now matches the sheet (`node --experimental-strip-types scripts/faces-records.ts` lists 0 differences): Elecko 2 AP, Hush Street Alley 2 spaces a side, Dockside Kraken 1, names exactly as printed (with a display `label` for alt arts and the Game Ghosts), and Bosses and Lenny typed from their full class lines. F6: the knowledge web builds each card's face from the sheet (`kg.mjs 3` shows the printed lines with their symbols marked, and `kg.mjs open differ` compares the records with the sheet); `npm run faces` (part of `npm run check`) fails when a record no longer matches its face; and the table's card inspector draws the printed text with the symbol images (`src/components/game/FaceText.tsx`; text-sized heart, move and power symbols cut by `scripts/kg-text-icons.mjs`).


The first read (2026-11-20) wrote the symbols inside rules text as words and skipped some of what the face prints. This phase reads all 167 faces again into one complete, checkable sheet. Nothing is carried over on trust: every value comes from the image.

**What the first read leaves out**

- Hearts, move, power and AP symbols inside rules text are words, so "+1 power" printed as a symbol cannot be told from the word.
- The green level labels (Lvl.1:), black trigger labels and blue Activate pills are not marked as labels.
- Badges beside the art: 22 are noted, often one where the face shows two or three.
- The gene strip's printed order, the type icon, flavor text, artist, set code and card number.
- Uncertain reads were meant to carry a `?`; none do, so there is no record of which reads were hard.

| # | Task | Done when |
|---|---|---|
| F1 | **Notation.** One token for each of the 52 symbols in the legend (`graph/icons.json`), written the same way everywhere: for example `{hearts}`, `{move}`, `{power}`, `{ap}`, `{gene:tough-skin}`, `{syn:water}`, `{key}`, and label marks for level, trigger and Activate cost. A symbol met on a face that the legend lacks is added to the legend first, with its crop. | The notation is at the top of the sheet, and the owner has seen three sample cards (a Champion, an Item, a Sector) written in it beside their faces. |
| F2 | **Sheet format.** One record per card in a data file (`docs/nomnom/faces.jsonl`), one field per printed region: type icon, name, per-deck line, class line and Key, cost pills (count and colour), synergy, gene strip in order, hearts, AP pills, move, power, Utility or XP, each text line with its label and symbols, every badge, flavor text, footer (artist, set code, rarity, number). Sectors add region, synergy and the space markers on each side. `FACE_READS.md` becomes a readable view generated from this file. | A script checks every record has every field for its card type, and that every symbol token is in the legend. |
| F3 | **Read the faces.** All 167, from the images at full size, in this order: the 39 starter-deck cards, then Champions and Bosses, Nomsters, Items, Relics and Transformations, Events, Sectors, alt arts. Each face is read twice, the second time without sight of the first, and the two are compared. | Both reads exist for all 167 and every difference between them is listed. |
| F4 | **Settle differences.** Where the two reads differ, or a read is unsure, look again at the crop; if it is still unclear, show the owner the face. "X" stats and anything unreadable stay unset. | No open difference; each owner answer is a ruling in the knowledge web. |
| F5 | **Compare with today's records.** List every place the new sheet differs from `cards.ts` and from the text in `abilities.ts`. The owner sees the list with faces before anything is written. | The list is approved; `cards.ts` is rewritten from the sheet; `npm run check` passes or each failing test is traced to a corrected read. |
| F6 | **Wire it in.** The knowledge web shows a card's text with its symbols; `kg.mjs open differ` compares records to the new sheet; the table and card browser can draw the symbols from the legend crops. | `kg.mjs 3` shows Amos Saurus's level lines with their symbols, and a wrong value in `cards.ts` makes the check fail. |

**Done when:** every printed mark on every face is in the sheet, twice read, and the records are generated from it.

## Phase 3: Encode the cards

From the Phase F sheet, in the order the cards get played. A card is done when its abilities are written from the face, it has a test named for each face line, and `kg.mjs` stops flagging it. 62 cards have no text in the engine today (`kg.mjs open encoded`); cards already encoded are checked against the new sheet in the wave they belong to.

| Wave | Cards | To do | Kernel pieces the wave brings in |
|---|---|---|---|
| **3a. Starter decks** (in progress 2026-12-02: 38 of 39 cards run their text, most of them fully; see below) | The Ralph and Amos lists. Not encoded: Amos Saurus 3, Zoe Branch 6, Chikinhead 9, Gordon Bleu 10, Beta 3 31, Voltaraptor 37, Meowdew 44, Traccoon 52, Canoppi 58, Dino Blood 90, Snake Skin 92, Rocket Pack 96, Chatterbox 102. | 13 new, 26 to re-check | Whatever these 13 faces call for; expected: level lines that grant stats, the remaining triggers (START, End of Turn, ENTER), once per turn or game. |
| **3b. Remaining Champions, Pathfinders and Bosses** | Belmonti 8, Zara Deena 13, Dawntree Guardian 22, Leo Draxis 132, Rio 135, Doka the Wild 149, Poji King 166, Tamer T 167, and the encoded ones to re-check. | 8 new | Cost changes and Call restrictions; Genius and Imposing. |
| **3c. Remaining Nomsters** | By family: dice attackers, auras, on-KO, on-ENTER, Diggers, the named chains (Horned Fly, Misthowler, Sword Head, Aeons). 28 not encoded, among them Pitterpat 54 and Acorn Hydra 56 with their "X" stats. | 28 new | Digger, the MOVE, DIG, SLAYER and DEFENSE triggers, tokens, the before-KO and before-move hooks. |
| **3d. Items, Relics, Transformations** | Grandpa Acorn 95, Zoe's Holo-Ring 97, Chef's Knife 99, Belmonti's Scepter 101, Egg of Aeons 77, Last 3 Acorns 160, Alpha Bugadon 140, Molediga Ralph 143; Golden Fish's ENTER line and Sword Head's Arena. | 8 new, 2 lines | Heartlink, the before-loss hook, reflect, Raise Shields, Sector rewrites, Nomster Transformations and the Utility drop on Transform. |
| **3e. Sectors** | Check all 23 against the sheet; Sector triggers and Sector activates. | lines as found | Sector triggers and activates. |
| **3f. Alt arts** | Beta 3 151, Amos Saurus 153, Voltaraptor 156, Nomkey 159, Smandergeist 163, and the rest: each shares its base card's abilities once the faces are shown to match. | 5 new, 9 to check | none |

**Wave 3a progress (2026-12-02).** Encoded from the faces, with a test per line (`src/engine/wave3a.test.ts`): Amos Saurus, Zoe Branch (Lvl.1-2), Chikinhead, Gordon Bleu, Vincen (Lvl.1-2), Voltaraptor, Meowdew, Traccoon, Canoppi, Rain Master (Rainsong), Vox (ATTACK), Asterex (Dino aura), Big Daddy Battleship (Inspiring Words), Sabregryph (vs Jungle and Water), Dino Blood, Snake Skin, Rocket Pack, Chatterbox, Lightning Jaw Chasm (ATTACK), and Ziegler. New kernel pieces: ENTER, SLAYER, repeat-Attack and Sector triggers; reveal-and-take; up-to-N picks; Party heals; group boosts; searches that ask. Waiting on owner questions (`kg.mjs open`): Beta 3's ATTACK roll, Zoe's Lvl.3, Asterex's and Dino Mart's START lines, Bugadon's CALL, and Cliffview Labs, Hunger's Edge and Rain Master's Canopy. START triggers, cost changes, extra Rest XP and Sector activates are built once those are ruled.

**Phase 3 progress (2026-12-02, after the owner's rulings of that day).** 151 of 167 cards run their text, each line with a test (`wave3a`, `wave3b`, `wave3c`, `rulings1202` test files). Every owner question on card text is answered. The rulings brought in declare-time Attack bonuses (Beta 3, Dino Wolf), Volley from Above (Zoe Lvl.3, Tankylosaurus), START triggers (Asterex, Dino Mart, Rio), Search and Call into play (Bugadon, Crocopossum, Agobo, Alpha Horned Fly), Sector Activates (Rain Master's Canopy), Sector cost changes (Cliffview Labs), extra Rest XP (Hunger's Edge), Maximum DP 6 (Zara Deena) and named Call costs (Zoe's Holo Ring).

The 16 left each need a new hook, none a ruling yet: Heartlink (Dragon and Egg of Aeons), Call restrictions and a Response Attack (Sword Head), Sector rewrites (Tsunomigator), an attach-on-KO hex (Scorpion Cactus), per-target damage bonuses (Horned Fly), Reflect and respawn (Smandergeist and its alt art), timed Item disables (Light Marin, Cathulhu, Amplicat's ATTACK), granted activates with Warps (Belmonti's Scepter, Cathulhu), Nomster Transformations (Alpha Bugadon), Digger (Molediga Ralph), Döka's Companions, the loss hook (The Last 3 Acorns), and tokens (The Poji King). New questions will come up as each is built.

After 3a: the §11 invariants as a test, a per-player `view()`, the structured log, and kernel speed, since the AI and the table both need them.

**Done when:** `kg.mjs open encoded` is empty except cards waiting on an owner ruling, and every card has been Called in at least one simulated game.

## Phase 4: An AI worth playing

| Step | What | Done when |
|---|---|---|
| 4.1 | **Heuristic player.** Scores each legal action: damage dealt, KOs, threat to the Boss, XP gained, cards drawn, and the risk of standing in range. Plays Food and responses sensibly. | Beats today's AI in 90% of 200 games. |
| 4.2 | **Look-ahead.** Uses the deterministic kernel to try each action a few steps deep (MCTS or a shallow search with random playouts). Hidden cards are sampled from what the AI could know. | Beats 4.1 in 65%+ of games; a move takes under a second. |
| 4.3 | **Difficulty levels.** Easy (4.1 with noise), Normal (4.1), Hard (4.2). | Selectable on the play page. |
| 4.4 | **Balance reports.** Thousands of AI games per deck pairing: win rates, average length, which cards get played and which never do. | A report the owner can read to judge the decks. |

## Phase 5: The table

The play page as a real game screen, built from `view()` and the structured log.

| Step | What |
|---|---|
| 5.1 | **Board.** Ten Sectors in a line, both Lanes, spaces, Party and Nomster positions, the Bosses at each end. Sector faces readable on hover or tap. |
| 5.2 | **Cards.** Real card faces in hand and in play, with live stat badges (damage, AP left, level, stun, timed buffs). The inspector shows `explain()`: where every number comes from. |
| 5.3 | **Actions.** Click a card, see its legal actions; click a target. Choices, "may" prompts, Response windows and trigger order as clear prompts. Undo before confirm. |
| 5.4 | **Feedback.** Animations from the log: moves, attacks, dice, damage numbers, KOs. A readable game log with card links. |
| 5.5 | **Mobile.** Playable at 390px wide: the board scrolls, the hand is a drawer, every tap target is big enough. |
| 5.6 | **Rules help.** Hover a keyword or gene icon to see its rule from the knowledge web; the `/rules` page links into it. |

**Done when:** a new player can finish a match on a phone without reading the rulebook first.

## Phase 6: Decks and collection

| Step | What |
|---|---|
| 6.1 | **Card browser.** All 167 faces, filter by type, synergy, gene, cost, rarity; the face is the card view. |
| 6.2 | **Deck builder.** 40+ cards, 5 Sectors, 1 Boss; per-deck limits from the faces; Key (Unique) rules. Save decks in the browser. |
| 6.3 | **Deck checks.** The builder warns on illegal decks and on cards whose text is not in the engine yet. |
| 6.4 | **Import and export.** Share a deck as a short code or the NomNomicon list format. |

## Phase 7: Playing other people

| Step | What |
|---|---|
| 7.1 | **Hot-seat.** Two humans, one screen, the hand hidden between turns. |
| 7.2 | **Replays.** Save a match as setup + actions; watch it back step by step. Also the bug-report format. |
| 7.3 | **Online play** (optional). The server runs the kernel and sends each player only their `view()`. Accounts and a database only if this step happens. |

## Phase 8: Ship

| Step | What |
|---|---|
| 8.1 | Production build checked in a browser on desktop and phone. |
| 8.2 | Hosting chosen and deployed. |
| 8.3 | A short "how to play" tutorial match using the starter decks. |
| 8.4 | Credits and a link to the official NomNom Verse site. |

---

## Order and overlap

```
Phase 0 ✔ ─► K1…K9 ✔ ─► Phase F (faces) ─► K10 ─► Phase 3 (3a → 3f) ─► Phase 4.2–4.4
                                                      │
                 Phase 1 (rulings, ongoing): blocks only the cards it names
                 Phase 5 (table) can start now; it gains symbols at F6
                 Phase 4.1 can start after 3a
                 Phase 6 can start after F5
                 Phase 7–8 last
```

The first playable milestone that feels like the real game: **Phase F plus wave 3a.** At that point both starter decks play by their full printed text.

## Risks

| Risk | What we do |
|---|---|
| A face read is wrong. | Phase F reads every face twice and compares. Each card's test names the face line it proves. A wrong read is fixed in the sheet first, then the data, then the test. |
| The rulebook leaves a timing question open. | Ask the owner, record the ruling with `kg.mjs settle` (or `kg.mjs add ruling`), and cite it in the test. |
| Card text needs a mechanism the blueprint lacks. | Add a primitive or hook, not a card-specific branch. Fewer than ten named scripts in total. |
| Engine rewrite breaks working play. | Migration in small steps with all tests green; the simulator runs 1,000 games per change. |
| The AI is slow once it looks ahead. | Search runs in a Web Worker with a time budget. |
