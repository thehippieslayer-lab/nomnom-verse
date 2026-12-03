// K1: the stat layer stack and Regional Effects (ENGINE_BLUEPRINT §7). Each test names the face line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AMOS_BOSS, AMOS_DECK, RALPH_BOSS, RALPH_DECK } from "../data/decks.ts";
import { Kernel } from "./kernel.ts";
import { explain, genes, hasKeyword, hearts, stat } from "./stats.ts";
import type { GameState, Inst } from "./types.ts";

/** Every Sector on the board is `sector`, so a card at space 0 stands in it. */
function board(sector: string): GameState {
  const s = Kernel.create({
    seed: 1,
    names: ["Ralph", "Amos"],
    decks: [RALPH_DECK.slice(), AMOS_DECK.slice()],
    sectors: [Array(5).fill(sector), Array(5).fill(sector)],
    bosses: [RALPH_BOSS, AMOS_BOSS],
  });
  s.inst = [];
  return s;
}

function put(s: GameState, cardId: string, extra: Partial<Inst> = {}): Inst {
  const i: Inst = {
    id: `t${s.inst.length}`, cardId, owner: 0, loc: "party", slot: 0, space: 0, hearts: 6, damage: 0, ap: 3,
    resting: false, level: 0, stunned: false, gear: [], attackedThisTurn: false,
    attacksDeclared: 0, enteredThisTurn: false, ...extra,
  };
  s.inst.push(i);
  return i;
}

test("Jungle Sector: [Jungle]: Local Critters have +1 power", () => {
  const s = board("ks-bs-116"); // Rain Master's Canopy
  const canoppi = put(s, "ks-bs-58", { loc: "nomster", owner: 1 }); // Beast Critter, power 2
  const ralph = put(s, "ks-bs-1"); // Kaiju Hunter, power 2
  assert.equal(stat(s, canoppi, "power"), 3);
  assert.equal(stat(s, ralph, "power"), 2, "not a Critter");
});

test("Water Sector: -2 move (minimum 1) to Non-Water Locals", () => {
  const s = board("ks-bs-121"); // Dark and Deep
  const ralph = put(s, "ks-bs-1"); // City, move 3
  const crab = put(s, "ks-bs-47", { loc: "nomster", owner: 1 }); // Water, move 1
  const peanut = put(s, "ks-bs-23"); // Mountain, move 4
  assert.equal(stat(s, ralph, "move"), 1);
  assert.equal(stat(s, peanut, "move"), 2);
  assert.equal(stat(s, crab, "move"), 1, "a Water card is not slowed");
});

test("the minimum never raises a stat that was already below it", () => {
  const s = board("ks-bs-121");
  const yokey = put(s, "ks-bs-70", { loc: "nomster", owner: 1 }); // City, move 0
  assert.equal(stat(s, yokey, "move"), 0);
});

test("Mountain Sector: -1 power to all Non-Mountain Locals; Bosses are Immune to Regional Effects", () => {
  const s = board("ks-bs-126"); // Lightning Jaw Chasm
  const ralph = put(s, "ks-bs-1"); // City, power 2
  const peanut = put(s, "ks-bs-23"); // Mountain, power 5
  const daddy = put(s, "ks-bs-18", { loc: "boss", owner: 1 }); // City Boss, power 5
  assert.equal(stat(s, ralph, "power"), 1);
  assert.equal(stat(s, peanut, "power"), 5);
  assert.equal(stat(s, daddy, "power"), 5);
});

test("Strong Heart: Gain \"Ignore Regional Effects\" while this card is equipped", () => {
  const s = board("ks-bs-126");
  const ralph = put(s, "ks-bs-1", { gear: [{ id: "g", cardId: "ks-bs-93", owner: 0, role: "equipped" }] });
  assert.equal(stat(s, ralph, "power"), 2, "no Mountain penalty");
  assert.equal(stat(s, ralph, "move"), 4, "Strong Heart's own +1 move still counts");
});

test("Dark and Deep: Disable [Quick Reflex] and [Digger] while Local", () => {
  const s = board("ks-bs-121");
  const ralph = put(s, "ks-bs-1"); // Hunter, Quick Reflex, Reach
  assert.deepEqual(genes(s, ralph).sort(), ["hunter", "reach"]);
});

test("Drakkenspear Peak: Disable Genetics while Local", () => {
  const s = board("ks-bs-127");
  assert.deepEqual(genes(s, put(s, "ks-bs-1")), []);
});

test("Serpent's Ruins: Locals have [Defense Mechanism]; Desert Locals have Piercing", () => {
  const s = board("ks-bs-130");
  const ralph = put(s, "ks-bs-1"); // City
  const cactus = put(s, "ks-bs-49", { loc: "nomster", owner: 1 }); // Desert
  assert.ok(genes(s, ralph).includes("defense-mechanism"));
  assert.equal(hasKeyword(s, ralph, "piercing"), false);
  assert.equal(hasKeyword(s, cactus, "piercing"), true);
});

test("Dino Mart: Dinos have +1 heart while Local", () => {
  const s = board("ks-bs-110");
  const raptor = put(s, "ks-bs-37", { loc: "nomster", owner: 1, hearts: 6 }); // Predator Dino
  const ralph = put(s, "ks-bs-1", { hearts: 8 });
  assert.equal(hearts(s, raptor), 7);
  assert.equal(hearts(s, ralph), 8);
});

test("explain names every layer that touched a stat", () => {
  const s = board("ks-bs-116");
  const ralph = put(s, "ks-bs-1", { gear: [{ id: "g", cardId: "ks-bs-100", owner: 0, role: "equipped" }] }); // Saw Blade: +2, +1 more in Jungle
  const parts = explain(s, ralph, "power");
  assert.deepEqual(parts.map((p) => [p.source, p.amount]), [["printed", 2], ["Saw Blade", 2], ["Saw Blade (Jungle)", 1]]);
  assert.equal(stat(s, ralph, "power"), 5);
});

test("a card off the board feels no Regional Effect", () => {
  const s = board("ks-bs-126");
  const ralph = put(s, "ks-bs-1", { space: -1 }); // the Entrance
  assert.equal(stat(s, ralph, "power"), 2);
});
