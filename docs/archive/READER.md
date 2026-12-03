# Card reader

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

This is the read. A picture description is not.

```
python3 scripts/reader.py Ralph
python3 scripts/reader.py --prove
```

Order, every face:

1. Name.
2. Category icon. Not the class line.
3. Class line. Extra types live here. `Kaiju Hunter` is one type. `Fishdon Chef` is two.
4. Key, only if the key is printed in that line.
5. Deck limit.
6. Cost pips. Green is XP. Red is DP. Yellow is Pathfinder, and the text has to say so.
7. Hearts. The number in the heart under the art.
8. Header AP. The large blue pips on the top-right frame of the text box. None means no AP. Never 2 by default.
9. Genes. Icons under the helix, top to bottom, matched to the fourteen glyphs. A shape word is not a name. The matcher does not prove, so an unlocked gene stays ASK.
10. Move, attack power, utility or the prize. The vertical column on the right of the box. The sword is attack power, not AP.
11. Text. A black pip inside the box is a trigger. A blue pip inside the box is an activate cost. OCR that scrambles the order does not become rules text.

Owner beats a measurement. The measurement is still shown. If they differ, the field is a disagreement, not a silent overwrite. Ralph's plate is only Ralph's. A missing field stays ASK.

Header AP may fill from the pip count, because that count matched every locked plate. Hearts, stats, class, and sentences from OCR are shown under `measured` and do not fill a slot. The glyph matcher does not prove, so an unlocked gene stays ASK.

A two-word class can come back with the words reversed. On Mugi, "Hunter kaiju" is Kaiju Hunter, one type, not a new class.

`--prove` checks locks and the Ralph copy guard. It does not OCR. A named read measures that one face.
