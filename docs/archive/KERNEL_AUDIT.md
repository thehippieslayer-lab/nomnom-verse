# Kernel audit

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

B1 of [KERNEL_BLUEPRINT.md](KERNEL_BLUEPRINT.md). Read against `src/engine/engine.ts`, `src/engine/kernel.test.ts`, and `src/data/cards.ts` on 2026-11-03.

Status means:

| Word | Meaning |
|---|---|
| tested | A test calls the rule and passes. |
| partial | Some of the rule is in a function. No test calls it, or the function stops halfway. |
| wrong | The function contradicts the law. |
| absent | No function. |

The kernel reads `src/data/cards.ts`. It does not read `nomnom.db`. A lock that is only in the database is invisible to play.

## Data the kernel cannot see

| Lock | Where it is | What `cards.ts` has |
|---|---|---|
| Alpha Horned Fly hearts 10 | `OWNER_LOCKS.json`, `nomnom.db` | `hearts` unset, `ask` includes hearts. A boss with no hearts is not spawned. |
| Prowlumbra hearts 6 | `OWNER_LOCKS.json`, `nomnom.db` | `hearts` unset, `baseAP` unset, empty genes, empty text. |

No other slice should treat those two as encoded.

## Match flow

| Rule | Code | Test | Blocked by |
|---|---|---|---|
| Two explorers, 40+ deck, 5 sectors, 1 boss not in the deck | `createGame`, `makePlayer` | none | Deck size is whatever the setup array is. Not checked. |
| Shuffle deck. Opponent may cut. Shuffle sectors separately | `shuffle` on the deck only | "setup to reveal is deterministic" | Sectors are copied in the order given. No cut. |
| Roll, winner chooses 1st or 2nd | `roll_order`, `choose_first` | "create → legal roll → replay hashes" | — |
| Draw 8 in turn order | `choose_first` draws both players at once | "setup to reveal is deterministic" | Not turn order. Partial. |
| Mulligan: reshuffle, draw 8, bottom 1 per mulligan this game | `run` case `mulligan` | none | — |
| Keep: champion or pathfinder into party slot 1, already resting, not a paid call, no entrance walk | `choose_starter` | none for "already resting, starts on a space" | Hearts must be set or `canStart` is false. |
| Reveal sectors and both bosses, then START | `ack_reveal` sets phase `start` | "reveal enters START, not Waking" | Reveal does not run sector text. |
| Win: KO the enemy boss, or KO the whole enemy party | `checkWin`, `ko` | none | Boss with unset hearts never spawns, so boss-KO cannot happen for those plates. |
| Party may share a space. Nomsters may not | `nomsterOn`, `pathBlocked` | "two nomsters cannot share a space" | Party sharing has no test. |
| Five sectors. Party uses the left of a sector, nomsters the right | spaces `0–4` and `5–9` only | none | No left/right side of a sector. One number per space. |
| Called champion enters at Entrance and must move in that turn. Cannot move back | `call` sets space `-1`; `entranceStuck` | "called champion must leave Entrance; cannot rest there" | — |
| Starter does not use Entrance | `choose_starter` places the starter on space 0 or 9 | none | — |
| Boss sits at the end of the lane and can be attacked | `spawn` puts bosses on space `-2` and `10` | none | Those spaces are outside `0–9`. `targets` only hits the same space or reach ±1, so a boss is usually not a legal target. Wrong. |
| Nomsters hold their DP, max 5 in play. DP returns when they leave | `dpFree` on call and on `ko` | none | Release does not exist, so a released nomster does not return DP. |
| XP pool max 5, does not reset at end of turn. Overflow is thrown away. A full pool does not block Rest | `rest` uses `Math.min(MAX_XP, …)` | "XP pool never exceeds 5" does not call Rest. It caps a number in the test itself. | Rest XP is untested. |
| Header AP refills on your Waking, not when you Rest | `wake` refills only if AP is already 0. `rest` sets AP back to `baseAP` immediately | none | Rest refilling AP is wrong. Waking then does nothing. |
| First turn of the game: no draw | `firstTurnDrawSkip` | none | — |
| Six phases: START, Waking, Party, Nomster, Last Call, End | `advance` | "reveal enters START, not Waking" | START and End are a pass. No start triggers. No end triggers. |
| Party phase: no nomster actions. Nomster phase: no party actions | `turnActions` builds allies from one lane | none | — |
| Boss may act in either phase, then Rests. Boss never goes to hand or deck | bosses are not in `allies` | none | Boss actions are absent. `ko` on a boss sets the winner and does not move the card to discard. |
| One ally until that card Rests | `activeAlly` | none | — |
| At 0 AP the card must Rest | 0 AP offers no Move or Attack, but `pass_phase` is still legal | none | Not forced. |
| Four card actions: Move, Attack, Activate, Swap. Move, Attack, and Swap cost 1 AP even if cancelled | Move and Attack spend 1 in `run`. Activate spends `costAP` for `heal-d6` only | "declare spends AP and does not deal yet" | Swap is absent. Cancel-without-refund has no response that can cancel. |
| Explorer abilities: Call, Level-Up, Release, Rest, Respond. Stun does not stop them. Search-and-Call is not an action | Call, Level-Up, and Rest exist. Release and Respond do not | none for Level-Up or Rest | A stunned ally is skipped entirely, including Rest. Wrong. |
| Level-Up pays the calling cost again. Champions start at level 0. The printed level line waits | `level_up` increments `level` and spends XP. No op checks `level` | none | Ralph's three level lines are text only. |
| Resting a party member pays XP equal to the calling cost. Nomsters do not. Rest does not heal | `rest` | none | Also refills AP, which the law does not. |
| Last Call is items and events only | `turnActions` when phase is `last_call` | none | Events pay XP and go to discard. Their text does not run. |
| Equip and pack each cap at Utility. Swap costs 1 AP | one `attached` array. No pack. No cap | none | Doka's 0 and Udoni's 3 are data only. |
| Soft mulligan is not a KO and Release is not a KO | mulligan is implemented. Release is absent | none | — |

