# The AI players

How the computer opponent plays, what the owner has taught it, and how it is measured. The code is `src/engine/ai.ts`.

## Levels

| Level | What it is | Code |
|---|---|---|
| Easy | The first AI: the first legal action that makes progress. | `pickBasic` |
| Normal | A1: plays each legal move forward in the rules engine, then the best move it sets up (two steps), and scores the board it reaches. | `pickAi`, `scoreActions` |
| Hard | A2: A1's best few moves played out to the end of the opponent's next turn, within a time budget. | `pickHard` |

It reads only its own view of the match (K12): its hand, never the other; no deck order; no dice seed.

## How it scores a board (`evaluate`)

- Each card in play: what it is worth (hearts, Power, level, Items), and for a Party member how far along the Lane it is (worth more as the match goes on, so a standoff breaks).
- XP, DP free and the hand.
- Danger: what each card could lose to the enemy's next Attacks.
- A bonus that ends with the turn ("+3 power until the end of turn") counts only for a card that can still Attack.

Every score can be broken into parts (`evaluate(s, me, parts)`); the AI log uses them to say why a move was chosen.

## The owner's teaching

- **Mostly skill** (2026-12-03): NomNom is mostly skill and knowing your cards, with some luck. The AI should win by playing its cards well.
- **Know the cards and their timing** (2026-12-04): play an Item whose line pays later, Release a Food when its bonus wins a fight, use Charge Up only before an Attack.
- **A Digging Nomster never blocks** (2026-12-03): it cannot be Attacked, but it can be Passed.
- **Ambushes are very likely** (2026-12-04): a Voltaraptor Called next to a Champion, then three Attacks (2 Power, 2 AP, and 1 AP back after two Attacks on one target), loses games.
- **Be bold** (2026-12-04): "The AI has to make calculated risks, no risk no reward. If you're not bold playing NomNom you won't win."
- **The starter decks differ** (2026-12-04): "Ralph's deck has stronger Champions, Amos has stronger Nomsters." "The Amos deck has tankier, slower Champions and fast Nomsters; the Ralph deck has strong, fast Champions and weaker Nomsters." "Bugadons and Voltaraptors are the biggest threat to Ralph's deck." The owner teaches with both starters and normally plays Ralph. (On printed numbers alone Amos's Champions have more hearts and Power; Ralph's strength is in AP, Genes and level text, much of it off in Basics: one reason Amos's deck wins most Basics games.)
- **Bait the ambush, build a carry** (2026-12-04): "Losing a party member isn't the end of the world. Sending an 'expendable' party member in to bait out ambush attacks while building up another party member with strong gear and leveling them up to push to the boss is a good strategy. Once a Voltaraptor is in the open it's easy to take down with a strong champion."

## By rules stage

The game is taught in three stages (owner, 2026-12-04): 1 Basics, 2 Sectors, 3 Full. The AI plays all three. Some of its judgement is for Basics only, because measured elsewhere it did worse:

| What | Basics | Sectors, Full | Why |
|---|---|---|---|
| Danger counted as Power on every AP, a step in from the next Sector | on | off | With Genes (Tough Skin, Quick Reflex, Long Range…) the count misleads: 7 of 32 in the full game; 14 of 31 with Sectors. |
| The ambush (a Nomster Called next to a Champion in an enemy Sector; its damage by the DP free: 2, 6, 8) | on | off | As above. |
| A Resting card still counts for its next turn (`TUNE.restThreat`); an enemy the side playing now can KO this turn is a third of the danger (`TUNE.clear`) | off | off | Made for a stalled game (one Champion that never Rested, then a strong Party stuck behind a Nomster wall), which they fixed; but measured 2026-12-04 (half size) they lost 3-9 head-to-head with 4 unfinished, and won 7 of 20 as Ralph against the first AI (10 before). |
| Only the last Party member carries the wipe risk; worth comes from what is put into a card; a carry (`TUNE.bait`) | off | off | The owner's bait-and-carry strategy. First try, 2026-12-04, half-way: 7 of 20 as Ralph against the first AI (10 before) and 8 of 20 head-to-head games stalled. Kept off until it also pushes to the Boss. |

## Training (owner, 2026-12-04)

"I'll have to train the bot myself with gameplay info." The `/train` page (title screen: TRAIN THE AI; desktop: Game >
Train the AI):

1. Play the AI. Each match against it is kept when it ends, or when Save is pressed at the table (up to 25 games, on the
   device; `src/data/training.ts`). The person's seat is the teacher; at one screen, both seats.
2. Train, per rules stage. At each choice the teacher made (a Party, Nomster or Last Call move with more than one
   option), every option is played forward in the rules engine from the teacher's view, and the board it leads to is
   read as the things the weights multiply. The weights (`Weights`, `DEFAULT_WEIGHTS` in `ai.ts`; their names in
   `WEIGHT_NAMES`) are moved so the teacher's choice scores highest as often as possible, pulled back toward the
   hand-set ones the less there is to learn from (`src/engine/train.ts`, in a worker: `src/components/train/trainWorker.ts`).
3. Test (10 games, trained against hand-set) and use the trained weights for every match at that stage, or go back.
   A weights file can be saved, added on another device, or sent to be built into the game as the default.

`train.test.ts`: a teacher with secretly bolder weights (progress ×2) is learned from: agreement rises and the progress
weight goes up.

## Self-play on every deck (2026-12-05)

Owner, 2026-12-05: "train the AI to play with these decks also" (the owner's four decks, built in beside the starters).
`npm run ai-selfplay` (`scripts/ai-selfplay.ts`): the AI plays itself on all six built-in decks, full rules, random
pairs, seats swapped, four games at a time. Each round nudges two or three weights; the nudged AI plays the current one
and the change is kept only on a clear win (60% of the round). The result then plays the hand-set weights on fresh
games. Weights that win go in `SELF_PLAY_WEIGHTS` (`ai.ts`), used for a stage when nothing else is set there; weights
trained on /train come first.

| Run | Rounds × games | Kept | Final against hand-set | Record |
|---|---|---|---|---|
| 1 | 6 × 20 | 1 (Champion hearts 1.2→1.34, Nomster hearts 0.8→0.7; 13–7) | 14–18: not better, nothing changed | `selfplay-run1.json` |
| 2 | 14 × 30 | 1 (XP 1.2→1.77, the cost of Resting 0.5→0.3; 18–11) | 27–33: not better, nothing changed | `selfplay-run2.json` |

Run 1 shows twenty games a round cannot tell a real gain from luck (its one kept change lost 14–18 on fresh games), and
that the hand-set weights hold up (one nudge in six looked better). Its decks over the 32 final games: Big Daddy
Battleship 10–5, King Regulos 6–3, Amos starter 3–1, Asterex 5–6, Alpha Horned Fly 5–8, Ralph starter 3–9.

Run 2, bigger and stricter, says the same: of 14 nudges one cleared 60%, and it lost 27–33 on 60 fresh games. Nudging the
weights does not make A1 better: the hand-set weights sit where this way of scoring a board does best. Better play on
these decks has to come from what the AI knows (the owner's teaching, the cards' timing) or from the owner's own games on
/train. The decks over run 2's 60 final games: Big Daddy Battleship 17–5, Amos starter 14–14, Asterex 8–9, Ralph
starter 8–9, Alpha Horned Fly 8–12, King Regulos 5–11 (between equal players, so a sign of the decks' strength).

## Why a change lost, and the fix (2026-12-04)

The owner: "Don't just switch off a setting; figure out why it did worse." `npm run ai-why` (scripts/ai-why.ts) replays
the changed AI against the AI without it, records where the two choose differently and how each lost Champion fell.

| Setting | Why it lost | Fix | Head-to-head after (half size) |
|---|---|---|---|
| restThreat, clear | Hurt Champions Rested in enemy Sectors (a Resting card counted as next turn's threat, though the enemy moves first); AP left after the Party phase still counted as able to KO, so hurt Champions were not pulled back | A Resting card's threat counts only if it survives; only cards that can act in this phase count | 3-9 (4 unfinished) became 10-6 |
| bold | Nomsters went bold too and were picked off in the open; the road's worth grew without end, so late Moves beat levels and Rests and games ran past turn 300; unbuilt Champions were pushed and fell one by one; Resting Champions' danger was discounted | Bold is for the Party; the road's worth is capped at 3×; the extra push grows with a Champion's levels and Items; no discount for a Resting Champion | 3-7 (6 unfinished) became 8-6 (2 unfinished); as Ralph against the first AI 9 of 10 |

Basics games against the first AI still run long (about 87 turns): the next thing to look at with ai-why.

## Tools

```
npm run ai-match      # A1 against the first AI (STAGE=1|2, FROM=<first game>, OFF=<switches>; "A"/"B" fixes its seat)
npm run ai-ab         # one TUNE switch on against off, decks and seats swapped; the cards each version plays
npm run ai-explain    # the AI log for a whole game: each decision, why, its plan, what it passed over
npm run ai-diag       # per game: who won, how, and each side's actions by kind
npm run ai-why        # why a TUNE change wins or loses: where the versions choose differently, how Champions fell
```

In the game, the table's side panel has an **AI LOG** tab (Save writes it to a file).

The two starter decks are uneven in Basics: Amos's wins about 85% between equal players. Measure the AI against the first AI in a fixed seat (as Ralph), and head-to-head with seats and decks swapped.

## Next (where the work stopped, 2026-12-04)

- Basics games against the first AI run long (about 70 turns): teach the push to the Boss once the board is safe. Two
  tries (restThreat, clear) fixed one stalled game and lost overall; the next idea is to measure on fixed boards (a
  scenario per situation: a lone Champion with XP to gain, a strong Party before a Nomster wall) before whole games.
- Make the bait-and-carry strategy (`TUNE.bait`) work with that push, then measure it again.
- Test runs at half size (owner, 2026-12-04: they took too long): about 10 games a side.

## Record

See the A rows of `ROADMAP.md` for each change and its numbers.

## The AI log, all the time (2026-12-05)

Owner, 2026-12-04: "We need a full log of what the AI player does and why, all the time, so we know what it's getting
hung up on." Every match with the AI (or watched, `/play?watch=1`) keeps one (`src/data/aiLog.ts`), with no switch to
turn on. It holds every move in order:
- the AI's moves, each with its reasons (what it expected to change, with the change in its score), the move it planned
  next, how many moves it had, and the five best moves it passed over and by how much;
- its routine steps (a pass with nothing else to do), one line each;
- the person's moves;
- under each move, the game's own lines (dice, damage, KOs) as the person's seat may read them.

It is saved every 8 moves, at the end of the match, and when the page is hidden or closed:
- **The desktop app:** a file for each match, in the app's `ai-logs` folder. Help > Open the AI logs folder opens it.
  The newest 200 are kept.
- **A browser:** the last 8 matches on this device, at `/ai-logs`, where they can be read, downloaded or deleted.

The table's AI LOG tab shows the weighed moves; its Save button downloads the whole log.
