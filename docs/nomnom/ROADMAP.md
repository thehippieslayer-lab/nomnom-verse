# NomNom Verse road map

Written 2026-11-25, rewritten 2026-12-02 and again 2026-12-03, once the rules engine was finished. This is the plan for the whole project: what is done, what is left, in what order, how big each step is, and what "done" means. The rules engine's design is in [ENGINE_BLUEPRINT.md](ENGINE_BLUEPRINT.md).

**Goal:** a digital NomNom Verse that plays the Kickstarter Base Set by the printed rulebook. Every one of the 167 cards works as its face says. Two people, or one person against a decent AI, can play a full match in the browser, on a phone too.

**Ground rules (from the owner):**
- Order of truth: the owner's word, then the rulebook, then the card face, then a reading. Never invent a stat or a rule; when unsure, ask, and show the card face.
- Card faces are the truth: `docs/nomnom/faces.jsonl`, read from `public/cards/`. The Grok-era records and notes are not trusted.
- Every owner answer becomes a ruling in the knowledge web (`kg.mjs`), every judgement call a reading.
- Test a card or an interaction from a scenario, not from random games (owner, 2026-12-02).
- Commit and push finished work without asking (owner, 2026-12-01), once its checks pass.

---

## Where things stand (2026-12-03)

| Area | State |
|---|---|
| **Card data** | All 167 faces read twice into `faces.jsonl`, then audited line by line against the images (2026-12-03). `cards.ts` matches it, types included; `npm run faces` fails on drift. |
| **Rules** | About 150 owner rulings. No question is open and no reading waits. |
| **Engine** | **Finished.** Deterministic kernel; every card runs every printed line as the face and the rulings say. 364 tests, each naming the face line or ruling it proves. Per-player views (hidden hands, decks, decisions, dice), a structured event log, about 5,200 actions a second, invariants checked on random games, a play-coverage report. |
| **Tools** | `/sandbox` builds any legal board by hand or from a scenario, plays it, and exports a test. `node scripts/kg.mjs` holds cards, rulings and terms. |
| **AI** | A1 (2026-12-03): plays each legal action forward on its own view with its own dice and scores the position. Beats the first AI in 87% of 200 starter games (90% as Amos, about 80% as Ralph, the weaker starter deck), finishes every game against itself; about 22 ms a move. `npm run ai-match`. |
| **App** | React 19 / TanStack Start. `/play` (first pass of phase T, 2026-12-03): the two playmats facing each other, your hand fanned, the other hand face down; tap a card that glows, then a place that pulses; decisions as a pop-up over the board with the cards shown; a card's actions in a pop-up beside it, an arrow from it that snaps onto legal targets; the resolution chain (what is responded to, each Response, the triggers waiting, whose chance it is) beside the board; the AI plays at a readable pace; damage, heals, KOs and dice float over the board; `/play?scenario=<name>` starts from a library board. The look (2026-12-03, owner's vibe: 80s/90s games and cartoons, an untamed world of jungles, dinosaurs and kaiju): 8-bit type and panels in the Sector cards' frame, a pixel-art backdrop for each of the six regions following the fighting, card pop-ups with live numbers, genes and flavor, a genetics strip, Boss life bars (`docs/nomnom/VIBE.md`). `/` lists faces, `/rules` the rulebook, `/debug` the engine console, `/sandbox` the card sandbox. |
| **Repo** | All work on `fix/engine-rulebook-alignment-9cr0xv`, draft pull request #1 into `main` (70+ commits), mergeable, unreviewed. GitHub runs `npm run check` on every push (H1). The Grok-era platform code is gone; its docs are in `docs/archive/`. |

---

## Done (in brief)

