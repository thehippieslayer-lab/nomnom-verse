# How locked cards play (memory)

> **Grok era, stale (marked 2026-11-25).** Left over from the Grok sandbox build; card data and rules here are not trusted. Current: [ROADMAP](ROADMAP.md), [ENGINE_BLUEPRINT](ENGINE_BLUEPRINT.md), [FACE_READS](FACE_READS.md), and `node scripts/kg.mjs`.

Not a face reader. This is **owner plates + printed law**, how they hook. Unread fields stay ASK. Do not re-look to “confirm” a lock.

Kernel must implement these interactions. Tests should name them.

## Board

Party left (share; Rest → XP = calling cost, cap 5). Five sectors center (party left / nomster right). Nomsters right (no share, no XP rest, no items). Entrance → must walk in the turn you Call a champion. Boss at the end; never to hand.

Turn: START → Waking (refill AP, draw except first turn) → Party (no nomster acts) → Nomster (no party acts) → Last Call (items/events) → End. One ally until it Rests. 0 AP → Rest.

Header AP = large blues on the **box frame**. Inner blue = Activate. Inner black = trigger. Attack Power ≠ AP.

## Champions (party, green XP)

| Piece | Hooks |
|---|---|
| **Ralph** Unique Kaiju Hunter. 3 XP, **8♥**, 3 AP, move 3, power 2, utility 2. Genes top-down: Hunter, Quick Reflexes, Reach. 3 per deck **and** key. | Lvl.1 search Ralph's Arm; Lvl.2 +4♥; Lvl.3 1 AP d6 heal self. Rest → +3 XP. |
| **Leroy** 3 XP, 2 AP | Gauntlets: +2 attack + Demolishing Strike on **any** champ; the *second* Gauntlets line only with Leroy’s Fire with Fire. |
| **Zoe** Artificer, 3 XP, AP ASK | Holo-Ring: Focus (not Genius). Rest XP bonus for **any** champ; calling discount **only Zoe**. |
| **Kaya** 2 XP, 3 AP | Cheap Call; Rest +2 XP. |
| **Belmonti** 3 XP, AP ASK | Artificer seat. Arcanum is a City sector (regional text ASK). |
| **Chikinhead** Chef, 3 AP | Lvl.2 Activate: d6 heal a Local. Level-up is explorer ability; effect waits until level 2. |
| **Gordon** Fishdon Chef, 2 AP | Fishdon **and** Chef (two types). Lvl.3 inner: +1 attack. |
| **Udoni** 3 AP, Utility **3** | 3 equipped **and** 3 packed. Lvl.1 Activate heal 1 AP. Lvl.3 Search Big Red (Search-and-Call is **not** an action). |
| **Zara** 2 AP | Lvl.1 +1 AP is a **level bonus**, not an Activate. Lvl.2 has an inner pip. |
| **Waggz** Companion **and** Dino, 2 AP | Companion package: draw, +1 attack, Piercing. Doka can attach a Dino — Waggz is a legal dino type. |
| **Lenny** Companion, 2 AP | Companion: +1 move, +2 attack, Piercing. |
| **Doka** Unique Dino Tamer (not Dino), 3 XP, 5♥, 3 AP, Focus+Hunter+QR, U 0 | Once per game, Party phase: pay XP = a Local dino’s calling, attach as companion; +X♥ and +X attack. Cannot pack items (U 0). |
| **Sir Nameless** Unique Local Legend, 5 XP, 10♥, 2 AP, Boost+Flying+Focus, U 0 | CALL trigger: return a party ally to hand, warp to their space. REST trigger: Release this card. Flying: only Flying/Reach/Long Range may Attack him. Boost: KO → +1 AP. Rest would be +5 XP then he Releases himself. |
| **Shrompy** Pathfinder, 1 yellow, 3/deck, DM, move 2, power 1, U 1, **AP ASK** | Call as champ (1 XP) **or** nomster (1 DP). Party: Rest XP, can use Utility 1. Nomster: no items. Leaves play: +1 XP and heal any ally 3. Does **not** Call Chatterbox. |
| **Mugi / Vincen / Ziegler / Leo / Mako** | AP locked; hearts/cost/genes mostly ASK. Do not stamp 3/6/3/2/2 on them. |

Starter: Ralph (or any champ/pathfinder) into slot 1 **already Resting**, free — not a paid Call, no “must move in this turn.”

## Bosses (either Party or Nomster, then Rest)

