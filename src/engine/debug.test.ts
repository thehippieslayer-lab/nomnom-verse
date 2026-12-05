import assert from "node:assert/strict";
import { test } from "node:test";
import { AMOS_BOSS, AMOS_DECK, AMOS_SECTORS, RALPH_BOSS, RALPH_DECK, RALPH_SECTORS } from "../data/decks.ts";
import { describeAction, snapshot } from "./debug.ts";
import { Kernel } from "./kernel.ts";
import type { GameAction } from "./types.ts";

test("every legal action has a readable line", () => {
  let s = Kernel.create({
    seed: 1,
    names: ["Ralph", "Amos"],
    decks: [RALPH_DECK.slice(), AMOS_DECK.slice()],
    sectors: [RALPH_SECTORS.slice(), AMOS_SECTORS.slice()],
    bosses: [RALPH_BOSS, AMOS_BOSS],
  });
  for (let n = 0; n < 12; n++) {
    const legal = Kernel.legal(s);
    assert.ok(legal.length > 0, s.phase);
    for (const a of legal) {
      const line = describeAction(s, a);
      assert.ok(line.length > 0, a.type);
      assert.equal(line.includes("undefined"), false, line);
    }
    const text = snapshot(s);
    assert.ok(text.includes(s.phase));
    s = Kernel.apply(s, legal[0]!);
  }
});

test("named actions say who", () => {
  const samples: GameAction[] = [
    { type: "pass_combat" },
    { type: "choose", index: 0 },
    { type: "swap", instId: "ralph", cardId: "ks-bs-94", with: "ks-bs-96" },
    { type: "release", instId: "ralph", cardId: "ks-bs-88" },
    { type: "release", instId: "ralph" },
    { type: "activate", instId: "ralph", cardId: "ks-bs-88" },
  ];
  const s = Kernel.create({
    seed: 1,
    names: ["Ralph", "Amos"],
    decks: [["ks-bs-1"], ["ks-bs-1"]],
    sectors: [RALPH_SECTORS.slice(), AMOS_SECTORS.slice()],
    bosses: [RALPH_BOSS, AMOS_BOSS],
  });
  s.inst.push({
    id: "ralph",
    cardId: "ks-bs-1",
    owner: 0,
    loc: "party",
    slot: 0,
    space: 0,
    hearts: 8,
    damage: 0,
    ap: 3,
    resting: false,
    level: 0,
    stunned: false,
    gear: [{ id: "g1", cardId: "ks-bs-88", owner: 0, role: "equipped" }],
    attackedThisTurn: false,
    attacksDeclared: 0,
    enteredThisTurn: false,
  });
  s.queue = [{ who: 1, prompt: "Yokey", options: [{ label: "Attach Yokey to Ralph Branch", value: "yes" }, { label: "Decline", value: null }], then: { do: "yokey", ctx: {} } }];
  const lines = samples.map((a) => describeAction(s, a));
  assert.deepEqual(lines, [
    "Pass combat",
    "Attach Yokey to Ralph Branch",
    "Swap Feather Wings for Rocket Pack on Ralph Branch",
    "Release Med-kit from Ralph Branch",
    "Release Ralph Branch",
    "Activate Med-kit on Ralph Branch",
  ]);
});
