# Plan then execute then verify

- id: `plan-rule`
- tags: process, plan
- source: local
- url: —
- stored: 2026-09-18T22:26:11Z

# Plan → reflect → execute → verify (global)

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

## Skip examples we already paid for

- Harvest that only counted slogans.
- Janitor that only printed `piles: none`.
- Reading 752 faces while 1630 sat on disk.
- Ticking Nomkey AP 2 because a captioner said so.
