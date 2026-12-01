// Phase 3, wave 3a: the starter-deck cards encoded from docs/nomnom/faces.jsonl. Each test names the face line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Kernel } from "./kernel.ts";
import { genes, stat } from "./stats.ts";
import { act, by, fight, inst, pinDice } from "./testkit.ts";
import type { GameState } from "./types.ts";

/** A Nomkey far away, so explorer 1 has a body and nothing interferes. */
const far = () => inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 });
const labels = (s: GameState) => s.queue[0]?.options.map((o) => o.label) ?? [];

/** Level a Champion up `n` times, topping up XP before each. */
function levelTo(s: GameState, id: string, n: number): GameState {
  for (let k = 0; k < n; k++) {
    s.players[0]!.xp = 5;
    s = act(s, { type: "level_up", instId: id });
    while (s.queue.length && s.queue[0]!.who === 0 && labels(s).length === 1) s = act(s, { type: "choose", index: 0 });
  }
  return s;
}

test("Amos Saurus — Lvl.1: Draw 1 · Lvl.2: Gain +1AP · Lvl.3: Trained to the Bone (+1 heart / +1 move / +1 power)", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-3", owner: 0, hearts: 8, ap: 0 }), far());
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-80", "ks-bs-82"];
  const base = { ap: stat(s0, by(s0, "a")!, "ap"), hearts: stat(s0, by(s0, "a")!, "hearts"), move: stat(s0, by(s0, "a")!, "move"), power: stat(s0, by(s0, "a")!, "power") };
  let s = levelTo(s0, "a", 1);
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-80"], "Lvl.1 draws 1");
  s = levelTo(s, "a", 1);
  assert.equal(stat(s, by(s, "a")!, "ap"), base.ap + 1, "Lvl.2 +1AP");
  assert.equal(s.players[0]!.hand.length, 1, "Lvl.2 draws nothing");
  s = levelTo(s, "a", 1);
  const a = by(s, "a")!;
  assert.deepEqual([stat(s, a, "hearts"), stat(s, a, "move"), stat(s, a, "power")], [base.hearts + 1, base.move + 1, base.power + 1]);
});

test("Zoe Branch — Lvl.1: Gain +1 power", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-6", owner: 0, hearts: 7, ap: 0 }), far());
  const before = stat(s0, by(s0, "a")!, "power");
  const s = levelTo(s0, "a", 1);
  assert.equal(stat(s, by(s, "a")!, "power"), before + 1);
});

test("Chikinhead — Lvl.1: Search your deck for a Food (the explorer picks which)", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-9", owner: 0, hearts: 10, ap: 0 }), far());
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-90", "ks-bs-80", "ks-bs-82", "ks-bs-80"];
  s0.players[0]!.xp = 5;
  let s = act(s0, { type: "level_up", instId: "a" });
  assert.deepEqual(labels(s), ["Take Kaiju Cookies", "Take Howler Bar"], "two different Foods, Dino Blood is not one");
  s = act(s, { type: "choose", index: 1 });
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-82"]);
  assert.equal(s.players[0]!.deck.length, 3);
});

test("Chikinhead — Lvl.2: (1 AP) Chef's Kiss: Roll a d6 and heal a Local by the result · Lvl.3: Heal your Party by 5 hearts", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-9", owner: 0, hearts: 10, ap: 0, space: 7 }), far());
  s0.inst.push(inst({ id: "b", cardId: "ks-bs-14", owner: 0, slot: 1, space: 7, hearts: 4, damage: 3 }));
  s0.players[0]!.deck = [];
  let s = levelTo(s0, "a", 1);
  assert.equal(Kernel.legal(s).some((x) => x.type === "activate"), false, "no Chef's Kiss below Lvl.2");
  s = levelTo(s, "a", 1);
  by(s, "a")!.ap = 3;
  by(s, "a")!.damage = 6;
  pinDice(s, 4);
  s = act(s, { type: "activate", instId: "a", cardId: "ks-bs-9" });
  assert.deepEqual(labels(s), ["Chikinhead", "Waggz"], "any Local");
  s = act(s, { type: "choose", index: 0 });
  assert.equal(by(s, "a")!.damage, 2, "healed by the roll, 4");
  assert.equal(by(s, "a")!.ap, 2);
  by(s, "a")!.damage = 7;
  s = levelTo(s, "a", 1);
  assert.equal(by(s, "a")!.damage, 2, "Lvl.3 heals the Party by 5");
  assert.equal(by(s, "b")!.damage, 0, "every card in the Party");
});

