# Engine kernel blueprint

Written 2026-11-25 from the code as it stands, the 167 face reads, and the rulebook v1.1. It replaces the Grok-era [KERNEL_BLUEPRINT.md](KERNEL_BLUEPRINT.md), [KERNEL_REBUILD.md](KERNEL_REBUILD.md) and [REBUILD.md](REBUILD.md). The project plan is in [ROADMAP.md](ROADMAP.md).

Order of truth: the owner's word, then the rulebook, then the card face, then a reading. The engine never invents a stat. Lookups: `node scripts/kg.mjs`.

---

## 1. What the kernel is

The kernel is a pure, deterministic rules machine:

```
Kernel.create(setup)        → GameState
Kernel.legal(state)         → GameAction[]          every move the deciding explorer may make, nothing else
Kernel.apply(state, action) → GameState             new state; an illegal action returns the same state
Kernel.hash(state)          → string                stable fingerprint
Kernel.replay(setup, acts)  → GameState             create + apply each
```

These five calls are the whole public surface. The table, the AI, the debug console, the tests and any future server use only them, plus a read-only `view` (§9). Nothing outside `src/engine/` mutates state.

Three rules hold everywhere:

1. **Deterministic.** Same setup and same actions give the same state and hash. All randomness comes from the seed (§8).
2. **Every decision is an action.** Whenever a rule says "you may", "choose", "target", "any Ally", "up to 2", "in any order", or a Response window opens, the kernel stops and `legal()` lists the options. The kernel never picks for a player.
3. **Every printed sentence is data.** A card's behaviour comes from its `abilities` (§5), not from `if (name === …)` in the rules code.

## 2. Where it stands today

| Piece | State on 2026-11-25 |
|---|---|
| Facade | `src/engine/kernel.ts`: create, legal, apply, hash, replay. Done. |
| Rules | `src/engine/engine.ts`, 1138 lines, one big `run()` switch: setup, mulligan, starter, the six turn phases, Call, Attach, Event (discards with no effect), Move, Warp, Attack, 5-step combat, Activate, Rest, Level-Up, Swap, Release. |
| Board | `src/engine/board.ts`: the two Dungeon Maps end to end, one Lane per side, spaces counted from each Sector's face. Done. |
| Genes | `src/engine/genes.ts`: Tough Skin, Siphon, Defense Mechanism, Focus, Quick Reflex, Hunter, Boost, Nimble, Flying, Reach, Long Range. Not in code: Digger (Dig), Genius, Imposing. |
| Card effects | 8 cards have `ops`: Ralph Branch, Peanut, Gamma Bat, Bugadon, Bubble Crab, Medkit, Shrompy, Sir Nameless. Six one-off fields on `CardDef` (`aura`, `warpTo`, `sticky`, `demolishing`, `quietAttack`, `piercing`) and `mods` on 6 Items. |
| Choices | One hard-coded `pending` for Yokey. Everything else auto-picks. |
| Response window | `pass_combat` only. Nothing can be played into it. |
| Not built | Regional Effects, Evasive Maneuvers, Raise Shields, Events, Food on Release, Transformations, Companions, Relics, tokens, once-per-turn/game, durations ("until end of turn", "until their next Rest"). |
| Tests | 74 passing (`kernel.test.ts`, `debug.test.ts`). |
| AI | `src/engine/ai.ts`: takes the first legal action from a fixed preference list. Not a rules player. |

The current shape runs simple fights well. It will not stretch to all 167 cards. A card like Truth Seeker ("Local Enemies must roll a d6 whenever they declare an Action; if odds, Cancel that Action") needs an action-declared event, a cancel, and a dice roll. A card like Heartlink needs a damage replacement. There is no hook for either. This blueprint adds those hooks.

## 3. What the 167 cards ask of the engine

Every rules line on every face falls into one of these families. The kernel needs one mechanism per family, not one per card.

