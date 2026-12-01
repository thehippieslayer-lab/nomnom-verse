# NomNom Verse road map

Written 2026-11-25. This is the plan for the whole project. The rules engine is designed in detail in [ENGINE_BLUEPRINT.md](ENGINE_BLUEPRINT.md); this file says what gets built, in what order, and what "done" means for each step.

**Goal:** a digital NomNom Verse that plays the Kickstarter Base Set by the printed rulebook. Every one of the 167 cards works as its face says. Two people, or one person against a decent AI, can play a full match in the browser.

**Ground rules (from the owner):**
- Card faces are the truth. The Grok-era records and notes are not trusted. The owner's word beats the rulebook, which beats any read.
- Never invent a stat. An unread or "X" value stays unset and blocks that card until ruled.
- When a card raises a question, show its face.
- Commit only when the owner says so.

---

## Where things stand (2026-11-25)

| Area | State |
|---|---|
| **Card data** | 167 faces read into [FACE_READS.md](FACE_READS.md) and imported into `src/data/cards.ts`. 37 records still carry Grok text that differs from the face; 7 of those contradict it outright. |
| **Knowledge web** | `node scripts/kg.mjs`: cards, 14 genes, 38 rule terms, 28 rulings, 28 rulebook pages, icon legend (`graph/LEGEND.png`, 52 icons). Still shows record stats first, face second. |
| **Decks** | The official Ralph Branch and Amos Saurus starter lists (40 cards each), Big Daddy Battleship vs Asterex. 39 different cards between them. |
| **Engine** | Deterministic kernel; setup, turn phases, board, movement, 5-step combat, 11 of 14 genes. Only 8 cards have their text running. No Regional Effects, Events, Food, Transformations, Companions, Relics or Response plays. 74 tests pass. |
| **AI** | Picks the first legal action from a fixed list. Games finish, but it does not play well. |
| **App** | React 19 / TanStack Start. Pages: `/` (face wall), `/play` (one human vs AI), `/debug`, `/rules`. Basic table. |
| **Repo** | 400 duplicate files deleted (518 MB). Nothing from the last several sessions is committed. |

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

Status 2026-11-29: every open ask was answered and recorded (`kg.mjs rulings`); the engine changes they need are listed in `kg.mjs rulings` dated 2026-11-29. Done when: every answer is a ruling in the knowledge web (`node scripts/kg.mjs settle <reading> "answer"`), which marks the reading it settles. New readings go in with `kg.mjs add reading "…" about=… from=K8`.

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

**Progress (2026-12-01):** K1–K9 are done, with 175 tests. K1–K7 are pushed. K10 (splitting `engine.ts`) is next.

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
| K9 | Done. The four Events resolve when Called. Relics are Called in the Party phase under any of the ten Sectors, are Local to both Lanes there, can be Attacked by either side and take AOE (owner rulings 2026-11-30). Ten of the twelve Relics are encoded; Egg of Aeons and Last 3 Acorns wait for Heartlink and the loss hook, and two lines wait for Sector state (Golden Fish's ENTER) and the KO hook (Sword Head's Arena). |

**Still missing in the kernel after K9** (from the 2026-11-30 audit): the Digger, Genius and Imposing genes; the START, End of Turn, ENTER, MOVE, DIG, SLAYER and DEFENSE triggers, and Sector triggers; the before-KO, before-move and before-loss hooks, Heartlink and reflect; cost changes and Call restrictions; Sector rewrites; tokens; Nomster Transformations and the Utility drop on Transform; Raise Shields, once per turn or game, and Sector activates; a per-player `view()` and a structured log; the §11 invariants as a test, and speed (about 100 actions a second).

**Done when:** all invariants in ENGINE_BLUEPRINT §11 run on 1,000 simulated games per commit without a failure, and the 8 already-encoded cards behave exactly as before.

## Phase 3: Encode the cards

Order by what gets played first. Each card is done when its abilities are written from the face, it has a test named for each face line, and `kg.mjs` stops flagging it as not encoded.

| Wave | Cards | Count |
|---|---|---|
| **3a. Starter decks** | Everything in the Ralph and Amos lists: Champions, Nomsters, Items, Events, the 7 Sectors, Big Daddy and Asterex. | 39 |
| **3b. Remaining Champions and Bosses** | Mugi, Leroy, Kaya, Belmonti, Udoni, Ziegler, Zara Deena, Waggz, Lenny, Lily, King Regulos, Dawn Tree, Alpha Horned Fly, Leo Draxis, Rio, Roland 1, Mako, Shrompy, Sir Nameless, Poji King, Tamer T, Doka. | ~22 |
| **3c. Remaining Nomsters** | by family: dice attackers, auras, on-KO, on-Enter, "cannot be passed", the named-card chains (Horned Fly, Misthowler, Sword Head, Aeons, Game Ghosts). | ~50 |
| **3d. Items, Relics, Transformations** | Food, gear, the Golden relics, Big Red, Voltaraptor Amos, Molediga Ralph. | ~30 |
| **3e. Sectors** | the 16 not in the starter decks. | 16 |
| **3f. Alt arts** | share their base card's abilities; check the face matches. | 14 |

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
Phase 0 ──► Phase 2 (K1…K10) ──► Phase 3 (3a → 3f) ──► Phase 4.2–4.4
   │            │                     │
   │            └────► Phase 5 (table) can start at K4, when choices exist
   │                                  │
   └► Phase 1 (rulings, ongoing) ─────┘  blocks only the cards it names
                                        Phase 4.1 can start after 3a
                                        Phase 6 can start any time after 0.3
                                        Phase 7–8 last
```

The first playable milestone that feels like the real game: **K1–K9 plus wave 3a.** At that point both starter decks play by their full printed text, against the heuristic AI.

## Risks

| Risk | What we do |
|---|---|
| A face read is wrong. | Each card's test names the face line it proves. A wrong read is fixed in FACE_READS first, then the data, then the test. |
| The rulebook leaves a timing question open. | Ask the owner, record the ruling with `kg.mjs settle` (or `kg.mjs add ruling`), and cite it in the test. |
| Card text needs a mechanism the blueprint lacks. | Add a primitive or hook, not a card-specific branch. Fewer than ten named scripts in total. |
| Engine rewrite breaks working play. | Migration in small steps with all tests green; the simulator runs 1,000 games per change. |
| The AI is slow once it looks ahead. | Search runs in a Web Worker with a time budget. |
