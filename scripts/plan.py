#!/usr/bin/env python3
"""Task plan with evidence. Ticking is not landing.

  python3 scripts/plan.py queue     # STATUS head — next/continue must plan this
  python3 scripts/plan.py new --task '…' --steps 'a|b|c' [--meta]

  python3 scripts/plan.py reflect --text '…'
  python3 scripts/plan.py show
  python3 scripts/plan.py tick 2 --evidence path/or/cmd
  python3 scripts/plan.py verify
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path("/workspace")
PLAN = ROOT / "docs" / "nomnom" / "kb" / "plan.json"


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def load() -> dict:
    if PLAN.is_file():
        return json.loads(PLAN.read_text())
    return {"task": "", "reflection": "", "steps": [], "t": ""}


def save(p: dict) -> None:
    PLAN.parent.mkdir(parents=True, exist_ok=True)
    p["t"] = now()
    PLAN.write_text(json.dumps(p, indent=2) + "\n")


def evidence_ok(ev: str) -> tuple[bool, str]:
    ev = (ev or "").strip()
    if not ev or ev.lower() in ("done", "ok", "yes", "true"):
        return False, "empty-or-slogan"
    path = ROOT / ev if not ev.startswith("/") else Path(ev)
    if path.exists():
        if path.is_file() and path.stat().st_size <= 0:
            return False, f"empty-file {path}"
        return True, f"exists {path} ({path.stat().st_size if path.is_file() else 'dir'} )"
    # allow "cmd: …" as evidence that we ran something — still must have been logged;
    # do not treat a bare command as landed unless it exits 0 now.
    if ev.startswith("cmd:"):
        cmd = ev[4:].strip()
        r = subprocess.run(cmd, shell=True, cwd=ROOT, capture_output=True, text=True)
        if r.returncode == 0:
            return True, f"cmd-ok {cmd}"
        return False, f"cmd-fail {cmd} rc={r.returncode}"
    return False, f"missing {ev}"


STATUS = ROOT / "docs" / "STATUS.md"


def queue_head() -> str | None:
    if not STATUS.is_file():
        return None
    in_q = False
    for line in STATUS.read_text().splitlines():
        if "Still blown off" in line:
            in_q = True
            continue
        if in_q:
            if line.startswith("**") and "Still blown off" not in line:
                break
            s = line.strip()
            if not s or "~~" in s:
                continue
            if s[0].isdigit():
                return s
    return None


def cmd_queue() -> int:
    h = queue_head()
    if not h:
        print("QUEUE empty")
        return 0
    print("QUEUE HEAD", h)
    print("next/continue must plan this. --meta only if Noah asked a non-queue question.")
    return 0


def cmd_new(task: str, steps: str, reflection: str, meta: bool) -> int:
    items = [s.strip() for s in steps.split("|") if s.strip()]
    if not task or not items:
        print("ASK  --task and --steps 'one|two|three'")
        return 2
    head = queue_head()
    if head and not meta:
        key = head.lower()
        blob = (task + " " + steps).lower()
        # next/continue work must name the queue head; meta essays must pass --meta
        tokens = [w for w in ("occupancy", "pass", "entrance", "ops", "reader", "zip", "card") if w in key]
        if tokens and not any(t in blob for t in tokens):
            print("WRAP FAIL  queue is:", head)
            print("          this plan does not name it. Use --meta only if Noah asked something else.")
            return 1
    p = {
        "task": task,
        "reflection": reflection,
        "meta": meta,
        "queue": head,
        "steps": [{"id": str(i), "do": s, "evidence": "", "ok": False} for i, s in enumerate(items, 1)],
        "t": now(),
    }
    save(p)
    print("PLAN NEW", task, "steps", len(p["steps"]))
    return 0


def cmd_reflect(text: str) -> int:
    p = load()
    if not p.get("steps"):
        print("PLAN MISS  new first")
        return 1
    p["reflection"] = text
    save(p)
    print("PLAN REFLECT", len(text), "chars")
    return 0


def cmd_show() -> int:
    p = load()
    if not p.get("steps"):
        print("PLAN none")
        return 1
    print("TASK", p.get("task"))
    print("REFLECT", (p.get("reflection") or "(none)")[:500])
    open_n = 0
    for s in p["steps"]:
        flag = "OK" if s.get("ok") else "OPEN"
        if not s.get("ok"):
            open_n += 1
        print(f"  {flag} {s['id']}. {s['do']}  evidence={s.get('evidence') or '—'}")
    print("OPEN", open_n, "/", len(p["steps"]))
    return 0 if open_n == 0 else 1


def cmd_tick(sid: str, evidence: str) -> int:
    p = load()
    hit = None
    for s in p.get("steps") or []:
        if str(s.get("id")) == str(sid):
            hit = s
            break
    if hit is None:
        print("PLAN MISS step", sid)
        return 1
    ok, why = evidence_ok(evidence)
    hit["evidence"] = evidence
    hit["ok"] = ok
    hit["verify"] = why
    save(p)
    print("TICK", sid, "OK" if ok else "FAIL", why)
    return 0 if ok else 1


def cmd_verify() -> int:
    p = load()
    steps = p.get("steps") or []
    if not steps:
        print("VERIFY FAIL  no plan")
        return 1
    if not (p.get("reflection") or "").strip():
        print("VERIFY FAIL  no reflection")
        return 1
    bad = 0
    for s in steps:
        ok, why = evidence_ok(s.get("evidence") or "")
        s["ok"] = ok
        s["verify"] = why
        if not ok:
            bad += 1
            print("SKIP/FAIL", s["id"], s["do"], why)
        else:
            print("LAND", s["id"], why)
    save(p)
    print("VERIFY", "OK" if bad == 0 else "FAIL", "open", bad, "/", len(steps))
    h = queue_head()
    if h:
        print("QUEUE still", h)
    why = p.get("task") or ""
    score = ROOT / "scripts" / "score.py"
    if p.get("meta"):
        print("WRAP  --meta: Noah asked off-queue. Honesty is a win if we did not invent.")
        subprocess.run([sys.executable, str(score), "add", "--kind", "win", "--why", "honest: " + why], cwd=ROOT)
    elif bad == 0:
        before = p.get("queue")
        if h and before and h != before:
            subprocess.run([sys.executable, str(score), "add", "--kind", "win", "--why", "queue: " + why], cwd=ROOT)
        else:
            print("NO QUEUE WIN  head did not move (honesty still required)")
    return 0 if bad == 0 else 1


def main() -> int:
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    n = sub.add_parser("new")
    n.add_argument("--task", required=True)
    n.add_argument("--steps", required=True)
    n.add_argument("--reflection", default="")
    n.add_argument("--meta", action="store_true", help="Noah asked off-queue; do not pretend this advances STATUS")
    r = sub.add_parser("reflect")
    r.add_argument("--text", required=True)
    sub.add_parser("show")
    t = sub.add_parser("tick")
    t.add_argument("id")
    t.add_argument("--evidence", required=True)
    sub.add_parser("verify")
    sub.add_parser("queue")
    a = ap.parse_args()
    if a.cmd == "new":
        return cmd_new(a.task, a.steps, a.reflection, a.meta)
    if a.cmd == "reflect":
        return cmd_reflect(a.text)
    if a.cmd == "show":
        return cmd_show()
    if a.cmd == "tick":
        return cmd_tick(a.id, a.evidence)
    if a.cmd == "verify":
        return cmd_verify()
    if a.cmd == "queue":
        return cmd_queue()
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
