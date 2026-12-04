# NomNom Verse: the digital table

A playable digital version of the NomNom Verse trading card game: the Kickstarter Base Set (all 167 cards) under
rulebook v1.1, with an AI opponent, lessons for new players, a deck builder, online play and a Windows desktop app.

The card art, card text and the NomNom Verse name belong to **Senpai Studio**. This project was built for Senpai
Studio, to use as they see fit.

## Play it

| Way | How |
|---|---|
| In a browser, on this computer | `npm ci`, then `npm run dev`, then open http://localhost:8080 |
| The Windows app | GitHub Actions builds the installer on every pull request (Actions > the "desktop" run > Artifacts); a version tag (`v0.1.0`…) publishes a Release the installed app updates from. See `docs/nomnom/DESKTOP.md`. |
| Online, two players on two devices | `npm run online:build && npm run online` (a server for the lobby and matches; a `Dockerfile` to host it). See `docs/nomnom/ONLINE.md`. |

Needs Node.js 22 or newer.

## What is in the game

- **Title screen** (`/`): your deck, the AI's deck, how well it plays (Easy, Normal, Hard) and how much of the game is on.
- **Three lessons**, the way the game is taught in person: **Basics** (no Sector effects, no Genetics), **Sectors**,
  then **Genetics**, the full game. Any match can be played at any of the three.
- **The table** (`/play`): the board, the hand, the chain of Responses, the AI's log of why it moves, two players on
  one screen, watching the AI play itself (`/play?watch=1`).
- **Decks** (`/decks`): browse all 167 cards, build decks, check them, share them as codes.
- **Train the AI** (`/train`): play the AI, then train it on your own decisions; test the trained AI and use it.
- **Replays** (`/replay`), **the rules** (`/rules`), **a card sandbox** (`/sandbox`) for testing any board, and
  **credits** (`/credits`).

## How it is built

- **The rules engine** (`src/engine/`) is a pure, deterministic kernel: every decision a player makes is an action
  (`Kernel.legal` lists them, `Kernel.apply` plays one), each player sees only their own view, and a match replays
  exactly from its start and its actions. Card behaviour is data, written from the printed faces (`src/data/abilities.ts`).
- **The cards** are transcribed from the faces in `public/cards/` into `docs/nomnom/faces.jsonl`; `npm run faces`
  checks the card records against them.
- **The rulings**: where the rulebook or a face leaves a question, the owner's ruling decides. Every ruling and the
  reasoning behind each call are in the knowledge web (`node scripts/kg.mjs rulings`, `docs/nomnom/graph/web.jsonl`).
- **The AI** (`src/engine/ai.ts`) plays every move forward in the rules engine and scores the board; how it plays, what
  the owner taught it, and how it is measured are in `docs/nomnom/AI.md`.
- **The app**: React 19 and TanStack Start; the table is `src/components/game/table/`.

## Checks

```
npm run check        # types, all tests (about 400), the face check, and a production build
npm run kernel       # the rules and AI tests alone
npm run invariants   # random games checked against every rule invariant
```

Testing a card or an interaction is done with a board made for it (a scenario in `src/engine/scenarios.ts`, played in
a test), not random games.

## Documents

| Document | What it covers |
|---|---|
| `docs/nomnom/ROADMAP.md` | The plan, and what is done |
| `docs/nomnom/ENGINE_BLUEPRINT.md` | The rules engine's design |
| `docs/nomnom/RULEBOOK_SEEN.md` | The rulebook, page by page, as read |
| `docs/nomnom/AI.md` | The AI players |
| `docs/nomnom/VIBE.md` | The look and feel |
| `docs/nomnom/DESKTOP.md`, `ONLINE.md` | The Windows app; online play |
| `docs/nomnom/PERFORMANCE.md` | Memory and speed, and how they were measured |
| `docs/nomnom/BALANCE.md` | The two starter decks, from AI games |
| `CLAUDE.md` | Working notes for the AI assistant that built much of this (where things are, the commands, the conventions) |
| `docs/archive/` | History from the project's first builder; not followed |
