#!/usr/bin/env python3
"""What a printed slot means. The reader imports this. It does not invent a value.

A class is not owned by one card. Kaiju Hunter on Mugi is not Ralph's plate.
Justicar on Leroy is not Vincen's plate. Hearts, stats, genes, and text are
the things that must not be copied.
"""
from __future__ import annotations

import re

# Printed class lines the owner defined. Word order does not make a new type.
# "Hunter kaiju" is "Kaiju Hunter".
# One dropped letter may be repaired when exactly one of these is that close.
# "Artifcer" is Artificer. A token that is already a class is not rewritten.
# "B055" is not one edit from Boss, so it stays until the crop is read.
CLASSES = (
    "Kaiju Hunter",
    "Justicar",
    "Artificer",
    "Chef",
    "Fishdon Chef",
    "Dino Tamer",
    "Companion",
    "Local Legend",
    "Egg Critter",
    "Predator Dino",
    "Bug Dino",
    "Plant Critter",
    "Water God",
    "Boss Kaiju Hunter",
)

# One printed type, even though it is two words. Not "Kaiju" plus "Hunter".
ATOMIC = ("kaiju hunter", "dino tamer", "local legend", "boss kaiju hunter")

GENES = (
    "boost",
    "defense-mechanism",
    "digger",
    "focus",
    "flying",
    "genius",
    "hunter",
    "imposing",
    "long-range",
    "nimble",
    "quick-reflexes",
    "reach",
    "siphon",
    "tough-skin",
)

# Focus is the crosshair. Genius is the lit head. They are not the same drawing.
NOT_THE_SAME = (("focus", "genius"),)


def words(text: str | None) -> list[str]:
    return sorted(re.findall(r"[a-z0-9]+", (text or "").lower()))


def _edits(a: str, b: str) -> int:
    """Edit distance. Only distance 1 is useful here, so stop early."""
    if abs(len(a) - len(b)) > 1:
        return 2
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(cur[-1] + 1, prev[j] + 1, prev[j - 1] + (ca != cb)))
        if min(cur) > 1:
            return 2
        prev = cur
    return prev[-1]


def canonicalize_class(text: str | None) -> str | None:
    """Use the owner's spelling when the words match. Otherwise keep the face text.

    Never return None because some other card already has this class.
    A one-letter miss of a single class word is repaired. Two classes at that
    distance, or a token that is already a class, are left as printed.
    """
    if not text or not str(text).strip():
        return None
    got = words(text)
    for canonical in CLASSES:
        if words(canonical) == got:
            return canonical
    if len(got) == 1:
        close = [c for c in CLASSES if " " not in c and _edits(got[0], c.lower()) == 1]
        if len(close) == 1:
            return close[0]
    return str(text).strip()


def class_types(line: str | None) -> list[str]:
    """Egg Critter is two types. Kaiju Hunter is one. Dino Tamer is not Dino."""
    raw = (line or "").strip().lower()
    if not raw:
        return []
    found: list[str] = []
    rest = raw
    for phrase in sorted(ATOMIC, key=len, reverse=True):
        if phrase in rest:
            found.append(phrase)
            rest = rest.replace(phrase, " ")
    for tok in rest.split():
        t = tok.strip(" ,/")
        if t and t not in found:
            found.append(t)
    return found


def split_flavor(lines: list[str]) -> tuple[list[str], list[str]]:
    """A quoted line is flavor. It is not a rule."""
    rules, flavor = [], []
    for line in lines:
        s = line.strip()
        if not s:
            continue
        if s.startswith(("\"", "“", "'")) or s.endswith(("\"", "”")):
            flavor.append(s)
        else:
            rules.append(s)
    return rules, flavor


def green_means_xp(n: int | None) -> dict | None:
    """Green circles are XP. They are not AP and they are not attack power."""
    if not n:
        return None
    return {"color": "green", "n": n, "means": "XP"}


def same_gene(a: str, b: str) -> bool:
    pair = tuple(sorted((a, b)))
    return pair not in NOT_THE_SAME and a == b