test("Gordon Bleu — Lvl.1: Chef's Kiss · Lvl.2: Draw 1 · Lvl.3: Gain +1 power", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-10", owner: 0, hearts: 12, ap: 0 }), far());
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-80"];
  const power = stat(s0, by(s0, "a")!, "power");
  let s = levelTo(s0, "a", 1);
  by(s, "a")!.ap = 2;
  assert.ok(Kernel.legal(s).some((x) => x.type === "activate" && x.cardId === "ks-bs-10"), "Chef's Kiss at Lvl.1");
  assert.equal(s.players[0]!.hand.length, 0);
  s = levelTo(s, "a", 1);
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-80"], "Lvl.2 draws 1");
  s = levelTo(s, "a", 1);
  assert.equal(stat(s, by(s, "a")!, "power"), power + 1);
});

test("Meowdew — (1 AP) Charge Up: Gain 3 power until the end of turn", () => {
  const s0 = fight(inst({ id: "m", cardId: "ks-bs-44", owner: 0, loc: "nomster", space: 3, hearts: 6, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }));
  const before = stat(s0, by(s0, "m")!, "power");
  const s = act(s0, { type: "activate", instId: "m", cardId: "ks-bs-44" });
  assert.equal(stat(s, by(s, "m")!, "power"), before + 3);
  assert.equal(by(s, "m")!.ap, 1);
  assert.ok(s.effects.some((e) => e.until === "end-of-turn" && e.target === "m"));
});

test("Dino Blood — Gain +2 hearts / +2 move / +2 power while this card is equipped", () => {
  const bare = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0 }), far());
  const s = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, attached: ["ks-bs-90"] }), far());
  for (const k of ["hearts", "move", "power"] as const) assert.equal(stat(s, by(s, "a")!, k), stat(bare, by(bare, "a")!, k) + 2, k);
});

test("Snake Skin — Gain, \"REST: Heal 2 hearts\", while this card is equipped", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, damage: 5, attached: ["ks-bs-92"] }), far());
  const s = act(s0, { type: "rest", instId: "a" });
  assert.equal(by(s, "a")!.damage, 3);
});

test("Rocket Pack — Gain +1 move and Flying while this Item is equipped", () => {
  const bare = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0 }), far());
  const s = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, attached: ["ks-bs-96"] }), far());
  assert.equal(stat(s, by(s, "a")!, "move"), stat(bare, by(bare, "a")!, "move") + 1);
  assert.ok(genes(s, by(s, "a")!).includes("flying"));
  assert.ok(!genes(bare, by(bare, "a")!).includes("flying"));
});

test("Chatterbox — RELEASE: Search your deck for a Champion", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, attached: ["ks-bs-102"] }), far());
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-80", "ks-bs-3", "ks-bs-45", "ks-bs-14"];
  let s = act(s0, { type: "release", instId: "a", cardId: "ks-bs-102" });
  assert.deepEqual(labels(s), ["Take Amos Saurus", "Take Waggz"], "Champions only");
  s = act(s, { type: "choose", index: 0 });
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-3"]);
  assert.ok(s.players[0]!.discard.includes("ks-bs-102"));
});

test("Ziegler — Lvl.2: Gain +4 hearts · Lvl.3: Trained to the Bone (+1 heart / +1 move / +1 power)", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-12", owner: 0, ap: 0 }), far());
  s0.players[0]!.deck = [];
  const a0 = by(s0, "a")!;
  const base = { hearts: stat(s0, a0, "hearts"), move: stat(s0, a0, "move"), power: stat(s0, a0, "power") };
  let s = levelTo(s0, "a", 2);
  assert.equal(stat(s, by(s, "a")!, "hearts"), base.hearts + 4);
  s = levelTo(s, "a", 1);
  const a = by(s, "a")!;
  assert.deepEqual([stat(s, a, "hearts"), stat(s, a, "move"), stat(s, a, "power")], [base.hearts + 5, base.move + 1, base.power + 1]);
});

