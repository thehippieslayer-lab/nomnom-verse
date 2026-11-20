#!/usr/bin/env python3
"""Process home: daemon that runs the overseer between Grok turns.

startup.sh starts it. It cannot read cards or call Grok.

  python3 scripts/home.py start|stop|status|once|run
"""
from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path("/workspace")
KB = ROOT / "docs" / "nomnom" / "kb"
HEART = KB / "home-heartbeat.json"
LOG = Path("/tmp/nomnom-home.log")
PID = Path("/tmp/nomnom-home.pid")
INTERVAL = 90
BACKUP_EVERY = 600


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def pid_alive() -> int | None:
    if not PID.is_file():
        return None
    try:
        pid = int(PID.read_text().strip())
    except ValueError:
        return None
    try:
        os.kill(pid, 0)
    except OSError:
        return None
    return pid


def run(cmd: list[str]) -> int:
    r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
    LOG.open("a").write(f"{now()} $ {' '.join(cmd)} rc={r.returncode}\n")
    if r.stdout:
        LOG.open("a").write(r.stdout[-2000:] + "\n")
    if r.returncode != 0 and r.stderr:
        LOG.open("a").write(r.stderr[-1000:] + "\n")
    return r.returncode


def write_heart(extra: dict) -> None:
    KB.mkdir(parents=True, exist_ok=True)
    rec = {
        "t": now(),
        "pid": os.getpid(),
        "interval_s": INTERVAL,
        "what": "home daemon — runs overseer.py. not Grok.",
        **extra,
    }
    HEART.write_text(json.dumps(rec, indent=2) + "\n")


def once(last: dict | None = None) -> dict:
    last = last or {}
    write_heart({"phase": "overseer"})
    rc = run(["python3", "scripts/overseer.py", "once"])
    write_heart({"phase": "idle", "overseer_rc": rc, "overseer": str(KB / "overseer.json")})
    last["overseer_rc"] = rc
    return last


def loop() -> None:
    PID.write_text(str(os.getpid()))
    LOG.open("a").write(f"\n{now()} HOME start pid={os.getpid()}\n")
    last: dict = {"mtimes": {}, "backup_at": 0}
    last = once(last)
    while True:
        time.sleep(INTERVAL)
        last = once(last)


def start() -> int:
    pid = pid_alive()
    if pid:
        print("HOME already", pid)
        return 0
    logf = LOG.open("a")
    p = subprocess.Popen(
        [sys.executable, str(ROOT / "scripts" / "home.py"), "run"],
        cwd=ROOT,
        stdout=logf,
        stderr=logf,
        start_new_session=True,
    )
    PID.write_text(str(p.pid))
    print("HOME started", p.pid)
    return 0


def stop() -> int:
    pid = pid_alive()
    if not pid:
        print("HOME not running")
        PID.unlink(missing_ok=True)
        return 0
    os.kill(pid, 15)
    time.sleep(0.3)
    PID.unlink(missing_ok=True)
    print("HOME stopped", pid)
    return 0


def status() -> int:
    pid = pid_alive()
    print("HOME pid", pid or "none")
    if HEART.is_file():
        print(HEART.read_text())
    else:
        print("no heartbeat yet")
    return 0 if pid else 1


def main(argv: list[str]) -> int:
    cmd = argv[0] if argv else "status"
    if cmd == "start":
        return start()
    if cmd == "stop":
        return stop()
    if cmd == "status":
        return status()
    if cmd == "once":
        once()
        print("HOME once", HEART)
        return 0
    if cmd == "run":
        loop()
        return 0
    print("usage: home.py start|stop|status|once|run")
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
