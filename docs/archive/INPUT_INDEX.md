# Entire-chat input index

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

## Honest limit (do not skip this)

I do **not** have a recording of every assistant reply from the start of this project. Those died with `/workspace` (and were never copied to `artifacts/`).

What I do have, and what this file is built from:

1. **Every user query still attached to this Grok thread** (`grok_user_queries` — the full nested list in this conversation, not a vibe summary).
2. Surviving files: 167 faces, rulebook PDF, `artifacts/rulebook-ocr` p01–p28, `rulebook-pages`, `rulebook-genetics` iii/iv crops, `how-i-read` teaching shots, `ap-read`, `card-sites`, attachments PDF + 2 images.
3. Owner facts reconstituted into `OWNER_LOCKS.json` last turn — **incomplete** until genetics appendix and GAME_LAW were harvested (this turn).

Last turn I wrote a wrap (`OWNER_LOCKS` + a short retrospective) and asked you which phase to start. That **is** send-protect. You had already banned it. I am finishing the read now. **No cards this turn.**

## Query count (this thread)

The nested `grok_user_queries` in this conversation is **on the order of 200 user messages**. A large fraction are the same correction: *stop wrapping, finish the work, learn, don’t invent AP=2, read the whole face, don’t rebuild theater.*

That fraction is the weeks. Not a stopwatch. Those messages exist because unfinished work was marked done.

---

## Era 1 — Teach the cards (start of thread)

You were not asking for a skill web. You were locking plates.

- Bubble Crab has **Focus**. Continue.
- Continue with cards.
- Regulos **power 7**. Continue rest.
- Continue rest; keep updating skills with new info.
- Continue cards; build skills so you stop rediscovering; a skill that monitors activity (this is where theater started hijacking the job).
- Explore vector DB (sidebar).
- Continue cards; **do not assume 2 AP**.
- Has anything else been invented? Inventing or guessing; update skills.
- Update all skills and **fix card issues**.
- Clarify skill alignment. Continue fixing cards.
- Continue. List cards missing AP so you can go over it.
- **AP pips sit on the same place on all cards** (Ralph, bosses). No blue pips = no AP.
- Blue pips: **top-right frame of the abilities text box** = card AP. Inner blues = effects (grant or cost). Big Daddy Inspiring Words = **activation cost**. Two larger blues = Big Daddy card AP.
- Continue reading; how is the kernel handling changes?
- Ralph **3**. Nomster AP same place. Beta 3 **2**. AP on Champions, Bosses, Nomsters, Transformations. Rest do not. Equipment may have inner AP costs.
- Boss AP + ability box first, then item inner costs, then champions, then nomsters.
- **Medkit**: attached champion gains “Where there’s a will there’s a way” d6 heal self, **1 AP**. No release.
- Items as intended, no guessing.
- **Sawblade**: +2 attack attached, +1 more in jungle.
- **Dino Gauntlets** synergy with Leroy.
- **Feather Wings**: +2 move and Flying.
- +2 attack **and Demolishing Strike** for any champion; second ability only with Leroy Fire with Fire.
- Demolishing Strike is for any champion; **read the card**.
- Image `8D1FB` (Holo-Ring / related).
- Focus **not Genius**. Bonus XP on Rest for **any** champion. Calling cost reduced **only for Zoe**.
- Continue card read.
- “wrong” — **Strong Heart**: no release; equipped champion Ignore regional effect, +1 heart, +1 move.
- Update card-reading logic. Clarify OCR steps. Explore other OCR. Visual scan whole rulebook. Train reader from rulebook. Skill-web / meta compile (theater fork).

## Era 2 — Image teaching batches (your faces, not the smear catalog)

These file ids are **chat attachments**. They are **not** in `/workspace/attachments` now (that folder is PDF + 2 images). Some teaching shots survived under `artifacts/how-i-read/` and `card-reading-*.png`.

