# Card landmarks + symbols (from the printed book)

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

Looked at p04–p05 (anatomy), p18–p19 (XP/DP/AP/Pathfinder), p23–p24 (genetics), p25–p26 (keywords). Crops live in `artifacts/visual-train/book-icons/`. Atlas: `gene-atlas.jpg`.

## Pips (p18–p19)

- **Green** = XP. Pool max 5. Rest on a party card generates XP = its calling cost. Overflow thrown away.
- **Red** = DP. Nomster holds its DP in play. Bank max 5 in play. Recovered when it leaves.
- **Yellow** = Pathfinder. Call into **either** lane, paid the normal way for that lane.
- **Blue large, parchment frame TR** = header AP. Refills on **your** Waking. 0 AP → must Rest. Move/Attack/Swap cost 1 even if cancelled.
- **Blue small, in the paragraph** = Activate cost.
- **Black in the paragraph** = trigger.

## Anatomy (p04–p05 + owner)

Hearts = bottom-left of art, above parchment.  
Genes = top-right helix strip, icons under the helix.  
Stats (move / attack power / utility, or nomster XP prize) = **vertical**, bottom-right, along the text box.  
Attack Power glyph is in that column. It is **not** AP.

## Genetics (p23 then p24, printed A–Z)

Compare helix icons to `artifacts/visual-train/gene-templates/`. Do **not** name a gene by a shape word (“claw”).

Locked example plates (top-down under helix):

| Glyph | Name | Where |
|---|---|---|
| Beast head in a circle | **Hunter** | Ralph 1st |
| Lightning bolt | **Quick Reflexes** | Ralph 2nd |
| Kicking figure | **Reach** | Ralph 3rd, Big Daddy 2nd |
| Explosion | **Boost** | Big Daddy 1st |
| Leafy burst | **Nimble** | Nomkey 1st |
| Helix only | none | Yokey |

`python3 scripts/genes.py Ralph` matches those by template (NCC). It does **not** yet read Focus / Siphon / DM / Flying / Tough Skin on unread cards — those stay ASK. Never stamp Hunter because a blob is round.

| # | Gene | Book crop | Effect |
|---|---|---|---|
| 1 | Boost | g23-r0 | KO → recover 1 AP |
| 2 | Defense Mechanism | g23-r1 | Attacked → 1 to attacker |
| 3 | Digger | g23-r2 | Dig before actions; digging: untargetable, no Attack, may Pass/be Passed, ignore regional |
| 4 | Focus | g23-r3 | Resolved Attack → d6; 6 = that Attack ×2 |
| 5 | Flying | g23-r4 | Only Flying / Reach / Long Range may Attack this |
| 6 | Genius | g23-r5 | Items Called targeting this cost 1 XP less |
| 7 | Hunter | g23-r6 | KO → +1 XP |
| 8 | Imposing | g24-r0 | Resolves an Action → 1 AOE other Locals |
| 9 | Long Range | g24-r1 | May Attack adjacent **in its lane** |
| 10 | Nimble | g24-r2 | +2 Move in Jungle, City, Mountain |
| 11 | Quick Reflex | g24-r3 | Attack declared on this → d6 even: deal power **before**; odd: **after** if able |
| 12 | Reach | g24-r4 | May Attack Flying |
| 13 | Siphon | g24-r5 | This deals damage → heal 1 |
| 14 | Tough Skin | g24-r6 | Each damage instance −1. Piercing ignores |

Not genes: Evasive Maneuvers, Piercing, Stun.

## Keywords (p25–p26)

**Local** = same sector.  
Long Range = adjacent in **your lane**, not the opposite lane.  
Pass: nomsters block unless Attacked this combat or out of range. Cactuarnasaur: never Passed.

## Still ASK by sight on a **card** (tiny helix vs appendix)

Matching a 20px card icon to these 14 without the book crop is how Hunter got stamped on Nomkey. Next gene lock: open the atlas crop, then the card strip, then say the name — or ASK.
