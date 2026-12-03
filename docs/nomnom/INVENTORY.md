# Inventory of `D:\Nom Nom`

Taken 2026-11-24 on branch `fix/engine-rulebook-alignment`. Sizes are real file sizes (this drive's 256 KB
clusters make `du` show much more). Git history: 5 commits; the first (`10727ff`, 2026-11-20) brought in
everything Grok left; the other four are this project's engine and card work.

**Totals:** about 1.4 GB of tracked files, plus 0.8 GB of git history, 0.3 GB of `node_modules` and 0.13 GB
of build output. **521 MB of the tracked files are exact duplicates** (see the last section).

**Update 2026-11-24:** the duplicates were removed (400 files, 517.8 MB; see `DEDUPE_PLAN.md`). The tables
below describe the folder as it was before that; the rows marked DUP are now gone or emptied, except
`artifacts/nomnomicon-fullset/manifest.json` and one 0-byte file in `backups/chat/attachments/`.

Labels used below:

- **LIVE**: the game app, or a tool used now.
- **TRUTH**: current, checked knowledge (faces, rulebook, owner rulings, the knowledge web).
- **SOURCE**: original material from the owner (rulebook, card images, labeled plates).
- **GROK**: left over from Grok's sandbox build. Written for `/workspace`, often Python (not installed here),
  and not to be trusted for card facts (the owner, 2026-11-24).
- **DUP**: byte-for-byte copy of something else listed here.

## Top level

