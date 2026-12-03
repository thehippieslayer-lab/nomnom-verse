// 3j: play coverage. Random games over the whole set; which cards never came into play, and which triggered or
// activated lines never ran. A line that never runs here is not proven wrong, only untested by play: its scenario
// test is the proof. Run: node --experimental-strip-types scripts/kernel-coverage.ts [games=300]
const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { Kernel } = await import(at("engine/kernel.ts"));
const { randomSetup } = await import(at("engine/invariants.ts"));
const { coverage } = await import(at("engine/events.ts"));
const { CARDS } = await import(at("data/cards.ts"));
const { ALT_OF } = await import(at("data/abilities.ts"));
function rng(seed: number) { let x = seed | 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
const N = Number(process.argv[2] ?? 300);
coverage.lines = new Map();
const played = new Set<string>();
const base = (id: string) => { const n = Number(id.split("-")[2]); return ALT_OF[n] ? `ks-bs-${ALT_OF[n]}` : id.replace(/-alt$/, ""); };
const t0 = Date.now();
for (let g = 0; g < N; g++) {
  const r = rng(g * 31 + 7);
  let s = Kernel.create(randomSetup(g, "all"));
  for (let n = 0; n < 800 && s.winner === null; n++) {
    const legal = Kernel.legal(s);
    if (!legal.length) break;
    // Mostly play cards and act; pass less than the invariant run does, so more cards come out.
    let a = legal[Math.floor(r() * legal.length)];
    if (r() < 0.1) a = legal.find((x: any) => x.type === "pass_phase" || x.type === "pass_combat") ?? a;
    if (a.type === "release" && r() < 0.9) a = legal.find((x: any) => x.type !== "release") ?? a;
    if (a.type === "mulligan" && legal.length > 1) a = legal.find((x: any) => x.type !== "mulligan") ?? a;
    s = Kernel.apply(s, a);
    for (const i of s.inst) { played.add(base(i.cardId)); for (const g2 of i.gear) played.add(base(g2.cardId)); }
    for (const p of s.players) for (const id of p.sectors) played.add(base(id));
    for (const e of s.events ?? []) if (e.type === "ko") played.add(base(e.cardId));
    for (const p of s.players) for (const id of p.discard) if (CARDS.find((c: any) => c.id === id)?.type === "event") played.add(base(id));
  }
}
const lines = coverage.lines as Map<string, number>;
const ran = new Set([...lines.keys()].map((k) => { const [id, ev] = k.split(" "); return `${base(id!)} ${ev}`; }));
const neverPlayed: string[] = [];
const neverRan: string[] = [];
for (const c of CARDS as any[]) {
  if (c.id.endsWith("-alt")) continue;
  if (!played.has(c.id)) neverPlayed.push(`${c.id.replace("ks-bs-", "#")} ${c.name}`);
  for (const a of c.abilities ?? []) {
    const ev = a.kind === "trigger" ? a.on : a.kind === "activate" ? "ACTIVATE" : a.kind === "event" ? "EVENT" : null;
    if (ev && !ran.has(`${c.id} ${ev}`) && !(c.type === "sector" && a.kind === "activate")) neverRan.push(`${c.id.replace("ks-bs-", "#")} ${c.name}: ${ev}${a.name ? ` (${a.name})` : ""}`);
  }
}
console.log(`${N} games over the whole set, ${Math.round((Date.now() - t0) / 1000)}s`);
console.log(`Cards that never came into play (${neverPlayed.length}):`);
for (const x of neverPlayed) console.log("  " + x);
console.log(`Triggered or activated lines that never ran (${neverRan.length}):`);
for (const x of neverRan) console.log("  " + x);