Asterex 2 AP: **START** warp 1 adjacent party member here.  
Big Daddy 2 AP: Inspiring Words = **inner** cost, not the two large frame pips.  
Regulos 1 AP, power **7**, immune regional, QR vs Long Range too; Primal Roar 1 AP → +1 power to **Kaiju** allies (Ralph is Kaiju **Hunter**, not Kaiju — do not buff Ralph).  
Dawn Tree 2 AP: Rejuvenate 1 AP heal 1; first damage each turn → search Dawn Tree Guardian.  
Alpha Horned Fly 2 AP: Horned Flies +1 attack; 1 AP warp to adjacent Horned Fly; ATTACK search-call Horned Fly from discard.  
Lily: unique boss, AP ASK.

## Nomsters (red DP, hold DP in play, max 5 held)

Cannot share a space. No items. No XP on Rest. Prize XP on KO to the killer. Pass only after Attack or out of range.

| Piece | Hooks |
|---|---|
| **Nomkey** 1 DP, 4♥, 3 AP, move 4, power 1, prize 1, Nimble+Reach, Jungle | Cheap DP. Jungle/City/Mountain: Nimble +2 move (4→6). Reach: may Attack Flying (Sir Nameless, Feather Wings). |
| **Televine** Plant Critter, 3 DP, 7♥, 3 AP, move 2, power 2, prize 3, Nimble+Siphon+DM, Jungle | Channel Surf = **2 inner AP**, not header 3. Siphon: heal 1 when it deals. DM: 1 to attacker when Attacked. |
| **Peanut** 1 AP, Tough Skin | Each hit −1 unless Piercing. ATTACK: destroy an item on the target. Dragon Scale: +1 attack vs Kaiju nomsters; no other mutation items. |
| **Cactuarnasaur** 2 AP | **Never** Passed. Must be the target of Local enemy Attacks (taunt). |
| **Sabregryph / Bell Dragon** Pathfinder yellow | Dual lane. Sabregryph attacks do **not** trip EM or QR; +2 vs Jungle and Water types. |
| **Power Porpoise** 2 AP, Piercing | Ignores Tough Skin (Peanut). +3 attack at ≤7♥. |
| **Voltaraptor** Predator **and** Dino, 2 AP, Hunter+QR | Second hit same target → +1 AP. Doka can companion it. |
| **Bugadon** Bug **and** Dino, 2 AP | CALL: Search-and-Call another Bugadon (**not** an action). KO’d: 2 AOE Locals. |
| **Tsunomigator** 2 AP | ENTER: sector is Water; −2 min 1 to non-Water Locals until leave. |
| **Yokey** Egg Critter, City, 4/deck, 1 AP, move **0**, power 1, prize 1, no genes | Enemy ENTER this sector → may Release and **attach** to that enemy; 1 damage to them each Rest; cannot unattach. Heat 2. |
| **Bubble Crab** Focus; KO’d heal 1 / RELEASE heal 2 | Header AP ASK. Focus: d6 on resolved Attack, 6 → ×2 that Attack. |
| **Meowdew** 2 AP, Focus | Same Focus rule. |
| **Gamma Bat** 2 AP | ATTACK: d6, 5–6 Stun (Stun shuts genes+actions, not explorer abilities). |
| **Rocksnout** 8♥, 3/deck, 2 DP, 2 move, 2 power, prize 3 | AP ASK. |

DP example: Nomkey 1 + Televine 3 = 4 of 5. A 2 DP Rocksnout would not fit until one leaves (DP returns to the bank).

## Items (green, Last Call or Party; no header AP)

Medkit → champion gains Activate 1 AP: d6 self-heal. Not a Release.  
Feather Wings → +2 move and **Flying** (Nomkey Reach can still hit).  
Strong Heart → ignore regional, +1♥, +1 move. No Release.  
Saw Blade → +2 attack, +1 more in Jungle.  
Zoe’s Holo-Ring → Focus; Rest XP any champ; cheaper Call **Zoe only**.  
Dino Gauntlets → +2 and Demolishing Strike for anyone; extra line Leroy only.  
Chatterbox → green XP, not yellow.

Swap equipped ↔ packed costs **1 AP**. Caps = Utility each side (Udoni 3/3; Doka 0 = cannot).

## Transform / sector

**Big Red** 5 XP transform (hearts/AP ASK). Damage and Rest carry. Base follows if the transform leaves. Udoni lv3 may search it.  
**Arcanum** City sector. Regional ASK. Locals = same sector.

## Combat stack (every Attack)

Spend 1 AP (no refund if cancelled) → responses (only to actions) → DEFENSE / QR (Regulos QR even vs Long Range; Sabregryph **doesn’t cause** QR/EM) → damage (Tough Skin −1 unless Piercing) → ATTACK triggers (Peanut strip item, Ralph’s ATTACK, Alpha Fly search, Gamma Bat stun, Focus d6).

## What this file is not

Not 167 faces. Not a captioner. If a field is missing above, it is ASK — do not fill it from a new look.
