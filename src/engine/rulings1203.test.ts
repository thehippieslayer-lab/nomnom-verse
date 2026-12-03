// Owner rulings of 2026-12-03, each on a board made for it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { card } from "../data/cards.ts";
import { checkState, cardCount } from "./invariants.ts";
import { choose } from "./playkit.ts";
import { scenario } from "./scenario.ts";

const amosWithTwoItems = () =>
  scenario({
    name: "Amos Saurus with two Items Transforms into Voltaraptor Amos",
    about: "Voltaraptor Amos prints Utility 1, Amos Saurus 2.",
    A: { xp: 5, party: [{ card: "Amos Saurus", id: "amos", at: "A S1", gear: ["Dino Blood", "Snake Skin"] }], hand: ["Voltaraptor Amos"] },
    B: { party: [{ card: "Ralph Branch" }] },
  });

test("a form printing less Utility: its explorer Releases the extra Items, choosing which (owner ruling 2026-12-03)", () => {
  let s = amosWithTwoItems();
  const total = cardCount(s);
  s = choose(s, /Voltaraptor Amos/);
  // The explorer is asked, with both Items to pick from; until then the card may hold too many.
  assert.equal(s.queue[0]?.who, 0);
  assert.deepEqual(s.queue[0]!.options.map((o) => o.label), ["Release Dino Blood", "Release Snake Skin"]);
  assert.deepEqual(checkState(s, total), []);
  s = choose(s, /Release Snake Skin/);
  const amos = s.inst.find((i) => i.id === "amos")!;
  assert.equal(card(amos.cardId).name, "Voltaraptor Amos");
  assert.deepEqual(amos.gear.map((g) => card(g.cardId).name), ["Dino Blood"]);
  assert.ok(s.players[0]!.discard.map((id) => card(id).name).includes("Snake Skin"), "the Released Item goes to the Discard");
  assert.equal(s.queue.length, 0);
  assert.deepEqual(checkState(s, total), []);
});

test("within the form's Utility, nothing is asked", () => {
  let s = scenario({
    name: "Amos Saurus with one Item Transforms",
    A: { xp: 5, party: [{ card: "Amos Saurus", id: "amos", at: "A S1", gear: ["Dino Blood"] }], hand: ["Voltaraptor Amos"] },
    B: { party: [{ card: "Ralph Branch" }] },
  });
  s = choose(s, /Voltaraptor Amos/);
  assert.equal(s.queue.length, 0);
  assert.deepEqual(s.inst.find((i) => i.id === "amos")!.gear.map((g) => card(g.cardId).name), ["Dino Blood"]);
});
