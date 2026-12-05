// Phase D: deck rules (D3) and share codes (D4).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS } from "../data/cards.ts";
import { STARTER_DECKS, checkDeck, deckCode, readDeckCode } from "../data/deckbook.ts";

test("the starter decks are legal (rulebook p.6: 40+ cards, 5 Sectors, 1 Boss; the faces' limits)", () => {
  for (const d of STARTER_DECKS) assert.deepEqual(checkDeck(d).problems, [], d.name);
});

test("a deck that breaks a rule says which (D3; alt arts and Sectors: owner rulings 2026-12-03)", () => {
  const ralph = STARTER_DECKS[0]!;
  const short = { ...ralph, cards: ralph.cards.slice(0, 30) };
  assert.ok(checkDeck(short).problems.some((p) => /needs at least 40/.test(p)));
  const bugadon = CARDS.find((c) => c.name === "Bugadon" && !c.id.endsWith("-alt"))!.id;
  const alt = CARDS.find((c) => c.name === "Bugadon" && c.id.endsWith("-alt"))!.id;
  const nine = { ...ralph, cards: [...ralph.cards.slice(0, 31), ...Array(5).fill(bugadon), ...Array(4).fill(alt)] };
  const c = checkDeck(nine);
  assert.ok(c.problems.some((p) => /9 × Bugadon: its face allows 8 per deck \(an alt art is the same card\)/.test(p)), c.problems.join("; "));
  assert.equal(c.readings.length, 0, "ruled: no reading left to name");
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

test("each Game Ghost is its own card in a deck (owner ruling 2026-12-03; one in control at a time is a play rule)", () => {
  const ralph = STARTER_DECKS[0]!;
  const ghosts = CARDS.filter((c) => /Game Ghost/.test(c.name) || [144, 145, 146, 147, 148].includes(Number(c.id.match(/(\d+)/)?.[1]))).filter((c) => !c.id.endsWith("-alt"));
  assert.equal(ghosts.length, 5, ghosts.map((g) => g.name).join(", "));
  const d = { ...ralph, cards: [...ralph.cards, ...ghosts.map((g) => g.id)] };
  assert.ok(checkDeck(d).ok, checkDeck(d).problems.join("; "));
});

test("the builder adds a card only while its face's per-deck limit allows, alt arts counted together (owner, 2026-12-05; ruling 2026-12-03)", async () => {
  const { roomFor } = await import("../data/deckbook.ts");
  const { card } = await import("../data/cards.ts");
  const limit = card("ks-bs-40").perDeck!;
  const deck = Array(limit - 1).fill("ks-bs-40");
  assert.equal(roomFor(deck, "ks-bs-40").room, 1);
  assert.equal(roomFor([...deck, "ks-bs-150-alt"], "ks-bs-40").room, 0, "Bugadon's alt art takes the last place");
  assert.equal(roomFor([...deck, "ks-bs-150-alt"], "ks-bs-150-alt").room, 0);
  assert.equal(roomFor([], "ks-bs-144").limit, card("ks-bs-144").perDeck, "each Game Ghost is its own card");
});

test("each side's five Sectors are shuffled every match, apart from the deck (rulebook p.6; owner, 2026-12-05)", async () => {
  const { Kernel } = await import("./kernel.ts");
  const { STARTERS } = await import("../data/decks.ts");
  const orders = new Set<string>();
  for (let seed = 1; seed <= 12; seed++) {
    const s = Kernel.create({ seed, names: ["A", "B"], decks: STARTERS.decks(), sectors: STARTERS.sectors(), bosses: STARTERS.bosses });
    assert.deepEqual([...s.players[0].sectors].sort(), [...STARTERS.sectors()[0]].sort(), "the same five Sectors");
    orders.add(s.players[0].sectors.join() + "|" + s.players[1].sectors.join());
  }
  assert.ok(orders.size >= 10, `${orders.size} different layouts in 12 matches`);
});

test("the owner's four decks (2026-12-05) are built in, each a legal deck as the owner listed it", async () => {
  const { OWNER_DECKS } = await import("../data/ownerDecks.ts");
  const { STARTER_DECKS, checkDeck } = await import("../data/deckbook.ts");
  const { card } = await import("../data/cards.ts");
  assert.deepEqual(OWNER_DECKS.map((d) => card(d.boss).name), ["Alpha Horned Fly", "King Regulos", "Big Daddy Battleship", "Asterex"]);
  for (const d of OWNER_DECKS) {
    const c = checkDeck(d);
    assert.ok(c.ok, `${d.name}: ${c.problems.join(" ")}`);
    assert.ok(STARTER_DECKS.some((x) => x.id === d.id), `${d.name} is offered`);
  }
  const count = (id: string, name: string) => OWNER_DECKS.find((d) => d.id === id)!.cards.filter((x) => card(x).name === name).length;
  assert.equal(count("owner-alpha-horned-fly", "Horned Fly"), 6);
  assert.equal(count("owner-asterex", "Bugadon"), 8);
  assert.equal(count("owner-king-regulos", "Televine"), 4, "Chattervine read as Televine (owner, 2026-12-05)");
  assert.equal(count("owner-king-regulos", "Kangoroh"), 1, "Kangoroh is 1 per deck");
  assert.equal(count("owner-king-regulos", "Chatterbox"), 2, "the 40th card, a second Chatterbox (owner, 2026-12-05)");
});