| Phase | When | What it gave |
|---|---|---|
| 0: Lock down | 2026-11-25 | One `npm run check`; Grok-era docs marked stale; 518 MB of duplicates deleted. |
| 1: Owner rulings | 2026-11-20 to 12-03 | About 150 rulings, every one in `kg.mjs rulings` with its date; all 49 engine readings ruled in five rounds, and five questions from the face audit. |
| 2: Kernel K1–K10 | 2026-11-26 to 12-01 | Stat layers, dice, timed effects, the decision queue and trigger stack, replacement hooks, card text as data, attachments, the Response window, Events and Relics; `engine.ts` split into modules. |
| F: Face transcription | 2026-12-01 | A notation and a region map; all 167 faces read twice; records rebuilt from them. |
| 3: Encoding the cards | 2026-12-01 to 12-03 | All 167 cards, every gene, every Sector line; scenarios and the sandbox to test them; a line-by-line face audit; a coverage report. |
| K11–K14: Harden | 2026-12-02 to 12-03 | Invariants in every check; per-player views; the structured log; 441 → 5,200 actions a second. |

The full history is in the git log and in earlier versions of this file.

---

## What is left

Sizes are in **sessions**: about one long working session of the kind that built the engine (a day). They are honest guesses, not promises; the table work is the least certain, because it depends on how it feels to the owner in play.