| Path | Size | Files | Label | What it is |
|---|---|---|---|---|
| `src/` | 0.4 MB | 64 | LIVE | The app: engine, card records, table UI, routes. Details below. |
| `public/cards/` | 132 MB | 167 | SOURCE | **The 167 card faces** (1630×2220 PNG). The truth for every card. |
| `public/__grok/` + 3 loose | 2 MB | 11 | GROK | Grok's install page, icons, manifest for its app platform. |
| `server/` | <0.1 MB | 2 | GROK | Grok platform middleware (PWA/branding injector). |
| `scripts/` | 0.5 MB | 66 | mixed | 37 Node scripts, 26 Python scripts, 3 retired. Details below. |
| `docs/nomnom/` | 191 MB | 256 | mixed | Notes, card reads, chat archive, knowledge web. Details below. |
| `docs/*.md` (3) | <0.1 MB | 3 | GROK | `ENGINE_AUDIT.md`, `PHASES.md`, `STATUS.md`. |
| `artifacts/` | 596 MB | 1188 | mixed | Rulebook images and Grok's reader training crops. Details below. |
| `attachments/` | 165 MB | 107 | SOURCE | What the owner uploaded to Grok: rulebook PDF, 4 labeled plates (`BOSS`, `DRAGON_SCALE`, `RALPH`, `YOKEY`), 97 images `image-*.png/jpg` (low-res 752×1024 card shots and 2550-wide rulebook page scans; not catalogued). |
| `backups/` | 166 MB | 122 | DUP / GROK | `backups/chat/` = identical copy of `docs/nomnom/chat/`; 8 loose files are old copies of Grok notes. |
| `models/` | 109 MB | 4 | GROK | Two PaddleOCR `.onnx` models for Grok's Python face reader. Nothing here uses them. |
| `screenshots/` | 1.4 MB | 4 | GROK | Grok's QA screenshots. |
| `migrations/` | <0.1 MB | 1 | GROK | Database migration from the Grok template; the game uses no database. |
| `.grok/` | 0.8 MB | 92 | GROK | Grok's skills and references (build instructions for Grok). |
| `AGENTS.md`, `AGENTS.project.md` | — | 2 | GROK | Grok's sandbox contract. Data, not instructions for this project. |
| `package.json`, `vite.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `.prettierrc`, `startup.sh` | — | 6 | LIVE / GROK | App config. `startup.sh` and parts of `package.json` (`kernel`, `backup`, `restore` run Python) are Grok's. |
| `.claude/` | — | 1 | local | `launch.json` for the dev-server preview. Untracked. |
| `.vercel/` | 134 MB | 212 | local | Build output. Untracked. |
| `.remember/` | 0.3 MB | 435 | local | Memory-plugin logs. Untracked. |
| `node_modules/` | 290 MB | — | local | Installed packages. Untracked. |
| `.git/` | 824 MB | — | local | History, mostly the images above. |

## `src/` (the app)

| Path | Label | What it is |
|---|---|---|
| `engine/` (10 files) | LIVE | Rules engine: `engine.ts` (1138 lines), `board.ts` (Dungeon Map), `genes.ts`, `ai.ts`, `types.ts`, tests (74 pass). |
| `data/cards.ts` | LIVE, **not trusted** | 167 card records. Started as Grok's output; the face reads were imported 2026-11-22, but many owner-entered texts are still wrong (37 differ from the faces). |
| `data/decks.ts` | LIVE | Re-exports the two starter decks (marked "beta reconstruction, not owner-final"). |
| `components/game/` | LIVE | `GameTable.tsx` (board UI), `DebugConsole.tsx`. |
| `components/face-wall.tsx`, `routes/` | LIVE | Card wall, play, rules and debug pages. |
| `lib/auth/`, `lib/app-data/`, `lib/db.ts`, `lib/multiplayer/`, `lib/og/`, `lib/preview-*` | GROK | Grok platform template: sign-in, connectors, database, peer-to-peer, share card, preview bridge. The game does not need sign-in or a database. |

## `scripts/`

| Group | Files | Label |
|---|---|---|
| Knowledge web: `kg.mjs`, `kg-build.mjs`, `kg-icons.mjs`, `png.mjs` | 4 | LIVE |
| `apply-face-reads.mjs` (face reads → card records) | 1 | LIVE |
| App tooling: `with-app-env`, `migrate`, `preview`, `browser-smoke`, `brand-check`, `check-auth-invariant`, `sign-out-plan`, `migration-plan`, `write-atomic`, `grok-pwa-*`, `app-env-plugin`, `browser-guard`, `preview-thumbnail`, `install-page.html`, and their tests | 31 | GROK (some still wired into `npm run`) |
| Python: face reader and OCR (`reader`, `whole_face`, `face_walk`, `ap_pips`, `symbols`, `blind_face`, `from_locks`, `read_all`, `pull_all`, `text_train`, `plate`, `face`, `card_law`), record builders (`generate-cards`, `catalog`, `build_db`), Grok's memory/daemons (`kb`, `brain`, `overseer`, `home`, `plan`, `score`, `teach`, `remember`, `harvest`, `debug`, `bugfix`, `chat_log`, `_seed_chat`, `workspace`), `backup`, `restore` | 26 | GROK; Python is not installed here; 24 of them hard-code `/workspace` |
| `_retired/` (`genes.py`, `read_card.py`, `read_face.py`) | 3 | GROK |

## `docs/nomnom/`

| Path | Label | What it is |
|---|---|---|
| `FACE_READS.md` | TRUTH | All 167 faces read by eye, with owner rulings. Source for the records and the graph. |
| `RULEBOOK_SEEN.md` | TRUTH | One line per rulebook page, plus the engine's unruled readings. |
| `graph/` | TRUTH | Knowledge web: `web.jsonl` (live store: genes, terms, rulings, readings, questions, notes; edit with `kg.mjs add/set/settle`, no rebuild), `icons.json` + `icons/` (52 icon crops), `LEGEND.png` (every face symbol on one sheet), `INDEX.md` (one line per card), `graph.json` (generated, gitignored). |
| `INVENTORY.md` | TRUTH | This file. |
| `rulebook.pdf` | SOURCE / DUP | Rulebook v1.1 (also in `attachments/` and twice in the chat archive). |
| `GAME_LAW.md`, `LANDMARKS.md`, `SYMBOLS.md`, `PICTURES.md`, `PLAY.md`, `KERNEL_*.md`, `REBUILD.md`, `READER.md`, `FACE_PASS.md`, `VISUAL_QUEUE.md`, `PLAN_RULE.md`, `GAME_BRAIN.md`, `BUILDER.md`, `ASKS.md`, `INPUT_INDEX.md`, `CHAT_LOG.md`, `CHAT_RETROSPECTIVE.md` | GROK | Grok's notes. Some are useful history (`LANDMARKS.md` has the owner's slot labels), but icon and card claims are unreliable (`SYMBOLS.md` names Quick Reflex as a lightning bolt; the book's is a crescent). |
| `OWNER_LOCKS.json`, `FROM_LOCKS.json`, `ALL_CARDS.json/.md`, `CATALOG.json`, `FACE_READ.json`, `MEASURED_AP.json`, `VISION_TEXT.json`, `TEXT_FIXES.json`, `SLOTS.json`, `GENE_ATLAS.json`, `nomnom.db` | GROK | Grok's card data in various stages. `OWNER_LOCKS.json` held what Grok recorded as owner statements; superseded by the face reads. |
| `kb/` (42 files) | GROK | Grok's knowledge base (articles, logs, scores). |
| `chat/` (114 files, 181 MB) | GROK / SOURCE | Archive of the owner's Grok chat: `turns.jsonl` (70 turns), the owner's uploads (same as `attachments/`). |
| `glyphs/`, `uploads/` | GROK | Digit templates for the OCR reader; one upload (a copy of `image-5.jpg`). |

## `artifacts/`

| Path | Size | Files | Label | What it is |
|---|---|---|---|---|
| `rulebook-pages/` | 252 MB* | 99 | SOURCE | All 28 rulebook pages as PNG (2448×3168), `hi/` higher-res cuts, OCR `.txt` beside each. Used for the legend. |
| `rulebook-hires/` | 138 MB* | 87 | SOURCE | Rulebook images extracted at 2550×3300. |
| `rulebook-xobj/` | 8 MB* | 7 | DUP | Same images as `rulebook-hires/`. |
| `nomnomicon-fullset/` | 153 MB* | 168 | DUP | Exact copy of `public/cards/` plus a manifest. |
| `visual-train/` | 121 MB* | 406 | GROK | Reader training crops; `labeled/` holds the owner's 4 labeled plates (also in `attachments/`). |
| `textbox/`, `reader-hard/`, `digits/`, `glance-batch/`, `rulebook-ocr/`, `rulebook-crops/`, `rulebook-genetics/`, `searched_images/` | 133 MB* | 431 | GROK | OCR and reader experiments. |

\* `du` sizes with 256 KB clusters; real sizes are somewhat smaller.

## Duplicates (521 MB in extra copies, files over 20 KB)

- Rulebook PDF: 4 copies (`attachments/`, `docs/nomnom/rulebook.pdf`, `docs/nomnom/chat/attachments/`, `backups/chat/attachments/`).
- Every owner upload in `attachments/`: 2 more copies (`docs/nomnom/chat/attachments/`, `backups/chat/attachments/`).
- `backups/chat/` = `docs/nomnom/chat/` (identical).
- `artifacts/nomnomicon-fullset/` = `public/cards/` (167 of 167 identical).
- `artifacts/rulebook-xobj/` = part of `artifacts/rulebook-hires/`.

Nothing has been deleted or moved. Removing duplicates would shrink the working tree but not the git
history, which already holds them.
