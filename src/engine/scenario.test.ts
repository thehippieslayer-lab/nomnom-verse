// The scenario loader (scenario.ts): names and places read as the table shows them, and illegal boards are refused.
import assert from "node:assert/strict";
import { test } from "node:test";
import { card } from "../data/cards.ts";
import { describeSpace, homeSpaces, laneOf } from "./board.ts";
import { buildScenario, cardId, checkBoard, get, scenario } from "./scenario.ts";

test("cards are found by name, label, number or id", () => {
  assert.equal(cardId("Ralph Branch"), "ks-bs-1");
  assert.equal(cardId("#23"), "ks-bs-23");
  assert.equal(cardId("ks-bs-150-alt"), "ks-bs-150-alt");
  assert.equal(cardId(card("ks-bs-150-alt").label!), "ks-bs-150-alt");
  assert.throws(() => cardId("Ralph Brnch"), /no card/);
});

test("a place reads as the table labels it: Sector, then space in walking order", () => {
  const s = scenario({ name: "places", A: { party: [{ card: "Ralph Branch", id: "r", at: "B S2.3" }] }, B: { party: [{ card: "Amos Saurus", id: "a", at: "A S5.2" }] } });
  assert.equal(describeSpace(s, laneOf(get(s, "r")), get(s, "r").space), "B S2 space 3");
  assert.equal(describeSpace(s, laneOf(get(s, "a")), get(s, "a").space), "A S5 space 2");
  assert.throws(() => buildScenario({ name: "x", A: { party: [{ card: "Ralph Branch", at: "B S2.9" }] } }), /has 3 spaces/);
});

test("a Nomster defaults to its owner's first free space; DP free is Maximum less DP held", () => {
  const s = scenario({ name: "noms", A: { party: [{ card: "Ralph Branch" }] }, B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Bugadon", id: "b1" }, { card: "Bugadon", id: "b2" }] } });
  assert.deepEqual([get(s, "b1").space, get(s, "b2").space], homeSpaces(s, 1).slice(0, 2));
  assert.equal(s.players[1].dpFree, 5 - 2);
});

test("boards the rules cannot reach are refused", () => {
  const bad = (sc: Parameters<typeof buildScenario>[0]) => checkBoard(buildScenario(sc)).filter((p) => !p.startsWith("note:"));
  assert.match(bad({ name: "x", A: { party: [{ card: "Bugadon" }] } }).join(), /only Champions and Pathfinders/);
  assert.match(bad({ name: "x", B: { nomsters: [{ card: "Bugadon", at: "A S1" }] } }).join(), /outside B's own Sectors/);
  assert.match(bad({ name: "x", B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Peanut the Runt", gear: ["Med-kit"] }] } }).join(), /only Party members equip Items/);
  assert.match(bad({ name: "x", A: { party: [{ card: "Ralph Branch", level: 4 }] } }).join(), /level 4/);
  assert.throws(() => scenario({ name: "x", A: { party: [{ card: "Ralph Branch", damage: 9 }] } }), /0 hearts/);
});

test("a side with no Party is allowed but noted: the next check ends the game", () => {
  assert.ok(checkBoard(buildScenario({ name: "x" })).some((p) => p.startsWith("note:") && p.includes("Party wipe")));
});