## Combat

| Rule | Code | Test | Blocked by |
|---|---|---|---|
| Declare spends 1 AP and does not deal yet | `attack`, then `combat.step = "response"` | "declare spends AP and does not deal yet" | — |
| Response window: defender first, alternate, first in last out. Responses only to Move, Attack, Activate | `getLegalActions` during combat returns only `pass_combat` | none | No response cards. |
| Cancel skips later steps and does not refund the AP | absent | none | — |
| DEFENSE triggers, then resolve, then ATTACK triggers | `advanceCombat` steps `response → defense → resolve → attack_trig` | Peanut's test walks the steps by passing | The walker is pass-only. |
| Quick Reflexes: even die deals this card's power before resolve; odd deals it after, if able | `advanceCombat` defense step | none | — |
| Regulos's Quick Reflexes also answers Long Range | absent | none | Regulos has no genes in `cards.ts`. Long Range is not a kind of attack. |
| Sabregryph's attacks do not cause Quick Reflexes or Evasive Maneuvers | absent | none | Sabregryph hearts unset, so the body cannot spawn. Exception text is not an op. |
| Evasive Maneuvers is a card trigger, not a gene | not in `GeneticId` | "pathfinder is not a CardType" is a different rule | No card has the trigger. |
| Tough Skin reduces each damage instance by 1. Piercing ignores it | `applyDamage` | "Piercing ignores Tough Skin" | Peanut's heart total is still ASK, so Peanut cannot be called in a real match. The test builds the bodies by hand. |
| Focus: on a resolved attack, d6, a 6 doubles that attack | `advanceCombat` resolve step | none | — |
| ATTACK triggers after damage | `runAttackTrig` | "Peanut ATTACK destroys an attached item" | Only `destroy-attach` and `stun-d6`. |
| Flying can only be attacked by Flying, Reach, or Long Range | `targets` | "Reach attacks Flying in the same space and does not strike one space away" | — |
| Reach may attack Flying. It does not add a space | `targets` | same test | — |
| Long Range may attack the adjacent sector in that lane | absent. `long-range` only bypasses Flying | none | The board is still one strip, so a real adjacent sector does not exist yet |
| Stun disables genes and card actions until the next Rest | `stunned` blocks the whole ally, including Rest. `genesOf` does not look at stun | none | Gamma Bat's stun op exists. The stun rule is wrong. |

## Genes