| Family | Examples | Mechanism |
|---|---|---|
| **Stat modifiers on self** | Dino Blood +2/+2/+2, Power Porpoise "+3 power while at 7 hearts or less", Scytheratops "+2 move in Jungle", Pitterpat "= number of Pitterpat", Roland "+1 heart per Item" | Stat layers (§4) with conditions |
| **Auras on others** | Bell Dragon (Local and Adjacent), Asterex "Other Dino Allies +1 power", Golden relics, Nomkey, Grand Azura "-1AP (min 1)" | Stat layers with a scope: Local, Adjacent, Allies, Enemies, type filter |
| **Regional Effects** | every Sector's first line, `[Jungle]: Local Critters +1 power`, "-2 move (min 1) to Non-Water Locals"; "Immune to Regional Effects" on Bosses, Mako, Strong Heart | Stat layers sourced from the Sector, skipped by immunity |
| **Sector rewrites** | Tsunomigator, Golden Fish: "Local Sector loses all effects and is now a Water Sector…" | Sector override with a lifetime ("until this card leaves") |
| **Triggers** | the ten book triggers ATTACK, DEFENSE, CALL, RELEASE, ENTER, MOVE, DIG, SLAYER, KO'd, REST, plus START and End of Turn | Event bus (§6) |
| **Conditional triggers** | "When a Local Enemy enters", "The 1st time this card is damaged each turn", "When this card leaves Play", "If you Rest 3 or more Misthowler", "Whenever you Level-Up a Local Ally", "Whenever you Discard an Artifact" | Event bus with a condition and counters |
| **Activated abilities** | "(1 AP) Raise Shields", "(2 AP) Rainsong", Sector "Once per turn, Active Explorer may…" | `activate` actions built from abilities |
| **Level lines** | "Lvl.1 / Lvl.2 / Lvl.3" on Champions | An ability with `level: n`; gained when the card reaches n |
| **Replacement and prevention** | Raise Shields, Evasive Maneuvers, Smoke Shell, Pohm "Nullify Attack Damage", Smandergeist reflect and respawn, Heartlink, Kuku Goblin "Immune to AOE", "Cannot be Healed", "Cannot be Stunned", Last 3 Acorns "you do not lose the Game", Sword Head's Arena "Return it to their owner's hand" | Replacement hooks on damage, heal, KO, stun, attack, move and loss (§6.3) |
| **Restrictions** | "cannot be Passed", "must be the target of Local Enemy Attacks", "Can only be Called into Sectors containing…", "Only for cards named…", "Cannot equip Mutations", "cannot declare Attacks until their next Rest", Game Ghost "only 1 under your control" | Legality filters consulted by `legal()` |
| **Cost changes** | Cliffview Labs "cost 1 less", Ralph's Arm "for 1XP if the target is Ralph", Tamer T "1XP less", Zara Deena "Max DP is now 6" | Cost layer read by Call, Attach and Level-Up |
| **Zone moves** | Draw, Discard, Search deck, Search and Call from any zone, Reveal top N and reorder, Return to hand, Respawn | Effect primitives (§5.3) |
| **Board moves** | Warp, "Warp a Local 5 Spaces backward", "Warp to the nearest Tundra Sector", move to 0 | Effect primitives on `space` |
| **Attachments** | Items (equip and pack), Food (resolves on Release), Companions, Transformations stacked on top, Yokey and Scorpion Cactus attached to enemies, Doka | One attachment model with a role (§4.2) |
| **Tokens** | Poji King's Poji Token Nomster | Instances with no card in any zone; vanish when they leave play |
| **Dice** | Focus, Quick Reflex, Evasive Maneuvers, Beta 3, Gamma Bat, Rainsong, Lightning Jaw Chasm, Slippery Caverns | One seeded dice stream (§8) |
| **Durations and counters** | "until the end of turn", "until their next Rest", "the next Damage", "Once per turn", "Once per game", "same target 2X on your turn" | Timed effects and counters on state (§4.3) |
| **Win replacement** | Last 3 Acorns | Loss check goes through the replacement hook |

## 4. State

### 4.1 Shape

```ts
GameState = {
  seed, turn, active, first, phase, step,      // whose turn, which phase, which sub-step
  players: [Player, Player],                   // deck, hand, discard, sectors, boss, xp, dp, mulligans
  inst: Inst[],                                // every card or token in play, plus attachments
  sectors: SectorState[],                      // per-Sector overrides (rewrites, relics under it)
  effects: TimedEffect[],                      // modifiers and shields with a lifetime
  counters: Record<string, number>,            // once-per-turn, once-per-game, "2X same target"
  queue: Pending[],                            // triggers and choices waiting to resolve (§6)
  combat: Combat | null,
  dice: number,                                // dice rolled so far; the next roll's index
  log: LogEntry[],                             // structured, not just strings (§9)
  winner,
}
```

What changes from today:

