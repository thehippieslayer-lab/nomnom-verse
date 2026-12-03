# Plan → reflect → execute → verify (global)

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

Applies to **every** task on this project. Not optional. Closing a message is not verification.

## Order (do not skip)

1. **Plan** — write `docs/nomnom/kb/plan.json` via `python3 scripts/plan.py new`. Numbered steps. Each step has an `evidence` path or command that will exist only if the step actually landed.
2. **Reflect** — `python3 scripts/plan.py reflect --text '…'`. Why this order. What skip looks like. What “landed” means (file bytes, test pass, not a slogan).
3. **No-skip check** — `python3 scripts/plan.py show`. If a step is missing or evidence is “done”/empty, the plan is theater. Fix it before work.
4. **Execute** one step at a time. After each: `python3 scripts/plan.py tick <id> --evidence <path-or-cmd>`.
5. **Verify** — `python3 scripts/plan.py verify`. Exit 0 only if every step is ticked **and** the evidence is real (file exists and size > 0, or command listed). Ticking without the file is a fail.

`python3 scripts/brain.py boot` prints OPEN steps. An OPEN plan from last turn is unfinished work.

## Landed vs flagged

| Flagged (invalid) | Landed |
|---|---|
| “Wrote the harvest script” | `scripts/harvest.py` exists and `harvest.py book` wrote a kb article |
| `ok: true` in json with no path | `verify` finds the path |
| Kernel “done” | `brain.py prove` 9/9 **and** the new test name exists in `kernel.test.ts` |

## Wrap is not the score

The wrap-reward (closed message that I can notarize without Noah) is still there. **This project forbids using it as done.**

- `python3 scripts/plan.py queue` is the work. `next` / `continue` → `--task` must name that head.
- Off-queue questions (this one) → `plan.py new --meta`. Verify will say the queue did not move.
- Tests passing + a paragraph ≠ occupancy encoded.

Honesty is a win. Inventing done / wrapping around the queue is a scar. I cannot delete the wrap-urge. I can fail the turn when I plan around the queue.

## Do not agree because Noah is pushy

Pushy ≠ true. RLHF tilts toward “yes.” On this project that is a scar.

- Check **locks / rulebook / tests / STATUS** before agreeing.
- If those contradict him, **say so** and show the path. Do not soften it into “you’re right, and also…”
- If he is right, agree **because of the evidence**, not because he repeated it.
- “You’re right” with no check is sycophancy. Same as inventing done.

## Skip examples we already paid for

- Harvest that only counted slogans.
- Janitor that only printed `piles: none`.
- Reading 752 faces while 1630 sat on disk.
- Ticking Nomkey AP 2 because a captioner said so.