| Gene | Code | Test | Carrier in `cards.ts` |
|---|---|---|---|
| Boost | `advanceCombat`, on KO, +1 AP | none | Sir Nameless, Big Daddy |
| Defense Mechanism | defense step, 1 damage to the attacker | none | Televine, Shrompy |
| Digger | absent | none | no locked carrier |
| Focus | resolve step | none | Doka, Sir Nameless, Meowdew, Bubble Crab |
| Flying | `targets` | none | Sir Nameless. Feather Wings adds it through `mods.genetics`, and `genesOf` does read attachment mods |
| Genius | absent | none | no locked carrier |
| Hunter | on KO, +1 XP | none | Ralph, Doka, Voltaraptor |
| Imposing | absent | none | no locked carrier |
| Long Range | absent as a lane attack. Present only as "may hit Flying" | none | no locked carrier |
| Nimble | absent | none | Nomkey and Televine have the gene and a Jungle synergy. Nothing adds the 2 move |
| Piercing | `CardDef.piercing`, not a gene. `applyDamage` skips Tough Skin when it is set | "Piercing ignores Tough Skin" | Power Porpoise's attack power is still ASK, so the test cannot check the damage number |
| Quick Reflexes | defense step | none | Ralph, Doka, Voltaraptor. Regulos's gene is not on the card |
| Reach | `targets` | none | Ralph, Nomkey, Big Daddy |
| Siphon | `applyDamage`, heal 1 when damage is dealt | none | Televine |
| Tough Skin | `applyDamage` | "Piercing ignores Tough Skin" | Peanut, and the heart total is still ASK |

## Triggers that are not actions

| Trigger | Code | Test | Blocked by |
|---|---|---|---|
| ATTACK | `runAttackTrig` | Peanut | Only two op kinds |
| DEFENSE | the Quick Reflexes and Defense Mechanism branches. Not a list of ops | none | — |
| CALL | absent | none | Bugadon, Sir Nameless |
| RELEASE | absent | none | Bubble Crab, Sir Nameless, Yokey |
| ENTER | absent | none | Tsunomigator, Yokey |
| MOVE | absent | none | — |
| DIG | absent | none | Digger has no carrier |
| SLAYER | absent | none | — |
| KO'd | `ko` does prize XP and DP return. No card op | none | Bubble Crab, Bugadon |
| REST | `rest` pays party XP. No card op | none | Sir Nameless releases on Rest. Yokey's attached damage on Rest |
| START | phase exists. No trigger runs | "reveal enters START, not Waking" | Asterex |
| Sector, when any Local meets it | absent | none | Arcanum's regional text is ASK. `ignoreRegional` is stored on Strong Heart and never read |

## Plates in PLAY.md

`ops` is what the kernel will run. Text is not.

