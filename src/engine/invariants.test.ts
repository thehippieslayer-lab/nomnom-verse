// K11: the kernel's invariants (ENGINE_BLUEPRINT §11) on a few random games, on every `npm run check`.
// The 1,000-game run is `node --experimental-strip-types scripts/kernel-invariants.ts 1000`.
import assert from "node:assert/strict";
import { test } from "node:test";
import { playChecked, randomSetup } from "./invariants.ts";

for (const mode of ["starter", "all"] as const) {
  test(`invariants hold on random ${mode === "starter" ? "starter-deck" : "whole-set"} games (§11)`, () => {
    for (let g = 0; g < 3; g++) {
      const { violations } = playChecked(randomSetup(g, mode), 250, 1000 + g);
      assert.deepEqual(violations.slice(0, 3), [], `game ${g}`);
    }
  });
}
