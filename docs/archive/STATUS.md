# Status

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](nomnom/ROADMAP.md), [ENGINE_BLUEPRINT](nomnom/ENGINE_BLUEPRINT.md), [FACE_READS](nomnom/FACE_READS.md), and `node scripts/kg.mjs`.

Not an accurate game. Kernel tests prove the **shell**, plus two honesty gates (no cloned AP=2, no invented hearts=1).

**This pass (mistakes, not cards):**
- `hearts ?? 1` removed. Unread bodies do not spawn. Lily/BDB not spawned until hearts+AP exist.
- Unread nomsters are not callable.
- Relics are not auto-unique. `perDeck` not invented as 3.
- Hunters/Hunger lists flagged `DECKS_VERIFIED = false`.
- `chat_log.py sync` no longer dies on a stale PDF handle.

**Still blown off (queue — cards wait):**
1. ~~START skipped~~ done.
2. ~~Instant combat~~ **machine exists** (declare → response → defense → resolve → ATTACK window). Response cards still none. Porpoise power ASK so piercing math not proven.
3. ~~No occupancy / pass / entrance-must-move~~ **done this pass** (nomsters no-stack; cactus never passed; called champ must leave Entrance). Party/nomster lanes still one index, not left/right of a sector.
4. ~~`ops: []`~~ **runner exists.** Peanut destroy-attach, Gamma Bat stun, Medkit heal-d6, Wings/Arm/Strong Heart mods. Other locked texts still `[]`. Televine Channel Surf effect still ASK.
5. Dynamic whole-face reader (grid is not it).
   AP pip **row** is in (`ap_pips.py` 55/56 owner; Meowdew miss; owner wins). Genes/hearts/text still not dynamic.
6. NomNomicon ZIP / old assistant replies never on disk.

**Do not:** skill web, invent AP, wrap as done, jump to Agobo to feel productive.
