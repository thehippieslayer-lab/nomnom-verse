#!/bin/sh
set -eu
cd /workspace
python3 scripts/restore.py || true
python3 scripts/chat_log.py ingest-attachments || true
python3 scripts/chat_log.py sync || true
node scripts/preview.mjs stop || true
if curl -sf -o /dev/null --max-time 2 http://127.0.0.1:8080/; then
  exit 0
fi
python3 scripts/home.py start || true
npm run dev >>/tmp/app-startup.log 2>&1 &
