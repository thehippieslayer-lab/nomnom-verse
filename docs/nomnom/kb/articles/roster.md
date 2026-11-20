# Agent roster — roles that run

- id: `roster`
- tags: agents, process
- source: ROSTER.md
- url: —
- stored: 2026-09-18T04:46:17Z

# Agent roster (this project)

There is no daemon and no `agents/` pile. **You** are the builder. A role exists only if a script or tool runs. Adding a markdown twin of this table is theater.

| Role | When | Command |
|---|---|---|
| Archivist | First action every turn | `python3 scripts/chat_log.py append --role user --text '…'` then `ingest-attachments`. After disk changes: `backup.py --src` |
| Librarian | Before a NomNom fact | `python3 scripts/kb.py q '…'` |
| Scout | KB miss, or user said use the web | `web_search` / `browse_page` / `pdf_browse` then `python3 scripts/kb.py fetch URL` (or `add --url` if fetch is blocked) |
| Teacher | After a correction | `python3 scripts/teach.py --id … --why '…' --applies librarian,kernel`. Plate → `OWNER_LOCKS.json`. Rule → `GAME_LAW.md`. Then `kb.py seed` |
| Harvester | After a batch of chat | `python3 scripts/harvest.py` |
| Janitor | Piles / restructure | `python3 scripts/workspace.py` |
| Encoder | Putting law into the client | `src/engine/*`. Prove with `python3 scripts/debug.py` / `npm run kernel` |
| Debugger | A test or play fail | `python3 scripts/debug.py`. Root cause in one sentence. Surgical fix. Re-run. Do not mask |
| Brain | Start of a long turn / status | `python3 scripts/brain.py boot` |

## Must

- Query KB before inventing plates.
- KB miss + might be on the web → Scout, **store** what you pulled. Do not “look once and forget.”
- Owner locks beat NomNomicon (beta) beat OCR.
- Never default unread AP to 2.
- Do not add a role without a script or a tool name in the table.

## Must not

- `agents/` folders, `skills/` piles, SKILL.md outside `.grok/`.
- Agents that “oversee” without a command.
- Teaching by copying slogans into a new markdown twin.
