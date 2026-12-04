// Phase 3g: the Digger and Imposing genes (rulebook p.23-24). Each test names the line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { card } from "../data/cards.ts";
import { Kernel } from "./kernel.ts";
import { stat } from "./stats.ts";
import { whyNotTarget } from "./reach.ts";
import { act, by, fight, inst, pinDice, NEUTRAL } from "./testkit.ts";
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

const bugadon = (extra: Partial<Parameters<typeof inst>[0]> = {}) => inst({ id: "b", cardId: "ks-bs-40", owner: 0, loc: "nomster", space: 3, hearts: 2, ap: 2, ...extra });
const legalOf = (s: GameState) => Kernel.legal(s);

test("Digger — may Dig before taking any Actions; free, and not an Action (owner rulings 2026-12-02)", () => {
  const s0 = fight(bugadon(), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }));
  assert.ok(legalOf(s0).some((x) => x.type === "dig" && x.instId === "b"));
  const s = act(s0, { type: "dig", instId: "b" });
  assert.equal(by(s, "b")!.digging, true);
  assert.equal(by(s, "b")!.ap, 2, "free");
  assert.equal(s.activeAlly ?? null, null, "not an Action: no Ally is locked in");
  const moved = act(s0, legalOf(s0).find((x) => x.type === "move" && x.instId === "b")!);
  assert.equal(legalOf(moved).some((x) => x.type === "dig"), false, "too late once it has acted");
});

test("Digger — while Digging: cannot declare Attacks, cannot be Attacked, may still Move", () => {
  const s0 = fight(bugadon(), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3, hearts: 20 }));
  assert.ok(legalOf(s0).some((x) => x.type === "attack" && x.instId === "b"), "before: it could Attack Ralph");
  const s = act(s0, { type: "dig", instId: "b" });
  assert.equal(legalOf(s).some((x) => x.type === "attack" && x.instId === "b"), false, "no Attacks while Digging");
  assert.ok(legalOf(s).some((x) => x.type === "move" && x.instId === "b"), "it may still Move");
  s.active = 1;
  s.phase = "party";
  s.activeAlly = null;
  assert.equal(legalOf(s).some((x) => x.type === "attack" && x.targetId === "b"), false, "Ralph cannot Attack it");
});

test("Digger — may be Passed by Enemies while Digging", () => {
  const s0 = fight(inst({ id: "r", cardId: "ks-bs-1", owner: 0, space: 2, ap: 3, hearts: 20 }), inst({ id: "b", cardId: "ks-bs-40", owner: 1, loc: "nomster", space: 3, hearts: 2, digging: false }));
  const past = (s: GameState) => legalOf(s).some((x) => x.type === "move" && x.instId === "r" && x.space > 3);
  assert.equal(past(s0), false, "a Bugadon blocks Ralph's way");
  by(s0, "b")!.digging = true;
  assert.equal(past(s0), true, "a Digging one may be Passed");
});

test("Digger — ignores Regional Effects while Digging; effects that are not Attacks still reach it", () => {
  const s0 = fight(bugadon({ hearts: 5 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }), "ks-bs-122");
  const slowed = stat(s0, by(s0, "b")!, "move");
  const s = act(s0, { type: "dig", instId: "b" });
  assert.equal(slowed, 1, "in The Dockside Kraken, -2 move (minimum 1)");
  assert.equal(stat(s, by(s, "b")!, "move"), card("ks-bs-40").move, "Digging, it ignores that: its printed move");
  // Rain Master's Rainsong (an effect, not an Attack) still damages it (owner ruling 2026-12-02).
  const r = fight(inst({ id: "m", cardId: "ks-bs-28", owner: 1, loc: "nomster", space: 3, hearts: 8, ap: 3 }), inst({ id: "b", cardId: "ks-bs-1", owner: 0, space: 3, hearts: 30, digging: true }));
  pinDice(r, 2);
  assert.equal(by(act(r, { type: "activate", instId: "m", cardId: "ks-bs-28" }), "b")!.damage, 3);
});

test("Digger — Digging lasts until its controller's next turn", () => {
  const s0 = fight(bugadon(), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }));
  let s = act(s0, { type: "dig", instId: "b" });
  s.active = 1;
  s.phase = "end";
  s.activeAlly = null;
  s = act(s, { type: "pass_phase" });
  assert.equal(by(s, "b")!.digging, false, "it surfaces as explorer 0's turn starts");
});

test("Digger — a Sector that says \"Disable Digger while Local\" stops Digging (owner ruling 2026-12-02); so does a stun", () => {
  const s0 = fight(bugadon({ space: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }));
  s0.players[1]!.sectors = [NEUTRAL, NEUTRAL, NEUTRAL, NEUTRAL, NEUTRAL];
  s0.players[0]!.sectors = [NEUTRAL, NEUTRAL, NEUTRAL, NEUTRAL, NEUTRAL];
  // Put The Dark and Deep where space 3 of Bugadon's Lane is.
  const s1 = act(s0, { type: "dig", instId: "b" });
  const owner = [0, 1] as const;
  let placed = false;
  for (const o of owner) for (let k = 0; k < 5 && !placed; k++) {
    const t = structuredClone(s1);
    t.players[o]!.sectors[k] = "ks-bs-121";
    const probe = { ...by(t, "b")!, space: 3 };
    if (stat(t, { ...probe, digging: false }, "move") < stat(t, { ...by(t, "b")!, digging: false }, "move")) {
      const moved = act(t, { type: "move", instId: "b", space: 3 });
      assert.equal(by(moved, "b")!.digging, false, "it stops Digging there");
      placed = true;
    }
  }
  assert.ok(placed, "found The Dark and Deep's place");
  const stunned = act(s0, { type: "dig", instId: "b" });
  by(stunned, "b")!.stunned = true;
  const after = act(stunned, legalOf(stunned).find((x) => x.type === "pass_phase")!);
  assert.equal(by(after, "b")!.digging, false, "a stun disables its genes");
});

test("Digger — the table says why a Digging Bugadon is not a target (owner ruling 2026-12-03: it can be Passed)", () => {
  const s = fight(inst({ id: "r", cardId: "ks-bs-1", owner: 0, space: 3, ap: 3, hearts: 20 }), inst({ id: "b", cardId: "ks-bs-40", owner: 1, loc: "nomster", space: 3, hearts: 2, digging: true }));
  assert.match(whyNotTarget(s, by(s, "r")!, by(s, "b")!) ?? "", /Digging/);
  by(s, "b")!.digging = false;
  assert.equal(whyNotTarget(s, by(s, "r")!, by(s, "b")!), null, "not Digging: a target, no note");
});
