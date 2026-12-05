// How the AI (A1) plays against the first AI: per game, who won and how, and each side's actions by kind.
//   [STAGE=1|2] node --experimental-strip-types scripts/ai-diag.ts [games=20] [seed offset=0]
const at = (p: string) => new URL("../src/" + p, import.meta.url).href;
const { Kernel } = await import(at("engine/kernel.ts"));
const { randomSetup } = await import(at("engine/invariants.ts"));
const { pickAi, pickBasic, decider, TUNE } = await import(at("engine/ai.ts"));
// OFF=urgent,bold: those TUNE switches off for A1.
for (const k of (process.env.OFF ?? "").split(",").filter(Boolean)) (TUNE as Record<string, boolean>)[k] = false;
const { bossOf, currentHearts, partyOf } = await import(at("engine/query.ts"));
const N = Number(process.argv[2] ?? 20);
const OFF = Number(process.argv[3] ?? 0);
const STAGE = Number(process.env.STAGE ?? 3) as 1 | 2 | 3;
const KINDS = ["move", "attack", "rest", "call", "level_up", "lvl_resting", "attach", "call_event", "activate", "release", "pass_phase"];
const total = [new Map<string, number>(), new Map<string, number>()];
const res: Record<string, number> = {};
for (let g = OFF; g < OFF + N; g++) {
  const heur = (g % 2) as 0 | 1;
  let s = Kernel.create({ ...randomSetup(g, "starter"), ...(STAGE < 3 ? { stage: STAGE } : {}) });
  const count = [new Map<string, number>(), new Map<string, number>()];
  for (let n = 0; n < 4000 && s.winner === null; n++) {
    const who = decider(s);
    const a = who === heur ? pickAi(s) : pickBasic(s);
    if (!a) break;
    if (s.active === who && KINDS.includes(a.type)) count[who === heur ? 0 : 1]!.set(a.type, (count[who === heur ? 0 : 1]!.get(a.type) ?? 0) + 1);
    // Level-ups of a Resting Champion (owner ruling 2026-12-04: allowed), counted apart.
    if (a.type === "level_up" && s.inst.find((i) => i.id === a.instId)?.resting) count[who === heur ? 0 : 1]!.set("lvl_resting", (count[who === heur ? 0 : 1]!.get("lvl_resting") ?? 0) + 1);
    s = Kernel.apply(s, a);
  }
  const loser = s.winner === null ? null : ((s.winner ^ 1) as 0 | 1);
  const boss = loser === null ? null : bossOf(s, loser);
  const how = loser === null ? "none" : !boss || currentHearts(s, boss) <= 0 ? "Boss KO" : partyOf(s, loser).length === 0 ? "Party wipe" : "other";
  const won = s.winner === heur ? "A1" : s.winner === null ? "-" : "basic";
  const key = `${won} as ${heur === 0 ? "Ralph" : "Amos"} by ${how}`;
  res[key] = (res[key] ?? 0) + 1;
  for (const k of [0, 1]) for (const [t, v] of count[k]!) total[k]!.set(t, (total[k]!.get(t) ?? 0) + v);
  const fmt = (m: Map<string, number>) => KINDS.map((t) => `${t.replace("_phase", "").replace("level_up", "lvl").replace("call_event", "event")} ${m.get(t) ?? 0}`).join(" ");
  console.log(`g${g} A1=${heur === 0 ? "Ralph" : "Amos "} ${won.padEnd(5)} ${how.padEnd(10)} t${s.turn} | A1: ${fmt(count[0]!)} | basic: ${fmt(count[1]!)}`);
}
console.log(res);
console.log("per game, A1:", KINDS.map((t) => `${t} ${((total[0]!.get(t) ?? 0) / N).toFixed(1)}`).join(", "));
console.log("per game, basic:", KINDS.map((t) => `${t} ${((total[1]!.get(t) ?? 0) / N).toFixed(1)}`).join(", "));
