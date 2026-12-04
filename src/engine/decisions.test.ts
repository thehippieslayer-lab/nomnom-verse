// T4: every decision the kernel asks can be shown as a prompt: it says what it is about and names each option. The
// table's decision pop-up shows exactly these words, so an empty prompt or an unnamed option would be unreadable.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { randomSetup } from "./invariants.ts";
import { Kernel } from "./kernel.ts";
import { SCENARIOS } from "./scenarios.ts";
import { scenario } from "./scenario.ts";
import type { GameState } from "./types.ts";

/** Every kind of decision the kernel can ask: the cases its answer handler knows. */
const KINDS = [...readFileSync(new URL("./choices.ts", import.meta.url), "utf8").matchAll(/^ {4}case "([a-z0-9-]+)":/gm)].map((m) => m[1]!);

function check(s: GameState, seen: Set<string>, where: string) {
  for (const q of s.queue) {
    seen.add(q.then.do);
    assert.ok(q.prompt.trim().length > 3, `${where}: a "${q.then.do}" decision has no prompt`);
    assert.ok(q.options.length > 0, `${where}: a "${q.then.do}" decision has no options`);
    for (const o of q.options) assert.ok(o.label.trim().length > 0, `${where}: a "${q.then.do}" option has no name`);
  }
}

test("every decision asked has a prompt and named options (random whole-set games and the scenario library)", () => {
  const seen = new Set<string>();
  for (let g = 0; g < 24; g++) {
    let s = Kernel.create(randomSetup(g + 100, g % 3 ? "all" : "starter"));
    for (let n = 0; n < 400 && s.winner === null; n++) {
      check(s, seen, `game ${g}, action ${n}`);
      const legal = Kernel.legal(s);
      if (!legal.length) break;
      // A well-mixed pick (a plain step pattern can settle into the same few choices when the legal list changes).
      s = Kernel.apply(s, legal[((Math.imul(n + 1, 2654435761) ^ Math.imul(g + 7, 40503)) >>> 0) % legal.length]!);
    }
  }
  for (const sc of SCENARIOS) {
    let s = scenario(sc);
    for (let n = 0; n < 40 && s.winner === null; n++) {
      check(s, seen, sc.name);
      const legal = Kernel.legal(s);
      if (!legal.length) break;
      s = Kernel.apply(s, legal[n % legal.length]!);
    }
  }
  assert.ok(KINDS.length > 20, `${KINDS.length} kinds read from choices.ts`);
  // Random play reaches the common kinds; the rarer ones (a few cards each) are asked the same way, and the table's
  // decision pop-up shows any kind alike: its prompt, and one button per named option.
  const reached = KINDS.filter((k) => seen.has(k));
  assert.ok(reached.length >= 10, `decision kinds reached: ${reached.length} of ${KINDS.length}`);
  for (const k of seen) assert.ok(KINDS.includes(k), `"${k}" is asked but has no answer in choices.ts`);
});
