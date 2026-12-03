# Project chat on disk

Grok does not stream the inbox into this sandbox. Backup is this folder.

- `user-queries.jsonl` — every user query still in this thread's prompt (this seed).
- `turns.jsonl` — append-only from `scripts/chat_log.py` every turn after this.
- `attachments/` — copies of `/workspace/attachments`.
Mirrored to `artifacts/nomnom-backup/chat/` and `backups/chat/`.

Missing: full assistant replies from before this seed. Those were never on disk.
Rule: first tool of every turn is `python3 scripts/chat_log.py append --role user --text '...'` then `sync`.
