// Owner rulings of 2026-11-29 (`node scripts/kg.mjs rulings`). Each test names the ruling it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { RALPH_BOSS, RALPH_DECK, RALPH_SECTORS, AMOS_DECK, AMOS_SECTORS, AMOS_BOSS } from "../data/decks.ts";
import { Kernel } from "./kernel.ts";
import { stat } from "./stats.ts";
import { act, attack, by, fight, inst, pinDice } from "./testkit.ts";
import type { GameAction, GameState } from "./types.ts";

test("a Companion uses one of the Ally's Utility slots", () => {
  // Ralph has Utility 2: Med-kit and Waggz fill it, so Dragon Scale has no room.
  const s = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 8, ap: 3, attached: ["ks-bs-88", "ks-bs-14"] }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  s.players[0]!.xp = 5;
  s.players[0]!.hand = ["ks-bs-91"];
  assert.equal(Kernel.legal(s).some((x) => x.type === "attach" && x.cardId === "ks-bs-91"), false);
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
  assert.ok(Kernel.legal(s0).some((x) => x.type === "activate"), "Med-kit can be used");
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

// ---- Kernel audit of 2026-11-30, and the owner rulings of that day.

const far = () => inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 });

test("a Champion cannot Level-Up past Lvl.3", () => {
  const s = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3, level: 2 }), far());
  s.players[0]!.xp = 5;
  assert.ok(Kernel.legal(s).some((x) => x.type === "level_up"), "2 to 3 is offered");
  by(s, "a")!.level = 3;
  assert.equal(Kernel.legal(s).some((x) => x.type === "level_up"), false);
});

test("a Pathfinder Called to the Party must leave the Entrance and cannot Rest there", () => {
  const s = fight(inst({ id: "a", cardId: "ks-bs-24", owner: 0, ap: 2, space: -1 }), far());
  s.inst.push(inst({ id: "b", cardId: "ks-bs-1", owner: 0, slot: 1, space: 3, ap: 3 }));
  const legal = Kernel.legal(s);
  assert.equal(legal.some((x) => x.type === "pass_phase"), false);
  assert.equal(legal.some((x) => x.type === "rest" && x.instId === "a"), false);
  assert.ok(legal.some((x) => x.type === "move" && x.instId === "a"));
});

test("a card whose heart bonus ends at or under its damage is KO'd at once", () => {
  // Ralph in this fixture has 6 hearts, +2 from Dragon Scale, and 6 damage.
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3, damage: 6, attached: ["ks-bs-91"] }), far());
  s0.inst.push(inst({ id: "b", cardId: "ks-bs-3", owner: 0, slot: 1, space: 3, ap: 2 }));
  const s = act(s0, { type: "release", instId: "a", cardId: "ks-bs-91" });
  assert.equal(by(s, "a"), undefined);
  assert.ok(s.players[0]!.discard.includes("ks-bs-1"));
});

test("Search and Call does nothing when the card has no free slot for it (Ralph's Arm at Lvl.1)", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3, attached: ["ks-bs-88", "ks-bs-91"] }), far());
  s0.players[0]!.xp = 5;
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-87", ...s0.players[0]!.deck.filter((c) => c !== "ks-bs-87")];
  const s = act(s0, { type: "level_up", instId: "a" });
  assert.equal(by(s, "a")!.level, 1);
  assert.deepEqual(by(s, "a")!.gear.map((g) => g.cardId), ["ks-bs-88", "ks-bs-91"]);
  assert.ok(s.players[0]!.deck.includes("ks-bs-87"), "the Arm stays where it was");
});

test("Peanut cannot equip Mutations, and its +1 Attack Power is against Kaiju, not Kaiju Hunters", () => {
  const s = fight(inst({ id: "a", cardId: "ks-bs-23", owner: 0, ap: 1 }), inst({ id: "k", cardId: "ks-bs-31", owner: 1, loc: "nomster", hearts: 10, ap: 0 }));
  s.inst.push(inst({ id: "h", cardId: "ks-bs-1", owner: 1, slot: 1, space: 7 }));
  s.players[0]!.xp = 5;
  s.players[0]!.hand = ["ks-bs-91", "ks-bs-88"];
  const attach = Kernel.legal(s).filter((x) => x.type === "attach").map((x) => x.cardId);
  assert.deepEqual(attach, ["ks-bs-88"], "Med-kit yes, Dragon Scale (a Mutation) no");
  assert.equal(stat(s, by(s, "a")!, "power", by(s, "k")!), 6, "Beta 3 is a Mecha Kaiju");
  assert.equal(stat(s, by(s, "a")!, "power", by(s, "h")!), 5, "Ralph is a Kaiju Hunter, one type");
});

