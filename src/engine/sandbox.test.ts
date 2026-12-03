// The card sandbox's helpers (src/engine/sandbox.ts): scenes round-trip, placing follows the board.
import assert from "node:assert/strict";
import { test } from "node:test";
import { homeSpaces } from "./board.ts";
import { Kernel } from "./kernel.ts";
import { d6 } from "./rng.ts";
import { emptyBoard, fromScene, pinDice, place, toScene, toTest } from "./sandbox.ts";

test("a scene written from a state builds the same state", () => {
  const s = emptyBoard();
  place(s, "ks-bs-1", 0, "party", { space: 7 });
  place(s, "ks-bs-2", 0, "hand");
  s.players[1]!.xp = 3;
  const back = fromScene(JSON.parse(JSON.stringify(toScene(s))));
  assert.equal(Kernel.hash(back), Kernel.hash(s));
});

test("a scene after real play still round-trips", () => {
  let s = emptyBoard();
  place(s, "ks-bs-1", 0, "party", { space: 0 });
  for (let n = 0; n < 6 && Kernel.legal(s).length; n++) s = Kernel.apply(s, Kernel.legal(s)[0]!);
  assert.equal(Kernel.hash(fromScene(JSON.parse(JSON.stringify(toScene(s))))), Kernel.hash(s));
});

test("Nomsters are placed only in their own explorer's Sectors, one to a space", () => {
  const s = emptyBoard();
  const home = homeSpaces(s, 1);
  const away = [...Array(40).keys()].find((n) => !home.includes(n))!;
  assert.ok(place(s, "ks-bs-1", 1, "nomster", { space: away }).error);
  assert.ok(place(s, "ks-bs-1", 1, "nomster", { space: home[0] }).id);
  assert.ok(place(s, "ks-bs-1", 1, "nomster", { space: home[0] }).error);
});

test("pinned dice show the faces asked for", () => {
  const s = emptyBoard();
  assert.ok(pinDice(s, [6, 1, 6]));
  assert.deepEqual([0, 1, 2].map((k) => d6(s.seed, s.dice + k)), [6, 1, 6]);
});

test("a test skeleton names each action and starts from the scene", () => {
  const s = emptyBoard();
  const a = Kernel.legal(s)[0]!;
  const text = toTest(s, [a], "x");
  assert.match(text, /^test\("x"/);
  assert.match(text, /fromScene\(/);
  assert.match(text, /s = act\(s, /);
});
