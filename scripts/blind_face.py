#!/usr/bin/env python3
"""Score the face reader with the lock used only as the answer key.

The reader is given a name so it can open the png. It is not given the lock.
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path("/workspace/scripts")))
from ap_pips import cost_colors  # noqa: E402
from face import find  # noqa: E402
from whole_face import read  # noqa: E402

# Fields the face is expected to get without a lock. None means "a miss is
# the pass" for a name the plate cannot read. move 0 on Yokey is still expected.
CASES = [
    ("Ralph Branch", {"name": "Ralph Branch", "hearts": 8, "move": 3, "attack": 2, "ap": 3, "perDeck": 3, "green": 2}),
    ("Mugi", {"name": "Mugi", "hearts": 6, "move": 2, "attack": 2, "ap": 3, "perDeck": 2, "green": 2}),
    ("Yokey", {"name": None, "hearts": 2, "move": 0, "attack": 1, "ap": 1, "perDeck": 4, "red": 1}),
    ("Shrompy", {"name": "Shrompy", "move": 2, "attack": 1, "perDeck": 3, "yellow": 1}),
    ("Dawntree Guardian", {"name": "Dawntree Guardian", "yellow": 2}),
    ("Dragon Scale", {"name": "Dragon Scale", "ap": 0, "perDeck": 3, "green": 4}),
    ("Sabregryph", {"name": "Sabregryph", "ap": 2, "yellow": 2}),
    ("Peanut the Runt", {"name": "Peanut the Runt", "ap": 1, "yellow": 3}),
    ("Big Daddy Battleship", {"hearts": 16, "attack": 5, "ap": 2}),
    ("Nomkey", {"hearts": 4, "move": 4, "attack": 1, "ap": 3, "red": 1}),
]


def main() -> int:
    bad = 0
    checked = 0
    for name, want in CASES:
        face = read(name)
        colors = cost_colors(find(name))
        got = {
            "name": face.get("name"),
            "hearts": face.get("hearts"),
            "move": face.get("move"),
            "attack": face.get("attack"),
            "ap": face.get("ap"),
            "perDeck": face.get("perDeck"),
            "green": colors.get("green"),
            "red": colors.get("red"),
            "yellow": colors.get("yellow"),
        }
        print(f"\n== {name} ==")
        for key, exp in want.items():
            checked += 1
            seen = got.get(key)
            if key == "name" and exp is None:
                ok = seen in (None, "Yokey") and seen not in {"haHOA", "RaHOA"}
            else:
                ok = seen == exp
            if not ok:
                bad += 1
            print(f"  {'OK' if ok else 'NO'} {key:8} want={exp!r:22} face={seen!r}")
    print(f"\nBLIND {checked - bad} / {checked}")
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
