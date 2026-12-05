// Each character's own attack and fall (owner, 2026-12-05: "give each card a unique attack animation based on the
// character; Bosses should have a special attack sound, e.g. Big Daddy Battleship a monster roaring and a fog horn").
import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS } from "../data/cards.ts";
import { attackStyle } from "../components/game/table/attackFx.ts";

test("every Champion, Nomster, Boss and Transformation has its own attack style, and every Boss its own sound", () => {
  const chars = CARDS.filter((c) => ["champion", "nomster", "boss", "transformation"].includes(c.type) && !c.virtual);
  const plain = attackStyle("ks-bs-0");
  for (const c of chars) {
    const st = attackStyle(c.id);
    assert.notDeepEqual(st, plain, `${c.name} (${c.id}) has a style of its own`);
    if (c.type === "boss") assert.ok(st.boss, `${c.name} has a Boss sound`);
  }
  assert.equal(attackStyle("ks-bs-18").boss, "battleship", "Big Daddy Battleship roars and sounds its fog horn");
  assert.equal(attackStyle("ks-bs-157-alt").boss, "battleship", "its alt art too");
});
