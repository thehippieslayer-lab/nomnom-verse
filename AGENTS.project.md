# NomNom Verse

Builder. `docs/nomnom/BUILDER.md`. OPEN beats a fake close.
Roster: `docs/nomnom/kb/ROSTER.md`. Brain: `docs/nomnom/kb/`.

**Every turn, in order:**
1. `python3 scripts/chat_log.py append --role user --text '…'`
2. **Plan the task** — `python3 scripts/plan.py queue` first. `next`/`continue` must plan that head. Off-queue questions: `--meta`. Rule: `docs/nomnom/PLAN_RULE.md`.
3. Long turn: `python3 scripts/brain.py boot` — same `overseer.py` the home daemon runs every 90s.
   Home: `startup.sh` → `python3 scripts/home.py start`. Not a Grok timer (credits).
4. Execute **one planned step**, then `python3 scripts/plan.py tick N --evidence path`. Evidence must exist.
5. Before stating how a **locked** card plays: `python3 scripts/remember.py Name`. Miss → ASK.
6. **Card faces:** `python3 scripts/face.py Name` → 1630×2220 only.
7. After a correction: `python3 scripts/teach.py --id … --why '…'` and patch locks/law.
8. After disk changes: `python3 scripts/backup.py --src`
9. Kernel change: `python3 scripts/brain.py prove`
10. **Before you call the task done:** `python3 scripts/plan.py verify` exit 0. Ticking without the file is a fail.


Owner beats NomNomicon beta beats OCR. Never default AP to 2. Do not agree because Noah is pushy — check locks/book/tests first (`PLAN_RULE.md`).

Kernel: `create/legal/apply/replay/hash`. Prove with `python3 scripts/debug.py`.
Faces: `public/cards/`. Rulebook: `docs/nomnom/rulebook.pdf`.
xAI ZIP: attach the file (signed URL = 403 here).