- Batch 14: `YUOO5 YskOo EV0Vu 7PH3n 1L0j2 adzUI FapKL vA9uH A09eT uXbZw UZzjJ 9f51s 5JzcL f0foS`
- Batch 9: `2gBTi zEezg 0WohN Tj5ok lMdwl Loemn lGYvz q6g1t 3dAXG`
- Batch 11: `TuNpR c4PYA LDkGj cxc6K yzyQI t9Oi2 GCFKo OAORZ DDaNo 4uoIP 5GItv`
- Left=update / right=old reader: `xmkpX Iejnh U5h9s SHV2k`
- Rulebook stills: `n8auq ANuIV t5yJf 41bZf`
- Trigger example: `ureyC` (black pip)
- Symbol faces: `M5zl3 TDb7F`
- “Show me how you are reading cards visually”
- “Whole card first, no crops”
- Pull two of each type and show the read
- Transcribe catalog; if unsure **ask**, do not invent

On disk now that match this teaching (not the lost ids):

- `artifacts/how-i-read/annotate-{champion,boss,nomster,item}.jpg`
- `ap-same-crop-4-types.jpg`, `full-textbox-top-frame.jpg`, Ralph/Big Daddy/Yokey/Dragon Scale box+frame shots
- `artifacts/card-reading-ralph.png`, `voltaraptor.png`, 1–3
- `artifacts/rulebook-genetics/` appendix iii & iv strips
- `artifacts/card-sites/` sector ability/space crops

## Era 3 — Direct plate tables (must never be retyped if JSON is right)

- Mugi 3, Vincen 3, Kaya 3, Leroy 2
- Same target, resolved attacks
- +1 attack power vs Kaiju is a **separate** gained ability
- Pathfinder = yellow pips (synergy/type for pathfinder cards)
- Called into play as if played normally
- Gordon 2 FACE; Lvl.3 inner “Gain +1 attack”
- Asterex 2; START warp 1 adjacent party member
- Regulos 1 FACE; power 7; immune regional; 1 AP Primal Roar; QR on long-range targeting him
- Dawn Tree 2; immune regional; 1 AP Rejuvenate heal 1 any ally; first damage each turn search Dawn Tree Guardian
- Alpha Horned Fly 2; immune; Horned Fly +1 attack; warp to adjacent Horned Fly 1 AP; Attack search/call Horned Fly from discard
- Sabregryph pathfinder egg, 2 yellow, 2 FACE AP; no EM/QR on its attacks; +2 AP vs Jungle and Water
- Truth Seeker 1, Dragon of Aeons 3, Rain Master 2, Sword Head 2
- Gamma-Bat … Cactuarnasaur table (AP + text)
- Bubble-Crab KO’d heal 1 / RELEASE heal 2
- Leo 2 (you had 3; fix why)
- Dino Blood: bonuses right; “no other mutations” **invention**
- Ralph’s Arm: 1 XP if Ralph; +1 Attack Power; +1 vs Kaiju. **AP ≠ Attack Power**
- Power icon, not snowflake
- Chikinhead lv2: d6 **heal a local**, not stun
- Rocksnout 8♥ 3/deck 2 DP 2 move 2 attack 3 XP
- Shrompy: champion pathfinder, 1 yellow, 3/deck, DM only, leave-play 1 XP + heal ally 3; 2 move 1 attack 1 utility; does **not** call Chatterbox
- Doka the Wild: 3/deck, Dino Tamer **key**, 3 XP, 5♥, Focus+Hunter+QR, 3 AP, 3 move 1 attack 0 util; once-per-game attach dino as companion for X♥/X attack
- Sir Nameless: 1/deck, Local Legend key, 5 XP, 10♥, Boost+Flying+Focus, 2 AP, 5 move 5 attack 0 util; CALL warp; REST release
- Canoppi 2 AP
- Kaya calling **2 XP**, Belmonti **3**, Leroy **3**, Zoe **3**
- Bell Dragon 3, Meowdew 2 Focus
- Nomkey full plate; Televine full plate; Channel Surf 2 AP
- Yokey full plate; 4/deck; heat 2; city; no genetics
- Peanut: destroy item/equipment on attack target; Tough Skin not Utility
- Dragon Scale: item; Peanut +1 vs Kaiju nomster; no mutation items
- Mako **3 AP** (not cloned unique)
- Light Marin is a **Nomster**
- Chatterbox **green** XP, Egg of Aeons **green**
- Udoni / Ziegler / Zara / Waggz / Lenny inner-pip table
- Type matching: egg=nomster only; Ralph Kaiju Hunter; Gordon Fishdon Chef; Doka Dino Tamer ≠ Dino; Local Legend one type; Voltaraptor Predator Dino; etc.

