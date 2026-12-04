// A/B: the AI (A1) with one TUNE switch on against itself with it off, starter decks, seats and decks swapped.
//   node --experimental-strip-types scripts/ai-ab.ts [games=60] [switch=gearByCost] [seed offset=0]
// Also counts the cards each version played, to see what a change makes it use.
const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { Kernel } = await import(at("engine/kernel.ts"));
const { pickAi, decider, TUNE } = await import(at("engine/ai.ts"));
const { card } = await import(at("data/cards.ts"));
const { STARTER_DECKS } = await import(at("data/deckbook.ts"));
const N = Number(process.argv[2] ?? 60);
// Several switches together: plan,lasting
const keys = (process.argv[3] ?? "gearByCost").split(",") as (keyof typeof TUNE)[];
const key = keys.join("+");
// A third number moves the seeds, to split a long run over several processes.
// STAGE=1|2: only that much of the game on (rules stages).
const STAGE = Number(process.env.STAGE ?? 3) as 1 | 2 | 3;
const SEED = 7000 + Number(process.argv[4] ?? 0);
const [ra, am] = STARTER_DECKS;
let on = 0, off = 0, none = 0;
/** Wins of the new version by the deck it had. */
const byDeck: Record<string, [number, number]> = {};
const played: [Map<string, number>, Map<string, number>] = [new Map(), new Map()];
for (let g = 0; g < N; g++) {
  // Four games a block: both deck orders, the new version in either seat.
  const d = g % 2 ? [am, ra] : [ra, am];
  const newSeat = ((g >> 1) % 2) as 0 | 1;
  let s = Kernel.create({ ...(STAGE < 3 ? { stage: STAGE } : {}), seed: SEED + (g >> 2), names: ["A", "B"], decks: [[...d[0].cards], [...d[1].cards]], sectors: [[...d[0].sectors], [...d[1].sectors]], bosses: [d[0].boss, d[1].boss] });
  for (let n = 0; n < 3000 && s.winner === null; n++) {
    const who = decider(s);
    for (const k of keys) TUNE[k] = who === newSeat;
    const a = pickAi(s);
    if (!a) break;
    if ("cardId" in a && ["attach", "call_event", "call_relic", "transform"].includes(a.type)) { const m = played[who === newSeat ? 0 : 1]; const nm = card(a.cardId as string).name; m.set(nm, (m.get(nm) ?? 0) + 1); }
    s = Kernel.apply(s, a);
  }
  if (s.winner === null) none++; else if (s.winner === newSeat) on++; else off++;
  const nd = d[newSeat]!.name;
  byDeck[nd] ??= [0, 0];
  if (s.winner !== null) byDeck[nd]![s.winner === newSeat ? 0 : 1]++;
  if ((g + 1) % 10 === 0) console.log(`${g + 1} games: ${key} on ${on}, off ${off}, unfinished ${none}`);
}
for (const k of keys) TUNE[k] = true;
console.log(`${key}: on won ${on}, off won ${off}, ${none} unfinished, of ${N}`);
console.log("on, by its deck (won-lost):", Object.entries(byDeck).map(([k, [w, l]]) => `${k} ${w}-${l}`).join(", "));
const names = [...new Set([...played[0].keys(), ...played[1].keys()])].sort();
console.log("non-body cards played (on / off):", names.map((n) => `${n} ${played[0].get(n) ?? 0}/${played[1].get(n) ?? 0}`).join(", "));
