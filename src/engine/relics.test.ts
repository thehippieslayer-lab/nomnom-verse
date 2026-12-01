// K9: Relics (rulebook p.11; owner rulings 2026-11-30). Each test names the rule or face it proves.
//
// The fixture board is ten one-space Sectors. On Lane 0, space 7 is explorer 1's S3 ({ owner: 1, index: 2 }),
// space 6 their S2, space 5 their S1.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Kernel } from "./kernel.ts";
import { genes, stat } from "./stats.ts";
import { act, attack, by, fight, inst } from "./testkit.ts";
import type { GameAction, GameState, Inst } from "./types.ts";

const S3 = { owner: 1 as const, index: 2 };
const WOLF = "ks-bs-74";

function relic(id: string, cardId: string, owner: 0 | 1, hearts: number, sector = S3): Inst {
  return inst({ id, cardId, owner, loc: "relic", slot: sector.index, space: -1, hearts, ap: 0, sector });
}

/** Ralph for explorer 0 on space 7 in the Party phase; explorer 1 has a Nomkey far away. */
function table(hand: string[] = []): GameState {
  const s = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 7, hearts: 8, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  s.players[0]!.hand = hand.slice();
  s.players[0]!.xp = 5;
  return s;
}

const relicCalls = (s: GameState, cardId: string) =>
  Kernel.legal(s).filter((x): x is Extract<GameAction, { type: "call_relic" }> => x.type === "call_relic" && x.cardId === cardId);
const labels = (s: GameState) => s.queue[0]?.options.map((o) => o.label) ?? [];

test("a Relic may be Called under any of the ten Sectors, for its Calling Cost in XP", () => {
  const s0 = table([WOLF]);
  assert.equal(relicCalls(s0, WOLF).length, 10);
  const s = act(s0, { type: "call_relic", cardId: WOLF, sectorOwner: 1, index: 2 });
  const w = s.inst.find((i) => i.cardId === WOLF)!;
  assert.equal(w.loc, "relic");
  assert.deepEqual(w.sector, S3);
  assert.equal(s.players[0]!.xp, 0, "Golden Wolf costs 5");
  assert.equal(relicCalls(s0, WOLF).some((x) => x.sectorOwner === 0), true, "your own Sectors too");
});

test("any number of Relics may sit under one Sector", () => {
  const s0 = table(["ks-bs-75"]);
  s0.inst.push(relic("w", WOLF, 0, 3));
  assert.ok(relicCalls(s0, "ks-bs-75").some((x) => x.sectorOwner === 1 && x.index === 2));
});

test("Golden Wolf — Party Allies have +2 power while Local", () => {
  const s = table();
  s.inst.push(relic("w", WOLF, 0, 3));
  s.inst.push(inst({ id: "b", cardId: "ks-bs-3", owner: 0, slot: 1, space: 6 }));
  s.inst.push(inst({ id: "n", cardId: "ks-bs-45", owner: 0, loc: "nomster", slot: 1, space: 2, hearts: 4 }));
  s.inst.push(inst({ id: "e", cardId: "ks-bs-45", owner: 1, loc: "nomster", slot: 1, space: 7, hearts: 4 }));
  assert.equal(stat(s, by(s, "a")!, "power"), 4, "Ralph, Local: 2 + 2");
  assert.equal(stat(s, by(s, "b")!, "power"), 3, "Amos, one Sector away: no bonus");
  assert.equal(stat(s, by(s, "n")!, "power"), 1, "a Nomster Ally in that Sector on the other Lane is not a Party Ally");
  assert.equal(stat(s, by(s, "e")!, "power"), 1, "an Enemy in the Sector gets nothing");
});

