# Face sheet notation (Phase F)

`docs/nomnom/faces.jsonl` holds one line per card: everything printed on its face, read from the image in `public/cards/`. This page says how each printed mark is written. `node scripts/faces-check.mjs` checks the sheet against these rules and against the legend (`graph/icons.json`, drawn in `graph/LEGEND.png`).

Rules for a read:

- Write what is printed, in the printed spelling, capitals and punctuation. Do not tidy it.
- A printed symbol is written as a token, never as a word. "+1 `{power}`" means the power symbol is printed; "+1 power" means the word is.
- A value printed as "X" is written `"X"`. A region the card type has but this face leaves empty is `null`.
- Anything hard to read goes in `unsure`, naming the field and what the doubt is. Never guess silently.

## Symbols inside text

| Token | Printed symbol | Legend id |
|---|---|---|
| `{hearts}` | red heart | `stat-hearts` |
| `{move}` | foot | `stat-move` |
| `{power}` | burst | `stat-power` |
| `{utility}` | backpack | `stat-utility` |
| `{xp}` | XP plate | `stat-xp` |
| `{ap}` | small blue pill | `ap-activate` |
| `{syn:tundra}` `{syn:water}` `{syn:desert}` `{syn:city}` `{syn:jungle}` `{syn:mountain}` | synergy icon | `syn-…` |
| `{gene:boost}` `{gene:defense-mechanism}` `{gene:digger}` `{gene:focus}` `{gene:flying}` `{gene:genius}` `{gene:hunter}` `{gene:imposing}` `{gene:long-range}` `{gene:nimble}` `{gene:quick-reflexes}` `{gene:reach}` `{gene:siphon}` `{gene:tough-skin}` | gene icon | `gene-…` |
| `{key}` | key | `mark-key` |

A symbol that is not in the legend is added to the legend first, with its crop, and then gets a token.

## Fields

| Field | Printed region | Written as |
|---|---|---|
| `n`, `file` | — | card number and image file name |
| `type` | circle at top left (a Sector has none) | `champion`, `nomster`, `boss`, `item`, `event`, `relic`, `transformation`, `sector` |
| `name` | name plate | as printed |
| `perDeck` | line under the name | as printed, e.g. `"3 per deck"`; `null` if none |
| `class` | class plate | as printed, without the key |
| `key` | key on the class plate | `true` / `false` |
| `classMark` | type symbol printed after the class words (a Boss prints the Boss symbol there: owner ruling 2026-12-01) | `"boss"`; `null` if none |
| `cost` | pills under the type circle | `{ "pills": 2, "colour": "green" }`; `null` if none |
| `synergy` | circle under the cost; on a Sector, beside the name | synergy name; `null` if none |
| `genes` | strip at top right, top to bottom, without the helix cap | list of gene names; `null` if the face has no strip |
| `hearts` | big heart | string, e.g. `"8"` or `"X"`; `null` if none |
| `ap` | large blue pills on the text-box frame | count; `null` if none |
| `move`, `power`, `utility`, `xp` | stacked numbers at the right of the text box | strings; `null` if not printed |
| `text` | rules text, one entry per printed ability | see below |
| `badges` | round badges beside the art, top to bottom | `[{ "value": "+2", "symbol": "power" }]`; a badge that prints a bare "+" beside a gene icon is `{ "value": "+", "symbol": "gene:flying" }`; `[]` when the face has none |
| `flavor` | italic line | as printed, with its quote marks; `null` if none |
| `footer` | bottom strip | `{ "credit", "set", "number", "edition" }`; `edition` is `true` when the green K is printed |
| `rarity`, `gem` | rarity code in the footer; gem colour at bottom right | e.g. `"SDR"`, `"orange"` |
| `region`, `spaces`, `pin` | Sector only: region plate; space pins counted on one side; pin colour | e.g. `"Sunken Harbor"`, `1`, `"blue"` |
| `unsure` | — | list of doubts; empty when there are none |

## A line of text

```json
{ "label": "Lvl.3:", "kind": "level", "ap": 1, "name": "If There's a Will!", "text": "Roll d6 heal on self." }
```

- `label` and `kind`: the green level label (`"level"`), the black trigger label (`"trigger"`, e.g. `"ATTACK:"`), a synergy symbol used as a label on a Sector (`"synergy"`, label written as its token), or `null` and `"plain"`.
- `ap`: the number of small blue pills printed before the ability; left out when there are none.
- `name`: the ability's printed name before its colon; left out when there is none.
- `text`: the rest, with symbol tokens.

## Where each region sits

`docs/nomnom/face-map.json` holds, for each of the eight card types, the regions read on a face in reading order: a box for each (`x`, `y`, `w`, `h` as fractions of the image; a Sector is measured with the card turned upright), what is read there, how it is written, and any note from the owner. The owner edits it in the Card Reading Map artifact; the copy here is the map as read back on the date of its last commit. The owner's boxes and notes outrank the first draft.

## Conventions settled by the first double read (2026-12-01)

- **Print style decides the kind of a line.** A trigger word printed as plain text inside quotes or brackets ("REST:" on Snake Skin, "DEFENSE:" on Vox) is plain text, not a trigger label.
- **An ability quoted inside a sentence stays inside it**, with its blue pill as `{ap}` (Med-kit).
- **One ability printed over several lines is one entry**, its lines joined with single spaces.
- **Spacing:** runs of spaces are one space; no space is written between a number and its symbol, around the "/" in a run of stats, or between a symbol and the punctuation after it. The comparison ignores these.
- **Quote marks and apostrophes** are written curly; the comparison ignores the style.
- **Brackets as printed:** `<vs>` in pointed brackets where the face prints them.
- **A Sector's credit** joins the copyright line and the artist name with one space.
- **Missing marks stay missing:** a flavor line with no closing quote, or an ability with no full stop, is written that way.
- **Letters stay letters:** "AP" or "XP" printed in the text font (as in "+1AP", "1XP", "0AP") is written as letters; only the blue pill or the XP plate is a token.
- **A bare "+" badge** beside a synergy icon is written like the gene badge: `{ "value": "+", "symbol": "syn:water" }`.
- **A Transformation of a Nomster** prints an XP plate as its third stat (Alpha Bugadon, Nomkey Lord): it is `xp`, and `utility` is `null`.
- **A word on a faint label patch** with no colon (Glaring Obelisk's "Disable") is plain text.
- **A hyphen ending a printed line** is kept, and the line break becomes one space ("card- Search").
- **A synergy label followed by a trigger label** (a Sector's `{syn:tundra}:` then a black `ENTER:`) is one entry of kind `"synergy"`, with the trigger label kept in the field `trigger` (`"ENTER:"`) and left out of `text`.
