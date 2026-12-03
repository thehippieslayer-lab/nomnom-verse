// K13: the structured log. A table that only sees each action's events ends with the board of the state.
import assert from "node:assert/strict";
import { test } from "node:test";
import { randomSetup } from "./invariants.ts";
import { emptyBoard, replayBoard, type BoardModel, type CardShown } from "./journal.ts";
import { Kernel } from "./kernel.ts";
import { attackWith } from "./playkit.ts";
import { pinDice } from "./sandbox.ts";
import { scenario } from "./scenario.ts";
import type { GameState } from "./types.ts";
import { HIDDEN, view } from "./view.ts";

const IN_PLAY = new Set(["party", "nomster", "boss", "relic"]);

/** The board as the state has it, in the events' terms. */
function truth(s: GameState) {
  const cards = s.inst
    .filter((i) => IN_PLAY.has(i.loc))
    .map((i) => [i.id, i.cardId, i.owner, i.loc, i.space, i.damage, i.level, i.resting, i.ap].join("|"))
    .sort();
  const players = s.players.map((p) => [p.xp, p.dpFree, p.hand.length, p.deck.length, p.discard.join(",")].join("|"));
  return { cards, players, turn: [s.turn, s.phase, s.active, s.winner].join("|") };
}

function model(m: BoardModel) {
  const cards = [...m.cards.values()].map((c: CardShown) => [c.id, c.cardId, c.owner, c.loc, c.space, c.damage, c.level, c.resting, c.ap].join("|")).sort();
  const players = m.players.map((p) => (p ? [p.xp, p.dpFree, p.hand, p.deck, p.discard.join(",")].join("|") : "-"));
  return { cards, players, turn: m.turn ? [m.turn.turn, m.turn.phase, m.turn.active, m.turn.winner].join("|") : "-" };
}

test("replaying each action's events alone rebuilds the board, in random games over the whole set", () => {
  for (let g = 0; g < 6; g++) {
    let s = Kernel.create(randomSetup(g, g % 2 ? "all" : "starter"));
    const m = replayBoard(emptyBoard(), s.events ?? []);
    for (let n = 0; n < 300 && s.winner === null; n++) {
      const legal = Kernel.legal(s);
      if (!legal.length) break;
      s = Kernel.apply(s, legal[(n * 5 + g) % legal.length]!);
      replayBoard(m, s.events ?? []);
      assert.deepEqual(model(m), truth(s), `game ${g}, after action ${n}`);
    }
  }
});

test("an Attack leaves its story as events, in order: declared, the dice, the damage, the KO", () => {
  let s = scenario({
    name: "x",
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1", level: 1 }] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Bugadon", id: "bug", at: "B S1" }] },
  });
  pinDice(s, [1]);
  s = attackWith(s, "zoe", "bug");
  assert.deepEqual(s.events!.filter((e) => e.type === "attack"), [{ type: "attack", attacker: "zoe", target: "bug" }]);
  const seen: string[] = [];
  // One action at a time: each action's events are its own.
  for (let n = 0; n < 10 && s.combat; n++) {
    const pass = Kernel.legal(s).find((a) => a.type === "pass_combat") ?? { type: "choose" as const, index: 0 };
    s = Kernel.apply(s, pass);
    for (const e of s.events ?? []) if (["roll", "damage", "ko", "gone"].includes(e.type)) seen.push(e.type);
  }
  assert.ok(seen.indexOf("damage") >= 0 && seen.indexOf("ko") > seen.indexOf("damage"), `damage then KO: ${seen.join(", ")}`);
  assert.ok(seen.includes("gone"), "and the card leaves the board");
});

test("before the reveal, a viewer's events show the other explorer's cards face down", () => {
  let s = Kernel.create(randomSetup(2, "starter"));
  for (let n = 0; n < 40 && s.phase !== "reveal"; n++) s = Kernel.apply(s, Kernel.legal(s)[0]!);
  assert.equal(s.revealed, false);
  // Replay A's view of events from the start: B's cards never show.
  let t = Kernel.create(randomSetup(2, "starter"));
  const seen = new Set<string>();
  const collect = (x: GameState) => {
    for (const e of view(x, 0).events ?? []) if (e.type === "card" && e.card.owner === 1) seen.add(e.card.cardId);
  };
  collect(t);
  for (let n = 0; n < 40 && t.phase !== "reveal"; n++) {
    t = Kernel.apply(t, Kernel.legal(t)[0]!);
    collect(t);
  }
  assert.deepEqual([...seen], [HIDDEN]);
});
