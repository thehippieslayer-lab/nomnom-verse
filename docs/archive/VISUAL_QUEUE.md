# Visual training queue — hypothesized zones + what is already written

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

Boxes on the exemplar JPGs are **guesses for you to correct**. They are not a new reader.

## Queue

| Seat | IDs |
|---|---|
| Champions (5) | Ralph 1, Leroy 5, Gordon 10, Udoni 11, Doka 149 |
| Nomsters (10) | Nomkey 45, Televine 46, Peanut 23, Cactuarnasaur 42, Yokey 70, Sabregryph 24, Voltaraptor 37, Bugadon 40, Bubble-Crab 47, Meowdew 44 |
| Events (all 4) | 104 Adrenaline Rush, 105 Rampant Research, 106 Cosmic Banishment, 107 Tag Team |
| Relics (5) | 71 Golden Fish, 72 Golden Eagle, 76 Swordhead Arena, 77 Egg of Aeons, 78 Glaring Obelisk |
| Items (all 24) | 80–103 |

Big Red 79 is a **transformation**, not queued as a relic.

## Where facts live (owner-corrected 2026-09-18)

| Fact | Place |
|---|---|
| Calling cost | Very top gem row: green XP / red DP / yellow PF. NOT text-box blues. |
| Hearts | **Bottom-left of the art, above the parchment.** |
| Genes | **Top-right vertical strip.** Helix, then icons under it. |
| Header AP | Large blues on the **top-right FRAME of the parchment**. |
| Activate / trigger | Smaller blue / black **in the paragraph**. |
| Move / Attack / Utility or XP prize | **Vertical, bottom-right, along the text box.** |
| Name / class / key | Nameplate, then class line. |

Old map (hearts upper-left, genes left of art, stats as a bottom bar) is **wrong**. Do not use it.

Full symbol list: `docs/nomnom/SYMBOLS.md`.


## What I have already written (OWNER_LOCKS) — not a new look

| ID | Name | Written | Missing |
|---|---|---|---|
| 1 | Ralph Branch | type=champion; classLine=Kaiju Hunter; unique=True; callingCost=3; callingColor=green; hearts=6; baseAP=3; move=3; power=2; genetics=['hunter']; text=(text) | — |
| 5 | Leroy | type=champion; callingCost=3; callingColor=green; baseAP=2 | hearts |
| 10 | Gordon Bleu | type=champion; classLine=Fishdon Chef; baseAP=2; text=(text) | hearts, cost |
| 11 | Udoni | type=champion; baseAP=3; utility=3; text=(text) | hearts, cost |
| 149 | Doka the Wild | type=champion; classLine=Dino Tamer; unique=True; callingCost=3; callingColor=green; hearts=5; baseAP=3; move=3; power=1; utility=0; genetics=['focus', 'hunter', 'quick-reflexes']; text=(text) | — |
| 45 | Nomkey | type=nomster; dp=1; hearts=4; baseAP=3; move=4; power=1; xpWhenKilled=1; genetics=['nimble', 'reach'] | — |
| 46 | Televine | type=nomster; classLine=Plant Critter; dp=3; hearts=7; baseAP=3; move=2; power=2; xpWhenKilled=3; genetics=['nimble', 'siphon', 'defense-mechanism']; text=(text) | — |
| 23 | Peanut the Runt | type=nomster; baseAP=1; genetics=['tough-skin']; text=(text) | hearts, DP |
| 42 | Cactuarnasaur | type=nomster; baseAP=2; text=(text) | hearts, DP |
| 70 | Yokey | type=nomster; classLine=Egg Critter; baseAP=1; move=0; power=1; xpWhenKilled=1; text=(text) | hearts, DP |
| 24 | Sabregryph | type=nomster; pathfinder=True; callingCost=2; callingColor=yellow; baseAP=2; text=(text) | hearts |
| 37 | Voltaraptor | type=nomster; classLine=Predator Dino; baseAP=2; genetics=['hunter', 'quick-reflexes']; text=(text) | hearts, DP |
| 40 | Bugadon | type=nomster; classLine=Bug Dino; baseAP=2; text=(text) | hearts, DP |
| 47 | Bubble Crab | type=nomster; genetics=['focus']; text=(text) | AP, hearts, DP |
| 44 | Meowdew | type=nomster; baseAP=2; genetics=['focus'] | hearts, DP |
| 104 | KS-BS-104-Adrenaline-Rush.png | **nothing written** | entire plate ASK |
| 105 | KS-BS-105-Rampant-Research.png | **nothing written** | entire plate ASK |
| 106 | KS-BS-106-Cosmic-Banishment.png | **nothing written** | entire plate ASK |
| 107 | KS-BS-107-Tag-Team.png | **nothing written** | entire plate ASK |
| 71 | KS-BS-71-Golden-Fish.png | **nothing written** | entire plate ASK |
| 72 | KS-BS-72-Golden-Eagle.png | **nothing written** | entire plate ASK |
| 76 | KS-BS-76-Swordhead_s-Arena.png | **nothing written** | entire plate ASK |
| 77 | KS-BS-77-Egg-of-Aeons.png | **nothing written** | entire plate ASK |
| 78 | KS-BS-78-Glaring-Obelisk.png | **nothing written** | entire plate ASK |
| 80 | KS-BS-80-Kaiju-Cookies.png | **nothing written** | entire plate ASK |
| 81 | KS-BS-81-Bubble-Crab-Chips.png | **nothing written** | entire plate ASK |
| 82 | KS-BS-82-Howler-Bar.png | **nothing written** | entire plate ASK |
| 83 | KS-BS-83-Spicy-Swoodlez.png | **nothing written** | entire plate ASK |
| 84 | KS-BS-84-Shroom-Burger.png | **nothing written** | entire plate ASK |
| 85 | KS-BS-85-Clown-Shark-Taiyaki.png | **nothing written** | entire plate ASK |
| 86 | KS-BS-86-Fried-Bubble-Crab.png | **nothing written** | entire plate ASK |
| 87 | Ralph's Arm | type=item; text=(text) | cost |
| 88 | Medkit | type=item; text=(text) | cost |
| 89 | KS-BS-89-Megaphone.png | **nothing written** | entire plate ASK |
| 90 | Dino Blood | type=item | cost |
| 91 | Dragon Scale | type=item; text=(text) | cost |
| 92 | KS-BS-92-Snake-Skin.png | **nothing written** | entire plate ASK |
| 93 | Strong Heart | type=item; text=(text) | cost |
| 94 | Feather Wings | type=item; text=(text) | cost |
| 95 | KS-BS-95-Grandpa-Acorn.png | **nothing written** | entire plate ASK |
| 96 | KS-BS-96-Rocket-Pack.png | **nothing written** | entire plate ASK |
| 97 | Zoe's Holo-Ring | type=item; text=(text) | cost |
| 98 | Dino Gauntlets | type=item; text=(text) | cost |
| 99 | KS-BS-99-Chef_s-Knife.png | **nothing written** | entire plate ASK |
| 100 | Saw Blade | type=item; text=(text) | cost |
| 101 | KS-BS-101-Belmonti_s-Scepter.png | **nothing written** | entire plate ASK |
| 102 | Chatterbox | type=item; callingColor=green | cost |
| 103 | KS-BS-103-Smoke-Shell.png | **nothing written** | entire plate ASK |
