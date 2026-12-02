// Phase 3, wave 3b: the other Champions, Pathfinders and Bosses, encoded from docs/nomnom/faces.jsonl.
// Each test names the face line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Kernel } from "./kernel.ts";
import { hasKeyword, stat } from "./stats.ts";
import { act, by, fight, inst, pinDice } from "./testkit.ts";
import type { GameState } from "./types.ts";

const far = () => inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 });
const labels = (s: GameState) => s.queue[0]?.options.map((o) => o.label) ?? [];
function levelTo(s: GameState, id: string, n: number): GameState {
  for (let k = 0; k < n; k++) {
    s.players[0]!.xp = 5;
    s = act(s, { type: "level_up", instId: id });
  }
  return s;
}
function settle(s: GameState): GameState {
  while (s.combat && !s.queue.length) s = act(s, { type: "pass_combat" });
  return s;
}

test("Belmonti — Lvl.1: Draw 1 · Lvl.2: Draw 2 · Lvl.3: (1 AP) New Discovery", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-8", owner: 0, hearts: 6, ap: 0 }), far());
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-80", "ks-bs-82", "ks-bs-84", "ks-bs-90", "ks-bs-3", "ks-bs-45"];
  let s = levelTo(s0, "a", 1);
  assert.equal(s.players[0]!.hand.length, 1);
  s = levelTo(s, "a", 1);
  assert.equal(s.players[0]!.hand.length, 3);
  by(s, "a")!.ap = 3;
  assert.equal(Kernel.legal(s).some((x) => x.type === "activate"), false, "no New Discovery below Lvl.3");
  s = levelTo(s, "a", 1);
  by(s, "a")!.ap = 3;
  assert.ok(Kernel.legal(s).some((x) => x.type === "activate" && x.cardId === "ks-bs-8"));
});

test("Zara Deena — Lvl.1: Gain +1AP · Lvl.2: (1 AP) New Discovery", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-13", owner: 0, hearts: 6, ap: 0 }), far());
  s0.players[0]!.deck = [];
  const ap = stat(s0, by(s0, "a")!, "ap");
  let s = levelTo(s0, "a", 1);
  assert.equal(stat(s, by(s, "a")!, "ap"), ap + 1);
  s = levelTo(s, "a", 1);
  by(s, "a")!.ap = 3;
  assert.ok(Kernel.legal(s).some((x) => x.type === "activate" && x.cardId === "ks-bs-13"));
});

test("Genius (p.23) — Items Called targeting this card cost 1 XP less (Zoe Branch)", () => {
  const s = fight(inst({ id: "z", cardId: "ks-bs-6", owner: 0, hearts: 7 }), far());
  s.inst.push(inst({ id: "r", cardId: "ks-bs-1", owner: 0, slot: 1, space: 7 }));
  s.players[0]!.hand = ["ks-bs-90"]; // Dino Blood costs 4
  s.players[0]!.xp = 3;
  const offers = Kernel.legal(s).filter((x) => x.type === "attach").map((x) => x.targetId);
  assert.deepEqual(offers, ["z"], "3 XP is enough only for the Genius");
  const after = act(s, { type: "attach", cardId: "ks-bs-90", targetId: "z" });
  assert.equal(after.players[0]!.xp, 0, "paid 3");
});

test("Dawntree Guardian — Piercing · Demolishing Strike (+2 Attack Power to this card's 1st Attack each turn)", () => {
  const s = fight(inst({ id: "g", cardId: "ks-bs-22", owner: 0, hearts: 8 }), inst({ id: "n", cardId: "ks-bs-42", owner: 1, loc: "nomster", space: 7, hearts: 10 }));
  const g = by(s, "g")!;
  assert.ok(hasKeyword(s, g, "piercing"));
  assert.equal(stat(s, g, "power", by(s, "n")!), stat(s, g, "power") + 2, "first Attack this turn");
  g.attacksDeclared = 1;
  assert.equal(stat(s, g, "power", by(s, "n")!), stat(s, g, "power"), "not the second");
});

