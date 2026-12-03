# Agent roster — they live in the home

**Daemon:** `python3 scripts/home.py start` (also `startup.sh`). Loop every 90s: `overseer.py once`.

**Grok turn:** `python3 scripts/brain.py boot` — **same** `overseer.py once`. Do not keep a second copy of the pipeline.

| Role | Script the overseer runs | What it does |
|---|---|---|
| Overseer | `scripts/overseer.py once` | Ordered pipeline + `kb/overseer.json` |
| Home | `scripts/home.py` | Keeps the overseer on a timer. Heartbeat. |
| Janitor | `workspace.py clean` | Deletes junk piles |
| Harvester | `harvest.py all` | Book + locks + atlas into KB (skip if sources unchanged) |
| Librarian | `kb.py stats` | Disk KB |
| Planner | `plan.py show` | OPEN steps |
| Debugger | `debug.py` | Kernel tests |
| Archivist | `backup.py --src` | Every 10 min |
| Faces | in-process 1630 gate | Fail overseer if not 167×1630 |
| Memory | `remember.py` | Grok turn only — not in the daemon |
| Card reader | `python3 scripts/plate.py Nomkey` | Identity-first plate. Owner for this id. No Ralph prior. Unread ASK. |
| Teacher | `teach.py` | Grok turn only (needs Noah) |
| Encoder | `src/engine` | Grok turn only |

Cannot in the daemon: card reading, AP locks, kernel design.
