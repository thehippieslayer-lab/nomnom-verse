// A1: the heuristic AI against the first AI on the starter decks, seats swapped every game.
//   [STAGE=1|2] node --experimental-strip-types scripts/ai-match.ts [games=200] [starter|all] [self|A|B|hard]
// Reports wins, games that never ended (a stall), game length and time a decision.
const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { Kernel } = await import(at("engine/kernel.ts"));
const { randomSetup } = await import(at("engine/invariants.ts"));
const { pickAi, pickBasic, pickHard, decider, TUNE } = await import(at("engine/ai.ts"));
// OFF=ambush,plan: those TUNE switches off for A1 (to measure one against the default); FROM=<n>: the first game's number.
for (const k of (process.env.OFF ?? "").split(",").filter(Boolean)) (TUNE as Record<string, boolean>)[k] = false;
const FROM = Number(process.env.FROM ?? 0);
const N = Number(process.argv[2] ?? 200);
const mode = (process.argv[3] ?? "starter") as "starter" | "all";
// "self": A1 on both seats (to check it never stalls against itself).
const self = process.argv[4] === "self";
// "hard": A2 (pickHard) against A1, seats swapped every game. Its time budget a move: HARD_MS (default 600).
const hard = process.argv[4] === "hard";
const HARD_MS = Number(process.env.HARD_MS ?? 600);
// "A" or "B": A1 always in that seat (the starter decks are uneven: seat B, Amos, wins most games between equal players).
const seat = process.argv[4] === "A" ? 0 : process.argv[4] === "B" ? 1 : null;
const CAP = 4000;
// STAGE=1|2: play with only that much of the game on (1 Basics, 2 Sectors; rules stages, owner 2026-12-04).
const STAGE = Number(process.env.STAGE ?? 3) as 1 | 2 | 3;
let wins = 0;
let losses = 0;
let stalls = 0;
let turns = 0;
let decisions = 0;
let ms = 0;
for (let g = FROM; g < FROM + N; g++) {
  const heur = (seat ?? g % 2) as 0 | 1;
  let s = Kernel.create({ ...randomSetup(g, mode), ...(STAGE < 3 ? { stage: STAGE } : {}) });
  let n = 0;
  for (; n < CAP && s.winner === null; n++) {
    const who = decider(s);
    const t0 = performance.now();
    const a = hard ? (who === heur ? pickHard(s, HARD_MS) : pickAi(s)) : who === heur || self ? pickAi(s) : pickBasic(s);
    if (who === heur) {
      ms += performance.now() - t0;
      decisions++;
    }
    if (!a) break;
    s = Kernel.apply(s, a);
  }
  if (s.winner === null) {
    stalls++;
    console.log(`game ${g}: no winner after ${n} actions, turn ${s.turn}, phase ${s.phase}`);
  } else if (s.winner === heur) wins++;
  else losses++;
  turns += s.turn;
  if ((g + 1) % 10 === 0) console.log(`${g + 1} games: A1 ${wins}, first AI ${losses}, stalls ${stalls}`);
}
console.log(
  `${mode}: A1 won ${wins} of ${N} (${((100 * wins) / N).toFixed(1)}%), lost ${losses}, ${stalls} without a winner; ` +
    `${(turns / N).toFixed(1)} turns a game; ${(ms / Math.max(1, decisions)).toFixed(1)} ms a decision`,
);