- `pending` (Yokey only) becomes `queue`, a general list of waiting triggers and choices.
- `effects`, `counters` and `sectors` are new.
- `log` entries gain a type and the ids involved, so the table can animate them and tests can assert on them. The text stays.
- `step` names the sub-step inside a phase (for example "combat.response"), so `legal()` reads one field to know what is being asked.

### 4.2 Instances and attachments

An `Inst` is a body in play: a Champion, Nomster, Boss, token, or a card attached to another. Today attachments are card-id strings inside `attached` and `packed`. They become instances too, with:

```ts
Inst.attachedTo?: string            // the host instance
Inst.role?: "equipped" | "packed" | "companion" | "transformation" | "hex"   // hex = Yokey, Scorpion Cactus on an enemy
```

That gives every attached card its own abilities, its own "cannot be Released" flag, and its own leave-play trigger. A Transformation sits on top of its host; the host's stats and genes are replaced while it stays (rulebook p.11 "New form on top"). Tokens are instances with `cardId` pointing at a token definition and no home zone.

### 4.3 Timed effects and counters

```ts
TimedEffect = {
  id, source,                     // the instance or card that made it
  target,                         // instance id, explorer, or Sector
  mod?: StatMod,                  // e.g. { power: +3 }
  shield?: "next-damage",         // Raise Shields
  flag?: "stunned" | "no-attack" | "no-move" | "disabled-items" | "disabled-genes",
  until: "end-of-turn" | "target-next-rest" | "source-leaves" | "used" | "permanent",
}
```

The kernel sweeps them at End of Turn, at each Rest, and whenever an instance leaves play. Stun becomes a timed flag ("until their next Rest") instead of a boolean.

Counters are keyed strings such as `once-turn:ks-bs-112:p0`, `once-game:ks-bs-64:i17` and `attacks:i5→i9`. Turn-scoped keys are cleared at End of Turn.

## 5. Abilities: card text as data

### 5.1 Shape

Each `CardDef` gets `abilities: Ability[]`, written from the face read. It replaces `ops`, `mods`, `aura`, `warpTo`, `sticky`, `demolishing`, `quietAttack` and `piercing`.

```ts
Ability =
  | { kind: "static";   scope: Scope; when?: Condition; mod: StatMod }                     // stat layers
  | { kind: "keyword";  scope: Scope; when?: Condition; keyword: Keyword }                 // Piercing, Evasive Maneuvers, Flying…
  | { kind: "trigger";  on: EventKind; when?: Condition; may?: true; once?: Limit; do: Effect[] }
  | { kind: "activate"; cost: Cost; name?: string; once?: Limit; who?: "card" | "explorer"; do: Effect[] }
  | { kind: "replace";  on: ReplaceKind; when?: Condition; may?: true; once?: Limit; do: Effect[] }
  | { kind: "restrict"; rule: Restriction }
  | { kind: "cost";     scope: Scope; change: CostChange }
// every kind may carry level?: 1 | 2 | 3 (Champion level lines) and onlyWhile?: "equipped" | "local" | …

Scope     = { who: "self" | "host" | "allies" | "enemies" | "all"; where?: "local" | "adjacent" | "local-or-adjacent" | "anywhere";
              type?: string; synergy?: string; named?: string; other?: true; party?: true; nomster?: true }
Condition = small predicates: inSector(synergy), heartsAtMost(n), equippedTo(named), countNamed(name), isDigging, firstTimeThisTurn …
Limit     = "turn" | "game"
Cost      = { ap?: number; xp?: number; discard?: number; release?: "self" | "ally" }
```

`Scope.type` matches the class-line types (Dino, Kaiju, Critter, Chef, Food, Artifact, Mod, Mutation…), which come from the face, split by the owner's rule (multi-word types: Kaiju Hunter, Dino Tamer, Local Legend).

### 5.2 Writing a card

Peanut the Runt, from its face:

```ts
abilities: [
  { kind: "keyword", scope: self, keyword: "pathfinder" },
  { kind: "restrict", rule: { cannotEquip: "Mutation" } },
  { kind: "static",  scope: self, when: { attackTargetType: "Kaiju" }, mod: { attackPower: 1 } },
  { kind: "trigger", on: "ATTACK", do: [{ roll: "d6", if: "even", then: [{ destroy: { attachedTo: "target", type: "Item", choose: 1 } }] }] },
]
```

Ralph Branch:

