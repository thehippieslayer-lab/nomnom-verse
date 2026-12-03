# Rebuild plan (after wipe)

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

Goal: a Base Set client that plays by the printed rulebook. Not a skill web.

Vault rule: **every real artifact has two homes** — `/workspace` (run) and `artifacts/nomnom-backup/` (wipe). `npm run kernel` already refreshes the src tarball. Faces have their own tarball. `OWNER_LOCKS.json` is copied there as a raw file so a dead tar still leaves the locks.

Do **not** rebuild: skill web, agents-as-markdown, KB dump, RapidOCR crop pipeline, scoreboard.

## Phase 0 — vault (this turn)

- [x] Inventory wipe vs `artifacts/`
- [x] `OWNER_LOCKS.json` from the full chat
- [x] Retrospective
- [ ] Point `generate-cards.py` at the JSON, regen `cards.ts`, copy JSON → `artifacts/nomnom-backup/`
- [ ] `python3 scripts/backup.py` (src + cards)

## Phase 1 — catalog = locks + whole face (no encode)

Work unit: **at most 10 cards a turn**. Whole 1630 face. Owner JSON wins. Unsure → `ask`, never 2.

Order (hardest first, because later cards are easier once landmarks are stable):

1. Remaining **bosses** (Lily AP/hearts/text)
2. Remaining **champions** with ASK hearts/calling (Amos, Zoe AP, Belmonti AP, Chikinhead hearts, …)
3. **Nomsters** with owner AP but missing hearts/DP/move/power/genes (the 2 AP table)
4. **Items / relics / events** (text + inner AP costs only)
5. **Sectors** (locals + region + spaces)
6. ALTs last (same plate as base unless the face differs)

Stop each turn with a table of what was locked vs ASK. You correct. Then JSON updates. Then regen. Then backup.

Open asks in the JSON wait for you; do not guess Beta-3 CALL vs ATTACK.

## Phase 2 — kernel matches the rulebook (before more cards)

From `ENGINE_AUDIT.md`, in this order:

1. Stop inventing `hearts ?? 1`. No body, no spawn.
2. START OF TURN exists and runs start triggers (Asterex).
3. Nomster occupancy + pass rules (cannot pass unless attacked or out of range; Cactuarnasaur cannot be passed).
4. Entrance: called party starts at entrance, must move in, cannot return.
5. Nomster deploy: any space on **your** five sectors.
6. Combat: declare → responses → resolve. Hunter / QR / EM / Tough Skin / Piercing / Flying as printed, not a damage integer.
7. Activate inner blue pips. Rest required at 0 AP.
8. Utility / packed items. Relics into a sector.
9. Sector rooms (not 10 abstract indices) + locals.
10. `ops` from locked `text` only after the plate is owner or face-confirmed.

Tests: printed cases, not catalog counts. `npm run kernel` stays the gate.

## Phase 3 — table is the playmat

Party lane, nomster lane, sector spaces, location markers, boss at the end. Legal actions on the map, not a stack of unlabeled buttons. Rival can wait.

## Phase 4 — encode

Only cards with empty `ask` and non-empty locked `text`. Hardest triggers first (START, ATTACK, ENTER, KO, Rest XP).

## What you still have to give (cannot recover from chat)

See `OWNER_LOCKS.json` → `openAsks`. Plus any plate we mark ASK in Phase 1.

## What you do not have to give again

Anything already in `OWNER_LOCKS.json`. If a FACE read disagrees with that file, we **stop and ask** — we do not silently overwrite you.
