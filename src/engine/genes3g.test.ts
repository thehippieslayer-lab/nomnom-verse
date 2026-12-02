// Phase 3g: the Digger and Imposing genes (rulebook p.23-24). Each test names the line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { stat } from "./stats.ts";
import { act, by, fight, inst, pinDice } from "./testkit.ts";
import type { GameState } from "./types.ts";

function settle(s: GameState): GameState {
  while (s.combat && !s.queue.length) s = act(s, { type: "pass_combat" });
  return s;
}

test("Imposing (p.24) — 1 AOE Damage to other Locals each time this card resolves an Action: an Attack (Asterex)", () => {
  const s0 = fight(inst({ id: "x", cardId: "ks-bs-17", owner: 0, loc: "boss", space: 9, hearts: 15, ap: 2 }), inst({ id: "r", cardId: "ks-bs-3", owner: 1, space: 9, hearts: 30 }));
  s0.phase = "nomster";
  s0.inst.push(inst({ id: "w", cardId: "ks-bs-12", owner: 1, slot: 1, space: 9, hearts: 30 }), inst({ id: "f", cardId: "ks-bs-14", owner: 1, slot: 2, space: 5, hearts: 30 }));
  const pow = stat(s0, by(s0, "x")!, "power", by(s0, "r")!);
  pinDice(s0, 1, 1);
  const s = settle(act(s0, { type: "attack", instId: "x", targetId: "r" }));
  assert.equal(by(s, "r")!.damage, pow + 1, "the target takes the Attack, then 1 AOE as another Local");
  assert.equal(by(s, "w")!.damage, 1, "another Local takes 1");
  assert.equal(by(s, "f")!.damage, 0, "not a card in another Sector");
  assert.equal(by(s, "x")!.damage, 0, "not Asterex itself");
});

test("Imposing — an Activate resolving sets it off too (The Dawn Tree's Rejuvenate)", () => {
  const s0 = fight(inst({ id: "t", cardId: "ks-bs-20", owner: 0, loc: "boss", space: 9, hearts: 15, ap: 2 }), inst({ id: "r", cardId: "ks-bs-3", owner: 1, space: 9, hearts: 30 }));
  s0.phase = "nomster";
  let s = act(s0, { type: "activate", instId: "t", cardId: "ks-bs-20" });
  while (s.queue.length) s = act(s, { type: "choose", index: 0 });
  assert.equal(by(s, "r")!.damage, 1);
});

test("Imposing — nothing when the Action is cancelled (Evasive Maneuvers)", () => {
  // Ziegler at Lvl.1 has Evasive Maneuvers: an even roll cancels the Attack.
  const s0 = fight(inst({ id: "x", cardId: "ks-bs-17", owner: 0, loc: "boss", space: 9, hearts: 15, ap: 2 }), inst({ id: "z", cardId: "ks-bs-12", owner: 1, space: 9, hearts: 30, level: 1 }));
  s0.phase = "nomster";
  s0.inst.push(inst({ id: "w", cardId: "ks-bs-3", owner: 1, slot: 1, space: 9, hearts: 30 }));
  pinDice(s0, 2);
  const s = settle(act(s0, { type: "attack", instId: "x", targetId: "z" }));
  assert.equal(by(s, "z")!.damage, 0);
  assert.equal(by(s, "w")!.damage, 0, "the Attack never resolved");
});