```ts
abilities: [
  { level: 1, kind: "trigger", on: "LEVEL", do: [{ searchAndCall: { named: "Ralph's Arm", from: "any", attachTo: "self" } }] },
  { level: 2, kind: "static",  scope: self, mod: { hearts: 4 } },
  { level: 3, kind: "activate", cost: { ap: 1 }, name: "If There's a Will!", do: [{ roll: "d6", heal: { who: "self", amount: "roll" } }] },
]
```

### 5.3 Effect primitives

About thirty, each a small function `(state, ctx) → void` that may push choices to the queue:

- **Numbers:** `damage`, `heal`, `fullHeal`, `aoe`, `gainAP`, `modify` (timed StatMod), `setStat`
- **Status:** `stun`, `shield`, `disable` (genes, Items, Artifacts and Mods, Mutations), `forbid` (attack, move)
- **Cards:** `draw`, `discard`, `search`, `searchAndCall`, `reveal`, `reorder`, `returnToHand`, `call`, `release`, `destroy`, `attach`, `transform`, `createToken`, `respawn`
- **Board:** `warp`, `pushBack`, `setMoveZero`, `rewriteSector`
- **Flow:** `roll` (with branches on even, odd, ranges, exact), `choose` (pick targets or options), `may` (yes or no), `cancel` (the current attack, move or action), `repeat`, `gainXP`, `loseXP`

The primitives are the only code that mutates state on behalf of a card. Each has its own unit tests.

### 5.4 Escape hatch

A handful of cards may be clearer as a short named script than as data: likely Doka the Wild, Heartlink (Dragon of Aeons and Egg of Aeons) and Last 3 Acorns. They go in `src/engine/scripts/<card-number>.ts`, are listed in one registry, and still use the primitives. Target: fewer than ten.

### 5.5 Unknown stays unknown

- An ability is only written from a face read, never from a Grok record.
- A printed "X" or "?" stays unset, and the card is not Callable until the owner rules (today: Pitterpat 54, Acorn Hydra 56).
- A card with no abilities written yet still plays with its stats and genes, and the card view says "text not in the engine".

## 6. The event and resolution model

### 6.1 Events

Every state change the rules care about emits an event:

```
TURN_START, PHASE, CALL, ENTER, LEAVE, MOVE_DECLARED, MOVE, DIG, WARP,
ATTACK_DECLARED, DEFENSE, DAMAGE, HEAL, KO, SLAYER, RELEASE, REST, LEVEL, DISCARD, DRAW, ACTION_DECLARED, TURN_END
```

The book's trigger words map onto them one to one (ATTACK → ATTACK trigger window after resolve, DEFENSE → DEFENSE window, KO'd → KO on the card itself, SLAYER → KO caused by this card, and so on). A Sector trigger fires when any Local meets it (rulebook p.19).

### 6.2 The queue

1. An action or effect emits an event.
2. The kernel collects every ability whose `on` matches and whose condition holds: on cards in play, on attachments, on Sectors, on timed effects.
3. They go on the queue in **the active explorer's order first**, then the other explorer's (p.08, p.19). If one explorer has two at once, that explorer chooses the order; that choice is an action.
4. The kernel resolves the front of the queue. A `may`, `choose` or target prompt stops resolution and makes `legal()` return only that decision.
5. Triggers are not actions and cannot be responded to (p.19). Search and Call is not an action and cannot be responded to (p.27), but its CALL triggers still happen.

Today's `advanceCombat()` and the Yokey `pending` both become cases of this one loop.

### 6.3 Replacement hooks

Before an event happens, the kernel asks for replacements on it:

| Hook | Used by |
|---|---|
| `before-damage` | Raise Shields, Pohm "Nullify Attack Damage", Kuku Goblin "Immune to AOE", Tough Skin, Piercing, Heartlink, Smandergeist reflect |
| `before-heal` | Kangoroh "Cannot be Healed", Golden Boar and Dockside Kraken "heal 2X", Heartlink, Scorpion Cactus (send to Discard when its host heals) |
| `before-KO` | Smandergeist respawn, Sword Head's Arena return to hand |
| `on-declare` | Truth Seeker (any Action by a Local Enemy), Nomkey Lord (a Move into its Sector), Tangleroot Ravine (MOVE roll) |
| `before-move` | Slippery Caverns (warp 4 back or forward instead), Purreocelium and Whispering Swamplands (no further Move) |
| `before-stun` | Big Red, Roland 1 "Cannot be Stunned" |
| `before-loss` | Last 3 Acorns |

