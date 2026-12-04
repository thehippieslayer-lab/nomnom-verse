// P2: a saved match (its start and its actions) replays to exactly the same game: the kernel is deterministic.
import assert from "node:assert/strict";
import { test } from "node:test";
import { isMatchRecord, matchRecord } from "../data/matches.ts";
import { pickAi } from "./ai.ts";
import { randomSetup } from "./invariants.ts";
import { Kernel } from "./kernel.ts";
import type { GameAction } from "./types.ts";

test("a saved match replays to the same state, every step (random whole-set games)", () => {
  for (let g = 0; g < 3; g++) {
    const start = Kernel.create(randomSetup(g + 40, g ? "all" : "starter"));
    const actions: GameAction[] = [];
    let s = start;
    const hashes = [Kernel.hash(s)];
    for (let n = 0; n < 120 && s.winner === null; n++) {
      const a = n % 2 ? pickAi(s) : Kernel.legal(s)[n % Kernel.legal(s).length];
      if (!a) break;
      actions.push(a);
      s = Kernel.apply(s, a);
      hashes.push(Kernel.hash(s));
    }
    // Saved as a file would be: through JSON and back.
    const r = JSON.parse(JSON.stringify(matchRecord(start, actions, "test")));
    assert.ok(isMatchRecord(r));
    let t = r.start;
    assert.equal(Kernel.hash(t), hashes[0]);
    r.actions.forEach((a: GameAction, k: number) => {
      t = Kernel.apply(t, a);
      assert.equal(Kernel.hash(t), hashes[k + 1], `game ${g}, step ${k + 1}`);
    });
  }
});
