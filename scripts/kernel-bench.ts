// K14: how fast the kernel plays. Random legal actions on the starter decks (and the whole set), actions per second.
//   node --experimental-strip-types scripts/kernel-bench.ts [games=30] [starter|all]
const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { Kernel } = await import(at("engine/kernel.ts"));
const { randomSetup } = await import(at("engine/invariants.ts"));
const N = Number(process.argv[2] ?? 30);
const mode = (process.argv[3] ?? "starter") as "starter" | "all";
function rng(seed: number) { let x = seed | 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
let actions = 0;
const t0 = performance.now();
for (let g = 0; g < N; g++) {
  const r = rng(g * 31 + 7);
  let s = Kernel.create(randomSetup(g, mode));
  for (let n = 0; n < 600 && s.winner === null; n++) {
    const legal = Kernel.legal(s);
    if (!legal.length) break;
    // The invariant run's play: mostly progress, rarely a Release or a mulligan, so games last.
    let a = legal[Math.floor(r() * legal.length)];
    if (r() < 0.25) a = legal.find((x: any) => x.type === "pass_phase" || x.type === "pass_combat") ?? a;
    if (a.type === "release" && r() < 0.97) a = legal.find((x: any) => x.type !== "release") ?? a;
    if (a.type === "mulligan" && legal.length > 1 && r() < 0.9) a = legal.find((x: any) => x.type !== "mulligan") ?? a;
    s = Kernel.apply(s, a);
    actions++;
  }
}
const ms = performance.now() - t0;
console.log(`${mode}: ${actions} actions in ${Math.round(ms)} ms: ${Math.round((actions / ms) * 1000)} actions a second`);