At most one replacement applies to the same event from the same source. A replacement that rolls dice records the roll in the log.

### 6.4 Combat

The rulebook's five steps, each a `step` value:

1. **Declare.** Spend 1 AP. Checks: range (own Sector; Long Range adds the adjacent one), Flying rule, "must be the target", "cannot declare Attacks". Emits `ATTACK_DECLARED`; `on-declare` hooks run here (Truth Seeker). A cancel at any step uses the `cancel` primitive.
2. **Response window.** Defender first, then attacker. `legal()` offers every card or ability marked "may be Released/played as a Response" (Kaiju Cookies, Bubble Crab Chips, Howler Bar, Smoke Shell, Sword Head's free Attack) and `pass`. Both passing ends the window.
3. **DEFENSE triggers**, attacking explorer's order: Evasive Maneuvers, Quick Reflex, Defense Mechanism, Smandergeist, Pohm's Release roll.
4. **Resolve.** Attack Power = power layers + attack-only bonuses (Demolishing Strike, Focus, vs-type bonuses, Beta 3 roll). Deal it through `before-damage`.
5. **ATTACK triggers.** Then SLAYER and KO'd for anything at 0 hearts.

If the attack is cancelled, later steps do not happen and the AP is not returned (p.17).

## 7. Derived stats: the layer stack

One function answers every stat question: `stat(state, inst, "hearts" | "ap" | "move" | "power" | "utility" | "attackPower", context?)`. It applies, in order:

1. **Printed face.** From the card, or the top Transformation if there is one.
2. **Level lines** reached (Lvl.2 "+4 hearts").
3. **Attachments** equipped (Items, Companions). Packed Items give nothing.
4. **Self statics** with conditions (Power Porpoise, Scytheratops, Pitterpat counts).
5. **Auras** from other cards in play, by scope.
6. **Regional Effects** of the instance's Sector, unless it is immune or the Sector is disabled.
7. **Timed effects** ("+3 power until end of turn").
8. **Attack-only** bonuses, when `context` is an attack.
9. **Clamps**: "minimum 1" or "minimum 0" as printed; never below 0.

Genes and keywords use the same stack (gained, then disabled by stun, Drakkenspear Peak, Glaring Obelisk, Dark and Deep).

`stat()` is pure and memoised per state. Hearts left = `stat(hearts) - damage`. When max hearts drop, damage is not removed; a card at 0 or fewer hearts is KO'd at the next check (owner to rule for the X-stat cards).

## 8. Randomness

- Shuffles use `shuffle(list, seed ^ salt)` as now.
- Every die roll draws index `state.dice++` from `d6(seed, index)`. No other salt. Two rolls in one turn can never repeat, a replay reproduces every roll, and the log records each one.
- The AI and tests may pass a seed; the table picks one when the match starts.

## 9. Views, log and hidden information

- `view(state, forPlayer)` returns what one explorer may see: their own hand, both discards, counts for decks and the other hand, everything in play. The table renders only from a view. This keeps the door open for online play without a rules change.
- `explain(state, instId)` returns every layer that touched a stat ("power 5 = 2 printed + 2 Saw Blade + 1 Jungle"), for the card inspector and for debugging.
- `log` entries: `{ t: "damage", from, to, amount, roll?, text }`. The table animates from them; tests assert on them.

## 10. Module layout

As built in K10 (2026-12-01). `engine.ts` was split with every function moved unchanged; 40 fixed-seed games (`scripts/kernel-golden.ts`) gave identical states before and after.

```
src/engine/
  kernel.ts       facade (unchanged surface: create, legal, apply)
  engine.ts       re-exports the entry points (createGame, getLegalActions, applyAction, heartsLeft)
  types.ts        state, actions, events, Ability types
  query.ts        reading the state: card definitions, genes, stats, who is where, the log
  setup.ts        a new match: decks, hands, Bosses, the opening
  legal.ts        the list of legal actions
  actions.ts      applyAction and one case per action type
  respond.ts      Response windows
  choices.ts      decisions put to a player and what each answer does
  combat.ts       the steps of an Attack, damage and healing
  events.ts       triggers: collect, order, the stack
  primitives.ts   what each effect primitive does when it resolves
  gear.ts         attached cards: equip, pack, Companions, Transformations, Release
  reach.ts        movement and range: blocking, Passing, the Entrance, who can Attack whom
  turn.ts         KOs, Waking, the phases, End of Turn, the win check
  effects.ts      timed effects and counters        (K3)
  replace.ts      replacement hooks                 (K5)
  stats.ts        the layer stack                   (K1)
  board.ts        Lanes, Sectors, Local, Adjacent
  genes.ts        genes
  rng.ts          shuffle, d6
  debug.ts, ai.ts
```

Not yet built from the first plan: a separate `view.ts` (redaction) and `scripts/` for named card scripts (none needed so far). Card abilities may move into `src/data/abilities/<number>.ts` once there are many, so each file is short and matches its face.

## 11. Invariants the tests enforce

Run on every random game the simulator plays, not just on fixed scripts:

- Illegal `apply` returns the same state object.
- `legal()` is empty only when the game is over.
- `replay(setup, actions)` gives the same hash every time.
- Card count is conserved: deck + hand + discard + in play + attached = the starting total (tokens excluded).
- XP stays between 0 and 5. DP held never exceeds the max (5, or 6 after Zara Deena's level 3).
- Damage is never negative; a body at 0 hearts never survives a KO check.
- Every timed effect has an owner instance or an explicit "permanent".
- No card with an unset stat is Callable.

Plus one test file per card family and one test per encoded card, named for the face line it proves.

## 12. Migration: from today's engine to this one

Each step leaves all tests passing. No big-bang rewrite.

| Step | Work | Done when |
|---|---|---|
| **K1. Stats layer** | Move `powerOf`, `moveOf`, `extraHearts`, `auraPower`, `mods` into `stats.ts` with the layer order of §7. Add Regional Effects and immunity. | All current tests pass through `stat()`. Sector regionals tested for the 5 starter Sectors. |
| **K2. Dice stream** | Replace the ad-hoc roll salts with `state.dice++`. | Hash tests updated once; replays stable. |
| **K3. Timed effects and counters** | Add `effects`, `counters`, the End of Turn and Rest sweeps. Stun becomes a timed flag. | Stun, "+N until end of turn" and once-per-turn tested. |
| **K4. Event queue and choices** | Add `events.ts`, the queue, the `choose` / `may` / `order` actions. Re-home Yokey on it and delete `pending`. Move combat onto `step`. | Yokey, Bugadon, Bubble Crab and Shrompy tests pass through the queue. |
| **K5. Replacement hooks** | `before-damage`, `on-declare`, `before-move`, `before-KO`, `before-heal`, `before-stun`, `before-loss`. Tough Skin and Piercing move onto them. | Evasive Maneuvers, Raise Shields, Smoke Shell tested. |
| **K6. Abilities** | `Ability` type, the reader, the primitives. Convert the 8 `ops` cards and the 6 one-off fields; delete `ops`, `aura`, `warpTo`, `sticky`, `demolishing`, `quietAttack`, `piercing`, `mods`. | Same behaviour, no card-specific code left in the rules files. |
| **K7. Attachments as instances** | Equip, pack, Food on Release, Companions, Transformations, hexes. | Food, Companion (Waggz, Lenny), Big Red tested. |
| **K8. Response window** | Response-capable cards and abilities offered in step 2. | Kaiju Cookies and Smoke Shell played mid-combat in a test. |
| **K9. Events and Relics** | Event cards resolve; Relics enter play and project auras. | The 4 Events and the Golden relics tested. |
| **K10. Split the files** | Break `engine.ts` into the §10 layout. | No file over ~400 lines; facade unchanged. |

After K10 the engine is ready for card encoding at scale (Roadmap phase 3).

## 13. Rulings the kernel waits on

These are open; the kernel marks them and does not guess. Faces are shown in the review sheets.

1. **"X" stats.** Pitterpat (54) and Acorn Hydra (56): what "under your control" counts, whether a shrinking heart total can KO, and whether Pitterpat can be Called while its hearts are X.
2. **Grok chat #312, "Does not start Resting."** Whether the starting Champion begins Resting (rulebook p.06 says yes; the engine does this now).
3. **Engine readings not yet ruled** (`node scripts/kg.mjs readings`): range is the attacker's own Sector; "out of range" for Pass; unread Sectors count as one space per side; the starter stands on the first space of its own Final Sector; no draw on each explorer's first turn.
4. **Timing details the book leaves open**, to ask when the card is encoded: whether "until their next Rest" ends at that explorer's Waking or at that card's Rest; how two `before-damage` replacements on the same hit stack; whether Heartlink damage counts as AOE.
