#!/usr/bin/env python3
"""Train text-box fixes from owner wording versus the OCR of that same face.

A misspelling is corrected only when the same OCR token always lined up with
one word you wrote. A word the OCR never saw is not invented. The studio
footer is dropped. It is not rules text.
"""
from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path("/workspace")
LOCKS = json.loads((ROOT / "docs" / "nomnom" / "OWNER_LOCKS.json").read_text())["cards"]
FACES = {c["id"]: c for c in json.loads((ROOT / "docs" / "nomnom" / "FACE_READ.json").read_text())["cards"]}
OUT = ROOT / "docs" / "nomnom" / "TEXT_FIXES.json"

FOOTER = re.compile(r"SENPAI.*$", re.I)


def edit(a: str, b: str) -> int:
    if abs(len(a) - len(b)) > 2:
        return 9
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def tokens(text: str) -> list[str]:
    text = FOOTER.sub("", text or "")
    text = text.replace("十口", " to ")
    return re.findall(r"[A-Za-z][A-Za-z']{1,}", text)


def learn() -> dict[str, str]:
    vocab = {w.lower() for lock in LOCKS.values() for w in tokens(lock.get("text") or "")}
    votes: dict[str, Counter] = {}
    for cid, lock in LOCKS.items():
        owner = {w.lower() for w in tokens(lock.get("text") or "") if len(w) > 3}
        face = FACES.get(cid)
        if not owner or not face:
            continue
        seen = [w.lower() for w in tokens(" ".join(face["measured"].get("text") or []))]
        for word in seen:
            # A real word you wrote is never a misspelling, even on another card.
            if word in vocab or len(word) < 6:
                continue
            best, dist = None, 2
            for known in owner:
                if len(known) < 6:
                    continue
                d = edit(word, known)
                if d < dist:
                    best, dist = known, d
            if best and dist == 1:
                votes.setdefault(word, Counter())[best] += 1
    rules = {}
    for word, counts in votes.items():
        guess, n = counts.most_common(1)[0]
        if n == sum(counts.values()) and guess not in votes:
            rules[word] = guess
    return rules


def apply(lines: list[str], rules: dict[str, str]) -> list[str]:
    fixed = []
    for line in lines:
        if FOOTER.search(line):
            continue
        line = line.replace("十口", " to ")

        def repl(match: re.Match) -> str:
            word = match.group(0)
            return rules.get(word.lower(), word)

        fixed.append(re.sub(r"[A-Za-z][A-Za-z']+", repl, line))
    return [ln for ln in fixed if ln.strip()]


def prove(rules: dict[str, str]) -> None:
    raw_hit = fix_hit = total = 0
    for cid, lock in LOCKS.items():
        owner = {w.lower() for w in tokens(lock.get("text") or "") if len(w) > 3}
        face = FACES.get(cid)
        if not owner or not face:
            continue
        lines = face["measured"].get("text") or []
        raw = {w.lower() for w in tokens(" ".join(lines))}
        got = {w.lower() for w in tokens(" ".join(apply(lines, rules)))}
        raw_hit += len(owner & raw)
        fix_hit += len(owner & got)
        total += len(owner)
    print(f"rules {len(rules)}")
    print(f"owner words in raw OCR {raw_hit}/{total}")
    print(f"owner words after training {fix_hit}/{total}")


def main() -> None:
    rules = learn()
    OUT.write_text(json.dumps(rules, indent=2, ensure_ascii=False))
    prove(rules)


if __name__ == "__main__":
    main()
