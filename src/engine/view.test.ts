// K12: the per-player view. Nothing a player may not see is in their view.
import assert from "node:assert/strict";
import { test } from "node:test";
import { STARTERS } from "../data/decks.ts";
import { randomSetup } from "./invariants.ts";
import { Kernel } from "./kernel.ts";
import { choose } from "./playkit.ts";
import { PRIVATE } from "./query.ts";
import { scenario } from "./scenario.ts";
import type { GameState } from "./types.ts";
import { HIDDEN, view } from "./view.ts";

test("the other explorer's hand and both decks are hidden; sizes show; your own hand shows", () => {
  const s = scenario({
    name: "x",
    A: { party: [{ card: "Zoe Branch" }], hand: ["Egg of Aeons"], deck: ["Mugi", "Kaya"] },
    B: { party: [{ card: "Amos Saurus" }], hand: ["Smoke Shell", "Dragon Scale"], deck: ["Tag Team"] },
  });
  const v = view(s, 0);
  assert.deepEqual(v.players[0].hand, ["ks-bs-77"], "A sees A's hand");
  assert.deepEqual(v.players[1].hand, [HIDDEN, HIDDEN], "A sees how many cards B holds, not which");
  assert.deepEqual(v.players[0].deck, [HIDDEN, HIDDEN], "not even A's own deck order");
  assert.deepEqual(v.players[1].deck, [HIDDEN]);
  const text = JSON.stringify(v);
  for (const id of ["ks-bs-103", "ks-bs-91", "ks-bs-107", "ks-bs-2", "ks-bs-7"]) assert.ok(!text.includes(`"${id}"`), `${id} does not leak`);
  assert.equal(v.seed, 0, "no seed to predict dice or shuffles from");
});

test("the other explorer's decision shows only that they are deciding", () => {
  // B's Dawn Tree takes damage: B may search; A sees no options.
  const s = scenario({ name: "x", A: { party: [{ card: "Zoe Branch" }] }, B: { party: [{ card: "Amos Saurus" }], boss: "The Dawn Tree", deck: ["Dawntree Guardian"] } });
  const tree = s.inst.find((i) => i.cardId === "ks-bs-20")!;
  tree.damage = 0;
  s.queue.push({ who: 1, prompt: "The Dawn Tree: take which card from your deck?", options: [{ label: "Take Dawntree Guardian", value: "ks-bs-22" }], then: { do: "search-take", ctx: { who: 1 } } });
  const a = view(s, 0);
  assert.equal(a.queue[0]!.prompt, "B is deciding.");
  assert.ok(!JSON.stringify(a.queue).includes("Dawntree"));
  assert.equal(view(s, 1).queue[0]!.options[0]!.label, "Take Dawntree Guardian", "B sees its own choice");
});

test("a card searched from a deck into a hand is named only to its explorer", () => {
  let s = scenario({ name: "x", A: { party: [{ card: "Zoe Branch" }], deck: ["Mugi", "Smoke Shell"], hand: ["Chatterbox"], xp: 5 }, B: { party: [{ card: "Amos Saurus" }] } });
  // Chatterbox: Release it to Search the deck for a Champion (Mugi, the only one: no choice to make).
  s = choose(s, /Chatterbox/);
  s = choose(s, /^Release Chatterbox/);
  const mine = view(s, 0).log.join("\n");
  const theirs = view(s, 1).log.join("\n");
  assert.match(mine, /searches Mugi into their hand/);
  assert.ok(!/Mugi/.test(theirs), "B does not learn which card");
  assert.match(theirs, /searches a card from their deck into their hand/);
  assert.ok(!theirs.includes(PRIVATE));
});

test("before the reveal, the other explorer's starting Champion, Sectors and Boss are face down", () => {
  let s = Kernel.create({ seed: 3, names: ["A", "B"], decks: STARTERS.decks(), sectors: STARTERS.sectors(), bosses: STARTERS.bosses });
  for (let n = 0; n < 40 && !s.revealed && s.phase !== "reveal"; n++) s = Kernel.apply(s, Kernel.legal(s)[0]!);
  assert.equal(s.revealed, false);
  const v = view(s, 0);
  for (const i of v.inst) if (i.owner === 1) assert.equal(i.cardId, HIDDEN);
  assert.ok(v.players[1].sectors.every((x) => x === HIDDEN));
  assert.equal(v.players[1].bossId, HIDDEN);
  assert.ok(v.inst.some((i) => i.owner === 0 && i.cardId !== HIDDEN), "A's own cards show");
});

/** Every card id the viewer may know: their hand, every Discard, everything in play (after the reveal), and log lines they read. */
function leaks(s: GameState, who: 0 | 1): string[] {
  const v = view(s, who);
  const out: string[] = [];
  if (v.players[who ^ 1].hand.some((x) => x !== HIDDEN)) out.push("the other hand");
  if (v.players.some((p) => p.deck.some((x) => x !== HIDDEN))) out.push("a deck");
  if (v.queue.some((q) => q.who !== who && q.options.some((o) => o.value !== null))) out.push("the other's decision");
  if (v.log.some((l) => l.includes(PRIVATE))) out.push("an encoded log line");
  return out;
}

test("in random games over the whole set, no view at any point shows a hidden hand, deck, decision or log line", () => {
  for (let g = 0; g < 6; g++) {
    let s = Kernel.create(randomSetup(g, g % 2 ? "all" : "starter"));
    for (let n = 0; n < 250 && s.winner === null; n++) {
      for (const who of [0, 1] as const) assert.deepEqual(leaks(s, who), [], `game ${g}, step ${n}, viewer ${who}`);
      const legal = Kernel.legal(s);
      if (!legal.length) break;
      s = Kernel.apply(s, legal[(n * 7 + g) % legal.length]!);
    }
  }
});