test("Leo Draxis — SLAYER: Local Allies gain +3 power until the end of turn", () => {
  const s0 = fight(inst({ id: "l", cardId: "ks-bs-132", owner: 0, hearts: 12, space: 7 }), inst({ id: "n", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 7, hearts: 4, damage: 3 }));
  s0.inst.push(inst({ id: "w", cardId: "ks-bs-14", owner: 0, slot: 1, space: 7 }), inst({ id: "f", cardId: "ks-bs-3", owner: 0, slot: 2, space: 5 }));
  const before = { l: stat(s0, by(s0, "l")!, "power"), w: stat(s0, by(s0, "w")!, "power"), f: stat(s0, by(s0, "f")!, "power") };
  const s = settle(act(s0, { type: "attack", instId: "l", targetId: "n" }));
  assert.equal(by(s, "n"), undefined, "Leo K.O.'s the Nomkey");
  assert.equal(stat(s, by(s, "w")!, "power"), before.w + 3, "a Local Ally");
  assert.equal(stat(s, by(s, "l")!, "power"), before.l + 3, "Leo himself is one of his Allies");
  assert.equal(stat(s, by(s, "f")!, "power"), before.f, "an Ally in another Sector is not Local");
});

test("Leo Draxis — KO'd: Local Allies Heal 3 hearts", () => {
  const s0 = fight(inst({ id: "n", cardId: "ks-bs-42", owner: 1, loc: "nomster", space: 7, hearts: 10, ap: 2 }), inst({ id: "l", cardId: "ks-bs-132", owner: 0, hearts: 12, damage: 11, space: 7 }));
  s0.active = 1;
  s0.phase = "nomster";
  s0.inst.push(inst({ id: "w", cardId: "ks-bs-14", owner: 0, slot: 1, space: 7, damage: 3 }), inst({ id: "f", cardId: "ks-bs-3", owner: 0, slot: 2, space: 5, damage: 3 }));
  const s = settle(act(s0, { type: "attack", instId: "n", targetId: "l" }));
  assert.equal(by(s, "l"), undefined);
  assert.equal(by(s, "w")!.damage, 0, "the Local Ally heals 3");
  assert.equal(by(s, "f")!.damage, 3, "not one in another Sector");
});

test("Tamer T — (1 AP) Befriend: Target Local Enemy cannot declare Attacks until their next Rest. Roll a d6; if 1, Release this card", () => {
  const board = () => {
    const s = fight(inst({ id: "t", cardId: "ks-bs-167", owner: 0, hearts: 7, space: 7 }), inst({ id: "n", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 7, hearts: 4, ap: 2 }));
    s.inst.push(inst({ id: "w", cardId: "ks-bs-14", owner: 0, slot: 1, space: 7 }));
    return s;
  };
  let s = board();
  pinDice(s, 4);
  s = act(s, { type: "activate", instId: "t", cardId: "ks-bs-167" });
  assert.ok(by(s, "t"), "4: Tamer T stays");
  assert.ok(s.effects.some((e) => e.target === "n" && e.flag === "no-attack" && e.until === "target-next-rest"));
  s.active = 1;
  s.phase = "nomster";
  assert.equal(Kernel.legal(s).some((x) => x.type === "attack" && x.instId === "n"), false, "the Nomkey cannot declare Attacks");
  s = board();
  pinDice(s, 1);
  s = act(s, { type: "activate", instId: "t", cardId: "ks-bs-167" });
  assert.equal(by(s, "t"), undefined, "1: Tamer T is Released");
});

test("Tamer T — Cards with the \"Companion\" Ability will Attach to this card for 1XP less", () => {
  const s = fight(inst({ id: "t", cardId: "ks-bs-167", owner: 0, hearts: 7 }), far());
  s.inst.push(inst({ id: "r", cardId: "ks-bs-1", owner: 0, slot: 1, space: 7 }));
  s.players[0]!.hand = ["ks-bs-15"]; // Lenny, Companion, costs 3
  s.players[0]!.xp = 2;
  assert.deepEqual(Kernel.legal(s).filter((x) => x.type === "attach").map((x) => x.targetId), ["t"]);
  const after = act(s, { type: "attach", cardId: "ks-bs-15", targetId: "t" });
  assert.equal(after.players[0]!.xp, 0);
});
