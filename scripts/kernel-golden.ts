// Replay fixed-seed random games and print one hash per game of every state they pass through.
// Used to prove a refactor changes no behaviour: run before and after, the output must be identical.
//   node --experimental-strip-types scripts/kernel-golden.ts [games=40] > before.txt
import { createHash } from "node:crypto";
const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { STARTERS } = await import(at("data/decks.ts"));
const { Kernel } = await import(at("engine/kernel.ts"));
const { CARDS } = await import(at("data/cards.ts"));
function rng(seed: number) { let x = seed | 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
const N = Number(process.argv[2] ?? 40);
const pool = (CARDS as any[]).filter((c) => ["champion", "nomster", "item", "event", "relic", "transformation"].includes(c.type));
const secs = (CARDS as any[]).filter((c) => c.type === "sector").map((c) => c.id);
const bs = (CARDS as any[]).filter((c) => c.type === "boss" && c.hearts && c.baseAP != null).map((c) => c.id);
for (let g = 0; g < N; g++) {
  const r = rng(g * 104729 + 7);
  let decks = STARTERS.decks(), sectors = STARTERS.sectors(), bosses = STARTERS.bosses;
  if (g % 2) {
    const mk = () => Array.from({ length: 40 }, () => pool[Math.floor(r() * pool.length)].id);
    const pick5 = () => [...secs].sort(() => r() - 0.5).slice(0, 5);
    decks = [mk(), mk()]; sectors = [pick5(), pick5()]; bosses = [bs[Math.floor(r() * bs.length)], bs[Math.floor(r() * bs.length)]];
  }
  const h = createHash("sha256");
  let s = Kernel.create({ seed: g + 1, names: ["A", "B"], decks, sectors, bosses });
  let steps = 0;
  try {
    while (s.winner === null && steps++ < 800) {
      const legal = Kernel.legal(s);
      h.update(JSON.stringify(legal));
      if (!legal.length) break;
      // The same biases as kernel-fuzz.ts, so games last: mostly progress, rarely Release or mulligan.
      let a = legal[Math.floor(r() * legal.length)];
      if (r() < 0.25) a = legal.find((x: any) => x.type === "pass_phase" || x.type === "pass_combat") ?? a;
      if (a.type === "release" && r() < 0.97) a = legal.find((x: any) => x.type !== "release") ?? a;
      if (a.type === "mulligan" && legal.length > 1 && r() < 0.9) a = legal.find((x: any) => x.type !== "mulligan") ?? a;
      s = Kernel.apply(s, a);
      h.update(JSON.stringify(s));
    }
    console.log(`game ${g}: ${steps} steps, winner ${s.winner}, ${h.digest("hex").slice(0, 16)}`);
  } catch (e) {
    console.log(`game ${g}: threw ${(e as Error).message}`);
  }
}
