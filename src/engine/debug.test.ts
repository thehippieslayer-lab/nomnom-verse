import assert from "node:assert/strict";
import { test } from "node:test";
import { HUNGER_BOSS, HUNGER_DECK, HUNGER_SECTORS, HUNTERS_BOSS, HUNTERS_DECK, HUNTERS_SECTORS } from "../data/cards.ts";
import { describeAction, snapshot } from "./debug.ts";
import { Kernel } from "./kernel.ts";
import type { GameAction } from "./types.ts";

test("every legal action has a readable line", () => {
  let s = Kernel.create({
    seed: 1,
    names: ["Hunters", "Hunger"],
    decks: [HUNTERS_DECK.slice(), HUNGER_DECK.slice()],
    sectors: [HUNTERS_SECTORS.slice(), HUNGER_SECTORS.slice()],
    bosses: [HUNTERS_BOSS, HUNGER_BOSS],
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
    { type: "yokey_attach" },
    { type: "decline" },
    { type: "swap", instId: "ralph", cardId: "ks-bs-94", to: "packed" },
    { type: "release", instId: "ralph", cardId: "ks-bs-88" },
    { type: "release", instId: "ralph" },
    { type: "activate", instId: "ralph", cardId: "ks-bs-88" },
  ];
  const s = Kernel.create({
    seed: 1,
    names: ["Hunters", "Hunger"],
    decks: [["ks-bs-1"], ["ks-bs-1"]],
    sectors: [HUNTERS_SECTORS.slice(), HUNGER_SECTORS.slice()],
    bosses: [HUNTERS_BOSS, HUNGER_BOSS],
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
    attached: ["ks-bs-88"],
    packed: [],
    attackedThisTurn: false,
    attacksDeclared: 0,
    enteredThisTurn: false,
  });
  const lines = samples.map((a) => describeAction(s, a));
  assert.deepEqual(lines, [
    "Pass combat",
    "Attach Yokey",
    "Decline",
    "Swap Feather Wings to packed on Ralph Branch",
    "Release Medkit from Ralph Branch",
    "Release Ralph Branch",
    "Activate Medkit on Ralph Branch",
  ]);
});