/** Let an Attack run to its end, nobody responding. */
function settle(s: GameState): GameState {
  while (s.combat && !s.queue.length) s = act(s, { type: "pass_combat" });
  return s;
}

test("Voltaraptor — If this card Attacks the same target 2X on your turn, recover 1AP", () => {
  const s0 = fight(
    inst({ id: "v", cardId: "ks-bs-37", owner: 0, loc: "nomster", space: 3, hearts: 6, ap: 2 }),
    inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3, hearts: 20 }),
  );
  s0.inst.push(inst({ id: "z", cardId: "ks-bs-14", owner: 1, slot: 1, space: 3, hearts: 20 }));
  let s = settle(act(s0, { type: "attack", instId: "v", targetId: "r" }));
  assert.equal(by(s, "v")!.ap, 1, "the first Attack costs its AP");
  s = act(s, { type: "attack", instId: "v", targetId: "r" });
  assert.equal(by(s, "v")!.ap, 1, "the second Attack on the same target recovers the AP it cost");
  s = settle(s);
  // A second Attack on a different target does not count.
  const t = fight(
    inst({ id: "v", cardId: "ks-bs-37", owner: 0, loc: "nomster", space: 3, hearts: 6, ap: 2 }),
    inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3, hearts: 20 }),
  );
  t.inst.push(inst({ id: "z", cardId: "ks-bs-14", owner: 1, slot: 1, space: 3, hearts: 20 }));
  let u = settle(act(t, { type: "attack", instId: "v", targetId: "r" }));
  u = act(u, { type: "attack", instId: "v", targetId: "z" });
  assert.equal(by(u, "v")!.ap, 0);
});

test("Traccoon — ENTER: Deal 1 AOE Damage to other Locals (when it Moves into a Sector)", () => {
  const s0 = fight(
    inst({ id: "t", cardId: "ks-bs-52", owner: 0, loc: "nomster", space: 2, hearts: 4, ap: 2 }),
    inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3, hearts: 8 }),
  );
  const s = act(s0, { type: "move", instId: "t", space: 3 });
  assert.equal(by(s, "t")!.space, 3);
  assert.equal(by(s, "r")!.damage, 1, "the Enemy now Local takes 1");
  assert.equal(by(s, "t")!.damage, 0, "not this card");
});

test("Canoppi — SLAYER: Draw 2", () => {
  const s0 = fight(
    inst({ id: "c", cardId: "ks-bs-58", owner: 0, loc: "nomster", space: 3, hearts: 6, ap: 2 }),
    inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3, hearts: 8, damage: 7 }),
  );
  s0.inst.push(inst({ id: "z", cardId: "ks-bs-14", owner: 1, slot: 1, space: 9 }));
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-80", "ks-bs-82", "ks-bs-90"];
  const s = settle(act(s0, { type: "attack", instId: "c", targetId: "r" }));
  assert.equal(by(s, "r"), undefined, "Ralph is K.O.'d");
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-80", "ks-bs-82"]);
});

test("Zoe Branch — Lvl.2: (1 AP) New Discovery: Reveal the top 3 cards, place up to 1 Item into your hand and the rest back in any order", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-6", owner: 0, hearts: 7, ap: 0 }), far());
  s0.players[0]!.deck = [];
  let s = levelTo(s0, "a", 2);
  by(s, "a")!.ap = 3;
  s.players[0]!.hand = [];
  s.players[0]!.deck = ["ks-bs-80", "ks-bs-90", "ks-bs-3", "ks-bs-45"];
  s = act(s, { type: "activate", instId: "a", cardId: "ks-bs-6" });
  assert.deepEqual(labels(s), ["Take Kaiju Cookies", "Take Dino Blood", "Take none"], "the Items among the three, or none");
  s = act(s, { type: "choose", index: 1 });
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-90"]);
  assert.deepEqual(labels(s), ["Kaiju Cookies", "Amos Saurus"], "which of the rest goes on top");
  s = act(s, { type: "choose", index: 1 });
  assert.deepEqual(s.players[0]!.deck, ["ks-bs-3", "ks-bs-80", "ks-bs-45"], "Amos on top, then Kaiju Cookies, then the untouched card");
  assert.equal(by(s, "a")!.ap, 2);
});