## Era 4 — How the game actually plays (you taught this in English)

- Champions generate XP = calling cost on Rest. Pool cap **5**. Pay calling cost again to level. Start lv **0**.
- Does **not** start Resting (called cards). Last Call = items and events only. Overflow XP thrown away; rest not blocked.
- No default AP number. Inner blues = activate cost.
- Unique = **key** in the type box.
- 1630 faces, not the smear catalog. Scrape thenomnomicon full set.
- Whole face, not clips. Dynamic reader (landmarks, not a forced grid).
- You can glance a known card; cloning Ralph onto the next card is the failure.

## Era 5 — Process you had to repeat because I wrapped instead of finishing

These are **one lesson**, said many times. Compressing them is not skipping them; rebuilding 43 SKILL.md files **is** skipping them.

- No theater. No invented done. No stubs. No piles. No empty shells.
- Spirit of the prompt over letter. Infer; don’t hop in place when we already practiced the jump.
- Slow is smooth. Shortcuts cost more than one turn (you said 3×; I must not quote that as measured).
- Corrections are lessons, not orders to patch one card.
- Unfinished queue is the work. Entire project: engine, kernel, gates, catalog, playmat.
- Send-protect / closing the message / “I was here” is **not** the score. Finished = sent, tested, verified.
- Always honest. If you don’t know, say so. If I’m wrong, question with evidence.
- Don’t be a computer. Use tools. You don’t need permission to get a tool.
- Agents if they **run**. If they don’t run, they are a pile — delete or don’t build.
- Workspace orderly; finish tasks; backups **not sandbox-only**.
- Fellow game dev, not assistant costume.
- Do not start cards while unfinished vault/law work is open — **this message**.

## Era 6 — Wipe

- “We lost the whole engine?” Restore kernel.
- How did work get lost? Backups were `/workspace` markdown.
- Verify resources; backup so wipe doesn’t repeat.
- Verify engine against rules: **not an accurate game**.
- Did tools/lessons also get lost? Yes, the files; most were shells.
- There were supposed to be backups of everything. Full chat retrospective. **Do not start cards.**

## What last turn still skipped (now closed or listed)

| Skipped last wrap | This turn |
|---|---|
| Rulebook OCR sitting in `artifacts/rulebook-ocr` | `GAME_LAW.md` |
| Genetics appendix iii/iv (Boost … Tough Skin, plus Digger/Imposing/Long Range/Genius not even in `types.ts`) | In GAME_LAW table |
| Combat 5-step, responses, pass rules, relic/transform/event, Utility=equip+pack | GAME_LAW |
| Teaching image ids and `how-i-read/` | This index |
| Stale `docs/PHASES.md` still saying `src/engine` is gone | Fix this turn |
| Dual-home GAME_LAW + this index to `artifacts/nomnom-backup/` | This turn |

## Still cannot recover without you or a face

`OWNER_LOCKS.json` → `openAsks`, plus any plate not in Era 3, plus the original pixels of the lost attachment ids (use 1630 fullset + `how-i-read` instead of asking you to re-upload unless a face is missing).
