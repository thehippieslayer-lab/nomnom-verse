# NomNom pictures on disk (do not rediscover)

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

These were already here. Gene matcher used messy row-names instead of this index.

| Where | What | Count |
|---|---|---|
| `artifacts/nomnomicon-fullset/` | Canonical **1630×2220** faces | 167 |
| `public/cards/` | Same faces for the client | 167 |
| `artifacts/rulebook-pages/p01–p28.png` | Full rulebook pages | 28 |
| `docs/nomnom/rulebook.pdf` + `attachments/Rulebook_KS_BASE_SET_FINAL_1.pdf` | Printed book | 2 |
| `artifacts/rulebook-hires/` | p16–19, p23–24 300/400dpi + anatomy rechecks | 50 |
| `artifacts/rulebook-hires/entries/` | **Named gene rows** (iii-boost … iv-tough-skin) | 15 |
| `artifacts/rulebook-hires/strips/` | p23/p24 vertical strips | 22 |
| `artifacts/rulebook-genetics/` | Appendix iii/iv columns, e0–e6 per page, strips | 40 |
| `artifacts/rulebook-crops/` | Older book crops | 37 |
| `artifacts/visual-train/labeled/` | Noah labeled: Ralph, Big Daddy, Dragon Scale, Yokey | 4 |
| `artifacts/visual-train/book-icons/` | g23-r0…g24-r6 + p18/p19 pips | 20 |
| `artifacts/visual-train/gene-templates/` | Matcher chips (card-* are the ones that work) | 28 |
| `attachments/` | BOSS/RALPH/YOKEY/DRAGON_SCALE + book PDF + extra stills | 7 |

## Gene appendix (p23 = iii, p24 = iv)

`rulebook-genetics/iii-e0…e6` = Boost, Defense Mechanism, Digger, Focus, Flying, Genius, Hunter.  
`iv-e0…e6` = Imposing, Long Range, Nimble, Quick Reflexes, Reach, Siphon, Tough Skin.

Named copies: `rulebook-hires/entries/iii-boost.png` … `iv-tough-skin.png`.

Left ~400px of those e-files is often the **title word**, not the circular glyph. Card helix chips are the working templates.

## Landmark plates

`labeled/RALPH.jpg` `BOSS.jpg` `DRAGON_SCALE.jpg` `YOKEY.jpg` + `LANDMARKS.md` slots 1–13.  
Anatomy also: `rulebook-pages/p04.png` `p05.png`, `rulebook-hires/recheck-p4*.png`.

## Nomkey

Owner lock: **Nimble, Reach**. Jungle synergy — Nimble is +2 move in Jungle/City/Mountain, so it applies on its own sector type. Reach attacks Flying. Matcher still does **not** beat this lock (vision has stamped hunter). Do not overwrite.
