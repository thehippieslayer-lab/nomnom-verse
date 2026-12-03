// A4: balance between the starter decks, from AI-against-AI games (A1 on both seats, seats swapped every game).
//   node --experimental-strip-types scripts/balance-report.ts [games=100] > docs/nomnom/BALANCE.md
// Reports each deck's wins (by seat), how games end and how long they last, the cards the winner played much more
// often than the loser, and the cards never played. Card faces are shown from public/cards.
const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { Kernel } = await import(at("engine/kernel.ts"));
const { pickAi, decider } = await import(at("engine/ai.ts"));
const { card } = await import(at("data/cards.ts"));
const { bossOf, currentHearts, partyOf } = await import(at("engine/query.ts"));
const { STARTER_DECKS } = await import(at("data/deckbook.ts"));

const N = Number(process.argv[2] ?? 100);
const [ralph, amos] = STARTER_DECKS;
type Tally = { wins: number; winsFirst: number; gamesFirst: number; games: number };
const tally: Record<string, Tally> = { [ralph.name]: { wins: 0, winsFirst: 0, gamesFirst: 0, games: 0 }, [amos.name]: { wins: 0, winsFirst: 0, gamesFirst: 0, games: 0 } };
const ends: Record<string, number> = {};
let turns = 0;
let unfinished = 0;
// For each card: games it was played in by the eventual winner, and by the loser.
const byWinner = new Map<string, number>();
const byLoser = new Map<string, number>();
const everPlayed = new Set<string>();
const t0 = Date.now();

for (let g = 0; g < N; g++) {
  const swap = g % 2 === 1;
  const decks = swap ? [amos, ralph] : [ralph, amos];
  let s = Kernel.create({ seed: 1000 + g, names: ["A", "B"], decks: [[...decks[0].cards], [...decks[1].cards]], sectors: [[...decks[0].sectors], [...decks[1].sectors]], bosses: [decks[0].boss, decks[1].boss] });
  const played: [Set<string>, Set<string>] = [new Set(), new Set()];
  for (let n = 0; n < 3000 && s.winner === null; n++) {
    const who = decider(s);
    const a = pickAi(s);
    if (!a) break;
    if ("cardId" in a && ["call", "attach", "transform", "call_event", "call_relic"].includes(a.type)) played[who].add(card(a.cardId as string).name);
    s = Kernel.apply(s, a);
  }
  for (const d of decks) tally[d.name]!.games++;
  tally[decks[s.first ?? 0]!.name]!.gamesFirst++;
  if (s.winner === null) {
    unfinished++;
    continue;
  }
  turns += s.turn;
  const w = decks[s.winner]!;
  tally[w.name]!.wins++;
  if (s.first === s.winner) tally[w.name]!.winsFirst++;
  // How it ended, read from the board: the loser's Boss at 0 hearts (or gone), or their Party empty.
  const loser = (s.winner ^ 1) as 0 | 1;
  const boss = bossOf(s, loser);
  const how = !boss || currentHearts(s, boss) <= 0 ? "Boss KO" : partyOf(s, loser).length === 0 ? "Party wipe" : "other";
  ends[how] = (ends[how] ?? 0) + 1;
  for (const c of played[s.winner]) (byWinner.set(c, (byWinner.get(c) ?? 0) + 1), everPlayed.add(c));
  for (const c of played[s.winner ^ 1]) (byLoser.set(c, (byLoser.get(c) ?? 0) + 1), everPlayed.add(c));
  if ((g + 1) % 10 === 0) process.stderr.write(`${g + 1} games…\n`);
}

const finished = N - unfinished;
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "–");
const face = (name: string) => {
  const c = [ralph, amos].flatMap((d) => d.cards).map((id) => card(id)).find((x) => x.name === name);
  return c ? `<img src="../../public${c.art}" alt="${name}" width="90">` : "";
};
const decisive = [...new Set([...byWinner.keys(), ...byLoser.keys()])]
  .map((c) => ({ c, w: byWinner.get(c) ?? 0, l: byLoser.get(c) ?? 0 }))
  .filter((x) => x.w + x.l >= Math.max(4, finished / 10))
  .map((x) => ({ ...x, lean: (x.w - x.l) / (x.w + x.l) }))
  .sort((a, b) => b.lean - a.lean);
const inDecks = [...new Set([ralph, amos].flatMap((d) => d.cards).map((id) => card(id).name))];
const never = inDecks.filter((n) => !everPlayed.has(n));

const out: string[] = [];
out.push(`# Balance report: the starter decks`, ``);
out.push(`${N} games between the two starter decks, the AI (A1, "Normal") on both seats, seats swapped every game (seeds 1000–${999 + N}); made ${new Date().toISOString().slice(0, 10)} by \`scripts/balance-report.ts\` in ${Math.round((Date.now() - t0) / 60000)} min. The AI is not a strong player, so these numbers describe how the decks fare in its hands, not between skilled players.`, ``);
out.push(`## Wins`, ``, `| Deck | Wins | When it went first |`, `|---|---|---|`);
for (const [name, t] of Object.entries(tally)) out.push(`| ${name} | ${t.wins} of ${finished} (${pct(t.wins, finished)}) | ${t.winsFirst} of ${t.gamesFirst} games it went first |`);
out.push(``, `Games: ${finished} finished${unfinished ? `, ${unfinished} unfinished after 3,000 actions` : ""}; ${(turns / Math.max(1, finished)).toFixed(1)} turns on average.`, ``);
out.push(`How they ended: ${Object.entries(ends).map(([k, v]) => `${k} ${v} (${pct(v, finished)})`).join(", ")}.`, ``);
out.push(`## Cards that lean toward winning`, ``, `Played in a game by the winner much more often than by the loser (each card counted once a game). A lean near +100% means the side that played it nearly always won; it can be cause or sign.`, ``);
out.push(`| Card | | Played by the winner | by the loser | Lean |`, `|---|---|---|---|---|`);
for (const x of decisive.slice(0, 8)) out.push(`| ${x.c} | ${face(x.c)} | ${x.w} | ${x.l} | ${x.lean >= 0 ? "+" : ""}${Math.round(x.lean * 100)}% |`);
out.push(``, `## Cards that lean toward losing`, ``, `| Card | | Played by the winner | by the loser | Lean |`, `|---|---|---|---|---|`);
for (const x of decisive.slice(-6).reverse()) out.push(`| ${x.c} | ${face(x.c)} | ${x.w} | ${x.l} | ${Math.round(x.lean * 100)}% |`);
out.push(``, `## Cards the AI never played`, ``, never.length ? never.map((n) => `- ${n}`).join("\n") : "None: every card in the two decks was played at least once.", ``);
out.push(`## Reading it`, ``, `- NomNom is mostly skill, knowing how to use your cards, with some chance and luck (owner, 2026-12-03). So these numbers say more about how well the AI plays each deck than about the decks.`, `- A large gap between the decks may be the decks, or the AI playing one deck worse than the other. The first AI (\`pickBasic\`) gave Amos 179 of 200 against Ralph; compare.`, `- "Never played" may mean a card the AI does not value, not a weak card.`, `- Run it again with more games for steadier numbers: \`node --experimental-strip-types scripts/balance-report.ts 200 > docs/nomnom/BALANCE.md\`.`);
console.log(out.join("\n"));
