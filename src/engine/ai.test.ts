// A1: the heuristic player reads only its view, answers every decision, and takes what the board offers.
import assert from "node:assert/strict";
import { test } from "node:test";
import { decider, pickAi } from "./ai.ts";
import { randomSetup } from "./invariants.ts";
import { Kernel } from "./kernel.ts";
import { scenario } from "./scenario.ts";
import type { GameState } from "./types.ts";

/** The same game, with everything the decider cannot see changed: the other hand, both decks' order, the dice seed. */
function hiddenChanged(s: GameState): GameState {
  const t = structuredClone(s);
  const me = decider(s);
  const other = t.players[me ^ 1]!;
  const pool = [...other.deck, ...other.hand];
  // Another hand of the same size, from the cards they hold or could draw.
  other.hand = pool.slice(-other.hand.length || pool.length).slice(0, other.hand.length);
  other.deck = pool.slice(0, other.deck.length).reverse();
  t.players[me]!.deck.reverse();
  t.seed = s.seed ^ 0x5bd1e995;
  return t;
}

test("A1 picks the same action whatever it cannot see (K12: it reads its view only)", () => {
  let checked = 0;
  for (let g = 0; g < 1; g++) {
    let s = Kernel.create(randomSetup(g, "starter"));
    for (let n = 0; n < 120 && s.winner === null; n++) {
      const a = pickAi(s);
      assert.ok(a, `game ${g}, action ${n}: an action`);
      if (s.revealed && n % 3 === 0) {
        assert.deepEqual(pickAi(hiddenChanged(s)), a, `game ${g}, action ${n}`);
        checked++;
      }
      s = Kernel.apply(s, a);
    }
  }
  assert.ok(checked > 20, `${checked} positions compared`);
});

test("A1 answers every decision in whole-set games (it never stalls on a kind of choice)", () => {
  const kinds = new Set<string>();
  for (let g = 0; g < 2; g++) {
    let s = Kernel.create(randomSetup(g + 10, "all"));
    for (let n = 0; n < 120 && s.winner === null; n++) {
      const a = pickAi(s);
      assert.ok(a, `game ${g}, action ${n}: ${s.phase} has no answer`);
      kinds.add(a.type);
      const next = Kernel.apply(s, a);
      assert.notEqual(next, s, `game ${g}, action ${n}: ${JSON.stringify(a)} changed nothing`);
      s = next;
    }
  }
  // Attacks are checked on a board made for one (below).
  for (const k of ["choose", "move", "call", "pass_phase"]) assert.ok(kinds.has(k), `it played a ${k}`);
});

test("A1 takes a KO in reach instead of passing (Zoe Branch on a 2-heart Bugadon in her Sector)", () => {
  const s = scenario({
    name: "a KO in reach",
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1", level: 1 }] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Bugadon", id: "bug", at: "B S1" }] },
  });
  assert.deepEqual(pickAi(s), { type: "attack", instId: "zoe", targetId: "bug" });
});
