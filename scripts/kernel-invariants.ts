// K11: the kernel's invariants (ENGINE_BLUEPRINT §11) on many random games.
//   node --experimental-strip-types scripts/kernel-invariants.ts [games=1000] [starter|all|both=both] [steps=600]
// Prints a summary and one line per broken invariant with its first example; exits 1 if any broke.
const { playChecked, randomSetup } = await import(new URL("../src/engine/invariants.ts", import.meta.url).href);
const N = Number(process.argv[2] ?? 1000);
const which = process.argv[3] ?? "both";
const STEPS = Number(process.argv[4] ?? 600);
const modes = which === "both" ? ["starter", "all"] : [which];
const broken: Record<string, { n: number; first: string }> = {};
const used: Record<string, number> = {};
let finished = 0, played = 0, steps = 0;
const t0 = Date.now();
for (let g = 0; g < N; g++) {
  const mode = modes[g % modes.length];
  const r = playChecked(randomSetup(g, mode), STEPS, 1000 + g);
  played++; steps += r.steps; if (r.finished) finished++;
  for (const [k, v] of Object.entries(r.actions)) used[k] = (used[k] ?? 0) + (v as number);
  for (const v of r.violations) (broken[v.rule] ??= { n: 0, first: `game ${g} (${mode}): ${v.detail}` }).n++;
  if ((g + 1) % 100 === 0) console.log(`${g + 1} games, ${Math.round((Date.now() - t0) / 1000)}s`);
}
console.log(`${played} games (${modes.join(" + ")}), ${steps} actions, ${finished} finished, ${Math.round((Date.now() - t0) / 1000)}s`);
console.log(JSON.stringify(used));
for (const [k, v] of Object.entries(broken)) console.log(`!! ${k}: ${v.n}x, e.g. ${v.first}`);
if (Object.keys(broken).length) process.exitCode = 1;
else console.log("All invariants held.");
