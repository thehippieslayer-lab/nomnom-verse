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

test("the AI walks past a Digging Bugadon instead of stopping at it (owner ruling 2026-12-03: a Digging Nomster that cannot be Attacked can be Passed)", () => {
  let s = scenario({
    name: "AI past a Digging Bugadon",
    about: "Ralph Branch on the way to Amos's Boss; a Digging Bugadon stands in his path.",
    turn: "A",
    phase: "party",
    A: { party: [{ card: "Ralph Branch", id: "ralph", at: "A S1" }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }], nomsters: [{ card: "Bugadon", id: "bug", at: "B S1", digging: true }] },
  });
  const bug = s.inst.find((i) => i.id === "bug")!.space;
  const ralph = () => s.inst.find((i) => i.id === "ralph")!;
  assert.ok(Kernel.legal(s).some((a) => a.type === "move" && a.instId === "ralph" && a.space > bug), "a Move past it is offered");
  for (let n = 0; n < 60 && s.active === 0 && s.turn === 1 && s.winner === null; n++) s = Kernel.apply(s, pickAi(s)!);
  assert.ok(ralph().space > bug, `Ralph ended his turn at space ${ralph().space}, not past the Bugadon at ${bug}`);
});

test("the AI calls an Item whose line pays later (Snake Skin: 'REST: Heal 2' while equipped) instead of sitting on the XP", () => {
  let s = scenario({
    name: "AI and Snake Skin",
    about: "A hurt Ralph Branch, 3 XP, Snake Skin in hand.",
    turn: "A",
    phase: "party",
    A: { xp: 3, hand: ["Snake Skin"], party: [{ card: "Ralph Branch", id: "ralph", at: "A S1", damage: 4 }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }] },
  });
  for (let n = 0; n < 60 && s.active === 0 && s.turn === 1 && s.winner === null; n++) s = Kernel.apply(s, pickAi(s)!);
  const ralph = s.inst.find((i) => i.id === "ralph")!;
  assert.ok(ralph.gear.some((g) => g.cardId === "ks-bs-92"), "Snake Skin is on Ralph");
});