test("every Item is encoded now, Belmonti's Scepter (the last) included, so each is offered", () => {
  const s = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3 }), far());
  s.players[0]!.xp = 5;
  s.players[0]!.hand = ["ks-bs-101", "ks-bs-88"];
  const played = Kernel.legal(s).filter((x) => x.type === "attach" || x.type === "call_event").map((x) => x.cardId);
  assert.deepEqual(played, ["ks-bs-101", "ks-bs-88"]);
});

test("mulligan: the explorer picks the card that goes to the bottom", () => {
  const g = {
    seed: 5,
    names: ["A", "B"] as [string, string],
    decks: [RALPH_DECK.slice(), AMOS_DECK.slice()] as [string[], string[]],
    sectors: [RALPH_SECTORS.slice(), AMOS_SECTORS.slice()] as [string[], string[]],
    bosses: [RALPH_BOSS, AMOS_BOSS] as [string, string],
  };
  let s: GameState = act(Kernel.create(g), { type: "roll_order" });
  s = act(s, { type: "choose_first", player: s.active });
  const who = s.active;
  s = act(s, { type: "mulligan" });
  assert.equal(s.queue[0]?.who, who);
  assert.equal(s.players[who]!.hand.length, 8);
  const last = s.queue[0]!.options.length - 1;
  const picked = s.queue[0]!.options[last]!.value!;
  s = act(s, { type: "choose", index: last });
  assert.equal(s.players[who]!.hand.length, 7);
  assert.equal(s.players[who]!.deck.at(-1), picked);
  assert.equal(s.queue.length, 0);
  assert.equal(s.active, who);
});

test("ATTACK triggers still happen when the hit KO'd the target", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-33", owner: 0, loc: "nomster", space: 3, ap: 2 }),
    inst({ id: "e", cardId: "ks-bs-14", owner: 1, space: 3, hearts: 4, damage: 3 }),
  );
  s0.inst.push(inst({ id: "e2", cardId: "ks-bs-1", owner: 1, slot: 1, space: 0 }));
  const d0 = s0.dice;
  const s = attack(s0, "a", "e");
  assert.equal(by(s, "e"), undefined);
  // Owner ruling 2026-12-01: Waggz cannot Attack a Flying card, so his Quick Reflex does not trigger.
  assert.equal(s.dice - d0, 1, "Gamma Bat's stun roll");
});

test("Quick Reflex only triggers when the Attacker is within range; King Regulos is the exception", () => {
  // Kaya has Long Range and stands one Sector away. Voltaraptor has Quick Reflex and no Long Range.
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-7", owner: 0, ap: 3, space: 4 }), inst({ id: "d", cardId: "ks-bs-37", owner: 1, loc: "nomster", space: 5, hearts: 6, ap: 0 }));
  const d0 = s0.dice;
  const s = attack(s0, "a", "d");
  assert.equal(s.dice - d0, 0, "no Quick Reflex roll");
  assert.equal(by(s, "a")!.damage, 0);

  const local = fight(inst({ id: "a", cardId: "ks-bs-7", owner: 0, ap: 3, space: 5 }), inst({ id: "d", cardId: "ks-bs-37", owner: 1, loc: "nomster", space: 5, hearts: 6, ap: 0 }));
  pinDice(local, 2);
  assert.equal(by(attack(local, "a", "d"), "a")!.damage, 2, "a Local Attacker is in range");

  const boss = fight(inst({ id: "a", cardId: "ks-bs-7", owner: 0, ap: 3, space: 8 }), inst({ id: "d", cardId: "ks-bs-19", owner: 1, loc: "boss", space: 9, hearts: 15, ap: 0 }));
  boss.inst.push(inst({ id: "b", cardId: "ks-bs-3", owner: 0, slot: 1, space: 3 }));
  pinDice(boss, 2);
  assert.equal(by(attack(boss, "a", "d"), "a"), undefined, "Regulos' 7 power lands on Kaya from the next Sector");
});
