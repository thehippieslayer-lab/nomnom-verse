// Why does a TUNE change win or lose? Plays the changed AI ("on") against the AI without it ("off"), seats and decks
// swapped, and at every decision of the "on" side asks both versions what they would do there. Reports:
//   - where they disagree, by kind ("on" Attacks where "off" Rests…), and how those games ended;
//   - for each Party member "on" loses: where it stood (own Sector or the enemy's), Resting or not, its hearts before;
//   - the first few disagreements of each lost game, in words (the AI log's reasons for both choices).
//   [STAGE=1|2] node --experimental-strip-types scripts/ai-why.ts <switch[,switch]> [games=6] [seed offset=0] > why.md
const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { Kernel } = await import(at("engine/kernel.ts"));
const { decide, decider, TUNE } = await import(at("engine/ai.ts"));
const { describeAction } = await import(at("engine/debug.ts"));
const { sectorOf } = await import(at("engine/board.ts"));
const { currentHearts } = await import(at("engine/query.ts"));
const { card } = await import(at("data/cards.ts"));
const { STARTER_DECKS } = await import(at("data/deckbook.ts"));
const keys = (process.argv[2] ?? "bold").split(",") as (keyof typeof TUNE)[];
const N = Number(process.argv[3] ?? 6);
const OFF = Number(process.argv[4] ?? 0);
const STAGE = Number(process.env.STAGE ?? 3) as 1 | 2 | 3;
const set = (v: boolean) => { for (const k of keys) (TUNE as Record<string, boolean>)[k] = v; };
const [ra, am] = STARTER_DECKS;
const kinds = new Map<string, [number, number]>(); // "on did / off would" -> [in games on won, in games on lost]
const falls: string[] = [];
const stories: string[] = [];
let won = 0, lost = 0, none = 0;
for (let g = OFF; g < OFF + N; g++) {
  const d = g % 2 ? [am!, ra!] : [ra!, am!];
  const onSeat = ((g >> 1) % 2) as 0 | 1;
  let s = Kernel.create({ ...(STAGE < 3 ? { stage: STAGE } : {}), seed: 9500 + g, names: ["A", "B"], decks: [[...d[0].cards], [...d[1].cards]], sectors: [[...d[0].sectors], [...d[1].sectors]], bosses: [d[0].boss, d[1].boss] });
  const diffs: string[] = [];
  const story: string[] = [];
  const gameFalls: string[] = [];
  for (let n = 0; n < 3000 && s.winner === null; n++) {
    const who = decider(s);
    set(who === onSeat);
    const mine = decide("normal", s);
    if (!mine.action) break;
    if (who === onSeat && mine.note && s.active === onSeat) {
      set(false);
      const other = decide("normal", s);
      if (other.action && JSON.stringify(other.action) !== JSON.stringify(mine.action)) {
        diffs.push(`${mine.action.type} / ${other.action.type}`);
        if (story.length < 6) story.push(`  - T${s.turn}: **on** ${mine.note.did} (${mine.note.why.slice(0, 2).join("; ")}) — **off** would ${other.note ? other.note.did + " (" + other.note.why.slice(0, 2).join("; ") + ")" : describeAction(s, other.action)}`);
      }
    }
    // The "on" side's Party members, before the action: who falls?
    const before = s.inst.filter((i) => i.owner === onSeat && i.loc === "party").map((i) => ({ id: i.id, name: card(i.cardId).name, hearts: currentHearts(s, i), resting: i.resting, enemySector: sectorOf(s, i)?.owner === (onSeat ^ 1) }));
    set(who === onSeat);
    s = Kernel.apply(s, mine.action);
    for (const b of before) if (!s.inst.some((i) => i.id === b.id && i.loc === "party")) gameFalls.push(`${b.name} (T${s.turn}, ${b.hearts} hearts before, ${b.resting ? "Resting" : "awake"}, in ${b.enemySector ? "the enemy's Sector" : "its own Sector"}, by ${describeAction(s, mine.action).slice(0, 50)})`);
  }
  const res = s.winner === null ? "unfinished" : s.winner === onSeat ? "won" : "lost";
  if (res === "won") won++; else if (res === "lost") lost++; else none++;
  for (const k of diffs) { const e = kinds.get(k) ?? [0, 0]; if (res === "won") e[0]++; else e[1]++; kinds.set(k, e); }
  falls.push(`- Game ${g} (${d[onSeat]!.name}, ${res}, turn ${s.turn}): ${gameFalls.length ? gameFalls.join("; ") : "lost no Party member"}`);
  if (res !== "won") stories.push(`### Game ${g}: ${d[onSeat]!.name}, ${res}\n${story.join("\n")}`);
  process.stderr.write(`game ${g}: ${res}\n`);
}
console.log(`# Why: ${keys.join("+")} on against off${STAGE < 3 ? `, rules stage ${STAGE}` : ""}\n\n${N} games: on won ${won}, lost ${lost}, ${none} unfinished.\n`);
console.log(`## Where the two versions choose differently (on did / off would), in games on won and in games it did not\n`);
for (const [k, [w, l]] of [...kinds].sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).slice(0, 15)) console.log(`- ${k}: ${w} / ${l}`);
console.log(`\n## The Party members on lost\n\n${falls.join("\n")}\n`);
console.log(`## The first disagreements in the games on did not win\n\n${stories.join("\n\n")}`);
