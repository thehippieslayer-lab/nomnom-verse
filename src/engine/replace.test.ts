// K5: replacement and prevention hooks (ENGINE_BLUEPRINT §6.3). Each test names the face line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { addEffect } from "./effects.ts";
import { Kernel } from "./kernel.ts";
import { act, attack, by, fight, inst, pinDice } from "./testkit.ts";

// Ralph (power 2) attacks a party defender on the neutral board.
const ralph = () => inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3 });

test("Evasive Maneuvers: DEFENSE: Roll a d6; if evens, Cancel the Attack (Ziegler Lvl.1)", () => {
  const s0 = fight(ralph(), inst({ id: "d", cardId: "ks-bs-12", owner: 1, loc: "nomster", hearts: 6, level: 1 }));
  pinDice(s0, 4);
  const s = attack(s0, "a", "d");
  assert.equal(s.combat, null);
  assert.equal(by(s, "d")!.damage, 0, "cancelled: no damage");
  assert.equal(by(s, "a")!.ap, 2, "a cancelled Attack still costs its AP");
  assert.ok(s.log.some((l) => l.includes("cancelled")));
});

test("Evasive Maneuvers on an odd roll lets the Attack through", () => {
  const s0 = fight(ralph(), inst({ id: "d", cardId: "ks-bs-12", owner: 1, loc: "nomster", hearts: 6, level: 1 }));
  pinDice(s0, 3);
  assert.equal(by(attack(s0, "a", "d"), "d")!.damage, 2);
});

test("a level line does nothing before that level: Ziegler at level 0 does not roll", () => {
  const s0 = fight(ralph(), inst({ id: "d", cardId: "ks-bs-12", owner: 1, loc: "nomster", hearts: 6, level: 0 }));
  const before = s0.dice;
  const s = attack(s0, "a", "d");
  assert.equal(s.dice, before, "no die was rolled");
  assert.equal(by(s, "d")!.damage, 2);
});

test("Sabregryph: This card will not trigger Evasive Maneuvers with Attacks", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-24", owner: 0, loc: "nomster", hearts: 8, ap: 2 }),
    inst({ id: "d", cardId: "ks-bs-12", owner: 1, hearts: 6, level: 1 }),
  );
  pinDice(s0, 2);
  assert.equal(by(attack(s0, "a", "d"), "d")!.damage, 2);
});

test("Prowlumbra: While in City Sectors, this card has Evasive Maneuvers", () => {
  const prowl = () => inst({ id: "d", cardId: "ks-bs-55", owner: 1, loc: "nomster", hearts: 6 });
  const city = fight(ralph(), prowl()); // Belmonti's Arcanum is City
  pinDice(city, 2);
  assert.equal(by(attack(city, "a", "d"), "d")!.damage, 0);
  const jungle = fight(ralph(), prowl(), "ks-bs-115");
  pinDice(jungle, 2);
  assert.equal(by(attack(jungle, "a", "d"), "d")!.damage, 2);
});

test("Raise Shields: Nullify the next Damage dealt to this card (a shield is used once)", () => {
  const s0 = fight(ralph(), inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 6, ap: 0 }));
  addEffect(s0, { target: "d", label: "Raise Shields", flag: "shield", until: "used" });
  const once = attack(s0, "a", "d");
  assert.equal(by(once, "d")!.damage, 0);
  assert.equal(once.effects.length, 0);
  const twice = attack(once, "a", "d");
  assert.equal(by(twice, "d")!.damage, 2);
});

test("Pohm: Nullify Attack Damage dealt to this card", () => {
  const s0 = fight(ralph(), inst({ id: "d", cardId: "ks-bs-53", owner: 1, loc: "nomster", hearts: 1, ap: 0 }));
  const s = attack(s0, "a", "d");
  assert.equal(by(s, "d")!.damage, 0);
});

test("Kuku Goblin: Immune to AOE damage (Bugadon's KO'd: Deal 2 AOE Damage to all Locals)", () => {
  const s0 = fight(ralph(), inst({ id: "bug", cardId: "ks-bs-40", owner: 1, loc: "nomster", hearts: 2, ap: 0 }));
  s0.inst.push(inst({ id: "kuku", cardId: "ks-bs-50", owner: 1, loc: "nomster", slot: 1, hearts: 5, ap: 0 }));
  const s = attack(s0, "a", "bug");
  assert.equal(by(s, "bug"), undefined);
  assert.equal(by(s, "kuku")!.damage, 0);
  assert.equal(by(s, "a")!.damage, 2, "Ralph is not immune");
});

test("Kangoroh: Cannot be Healed", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3 }),
    inst({ id: "crab", cardId: "ks-bs-47", owner: 1, loc: "nomster", hearts: 1, ap: 0 }),
  );
  s0.inst = s0.inst.filter((i) => i.id !== "p1");
  s0.inst.push(inst({ id: "roo", cardId: "ks-bs-36", owner: 1, hearts: 11, ap: 0, damage: 4 }));
  const s = attack(s0, "a", "crab"); // Bubble Crab's KO'd heal has only Kangoroh to pick
  assert.equal(by(s, "roo")!.damage, 4);
});

test("Roland 1: Cannot be Stunned (Gamma Bat rolls a 6)", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-33", owner: 0, loc: "nomster", hearts: 6, ap: 2 }),
    inst({ id: "d", cardId: "ks-bs-136", owner: 1, hearts: 7, ap: 0 }),
  );
  pinDice(s0, 6);
  const s = attack(s0, "a", "d");
  assert.equal(by(s, "d")!.stunned, false);
});

test("Truth Seeker: Local Enemies roll a d6 when they declare an Action; if odds, Cancel it", () => {
  const s0 = fight(ralph(), inst({ id: "ts", cardId: "ks-bs-26", owner: 1, loc: "nomster", hearts: 12, ap: 0 }));
  pinDice(s0, 1);
  const s = act(s0, { type: "attack", instId: "a", targetId: "ts" });
  assert.equal(s.combat, null, "the Attack never happened");
  assert.equal(by(s, "a")!.ap, 2, "the AP is spent");
  pinDice(s, 2);
  const through = act(s, { type: "attack", instId: "a", targetId: "ts" });
  assert.ok(through.combat, "an even roll lets it through");
});

test("a Party member far from Truth Seeker does not roll", () => {
  const s0 = fight(ralph(), inst({ id: "ts", cardId: "ks-bs-26", owner: 1, loc: "nomster", space: 9, hearts: 12, ap: 0 }));
  s0.inst.find((i) => i.id === "a")!.space = 5;
  const before = s0.dice;
  const moved = Kernel.apply(s0, { type: "move", instId: "a", space: 6 });
  assert.notEqual(moved, s0);
  assert.equal(moved.dice, before);
});
