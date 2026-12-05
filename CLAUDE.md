# NomNom Verse: notes for Claude

A digital version of the NomNom Verse card game (Kickstarter Base Set, 167 cards, rulebook v1.1). React 19 / TanStack Start app; the rules engine is a pure, deterministic kernel in `src/engine/`.

The project began in the Grok app builder. Its platform code (sign-in, database, preview bridge, page plugin) and agent files were removed on 2026-12-03 (owner's choice); its docs, data and chat logs are in `docs/archive/` (see its README): history, not trusted.

## Rules from the owner

- **Order of truth:** the owner's word, then the rulebook, then the card face, then a reading. Never invent a stat or a rule. When unsure, ask.
- **Card faces are the truth.** The Grok-era records and docs are not trusted. Faces: `public/cards/`, transcribed into `docs/nomnom/faces.jsonl` (notation in `FACE_NOTATION.md`, region map in `face-map.json`). `FACE_READS.md` is the older first read.
- **Show the card face** (the image) whenever a card raises a question.
- **Commit and push finished work without asking** (owner, 2026-12-01: asking slows the work down). Commit when a piece of work is done and its checks pass, not mid-way. Work on `fix/engine-rulebook-alignment`; `main` is the PR target.
- The owner's email and project details are private: never send them to an outside service.

## Where things are

| What | Where |
|---|---|
| Project plan and progress | `docs/nomnom/ROADMAP.md` |
| Kernel design | `docs/nomnom/ENGINE_BLUEPRINT.md` (current on 2026-12-03) |
| Rules engine | `src/engine/`, one module per concern since K10 (layout in ENGINE_BLUEPRINT §10): `actions.ts`, `legal.ts`, `respond.ts`, `combat.ts`, `events.ts`, `primitives.ts`, `turn.ts`, `gear.ts`, `reach.ts`, `query.ts`, `setup.ts`, `choices.ts`, plus `stats.ts`, `effects.ts`, `replace.ts`, `board.ts`, `genes.ts`; test helpers `testkit.ts` (fixtures) and `playkit.ts` (play a scenario forward) |
| Card text as data | `src/data/abilities.ts`, keyed by card number, written from the face |
| Card records, decks | `src/data/cards.ts`, `src/data/decks.ts` |
| Title screen | `/` (`src/routes/index.tsx`): decks, AI level, rules stage, the three lessons, and the ways to play |
| Rules stages and lessons | Owner, 2026-12-04: the game is taught (and the AI trained) in three stages, `RulesStage` in `types.ts`: 1 Basics (no Sector effects, no Genetics), 2 Sectors, 3 Full. `genes()` (stats.ts) and `sectorRules()` (board.ts) are the two switches; `stages.test.ts`. Lessons in `src/components/game/table/tutorial.ts`: `/play?tutorial=1|2|3`; any match at a stage: `/play?rules=1|2`; AI runs: `STAGE=1 npm run ai-match` |
| Play screen | `/play` (`src/components/game/table/Table.tsx`), `Playmat.tsx` (`public/playmat.webp`); `/play?skip=<n>` shows a match after n AI actions |
| Card sandbox | `/sandbox` (`src/components/sandbox/Sandbox.tsx`, helpers in `src/engine/sandbox.ts`): load a scenario or place any card anywhere, see the board check, pin dice, play legal actions, export the run as a test |
| Scenarios | `src/engine/scenario.ts` (loader and legality check), `scenarios.ts` (the library), `interactions.test.ts` (their tests) |
| Rulebook as seen | `docs/nomnom/RULEBOOK_SEEN.md` |
| The AI players (levels, how they score, the owner's strategy advice, tools) | `docs/nomnom/AI.md`, `src/engine/ai.ts` |
| Performance, memory, card image sizes (soak tests) | `docs/nomnom/PERFORMANCE.md`; card pictures by size: `cardImage(card, "art"|"sm"|"md"|"full")`, made by `scripts/card-images.py` |
| The game's vibe (look, voice, world) | `docs/nomnom/VIBE.md` |
| Online play (server, lobby, Dockerfile) | `docs/nomnom/ONLINE.md`, `server/online.ts`, `src/routes/online.tsx`; `npm run online:build && npm run online` |
| The desktop app (Windows installer, self-updating from Releases) | `docs/nomnom/DESKTOP.md`, `electron/`, `.github/workflows/desktop.yml` |
| Grok-era archive, do not follow | `docs/archive/` (old docs, data, chat logs some rulings cite as "Grok chat #n") |

## Knowledge web

`node scripts/kg.mjs` holds the cards, genes, rule terms, owner rulings and engine readings. The live half is `docs/nomnom/graph/web.jsonl` (edited by the commands below, no rebuild); the derived half rebuilds itself.

```
node scripts/kg.mjs 23                 # a card, from its face
node scripts/kg.mjs rulings            # every owner ruling: read these before changing a rule
node scripts/kg.mjs readings           # calls the engine makes that the owner has not ruled on (none on 2026-12-03)
node scripts/kg.mjs open               # open questions
node scripts/kg.mjs add reading "Text." about=card:79,term:relic from=K10
node scripts/kg.mjs settle reading:<id> "What the owner said." date=YYYY-MM-DD
node scripts/kg.mjs add ruling "Text." about=term:stun date=YYYY-MM-DD
```

Record every owner ruling with `settle` or `add ruling` the moment it is given, and every judgement call as a reading.

## Commands

```
npm run kernel       # engine tests (about 180, a few seconds)
npm run typecheck    # tsc; check its own exit code, do not pipe it through tail
npm run check        # typecheck + tests + build (stop any dev server first: it locks the build output)
npm run invariants   # random games checked against every §11 invariant (default 1,000; pass a number)
npm run bench        # actions a second on random starter games (K14)
npm run coverage     # 300 random whole-set games: cards never played, lines never run (3j)
npm run faces        # the face sheet (every field and symbol token) and cards.ts against it; part of check
npm run ai-match     # the AI (A1) against the first AI, or itself, or in a fixed seat
npm run ai-ab        # the AI with one TUNE switch on against itself with it off, and the cards each plays (STAGE=1|2 for a rules stage)
npm run ai-explain   # the AI log for a whole game: each decision, why, its plan, what it passed over (also the table's AI LOG tab)
npm run ai-diag      # A1 against the first AI: per game who won and how, and each side's actions by kind
npm run table-check  # every library board drawn from both seats (needs npm run dev)
node scripts/terms-export.mjs   # rule terms and rulings for the table's rules help, after the knowledge web changes
npm run desktop      # build the desktop app folder (electron/app); desktop:pack also packs it for this machine
node --experimental-strip-types scripts/kernel-fuzz.ts 20 all   # random games with invariant checks; slow
node --experimental-strip-types scripts/kernel-golden.ts 40 > a.txt   # fixed-seed games hashed; run before and after a refactor, diff must be empty
```

**Testing a card or an interaction: use a scenario, not random games** (owner, 2026-12-02: random games do not reliably reach a given conflict). Write the board that conflict needs into `src/engine/scenarios.ts`: cards by name, places as the table labels them, a shield, dice, damage, whose turn and phase. `scenario()` refuses a board play could not reach. Then play it in `interactions.test.ts` with `choose(s, /^Attack …/)` and assert what the face or ruling says. The sandbox loads the same scenarios to look at one by hand. A conflict nobody has ruled on gets a reading or an open question in the knowledge web, and a `todo` test until the owner answers. The random-game invariant run (`npm run invariants`) stays a safety net, not the way cards are tested.

```ts
{ name: "Volley from Above against a raised shield", about: "Zoe Branch Lvl.3 …",
  A: { party: [{ card: "Zoe Branch", id: "zoe", level: 3, at: "B S1" }, { card: "Mugi", id: "mugi", at: "B S1", shield: true }] },
  B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Peanut the Runt", id: "peanut", at: "B S1" }] } }
```

Kernel conventions: every decision a player makes is an action (`legal()` lists it, the kernel never picks); card behaviour comes from `abilities.ts`, never from a card name in the rules code; each test names the face line or ruling it proves.

## State on 2026-12-02

- Kernel steps K1–K10 are done (stat layers, dice, timed effects, decision queue and trigger stack, replacement hooks, abilities as data, attachments, Response window, Events and Relics), plus the fixes from the 2026-11-30 audit.
- **Phase F** (face transcription) is done: all 167 faces read twice into `faces.jsonl`, `cards.ts` matches it (`npm run faces` checks), the knowledge web reads its faces from it, and the table draws the printed text with its symbols. K10 (splitting `engine.ts`) is done.
- **Phase 3** (encoding the cards) is done: all 167 cards run every printed line, Sectors included (`wave3a|b|c`, `rulings1202`, `genes3g`, and from scenarios `wave3i` (the last 16), `wave3s` (Sector lines), `wave3j` (lines the card-level count missed, plus a test that no face prints a line its card does not run)). The owner ruled on every reading on 2026-12-02/03 (`node scripts/kg.mjs rulings`); a new judgement call is recorded as a reading and asked about.
- **Next** (ROADMAP.md, rewritten 2026-12-03 for the work left after the engine: phases H, A, T, D, P, S, about 18–23 sessions; milestone M2 'play it' first): K11 and K12 are done (invariants in `npm run check`, the card sandbox at `/sandbox`, and `Kernel.view(s, who)` with private log lines: the table and the AI read views, never the whole state), and K13 (`journal.ts`: each action leaves `s.events`, an Attack, die, damage, heal and KO as they happen, then every board change), and K14 (about 5,200 actions a second, `npm run bench`; the phase K steps are all done); next the heuristic AI and the table.
- What the kernel still lacks is listed under the progress table in `ROADMAP.md`.
- Virtual cards (not among the 167, so no face check lists them): the Poji Token, the rewritten-Sector rules (`rewrite-water`, `rewrite-water-1`), and the test kit's blank Sector.

## Waiting on the owner

The ask sheet (2026-12-05): https://claude.ai/artifact/FrByVrFVoxXAgthGsEuRph. 27 questions: 13 rulebook gaps found by a rule-by-rule audit of the engine (the lock stopping Rest, Pathfinder XP and Level-Up by lane, Swap as an exchange, Hunter/Boost KOs, Release in Last Call, Last Call cost cuts, Siphon, Pass after a cancelled Attack, Release of the last Party member, and three timing details), 5 rule questions, 3 about the AI, 6 project decisions. The owner's answers are in its database (`ArtifactData` list, collection `answers`); the rule items are also `question:` nodes in the knowledge web (`node scripts/kg.mjs questions`). Record each answer with `kg.mjs settle` or `add ruling`, then fix with a scenario test.

Earlier: the five questions from the line-by-line face audit were ruled on 2026-12-03 (Smandergeist: once per game per card; Catana must Destroy if able; Alpha Horned Fly boosts only your Horned Flies and counts as one for the Horned Fly's mark; 'any Ally' includes the card itself; Bell Dragon buffs only others). The engine follows every owner ruling (`node scripts/kg.mjs rulings`); no reading waits (the owner went through all 49 readings on 2026-12-02/03). The audit also fixed four printed card types (a Pathfinder keeps its printed type: Dawntree Guardian and Peanut the Runt are Champions, Rio a Nomster; `npm run faces` now compares types), Ralph's Arm's 1 XP Call, and Shrompy's leave-play line on a Return to hand. Rulings that changed play that day: calling a card into a Sector is entering it; SLAYER only for Enemy KOs, never a Defense Mechanism kill; a Search and Call triggers no CALL of the card it brings; AOE Damage stays in its Lane, but an AOE Attack (Volley) gives XP and counts for SLAYER; a Move is declared, then spent (MOVE lines resolve on the declaration); a repeat-Attack line needs the second Attack to hit; Purreocelium holds move at 0; Zoe's Holo Ring's 1 XP cannot be reduced; Fire with Fire is for the turn Lvl.1 is reached (Dino Gauntlets keep it on); Heartlink KOs fall together, no XP. Zara Deena: if Maximum DP falls below the DP held, Release Nomsters until within it. Raise Shields pops on any damage.

Response windows, as ruled on 2026-12-01: each action that can be responded to gets one window. The opposing explorer has the first chance (any number of Responses, then a pass), then the acting explorer has one chance to respond to their own action, then the whole stack resolves last in, first out, in one go. A Response opens no window of its own, and nobody gets a second chance.
