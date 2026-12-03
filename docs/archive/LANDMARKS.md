# How to read a whole face

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

Noah’s labeled plates (`artifacts/visual-train/labeled/`): Big Daddy, Dragon Scale, Ralph, Yokey.

Numbers are **slots**, not a crop grid. Walk the **whole** 1630. Art is not stats.

| # | Slot | Where | What |
|---|---|---|---|
| **1** | Card type (category) | Top-left **icon** | Boss / Champion / Nomster / Item / Event / Relic / … This is the seat. Egg icon = Nomster. Champion figure = Champion. Item cube = Item. Crown/eye = Boss. |
| **2** | Calling cost | Under type 1, pips | Green = XP, red = DP, yellow = Pathfinder. Count pips. No pips = no cost (some bosses). Never default 2. |
| **3** | Card AP | **Top-right of the ability parchment frame** | Large blue pips. Not inner blues in the paragraph. Items/events/relics/sectors: **no** header AP. |
| **4** | Genes | Top-right vertical strip, **helix first** | Icons **under** the helix. Helix alone = no extra genes (Yokey). Do not clone Ralph’s genes. |
| **5** | Stats | Vertical column, bottom-right, along the parchment | Move (boot), Attack Power (flame glyph — **not** AP), Utility **or** XP-when-KO. Bosses may only print Attack Power. |
| **6** | Ability text | Parchment | Black pip = trigger. Small blue in the paragraph = **activate cost**. Effect text. |
| **7** | Flavor | Quotes / italic at the bottom of the parchment | Not rules. |
| **8** | Hearts | Bottom-left of the **art**, above the parchment | The number **in** the heart. |
| **9** | Synergy type | Icon under type 1 | Separate from class types. Folder/L glyph. |
| **10** | Name | Name plate | |
| **11** | Additional types | Class line under the name | One or more types. **Kaiju Hunter** is one type. **Egg Critter** is Egg **and** Critter. **Boss Kaiju Hunter** is Boss **and** Kaiju Hunter. **Mutation** is a type on Dragon Scale. Not the same as slot 1. |
| **12** | Deck limit | “N per deck” on the name plate | Printed count. Key can still exist. |
| **13** | Key | Key icon on the class plate | Unique-in-play. |

## Type 1 vs type 11 (owner, these plates)

| Card | 1 Category | 11 Additional types |
|---|---|---|
| Big Daddy Battleship | Boss | Boss **and** Kaiju Hunter |
| Dragon Scale | Item | Mutation |
| Ralph Branch | Champion | Kaiju Hunter (one type, not Kaiju) |
| Yokey | Nomster | Egg **and** Critter |

## These four plates (from the labeled faces, not captioner)

| | Ralph | Big Daddy | Dragon Scale | Yokey |
|---|---|---|---|---|
| 8 Hearts | **8** | **16** | — | **2** |
| 3 AP | 3 | 2 | none | 1 |
| 2 Cost | 3 XP | — | 3 XP | 1 DP |
| 5 Stats | 3 / 2 / 2 | Attack **5** | +2♥ and Tough Skin while equipped | 0 / 1 / 1 XP |
| 4 Genes | Hunter, QR, Reach | Boost, Reach | — | helix only |
| 12 Deck | 3 per deck | — | 3 per deck | 4 per deck |
| 13 Key | yes | (boss unique) | no | no |

Ralph **6♥** in old locks was a smear. The labeled heart is **8**. “3 per deck” on Ralph is printed (slot 12), not a rulebook diagram caption.

Dragon Scale printed text is **Gain Tough Skin and +2 hearts while equipped** — not the old Peanut-vs-Kaiju line.

Helix strip reads **top-down**. `python3 scripts/ap_pips.py` is slot **3** only.