test("either side may Attack a Relic in its Sector; KOing it gives no XP, Hunter included", () => {
  const s0 = table();
  s0.inst.push(relic("mine", WOLF, 0, 3));
  s0.inst.push(relic("theirs", "ks-bs-75", 1, 2));
  s0.players[0]!.xp = 0;
  const targets = Kernel.legal(s0).filter((x) => x.type === "attack").map((x) => x.targetId);
  assert.deepEqual(targets.sort(), ["mine", "theirs"]);
  const s = attack(s0, "a", "theirs");
  assert.equal(by(s, "theirs"), undefined);
  assert.ok(s.players[1]!.discard.includes("ks-bs-75"));
  assert.equal(s.players[0]!.xp, 0);
});

test("a Nomster on the other Lane of that Sector may Attack the Relic too", () => {
  // Explorer 0's Nomster walks Lane 1, where explorer 1's S3 is space 2.
  const s = fight(
    inst({ id: "n", cardId: "ks-bs-45", owner: 0, loc: "nomster", space: 2, hearts: 4, ap: 2 }),
    inst({ id: "e", cardId: "ks-bs-1", owner: 1, space: 0, ap: 0 }),
  );
  s.inst.push(relic("r", WOLF, 1, 3));
  assert.ok(Kernel.legal(s).some((x) => x.type === "attack" && x.instId === "n" && x.targetId === "r"));
});

test("Long Range reaches a Relic from the next Sector; without it a card must be Local", () => {
  const s = fight(
    inst({ id: "a", cardId: "ks-bs-7", owner: 0, space: 6, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  s.inst.push(relic("r", WOLF, 1, 3));
  s.inst.push(inst({ id: "b", cardId: "ks-bs-1", owner: 0, slot: 1, space: 6, ap: 3 }));
  const who = Kernel.legal(s)
    .filter((x) => x.type === "attack")
    .filter((x) => x.targetId === "r")
    .map((x) => x.instId);
  assert.deepEqual(who, ["a"], "Kaya has Long Range, Ralph does not");
});

test("AOE damage hits a Relic in that Sector (Bugadon's explosion)", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 7, hearts: 8, ap: 3 }),
    inst({ id: "bug", cardId: "ks-bs-40", owner: 1, loc: "nomster", space: 7, hearts: 2, ap: 0 }),
  );
  s0.inst.push(relic("r", "ks-bs-71", 1, 4));
  const s = attack(s0, "a", "bug");
  assert.equal(by(s, "bug"), undefined);
  assert.equal(by(s, "r")!.damage, 2);
});

test("Golden Eagle — Party Allies have Flying while Local or Adjacent", () => {
  const s = table();
  s.inst.push(relic("r", "ks-bs-72", 0, 4));
  s.inst.push(inst({ id: "b", cardId: "ks-bs-3", owner: 0, slot: 1, space: 6 }));
  s.inst.push(inst({ id: "c", cardId: "ks-bs-4", owner: 0, slot: 2, space: 5 }));
  assert.ok(genes(s, by(s, "a")!).includes("flying"), "Local");
  assert.ok(genes(s, by(s, "b")!).includes("flying"), "Adjacent");
  assert.equal(genes(s, by(s, "c")!).includes("flying"), false, "two Sectors away");
  assert.deepEqual(genes(s, by(s, "r")!), [], "the Relic itself has no Genetics");
});

