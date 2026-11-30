// Owner rulings of 2026-11-29 (`node scripts/kg.mjs rulings`). Each test names the ruling it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { RALPH_BOSS, RALPH_DECK, RALPH_SECTORS, AMOS_DECK, AMOS_SECTORS, AMOS_BOSS } from "../data/decks.ts";
import { Kernel } from "./kernel.ts";
import { stat } from "./stats.ts";
import { act, attack, by, fight, inst } from "./testkit.ts";
import type { GameAction, GameState } from "./types.ts";

test("a Companion uses one of the Ally's Utility slots", () => {
  // Ralph has Utility 2: Medkit and Waggz fill it, so Dino Blood has no room.
  const s = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 8, ap: 3, attached: ["ks-bs-88", "ks-bs-14"] }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  s.players[0]!.xp = 5;
  s.players[0]!.hand = ["ks-bs-90"];
  assert.equal(Kernel.legal(s).some((x) => x.type === "attach" && x.cardId === "ks-bs-90"), false);
});

test("Yokey uses a Utility slot and cannot attach to a card with none free", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 4, ap: 3, attached: ["ks-bs-88", "ks-bs-90"] }),
    inst({ id: "y", cardId: "ks-bs-70", owner: 1, loc: "nomster", space: 5, hearts: 2, ap: 0 }),
  );
  const moved = act(s0, { type: "move", instId: "a", space: 5 });
  const s = moved.queue.length ? act(moved, { type: "choose", index: 0 }) : moved;
  assert.equal(by(s, "y")?.loc, "nomster", "Yokey stays in play");
  assert.deepEqual(by(s, "a")!.gear.map((g) => g.cardId), ["ks-bs-88", "ks-bs-90"]);
});

test("a Stunned card cannot use its activated abilities", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 8, ap: 3, damage: 2, attached: ["ks-bs-88"] }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  assert.ok(Kernel.legal(s0).some((x) => x.type === "activate"), "Medkit can be used");
  by(s0, "a")!.stunned = true;
  assert.equal(Kernel.legal(s0).some((x) => x.type === "activate"), false);
});

test("the defending explorer orders their DEFENSE triggers", () => {
  // Scorpion Cactus has Defense Mechanism and Quick Reflex.
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 8, ap: 3 }),
    inst({ id: "c", cardId: "ks-bs-49", owner: 1, loc: "nomster", hearts: 6, ap: 0 }),
  );
  const asked = attack(s0, "a", "c");
  assert.equal(asked.queue[0]?.who, 1);
  assert.deepEqual(asked.queue[0]!.options.map((o) => o.label), ["Defense Mechanism", "Quick Reflex"]);
  const s = act(asked, { type: "choose", index: 1 });
  assert.deepEqual(s.combat?.order, ["quick-reflexes", "defense-mechanism"]);
});

test("X: Pitterpat counts the Pitterpat in play, itself included; a shrunk copy at its damage is KO'd", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 8, ap: 3 }),
    inst({ id: "p1", cardId: "ks-bs-54", owner: 1, loc: "nomster", space: 7, hearts: 0, ap: 0 }),
  );
  s0.inst.push(inst({ id: "p2", cardId: "ks-bs-54", owner: 1, loc: "nomster", slot: 1, space: 8, hearts: 0, damage: 1, ap: 0 }));
  s0.inst.push(inst({ id: "e", cardId: "ks-bs-3", owner: 1, space: 0, ap: 0 }));
  for (const k of ["hearts", "power"] as const) assert.equal(stat(s0, by(s0, "p1")!, k), 2, k);
  assert.equal(stat(s0, by(s0, "p1")!, "move"), 4, "X = 2, plus Nimble's +2 in this City Sector");
  const xp0 = s0.players[0]!.xp;
  const s = attack(s0, "a", "p1");
  assert.equal(by(s, "p1"), undefined, "Ralph's 2 power KOs the first");
  assert.equal(by(s, "p2"), undefined, "the second shrinks to 1 heart with 1 damage: KO'd at once");
  assert.equal(s.players[0]!.xp, xp0 + 2 + 1, "the first's Prize and Hunter; nothing for the shrunk one");
});

test("X: Acorn Hydra's power is the Acorn Hydra in play", () => {
  const s = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 8, ap: 3 }),
    inst({ id: "h1", cardId: "ks-bs-56", owner: 1, loc: "nomster", space: 7, hearts: 3, ap: 0 }),
  );
  assert.equal(stat(s, by(s, "h1")!, "power"), 1);
  s.inst.push(inst({ id: "h2", cardId: "ks-bs-56", owner: 1, loc: "nomster", slot: 1, space: 8, hearts: 3, ap: 0 }));
  s.inst.push(inst({ id: "h3", cardId: "ks-bs-56", owner: 1, loc: "nomster", slot: 2, space: 6, hearts: 3, ap: 0 }));
  assert.equal(stat(s, by(s, "h1")!, "power"), 3);
});

test("a Nomster crosses to the enemy side and Attacks the enemy Party there", () => {
  // Explorer 0's Nomster walks Lane 1, where explorer 1's Party walks. Spaces 0-4 are explorer 1's own Sectors.
  const s = fight(
    inst({ id: "n", cardId: "ks-bs-45", owner: 0, loc: "nomster", space: 3, hearts: 4, ap: 2 }),
    inst({ id: "e", cardId: "ks-bs-1", owner: 1, space: 3, hearts: 8, ap: 0 }),
  );
  s.phase = "nomster";
  assert.ok(Kernel.legal(s).some((x) => x.type === "attack" && x.instId === "n" && x.targetId === "e"));
  assert.ok(Kernel.legal(s).every((x) => x.type !== "move" || x.space >= 0), "never into the Entrance");
});

test("no draw only on the game's first turn: the second explorer draws on their first turn", () => {
  const g = {
    seed: 3,
    names: ["A", "B"] as [string, string],
    decks: [RALPH_DECK.slice(), AMOS_DECK.slice()] as [string[], string[]],
    sectors: [RALPH_SECTORS.slice(), AMOS_SECTORS.slice()] as [string[], string[]],
    bosses: [RALPH_BOSS, AMOS_BOSS] as [string, string],
  };
  let s: GameState = Kernel.create(g);
  const pick = (legal: GameAction[]) =>
    legal.find((x) => x.type === "keep_hand") ??
    legal.find((x) => x.type === "choose_starter") ??
    legal.find((x) => x.type === "pass_phase") ??
    legal.find((x) => x.type === "move") ??
    legal[0]!;
  const handAtWaking: number[] = [];
  let before = 0;
  for (let n = 0; n < 400 && handAtWaking.length < 2; n++) {
    const who = s.active;
    if (s.phase === "start") before = s.players[who]!.hand.length;
    s = Kernel.apply(s, pick(Kernel.legal(s)));
    if (s.phase === "waking" && s.turn >= 1) handAtWaking.push(s.players[s.active]!.hand.length - before);
  }
  assert.deepEqual(handAtWaking, [0, 1]);
});
