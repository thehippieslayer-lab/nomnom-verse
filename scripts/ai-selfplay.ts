// Self-play training (owner, 2026-12-05: "train the AI to play with these decks also"): the AI (A1) plays itself on
// every built-in deck (the starters and the owner's four), full rules, seats swapped. Each round a few weights are
// nudged; the nudged AI plays the current one; the change is kept only if it wins clearly. At the end the result plays
// the hand-set weights on fresh games, and everything is written to docs/nomnom/selfplay.json.
//   [OUT=<name>] node --experimental-strip-types scripts/ai-selfplay.ts [rounds=8] [games=20] [final=40]   (writes docs/nomnom/<name>.json)
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { writeFileSync } from "node:fs";
import { cpus } from "node:os";

const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { Kernel } = await import(at("engine/kernel.ts"));
const { pickAi, setWeights, decider, DEFAULT_WEIGHTS } = await import(at("engine/ai.ts"));
const { STARTER_DECKS } = await import(at("data/deckbook.ts"));
type W = typeof DEFAULT_WEIGHTS;
type Job = { seed: number; a: number; b: number; cand: W; inc: W; candSeat: 0 | 1 };

/** One match: deck a in seat 0, deck b in seat 1; the candidate's weights for its seat. Who won, and the turns. */
function play(j: Job): { winner: 0 | 1 | null; cand: boolean | null; turns: number; a: string; b: string } {
  const A = STARTER_DECKS[j.a]!;
  const B = STARTER_DECKS[j.b]!;
  let s = Kernel.create({ seed: j.seed, names: [A.name, B.name], decks: [[...A.cards], [...B.cards]], sectors: [[...A.sectors], [...B.sectors]], bosses: [A.boss, B.boss] });
  for (let n = 0; n < 3000 && s.winner === null; n++) {
    const who = decider(s) as 0 | 1;
    setWeights(3, who === j.candSeat ? j.cand : j.inc);
    const x = pickAi(s);
    if (!x) break;
    s = Kernel.apply(s, x);
  }
  setWeights(3, null);
  return { winner: s.winner, cand: s.winner === null ? null : s.winner === j.candSeat, turns: s.turn, a: A.name, b: B.name };
}

if (!isMainThread) {
  parentPort!.on("message", (j: Job) => parentPort!.postMessage(play(j)));
} else {
  const ROUNDS = Number(process.argv[2] ?? 8);
  const GAMES = Number(process.argv[3] ?? 20);
  const FINAL = Number(process.argv[4] ?? 40);
  const workers = Array.from({ length: Math.max(1, cpus().length) }, () => new Worker(new URL(import.meta.url), { execArgv: process.execArgv }));
  const run = (jobs: Job[]) =>
    new Promise<ReturnType<typeof play>[]>((done) => {
      const out: ReturnType<typeof play>[] = [];
      let next = 0;
      const feed = (w: Worker) => {
        if (next >= jobs.length) return;
        const j = jobs[next++]!;
        w.once("message", (r) => {
          out.push(r);
          if (out.length === jobs.length) done(out);
          else feed(w);
        });
        w.postMessage(j);
      };
      workers.forEach(feed);
    });
  let x = Number(process.env.SEED ?? 12345);
  const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const n = STARTER_DECKS.length;
  const pairs = (round: number, games: number, cand: W, inc: W): Job[] =>
    Array.from({ length: games }, (_, g) => {
      const a = Math.floor(rnd() * n);
      let b = Math.floor(rnd() * (n - 1));
      if (b >= a) b++;
      return { seed: Number(process.env.SEED ?? 0) * 100000 + 70000 + round * 1000 + g, a, b, cand, inc, candSeat: (g % 2) as 0 | 1 };
    });
  const keys = Object.keys(DEFAULT_WEIGHTS) as (keyof W)[];
  let best: W = { ...DEFAULT_WEIGHTS };
  const log: unknown[] = [];
  const t0 = Date.now();
  for (let r = 0; r < ROUNDS; r++) {
    const cand: W = { ...best };
    const changed: string[] = [];
    for (let k = 0; k < 2 + Math.floor(rnd() * 2); k++) {
      const key = keys[Math.floor(rnd() * keys.length)]!;
      cand[key] = Math.round(cand[key] * Math.exp(gauss() * 0.35) * 100) / 100;
      changed.push(`${key} ${best[key]}→${cand[key]}`);
    }
    const res = await run(pairs(r, GAMES, cand, best));
    const won = res.filter((z) => z.cand === true).length;
    const lost = res.filter((z) => z.cand === false).length;
    // Kept only on a clear win: at least 60% of the round (12 of 20, 18 of 30).
    const kept = won >= Math.ceil(GAMES * 0.6) && won > lost;
    if (kept) best = cand;
    const line = { round: r + 1, changed, won, lost, unfinished: res.length - won - lost, kept, minutes: Math.round((Date.now() - t0) / 6000) / 10 };
    log.push(line);
    console.log(JSON.stringify(line));
  }
  // The result against the hand-set weights, on fresh games.
  const fin = await run(pairs(99, FINAL, best, { ...DEFAULT_WEIGHTS }));
  const fw = fin.filter((z) => z.cand === true).length;
  const fl = fin.filter((z) => z.cand === false).length;
  const byDeck: Record<string, { won: number; lost: number }> = {};
  for (const z of fin) {
    for (const [name, seat] of [[z.a, 0], [z.b, 1]] as const) {
      const d = (byDeck[name] ??= { won: 0, lost: 0 });
      if (z.winner === seat) d.won++;
      else if (z.winner !== null) d.lost++;
    }
  }
  const summary = { date: new Date().toISOString().slice(0, 10), decks: STARTER_DECKS.map((d: { name: string }) => d.name), rounds: log, weights: best, final: { games: FINAL, trainedWon: fw, handSetWon: fl, unfinished: FINAL - fw - fl, deckRecord: byDeck }, minutes: Math.round((Date.now() - t0) / 6000) / 10 };
  writeFileSync(new URL(`../docs/nomnom/${process.env.OUT ?? "selfplay"}.json`, import.meta.url), JSON.stringify(summary, null, 1));
  console.log(JSON.stringify(summary.final));
  console.log(JSON.stringify(best));
  for (const w of workers) await w.terminate();
}