test("Glaring Obelisk — Disable Long Range Genetics while Local or Adjacent", () => {
  const s = fight(
    inst({ id: "a", cardId: "ks-bs-7", owner: 0, space: 6, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  assert.ok(genes(s, by(s, "a")!).includes("long-range"));
  s.inst.push(relic("r", "ks-bs-78", 1, 6));
  assert.equal(genes(s, by(s, "a")!).includes("long-range"), false);
});

test("Golden Turtle — Enemies have -1 move (minimum 0) while Local or Adjacent", () => {
  const s = table();
  const before = stat(s, by(s, "a")!, "move");
  s.inst.push(relic("r", "ks-bs-75", 1, 5));
  assert.equal(stat(s, by(s, "a")!, "move"), before - 1);
});

test("Golden Boar and Dockside Kraken — Foods Heal 2X hearts; both together heal 4X (owner ruling 2026-12-01)", () => {
  const eat = (boar: boolean, sector?: string) => {
    const s0 = fight(
      // Dockside Kraken has 2 spaces a side, so the Relic's Sector starts at space 14 there.
      inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: sector ? 14 : 7, hearts: 30, damage: 25, ap: 3, attached: ["ks-bs-80"] }),
      inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: sector ? 19 : 9, hearts: 4, ap: 0 }),
      sector,
    );
    if (boar) s0.inst.push(relic("r", "ks-bs-73", 0, 8));
    return by(act(s0, { type: "release", instId: "a", cardId: "ks-bs-80" }), "a")!.damage;
  };
  assert.equal(eat(false), 20, "Kaiju Cookies alone heal 5");
  assert.equal(eat(true), 15, "10 beside Golden Boar");
  assert.equal(eat(false, "ks-bs-122"), 15, "10 in Dockside Kraken");
  assert.equal(eat(true, "ks-bs-122"), 5, "20 with both: the two multiply");
});

test("Game Ghost Blue — CALL: Draw 2; Champion Allies gain +1 move; only 1 Game Ghost under your control", () => {
  const s0 = table(["ks-bs-144", "ks-bs-145"]);
  const top = s0.players[0]!.deck.slice(0, 2);
  const move = stat(s0, by(s0, "a")!, "move");
  const s = act(s0, { type: "call_relic", cardId: "ks-bs-144", sectorOwner: 0, index: 0 });
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-145", ...top]);
  assert.equal(stat(s, by(s, "a")!, "move"), move + 1);
  assert.equal(relicCalls(s, "ks-bs-145").length, 0, "Yellow cannot be Called while Blue is in play");
});

test("Game Ghost Yellow — CALL: Return 1 card from Discard to your Hand; Champion Allies have +1 heart", () => {
  const s0 = table(["ks-bs-145"]);
  s0.players[0]!.discard = ["ks-bs-88", "ks-bs-91"];
  let s = act(s0, { type: "call_relic", cardId: "ks-bs-145", sectorOwner: 0, index: 0 });
  assert.deepEqual(labels(s), ["Return Medkit", "Return Dragon Scale"]);
  s = act(s, { type: "choose", index: 1 });
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-91"]);
  assert.deepEqual(s.players[0]!.discard, ["ks-bs-88"]);
  assert.equal(stat(s, by(s, "a")!, "hearts"), 9);
});

test("Game Ghost Red — CALL: Reveal target Explorer's hand, that Explorer must Discard 1; Champion Allies have +1 power", () => {
  const s0 = table(["ks-bs-146"]);
  s0.players[1]!.hand = ["ks-bs-88", "ks-bs-91"];
  let s = act(s0, { type: "call_relic", cardId: "ks-bs-146", sectorOwner: 0, index: 0 });
  assert.deepEqual(labels(s), ["Amos", "Ralph"], "which Explorer");
  s = act(s, { type: "choose", index: 0 });
  assert.equal(s.queue[0]?.who, 1, "that Explorer picks the card");
  s = act(s, { type: "choose", index: 0 });
  assert.deepEqual(s.players[1]!.hand, ["ks-bs-91"]);
  assert.ok(s.players[1]!.discard.includes("ks-bs-88"));
  assert.equal(s.active, 0);
  assert.equal(stat(s, by(s, "a")!, "power"), 3);
});

test("Sword Head's Arena — CALL: Search your deck for a card named \"Sword Head\"", () => {
  const s0 = table(["ks-bs-76"]);
  s0.players[0]!.deck.push("ks-bs-30");
  const s = act(s0, { type: "call_relic", cardId: "ks-bs-76", sectorOwner: 0, index: 2 });
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-30"]);
});

test("a Relic whose text is not in the engine yet is not offered (Egg of Aeons, Last 3 Acorns)", () => {
  const s = table(["ks-bs-77", "ks-bs-160"]);
  assert.equal(Kernel.legal(s).some((x) => x.type === "call_relic"), false);
});
