# Phases (post-wipe, 2026-09-17 evening)

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](nomnom/ROADMAP.md), [ENGINE_BLUEPRINT](nomnom/ENGINE_BLUEPRINT.md), [FACE_READS](nomnom/FACE_READS.md), and `node scripts/kg.mjs`.

`src/engine` **is back**. `/play` exists. It is a **turn shell**, not NomNom (`ENGINE_AUDIT.md`, `GAME_LAW.md`).

Do **not** rebuild a skill web. Do **not** FACE cards while vault/law from the chat is still being harvested.

| # | Phase | Intended | Land |
|---|---|---|---|
| 0 | Vault | Owner chat + rulebook OCR + faces survive recreate | `OWNER_LOCKS.json`, `GAME_LAW.md`, `INPUT_INDEX.md`, tarballs in `artifacts/nomnom-backup/` |
| 1 | Law in kernel | `apply()` matches GAME_LAW (start, pass, occupancy, combat steps, genetics, no `hearts??1`) | kernel tests on **printed** cases |
| 2 | Table = playmat | lanes, spaces, markers | human can see the dungeon |
| 3 | FACE | ≤10/turn, 1630 whole face, owner JSON wins | `ask` empty only when locked |
| 4 | Encode | ops from locked text | `ops: []` only on ASK |

Phase 0 is what this evening is for. Cards are Phase 3. User: do not start cards until vault/law is actually finished and dual-homed.