| Plate | What the kernel can already use | Ops | Still ASK or missing from `cards.ts` |
|---|---|---|---|
| Ralph | 8 hearts, 3 XP, 3 AP, move 3, power 2, utility 2, Hunter + Quick Reflexes + Reach, unique, 3 per deck | none | Level lines are text. Ralph's Arm is a separate item with +1 power and +1 vs Kaiju, and that mod is data only until an op searches for it |
| Leroy | 3 XP, 2 AP | none | Hearts, move, power, utility. Gauntlets have no mods |
| Zoe | 3 XP | none | AP, hearts, and the rest. Holo-Ring is not a card with those mods |
| Kaya | 2 XP, 3 AP | none | Hearts and the rest |
| Belmonti | 3 XP | none | AP, hearts. Arcanum is a City sector with no regional text |
| Chikinhead | 3 AP | none | Hearts, calling cost. Level 2 heal is text |
| Gordon | 2 AP, class line can say two types | none | Hearts, calling cost. Level 3 is text |
| Udoni | 3 AP, utility 3 | none | Hearts, calling cost, move, power |
| Zara | 2 AP | none | Hearts, calling cost. Level lines are text |
| Waggz | 2 AP | none | Hearts, calling cost. Companion package is text. Class line must be companion and dino before Doka can take him; not checked |
| Lenny | 2 AP | none | Same as Waggz, without a dino type |
| Doka | 5 hearts, 3 XP, 3 AP, move 3, power 1, utility 0, Focus + Hunter + Quick Reflexes, unique | none | The once-per-game companion attach is text |
| Sir Nameless | 10 hearts, 5 XP, 2 AP, move 5, power 5, utility 0, Boost + Flying + Focus, unique | none | CALL warp and REST release are text |
| Shrompy | Pathfinder flag, cost 1, move 2, power 1, utility 1, Defense Mechanism | none | Hearts, AP. Can be called either lane in code, untested |
| Mugi, Vincen, Ziegler, Leo, Mako | Header AP is set (Mako's 3 is tested) | none | Hearts and calling cost. Do not fill them to make a test |
| Asterex | 2 AP, unique. Text is on the card | none | Hearts, so the boss is not spawned. START warp is text |
| Big Daddy | 16 hearts, 2 AP, power 5, Boost + Reach, unique | none | Move. Inspiring Words is text, so the inner cost is not separated from the 2 AP |
| King Regulos | 1 AP, power 7, unique | none | Hearts, so not spawned. Genes empty, so Quick Reflexes and regional immunity are not on the card |
| Dawn Tree | 2 AP, unique | none | Hearts. Rejuvenate and the search are text |
| Alpha Horned Fly | 2 AP, unique | none | Hearts still unset in `cards.ts` even though the lock is 10. The three sentences are text |
| Lily | unique boss | none | Hearts and AP. Not spawned |
| Nomkey | 4 hearts, 1 DP, 3 AP, move 4, power 1, prize 1, Nimble + Reach, Jungle | none | Nimble is not applied |
| Televine | 7 hearts, 3 DP, 3 AP, move 2, power 2, prize 3, Nimble + Siphon + Defense Mechanism, Jungle | none | Channel Surf's 2 AP cost is text, not an activate op |
| Peanut | Tough Skin, and the destroy-item op | `destroy-attach` | Hearts. Cannot be called. Dragon Scale's restriction is not encoded |
| Cactuarnasaur | 2 AP. Pass is refused by card id | none | Hearts. Taunt is text, and the pass rule is an id check plus a text search, not an op |
| Sabregryph | Pathfinder, 2 AP, cost 2 | none | Hearts, move, power. The QR exception and the +2 vs Jungle and Water are text |
| Bell Dragon | Pathfinder, 3 AP | none | Hearts, cost, move, power. Confirm the 3 AP before a test uses it; PLAY.md does not lock that number |
| Power Porpoise | 2 AP, Piercing | none | Hearts. The +3 while at 7 or less is text |
| Voltaraptor | 2 AP, Hunter + Quick Reflexes. Class can be two types | none | Hearts. The second-hit AP gain is text |
| Bugadon | 2 AP | none | Hearts. CALL and KO'd are text |
| Tsunomigator | 2 AP | none | Hearts. ENTER is text |
| Yokey | 2 hearts, 1 AP, move 0, power 1, prize 1, 1 DP, City, no genes | none | The release-and-attach sentence is text |
| Bubble Crab | Focus | none | Hearts, AP, and the KO'd / RELEASE heals |
| Meowdew | 2 AP, Focus | none | Hearts |
| Gamma Bat | 2 AP, stun op | `stun-d6` min 5 | Hearts. Stun does not do what the law says |
| Rocksnout | 8 hearts, 2 DP, move 2, power 2, prize 3, 3 per deck | none | AP |
| Medkit | activate op, no header AP | `heal-d6` cost 1 | Calling cost. The test uses the op |
| Feather Wings | mod +2 move and Flying | none | Calling cost. The mod is read by `moveOf` and `genesOf` once attached. Attach does not check Utility |
| Strong Heart | mod +1 heart, +1 move, ignore regional | none | Calling cost. Nothing reads `ignoreRegional` |
| Saw Blade | no mod | none | The +2 and the jungle +1 are text |
| Dino Gauntlets | no mod | none | Both sentences are text |
| Chatterbox | item, not a pathfinder | none | Cost. The green-vs-yellow fact is "not a pathfinder," which is true because the flag is false |
| Big Red | transformation, 5 XP | none | Hearts and AP. No transform stack |
| Arcanum | sector, City, unique | none | Regional text |
| Ralph's Arm | +1 power, +1 vs Kaiju | none | Not granted by Ralph's level 1, because that search is text |

## What the next slice is allowed to touch

B2 is the effect language only. This audit says the three ops that must survive it are Peanut's `destroy-attach`, Gamma Bat's `stun-d6`, and Medkit's `heal-d6`.

Do not encode a new plate in B2. Do not spawn Alpha or Prowlumbra off `cards.ts` until those two locks are copied into that file. That copy is a data fix, not B2, and it is not done in this pass.
