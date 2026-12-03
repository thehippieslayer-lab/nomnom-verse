# Full-chat retrospective: what was lost, what we still have

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

Last turn’s short wrap was **not** a full read. The full index is `INPUT_INDEX.md`. Printed rules harvested from surviving OCR are `GAME_LAW.md`. Genetics appendix was sitting in `artifacts/rulebook-ocr/p23–p24` and `rulebook-genetics/` the whole time.


## Why the backups you asked for did not save us

You said, many times: write it to disk for any chat; don’t keep it only in live memory; workspace manager; artifacts.

What actually happened:

1. **The “durable” copies were more markdown in `/workspace`.** Recreate wipes `/workspace` to a blank App Builder template. Git was never initialized until this session. `artifacts/` was mentioned and then not used as the home for locks/kernel/lessons.
2. **A lot of what was “backed up” was empty shells.** 43 skills, agents, scoreboard, KB dumps, UNFINISHED pass files. You caught that they did not fire. A wipe of theater is not a wipe of the game — except it ate **time** and it ate the few real files sitting next to the theater.
3. **Your screenshots lived in chat attachments.** Those rotate. This sandbox `attachments/` now has **two images + the rulebook PDF**. Batches of 14+9+11+4+4+2 faces/rule pages are not in `attachments/`. Some crops survived in `artifacts/` (ap-read, how-i-read, rulebook-pages, card-reading-*.png).
4. **The smear catalog was treated as a database.** That was the longest real loss: invented AP=2, cloned Ralph, cloned Unique, wrong genes. You spent the majority of this project **undoing** that, not encoding NomNom.

Honest split of the chat:

| Kind of turn | What it produced | Still usable? |
|---|---|---|
| Owner plate/text/AP/gene corrections | The only unique data | Partially reconstituted in `OWNER_LOCKS.json` this turn |
| Rulebook / playmat / AP-vs-power / pip law | How to read and play | In `OWNER_LOCKS.json` → `law` + kernel comments |
| “Build a skill/agent/web/KB” | Files that did not run | **Do not rebuild** |
| Kernel/table restore after wipe | Playable shell | On disk + `artifacts/nomnom-backup/` |
| FACE OCR / crops / Imagine layers | Unreliable; some PNGs left | Faces themselves (167 PNG) survived in artifacts |

## What survived the wipe (do not re-scrape)

| Asset | Where |
|---|---|
| 167 hi-res faces | `artifacts/nomnomicon-fullset/` and `public/cards/` |
| Rulebook PDF | `docs/nomnom/rulebook.pdf` = attachments PDF |
| Rulebook page raster/txt | `artifacts/rulebook-pages/` (99 files) |
| AP/header crops, how-I-read shots | `artifacts/ap-read/`, `how-i-read/`, `card-reading-*.png` |
| Kernel + table | `src/engine`, `src/components/game` |
| Src + faces tarballs | `artifacts/nomnom-backup/` |

## What did not survive (and should not be rebuilt as files)

Skill web, NomNom agent, learning agent, workspace-manager agent, lookup.py/KB, scoreboard, facts.json as a pile, RapidOCR reader scripts, lesson dumps, WRAP protocol theater, 333 old catalog tests.

Those were not a second copy of NomNom. They were a second copy of **process talk**.

## Noah’s input that was in danger of dying with chat memory

Reconstructed into [`OWNER_LOCKS.json`](OWNER_LOCKS.json) this turn (do not retype unless a lock is wrong):

- Pip law, Pathfinder, type matching, unique key, XP rest/cap, Last Call, Attack Power ≠ AP, Piercing vs Tough Skin
- Header AP for: Ralph 3, Mugi 3, Vincen 3, Kaya 3, Leroy 2, Leo 2, Mako 3, Chikinhead 3, Gordon 2, Udoni 3, Ziegler 3, Zara 2, Waggz 2, Lenny 2, Canoppi 2, plus the nomster/boss table you locked (Regulos 1 / power 7, Big Daddy 2, Asterex 2, Dawn Tree 2, Alpha Horned Fly 2, Sabregryph 2, Bell 3, Truth Seeker 1, Aeons 3, Rain Master 2, Sword Head 2, Beta 3 2, Molediga 2, Gamma-Bat 2, … Tankylosaurus 1, Nomkey 3, Televine 3, Yokey 1, Peanut 1)
- Full plates: Nomkey, Televine, Yokey, Rocksnout (no AP), Shrompy (no AP), Doka, Sir Nameless
- Item text: Medkit, Saw Blade, Dino Gauntlets, Feather Wings, Strong Heart, Dragon Scale, Ralph’s Arm, Zoe’s Holo-Ring
- Inner/trigger text: bosses, Gamma-Bat through Cactuarnasaur, Bubble-Crab KO/RELEASE, Peanut destroy-item, Chikinhead lv2 heal, Gordon lv3, Udoni/Zara/Waggz/Lenny
- Chatterbox + Egg of Aeons = **green** XP pips
- Light Marin = nomster
- Dinos are nomster types; class-line matching rules

**Still ASK (you never closed, or the number never landed):** listed in `OWNER_LOCKS.json` → `openAsks`.

**Smears that were in the restored `generate-cards.py` and are corrected in the JSON:** Saw Blade carrying Demolishing Strike; Peanut carrying Dragon Scale’s Kaiju bonus; Doka `perDeck` 1 vs your 3.

## Scale of the hole

- Unique owner card records recovered: **59 ids** in the JSON.
- Cards in the set: **167**.
- Catalog still `source: ask` after this file: the rest of the set (sectors, most items/events/relics, most nomsters after ~48).
- Engine vs rules: see `docs/ENGINE_AUDIT.md`. The shell is not the game. That gap is **not** a wipe problem; it was never built.

The expensive loss is not “we have to write 43 skills again.” It is: **plates you already typed were not in a file that `artifacts/` kept**, so FACE work will re-touch cards you already paid for unless we treat `OWNER_LOCKS.json` as law.
