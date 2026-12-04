// The rules engine and the AI over many games (owner, 2026-12-04: test for memory leaks): the heap after a full
// garbage collection every few games should stay level, whatever the number of games.
//   node --expose-gc --experimental-strip-types scripts/soak-engine.ts [games=40] [stage=3]
const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { Kernel } = await import(at("engine/kernel.ts"));
const { randomSetup } = await import(at("engine/invariants.ts"));
const { pickAi, pickBasic, decider } = await import(at("engine/ai.ts"));
const N = Number(process.argv[2] ?? 40);
const STAGE = Number(process.argv[3] ?? 3) as 1 | 2 | 3;
const gc = (globalThis as { gc?: () => void }).gc;
const heap = () => (gc?.(), gc?.(), Math.round(process.memoryUsage().heapUsed / 1048576));
const t0 = Date.now();
let actions = 0;
console.log(`games | heap MB after GC | actions | seconds`);
console.log(`0 | ${heap()} | 0 | 0`);
for (let g = 0; g < N; g++) {
  let s = Kernel.create({ ...randomSetup(g, g % 3 === 0 ? "all" : "starter"), ...(STAGE < 3 ? { stage: STAGE } : {}) });
  for (let n = 0; n < 1500 && s.winner === null; n++) {
    const a = decider(s) === 0 ? pickAi(s) : pickBasic(s);
    if (!a) break;
    s = Kernel.apply(s, a);
    actions++;
  }
  if ((g + 1) % 5 === 0) console.log(`${g + 1} | ${heap()} | ${actions} | ${Math.round((Date.now() - t0) / 1000)}`);
}
