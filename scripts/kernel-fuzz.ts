// Random games with invariant checks, and a count of the actions they took. The full invariant list (ENGINE_BLUEPRINT
// §11) now lives in src/engine/invariants.ts: `npm run invariants` runs it on 1,000 games, and npm test on a few.
//   node --experimental-strip-types scripts/kernel-fuzz.ts [games=20] [starter|all]
// starter: the two official starter decks. all: 40 random cards from the whole set, random Sectors and Bosses.
// Prints one line per broken invariant with an example; no '!!' lines means clean.
const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { STARTERS } = await import(at("data/decks.ts"));
const { Kernel } = await import(at("engine/kernel.ts"));
const { card, CARDS } = await import(at("data/cards.ts"));
const { heartsLeft } = await import(at("engine/engine.ts"));
const { stat } = await import(at("engine/stats.ts"));
function rng(seed: number) { let x = seed | 0 || 1; return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) / 4294967296; }; }
const N = Number(process.argv[2] ?? 20);
const MODE = process.argv[3] ?? "starter";
const bad: Record<string, number> = {}; const ex: Record<string, string> = {};
const note = (k: string, d: string) => { bad[k] = (bad[k] ?? 0) + 1; ex[k] ??= d; };
let finished = 0, stuck = 0, capped = 0, maxLevel = 0; const types: Record<string, number> = {};
const pool = (CARDS as any[]).filter((c) => ["champion","nomster","item","event","relic","transformation"].includes(c.type));
for (let g = 0; g < N; g++) {
  const r = rng(g * 7919 + 13);
  let decks = STARTERS.decks(), sectors = STARTERS.sectors(), bosses = STARTERS.bosses;
  if (MODE === "all") {
    const mk = () => { const d: string[] = []; while (d.length < 40) d.push(pool[Math.floor(r() * pool.length)].id); return d; };
    const secs = (CARDS as any[]).filter((c) => c.type === "sector").map((c) => c.id);
    const bs = (CARDS as any[]).filter((c) => c.type === "boss" && c.hearts && c.baseAP != null).map((c) => c.id);
    const pick5 = () => [...secs].sort(() => r() - 0.5).slice(0, 5);
    decks = [mk(), mk()]; sectors = [pick5(), pick5()]; bosses = [bs[Math.floor(r() * bs.length)], bs[Math.floor(r() * bs.length)]];
  }
  const setup = { seed: g + 1, names: ["A", "B"], decks, sectors, bosses };
  let s: any; const acts: any[] = [];
  try {
    s = Kernel.create(setup);
    const total = 80;
    let steps = 0;
    while (s.winner === null && steps < 700) {
      const legal = Kernel.legal(s);
      if (!legal.length) { stuck++; note("no legal action, game not over", `game ${g} phase ${s.phase} turn ${s.turn} combat ${!!s.combat} queue ${s.queue.length}`); break; }
      // bias: mostly progress, sometimes anything
      let a = legal[Math.floor(r() * legal.length)];
      if (r() < 0.25) a = legal.find((x: any) => x.type === "pass_phase" || x.type === "pass_combat") ?? a;
      if (a.type === "release" && r() < 0.97) a = legal.find((x: any) => x.type !== "release") ?? a;
      if (a.type === "mulligan" && legal.length > 1 && r() < 0.9) a = legal.find((x: any) => x.type !== "mulligan");
      types[a.type] = (types[a.type] ?? 0) + 1;
      const n = Kernel.apply(s, a);
      if (n === s) { note("legal action rejected", `game ${g} ${JSON.stringify(a)}`); break; }
      acts.push(a); s = n; steps++;
      // invariants
      let cnt = 0;
      for (const p of s.players) { cnt += p.deck.length + p.hand.length + p.discard.length;
        if (p.xp < 0 || p.xp > 5) note("XP out of 0..5", `game ${g} xp ${p.xp} after ${a.type}`);
        if (p.dpFree < 0 || p.dpFree > (p.dpMax ?? 5)) note("DP out of 0..Max", `game ${g} dp ${p.dpFree} after ${a.type}`);
        const held = s.inst.filter((i: any) => i.owner === p.id && i.loc === "nomster").reduce((t: number, i: any) => t + (card(i.cardId).dp ?? card(i.cardId).callingCost ?? 0), 0);
        if (held + p.dpFree !== (p.dpMax ?? 5) && !s.inst.some((i: any)=> (i.under??[]).length && i.loc==="nomster")) note("DP held + free != 5", `game ${g} held ${held} free ${p.dpFree} after ${JSON.stringify(a)}`);
      }
      for (const i of s.inst) { if (i.loc !== "boss") cnt += 1 + i.gear.length + (i.under?.length ?? 0);
        if (i.damage < 0) note("negative damage", `game ${g} ${card(i.cardId).name}`);
        if (heartsLeft(s, i) <= 0 && s.winner === null && !s.combat && !s.queue.length && !s.stack.length) note("body at 0 hearts survives", `game ${g} ${card(i.cardId).name} after ${JSON.stringify(a)}`);
        if (i.level > maxLevel) maxLevel = i.level;
        if (i.ap < 0) note("negative AP", `game ${g} ${card(i.cardId).name} after ${JSON.stringify(a)}`);
        const u = card(i.cardId).utility ?? 0; const used = i.gear.filter((x: any) => x.role !== "packed").length;
        if (used > u) note("more attached than Utility", `game ${g} ${card(i.cardId).name} holds ${i.gear.map((x:any)=>card(x.cardId).name+":"+x.role).join(", ")} with Utility ${u} after ${JSON.stringify(a)}`);
        if (i.loc === "nomster" && i.gear.some((x: any) => x.role === "equipped" && card(x.cardId).type === "item")) note("Nomster holds an Item", `game ${g} ${card(i.cardId).name}`);
        const names = s.inst.filter((o: any) => o.owner === i.owner && o.cardId === i.cardId && card(i.cardId).unique && o.loc!=="boss");
        if (names.length > 1) note("two copies of a Key card in play", `game ${g} ${card(i.cardId).name}`);
        if (i.loc === "nomster") { const same = s.inst.filter((o: any) => o.loc === "nomster" && o.owner === i.owner && o.space === i.space); if (same.length > 1) note("two Nomsters share a space", `game ${g}`); }
        if (i.loc==="party" && i.space === -1 && s.phase !== "party" && s.turn>1 && s.active!==i.owner) note("left at the Entrance over the opponent turn: " + (card(i.cardId).type) , `game ${g} ${card(i.cardId).name} ap ${i.ap} stunned ${i.stunned} resting ${i.resting}`);
      }
      if (cnt !== total) note("card count not conserved", `game ${g} count ${cnt} after ${JSON.stringify(a)}`);
    }
    if (s.winner !== null) finished++; else if (steps >= 700) capped++;
    const again = Kernel.replay(setup, acts);
    if (Kernel.hash(again) !== Kernel.hash(s)) note("replay hash differs", `game ${g}`);
  } catch (e: any) { note("exception: " + String(e.message).slice(0, 90), `game ${g} after ${JSON.stringify(acts[acts.length - 1])}\n${String(e.stack).split("\n").slice(1, 4).join("\n")}`); }
}
console.log(`${N} games (${MODE}): ${finished} finished, ${capped} hit the step cap, ${stuck} stuck; highest level seen ${maxLevel}`);
console.log(types);
for (const k of Object.keys(bad)) console.log(`!! ${k}: ${bad[k]}x  e.g. ${ex[k]}`);
