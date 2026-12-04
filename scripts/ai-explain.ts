// The AI's log for a whole game: every decision it makes, why, what it set up, and what it passed over.
//   [STAGE=1|2] node --experimental-strip-types scripts/ai-explain.ts [game=0] [A level=normal] [B level=normal] > log.txt
// Levels: easy, normal, hard. Starter decks: Ralph's in seat A, Amos's in seat B.
const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { Kernel } = await import(at("engine/kernel.ts"));
const { randomSetup } = await import(at("engine/invariants.ts"));
const { decide, decider } = await import(at("engine/ai.ts"));
const g = Number(process.argv[2] ?? 0);
const levels = [process.argv[3] ?? "normal", process.argv[4] ?? "normal"] as const;
const STAGE = Number(process.env.STAGE ?? 3) as 1 | 2 | 3;
let s = Kernel.create({ ...randomSetup(g, "starter"), ...(STAGE < 3 ? { stage: STAGE } : {}) });
const names = ["Ralph (A)", "Amos (B)"];
console.log(`# AI log: game ${g}, ${STAGE === 1 ? "Basics" : STAGE === 2 ? "Sectors" : "Full game"}; A ${levels[0]}, B ${levels[1]}\n`);
let turn = -1;
for (let n = 0; n < 4000 && s.winner === null; n++) {
  const who = decider(s);
  const { action, note } = decide(levels[who] as "easy" | "normal" | "hard", s, 500);
  if (!action) break;
  if (note) {
    if (s.turn !== turn) {
      turn = s.turn;
      console.log(`## Turn ${turn}: ${names[s.active]}`);
    }
    console.log(`- **${names[who]}: ${note.did}.** ${note.why.join("; ")}.${note.next ? ` Then: ${note.next}.` : ""}`);
    if (note.passed.length) console.log(`  - Passed over: ${note.passed.map((p) => `${p.did} (${p.by > 0.05 ? `−${p.by}` : "as good"})`).join(", ")}`);
  }
  s = Kernel.apply(s, action);
}
console.log(`\nWinner: ${s.winner === null ? "none" : names[s.winner]}, turn ${s.turn}. ${s.log.slice(-1)[0]}`);
