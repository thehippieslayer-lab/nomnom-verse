# NomNom agent memory (query this, do not rediscover)

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

There is no separate daemon that “knows NomNom.” This file + the paths below **are** that agent. The home overseer only **copies** these files into the KB when they change.

## Query

```
python3 scripts/remember.py Ralph
python3 scripts/kb.py q 'party rest XP cap'
python3 scripts/catalog.py          # rebuild 167-row index
```

| File | What |
|---|---|
| [GAME_LAW.md](GAME_LAW.md) | 6 phases, resources, combat, genes, win, board |
| [SYMBOLS.md](SYMBOLS.md) | Pips, landmarks, 14 genes + atlas crops |
| [PLAY.md](PLAY.md) | How **locked** cards interact with the mat |
| [OWNER_LOCKS.json](OWNER_LOCKS.json) | Noah’s plates — truth |
| [CATALOG.json](CATALOG.json) | All 167 faces: type, hasHeaderAP, owner or ASK |
| [PICTURES.md](PICTURES.md) | Every rulebook/gene/landmark image already on disk |
| `artifacts/nomnomicon-fullset/` | 1630×2220 art — look here, never invent |
| [rulebook.pdf](rulebook.pdf) + `artifacts/rulebook-pages/p01–p28.png` | Printed book |

## Law that fills cards without a look

- Header AP only on champion / boss / nomster / transformation.
- Items, events, relics, sectors: **no** header AP. Inner blue may still be an activate cost.
- Never default unread AP to 2.
- Egg of Aeons / Chatterbox calling pips are **green XP**, not yellow.

## Not filled (honest)

Unread printed stats stay ASK. Catalog `counts.unread` is the hole. Open asks in OWNER_LOCKS. Kernel is still a shell — law is not encoded play.

Walk a face: [LANDMARKS.md](LANDMARKS.md) (p04–p05 order). Do not recaption over owner.
