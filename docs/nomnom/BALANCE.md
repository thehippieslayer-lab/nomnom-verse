# Balance report: the starter decks

100 games between the two starter decks, the AI (A1, "Normal") on both seats, seats swapped every game (seeds 1000–1099); made 2026-12-03 by `scripts/balance-report.ts` in 29 min. The AI is not a strong player, so these numbers describe how the decks fare in its hands, not between skilled players.

## Wins

| Deck | Wins | When it went first |
|---|---|---|
| Ralph Branch starter | 66 of 98 (67%) | 36 of 55 games it went first |
| Amos Saurus starter | 32 of 98 (33%) | 13 of 45 games it went first |

Games: 98 finished, 2 unfinished after 3,000 actions; 39.1 turns on average.

How they ended: Boss KO 93 (95%), Party wipe 5 (5%).

## Cards that lean toward winning

Played in a game by the winner much more often than by the loser (each card counted once a game). A lean near +100% means the side that played it nearly always won; it can be cause or sign.

| Card | | Played by the winner | by the loser | Lean |
|---|---|---|---|---|
| Vincen | <img src="../../public/cards/KS-BS-4-Vincen.png" alt="Vincen" width="90"> | 53 | 18 | +49% |
| Rocket Pack | <img src="../../public/cards/KS-BS-96-Rocket-Pack.png" alt="Rocket Pack" width="90"> | 41 | 16 | +44% |
| Vox | <img src="../../public/cards/KS-BS-63-Vox.png" alt="Vox" width="90"> | 51 | 20 | +44% |
| Ralph Branch | <img src="../../public/cards/KS-BS-1-Ralph-Branch.png" alt="Ralph Branch" width="90"> | 51 | 23 | +38% |
| Med-kit | <img src="../../public/cards/KS-BS-88-Medkit.png" alt="Med-kit" width="90"> | 33 | 15 | +38% |
| Traccoon | <img src="../../public/cards/KS-BS-52-Traccoon.png" alt="Traccoon" width="90"> | 54 | 25 | +37% |
| Saw Blade | <img src="../../public/cards/KS-BS-100-Saw-Blade.png" alt="Saw Blade" width="90"> | 56 | 27 | +35% |
| Rain Master | <img src="../../public/cards/KS-BS-28-Rain-Master.png" alt="Rain Master" width="90"> | 42 | 21 | +33% |

## Cards that lean toward losing

| Card | | Played by the winner | by the loser | Lean |
|---|---|---|---|---|
| Beta 3 | <img src="../../public/cards/KS-BS-31-Beta-3.png" alt="Beta 3" width="90"> | 15 | 45 | -50% |
| Gordon Bleu | <img src="../../public/cards/KS-BS-10-Gordon-Bleu.png" alt="Gordon Bleu" width="90"> | 13 | 36 | -47% |
| Voltaraptor | <img src="../../public/cards/KS-BS-37-Voltaraptor.png" alt="Voltaraptor" width="90"> | 30 | 64 | -36% |
| Bugadon | <img src="../../public/cards/KS-BS-40-Bugadon.png" alt="Bugadon" width="90"> | 29 | 60 | -35% |
| Chikinhead | <img src="../../public/cards/KS-BS-9-Chikinhead.png" alt="Chikinhead" width="90"> | 19 | 39 | -34% |
| Peanut the Runt | <img src="../../public/cards/KS-BS-23-Peanut-the-Runt.png" alt="Peanut the Runt" width="90"> | 11 | 21 | -31% |

## Cards the AI never played

- Snake Skin
- Fried Bubble Crab

## Reading it

- NomNom is mostly skill, knowing how to use your cards, with some chance and luck (owner, 2026-12-03). So these numbers say more about how well the AI plays each deck than about the decks.
- A large gap between the decks may be the decks, or the AI playing one deck worse than the other. The first AI (`pickBasic`) gave Amos 179 of 200 against Ralph; compare.
- "Never played" may mean a card the AI does not value, not a weak card.
- Run it again with more games for steadier numbers: `node --experimental-strip-types scripts/balance-report.ts 200 > docs/nomnom/BALANCE.md`.