| Phase | Steps | Size |
|---|---|---|
| H: Housekeeping | H1–H4 | about 1 session (and the owner's review of PR #1) |
| A: An AI worth playing | A1–A4 | about 4–5 sessions |
| T: The table | T1–T7 | about 7–9 sessions |
| D: Decks and collection | D1–D4 | about 2–3 sessions |
| P: Playing other people | P1–P3 | about 2 sessions, plus 3–5 if online play is wanted |
| S: Ship | S1–S5 | about 2–3 sessions, plus the owner's decisions |
| **Total** | | **about 18–23 sessions** without online play; **about 21–28** with it |

The rules engine is the part that would have been hardest to get right, and it is done. What remains is mostly building on it: a player to play against, and a screen worth playing on.

### Phase H: housekeeping (do first; small)

| # | Work | Size | Done when |
|---|---|---|---|
| H1 ✔ | A GitHub workflow that runs `npm run check` on every push and pull request (`.github/workflows/check.yml`, done 2026-12-03). | ¼ | Pull requests show pass or fail. |
| H2 ✔ | **Owner:** review and merge pull request #1 (merged 2026-12-03); later work lands in one pull request per step. | owner | #1 merged into `main`. |
| H3 ✔ | The Grok-era hosting layer removed (owner's choice, 2026-12-03): sign-in, database, connectors, peer-to-peer library, preview bridge, the page plugin that added a grok.com script, the Grok-era Python and Node tools, OCR models and agent files; their packages uninstalled; Vite config and npm scripts reduced to the game. | ½ | Done: the check and the build pass without them. |
| H4 ✔ | ENGINE_BLUEPRINT brought up to date (§2, §9, §10, §12, §13); the Grok-era docs, data and chat logs moved to `docs/archive/` with a README. | ¼ | Done: no doc in `docs/nomnom/` contradicts the engine. |

### Phase A: an AI worth playing

| # | Work | Size | Done when |
|---|---|---|---|
| A1 (87%) | **Heuristic player** reading only its view (K12): scores damage, KOs, Boss threat, XP and DP, cards in hand, and the risk of standing in an enemy's range; plays Food, Responses, Shields, Digging and Sector Activates sensibly; answers every kind of decision. | 1½ | Beats today's AI in 90% of 200 games on the starter decks; never stalls. *2026-12-03: 87% (174 of 200), no stalls in 300 games. The starter decks are uneven: between two copies of the first AI, Amos wins 179 of 200.* |
| A2 ✔ | **Look-ahead**: a shallow search or Monte Carlo playouts, sampling the hidden cards from what the AI could know (its view and the log), in a Web Worker with a time budget. | 2 | Beats A1 in 65% of games, under a second a move in the browser. *Done 2026-12-03: `pickHard` (A2, "Hard") plays out A1's best few moves to the end of the opponent's next turn within a time budget, in the AI worker. Against A1 on the starter decks, seats swapped: 16 of 20 won (80%), no stalls, 550 ms a move (`HARD_MS=500 npm run ai-match -- 20 starter hard`). Twenty games is a small sample.* *2026-12-04, the AI knows its cards and their timing (owner): A1 plans two steps (a move is worth the best move it sets up, both played by the rules engine: a Food Released then the Attack, a Move then the Attack, an Item then the Rest its line answers), values an equipped Item by its cost, and counts an 'until the end of turn' bonus only for a card that can still Attack. Zoe steps out of a Bugadon's Sector before KOing it at Long Range; Meowdew's Charge Up went from 24 uses in 4 games (mostly then Resting) to 2, each followed by an Attack. 40 of 72 against the version before, 35 of 40 against the first AI, no stalls; about 60 ms a move (`npm run ai-ab`).* *2026-12-04, Basics (owner: ambushes are very likely; Voltaraptor ambushes lose games): in rules stage 1 the AI counts danger as an enemy's Power on each AP it will have, a step from the next Sector, an ambush by a Nomster Called next to a Champion (by the DP free: a Voltaraptor deals 6), and a small Party (a wipe loses). As Ralph against the first AI it went from 1 win in 10 to 23 of 40; even against the version before (15-17); games run long (about 70 turns against the first AI). It hurt the full game (7 of 32) and did not help with Sectors (14 of 31), so only Basics uses it. The AI log (owner): each AI decision with why, its plan and what it passed over, in the table's AI LOG tab (Save as a file) and `npm run ai-explain`.* |
| A3 | **Difficulty levels** (Easy, Normal, Hard) from A1 and A2. | ¼ | Chosen on the play page. |
| A4 ✔ | **Balance reports** per deck pairing, from AI-against-AI games: win rates, game length, cards never played, cards that decide games. | ¾ | A report the owner can read, with the faces. *Done 2026-12-03: `docs/nomnom/BALANCE.md` (`scripts/balance-report.ts`): 100 games of the two starters, A1 on both seats: Ralph's starter won 66 of 98 finished games (the first AI had given Amos's 179 of 200, so the gap is largely how the AI plays a deck), 39 turns a game, 95% end by Boss KO; Vincen, Rocket Pack and Vox lean toward winning, Beta 3 and Gordon Bleu toward losing; the AI never played Snake Skin or Fried Bubble Crab.* |

### Phase T: the table

The playmat image exists; everything on it is approximate. The table reads views (K12) and events (K13), never the whole state.

| # | Work | Size | Done when |
|---|---|---|---|
| T1 ✔ | **Board:** ten Sectors in a line, both Lanes, every space, Parties, Nomsters, Bosses and Relics where the rules put them; Sector faces readable on tap; whose turn and which phase at a glance. | 1½ | Any state from the sandbox draws correctly, both seats. *Done 2026-12-03: `npm run table-check` loads all 21 library boards from both seats (42) and finds every card in play drawn.* |
| T2 ✔ | **Cards:** real faces in hand and in play, with live marks for damage, AP, level, Resting, Stun, Digging, shields and timed boosts; the inspector shows the face, its printed text with symbols, and where every number comes from (`explain()`). | 1 | Every number on screen can be traced to its sources in the inspector. *Done 2026-12-03: the card pop-up lists each number's sources (`explain()`), and damage against hearts.* |
| T3 ✔ | **Acting by touch:** tap a card to see its actions, tap a target or a space; Calls dragged or tapped into slots. | 1½ | A whole turn can be played without the action list. *Done 2026-12-03: a browser test plays turns by touch only.* |
| T4 ✔ | **Decisions as prompts:** every "may", pick, order of triggers, Response window, discard and search as a clear prompt with the cards shown. | 1 | Every decision kind the kernel asks has a prompt (checked against the list of decision kinds). *Done 2026-12-03: `decisions.test.ts` reads the 31 kinds from `choices.ts` and checks every decision random games and the library reach has a prompt and named options; the pop-up shows any kind alike.* |
| T5 ✔ | **Feedback:** Moves, Attacks, dice, damage, heals and KOs animated from the event log; a readable log with card links. | 1½ | A match can be followed without reading the log. *Done 2026-12-03: Moves and Warps slide, Calls and new cards pop in (FLIP, `useFlip.ts`), a Resting card turns sideways, cards are dealt into the hand, level badges and counts pulse; damage, heals, KOs, dice, Attack arrows and the chain as before. An Anim on/off toggle; reduced motion respected.* |
| T6 ✔ (first pass) | **Phone:** playable at 390 px wide, by touch. | 1 | A full match played on a phone. *2026-12-03: at 390 px (an emulated iPhone, touch) the board fits, the hand row splits in two, the card pop-up is a bottom sheet and the side panel a sheet behind "Log"; the setup and a card's rules were played by touch. A whole match on a real phone is still to be tried.* |
| T7 ✔ | **Rules help:** tap a keyword, gene or symbol for its rule, from the knowledge web. | ½ | Every keyword on a face links to its rule. *Done 2026-12-03: in a card's printed text (its pop-up and its full view) every rule term and gene is tappable for its rule, the rulebook page and the owner's rulings (`src/data/terms.ts`, made by `scripts/terms-export.mjs` from the knowledge web).* |

**Phase T is done when** a new player can finish a match on a phone without reading the rulebook first.

### Phase D: decks and collection

| # | Work | Size | Done when |
|---|---|---|---|
| D1 ✔ | **Card browser:** all 167 faces, search and filters (type, synergy, cost, gene, set rarity). (`/` lists faces today.) | ½ | Any card found in a few taps. |
| D2 ✔ | **Deck builder:** 40+ cards, 5 Sectors, 1 Boss, per-deck limits and Keys from the faces. | 1 | A legal deck can be built and saved. |
| D3 ✔ | **Deck checks:** the rules a deck must meet, with the reason when it does not. | ¼ | An illegal deck cannot be played, and says why. |
| D4 ✔ | **Share:** import and export a deck as a short code; the starter decks built in. | ½ | A deck code round-trips. *Done 2026-12-03: `/decks` browses all 167 faces (search, type, region, cost, gene, rarity), builds and keeps decks on the device, checks them as they are built (`src/data/deckbook.ts`, `deckbook.test.ts`), shares them as `NN1.` codes, and plays one (`/play?deck=`). The three deckbuilding calls were ruled by the owner the same day, as read: an alt art is the same card (it shares the limit); each Game Ghost is its own card, and only one may be in your control at a time; the five Sectors differ.* |

### Phase P: playing other people

| # | Work | Size | Done when |
|---|---|---|---|
| P1 ✔ | **Hot-seat** on one screen: hands and decisions hidden between turns (views, K12). | ¾ | Two people play a match on one device without seeing each other's hands. *Done 2026-12-03: `/play?hotseat=1` (or Hot-seat from a deck); the table shows whoever decides, behind a "Pass the device" curtain between them; a lone pass plays itself.* |
| P2 ✔ | **Replays:** a match saved as its setup and actions (it replays exactly: the kernel is deterministic); the same file is the bug-report format. | ½ | A saved match replays to the same end. *Done 2026-12-03: Save on the table gives the match as a file (its start and actions; the last ten kept on the device); `/replay` steps through it and says where an action no longer applies; `replay.test.ts` checks every step replays to the same state.* |
| P3 ✔ | **Online play** (owner, 2026-12-03: a lobby to join, or a code to share for your own): a server runs the kernel and sends each player only their view; matchmaking or invite links; reconnecting. | 3–5 | Two people on two devices finish a match. *Done 2026-12-03 (`docs/nomnom/ONLINE.md`): `server/online.ts` serves the game and runs the lobby and matches over a WebSocket, applying only the deciding seat's legal actions and sending each seat its view; `/online` lists open tables, opens one (listed or private) with a 4-letter code and a `?join=` link, takes a deck by share code, and takes a dropped seat back. `npm run online`; a `Dockerfile` for hosting (S2). Tested with two clients (`server/online.test.ts`, 400 moves through the server) and two browsers.*

### Phase S: ship

| # | Work | Size | Done when |
|---|---|---|---|
| S0 ✔ (first pass) | **Desktop app** (owner, 2026-12-03): a Windows installer built on GitHub, self-updating from the repo's Releases with a read-only token baked in (`docs/nomnom/DESKTOP.md`). | ½ | An installed app finds and installs a newer Release. |
| S1 ✔ | **Production build** checked on desktop and phone browsers. | ¼ | No console errors, loads fast on a phone. *Done 2026-12-03: the production build of every page (/, /play, the tutorial, hot-seat, /decks, /replay, /credits, /rules, /sandbox), served as the desktop app serves it, loads in 1.4-2 s with no console errors and nothing spilling sideways, at 1440 px and on an emulated iPhone; the main script is 98 KB gzipped, the AI worker 42 KB.* |
| S2 | **Hosting** chosen by the owner and deployed. | ½ + owner | The game is at its address. |
| S3 ✔ | **Tutorial match** with the starter decks, teaching a turn step by step. | 1 | A new player learns to play inside the game. *Done 2026-12-03: `/play?tutorial=1` (desktop: Game > Tutorial): a coach walks a first turn on a board made for it: Move, Attack, Rest for XP, spend it on a Call, Move the new Champion in, end the turn; each step ticks when the board shows it done.* *2026-12-04, rebuilt on the owner's way of teaching: three rules stages (1 Basics: no Sector effects, no Genetics; 2 Sectors; 3 Full), each a lesson with its own board and coach (`/play?tutorial=1|2|3`), progress kept on the device and shown on the title screen, which also starts any match at a stage. The AI plays every stage (`STAGE=1|2 npm run ai-match`).* |
| S4 ✔ | **Credits** and a link to the official NomNom Verse site. | ¼ | Shown in the game. *Done 2026-12-03: `/credits` (desktop: Help > Credits): Senpai Studio, the 31 artists from the cards' printed credits with their card counts, links to worldofnomnom.com and the NomNomicon, the fonts' licence, and that this is an unofficial fan table pending permission (S5).* |
| S5 ✔ | **Permission:** the card art and text belong to Senpai Studio; publishing a playable copy needs the rights holder's agreement. | owner | Agreed before S2 makes it public. *Owner, 2026-12-04: the project is to be given to Senpai Studio, for them to use as they see fit.* |

---

## Order and milestones

```
Now:     H1 ─ H3 ─ H4            (H2: the owner merges PR #1)
M2:      A1 ─┬─ T1 ─ T2 ─ T3 ─ T4
             │
M3:          └─ A4 balance reports
M4:      T5 ─ T6 ─ T7 ─ D1–D4 ─ P1 ─ P2 ─ A2 ─ A3 ─ S1 ─ S3 ─ S4 ─ (S5) ─ S2
Done:    P3 online play (hosting it is S2)
```

| Milestone | Contents | Size | What it means |
|---|---|---|---|
| **M1: starter decks, exactly** | done | — | Ralph vs Amos plays fully by the printed cards and the owner's rulings. |
| **M2: play it** | H1, A1, T1–T4 | about 7 sessions | One person plays the starter decks against a reasonable AI in the browser, by touch. |
| **M3: the whole set** | rules done; A4 | about 1 session | Every card works (done); balance reports for the owner. |
| **M4: ship** | T5–T7, D, P1–P2, A2–A3, S | about 11–14 sessions | Phone-ready, deck builder, hot-seat, a tutorial, deployed. |
| **M5: online** (optional) | P3 | about 3–5 sessions | Play against someone elsewhere. |

The engine stays as it is through all of this: each step reads views and events and calls `legal`/`apply`. A rules change from here on (a new ruling, a found error) goes in as before: a ruling, a scenario test, the fix.

---

## Waiting on the owner

- Review and merge pull request #1 (H2).
- Play M2 when it lands and say how it feels: the table steps are sized on a guess of what you will want.
- Later: hosting (S2), whether online play is wanted (P3), and the rights holder's permission before anything is public (S5).
- Rule on any new reading as it comes up (none wait on 2026-12-03).

## Risks

| Risk | What we do |
|---|---|
| A rules error surfaces in real play. | Reproduce it in the sandbox, save it as a scenario test, ask the owner if the rule is unclear, fix it. Saved matches (P2) make any game a bug report. |
| The table takes longer than sized. | M2 comes first and small; the owner plays it before the rest of Phase T is built. |
| The AI is too weak or too slow. | A1 is useful alone; A2 runs in a Web Worker with a time budget on top of K14's speed. |
| The AI or the table peeks at hidden cards. | Both read views only (K12); a test keeps views clean. |
| One large pull request is hard to review. | Merge #1 (H2); one pull request per step from then on, each with its check (H1). |
| The art and text cannot be published. | Ask before deploying (S5); the game can run privately until then. |
