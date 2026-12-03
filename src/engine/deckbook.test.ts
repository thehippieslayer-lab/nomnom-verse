// Phase D: deck rules (D3) and share codes (D4).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS } from "../data/cards.ts";
import { STARTER_DECKS, checkDeck, deckCode, readDeckCode } from "../data/deckbook.ts";

test("the starter decks are legal (rulebook p.6: 40+ cards, 5 Sectors, 1 Boss; the faces' limits)", () => {
  for (const d of STARTER_DECKS) assert.deepEqual(checkDeck(d).problems, [], d.name);
});

test("a deck that breaks a rule says which (D3)", () => {
  const ralph = STARTER_DECKS[0]!;
  const short = { ...ralph, cards: ralph.cards.slice(0, 30) };
  assert.ok(checkDeck(short).problems.some((p) => /needs at least 40/.test(p)));
  const bugadon = CARDS.find((c) => c.name === "Bugadon" && !c.id.endsWith("-alt"))!.id;
  const alt = CARDS.find((c) => c.name === "Bugadon" && c.id.endsWith("-alt"))!.id;
  const nine = { ...ralph, cards: [...ralph.cards.slice(0, 31), ...Array(5).fill(bugadon), ...Array(4).fill(alt)] };
  const c = checkDeck(nine);
  assert.ok(c.problems.some((p) => /9 × Bugadon: its face allows 8 per deck \(with its alt art\)/.test(p)), c.problems.join("; "));
  assert.equal(c.readings.length, 1, "the alt-art reading is named");
  assert.ok(checkDeck({ ...ralph, sectors: ralph.sectors.slice(0, 4) }).problems.some((p) => /exactly 5/.test(p)));
  assert.ok(checkDeck({ ...ralph, sectors: [...ralph.sectors.slice(0, 4), ralph.sectors[0]!] }).problems.some((p) => /chosen twice/.test(p)));
  assert.ok(checkDeck({ ...ralph, cards: [...ralph.cards, ralph.boss] }).problems.some((p) => /cannot go in the deck/.test(p)));
  assert.ok(checkDeck({ ...ralph, boss: "" }).problems.some((p) => /Choose 1 Boss/.test(p)));
});

test("a share code rebuilds the same deck (D4)", () => {
  for (const d of STARTER_DECKS) {
    const code = deckCode(d);
    assert.match(code, /^NN1\./);
    const back = readDeckCode(code)!;
    assert.deepEqual([...back.cards].sort(), [...d.cards].sort());
    assert.deepEqual(back.sectors, d.sectors);
    assert.equal(back.boss, d.boss);
    assert.equal(back.name, d.name);
  }
  assert.equal(readDeckCode("hello"), null);
  assert.equal(readDeckCode("NN1.999~1-2~3"), null);
});
