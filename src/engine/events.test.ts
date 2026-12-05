// K9: Event cards resolve when Called, then go to the Discard (rulebook p.11). Each test names the face it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Kernel } from "./kernel.ts";
import { stat } from "./stats.ts";
import { act, by, fight, inst } from "./testkit.ts";
import type { GameState } from "./types.ts";

const RUSH = "ks-bs-104";
const RESEARCH = "ks-bs-105";
const BANISH = "ks-bs-106";
const TAG = "ks-bs-107";

/** Ralph for explorer 0 in the Party phase; explorer 1 has `enemy` as a Nomster far away. */
function table(hand: string[], enemy = "ks-bs-45"): GameState {
  const s = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 4, hearts: 8, ap: 1 }),
    inst({ id: "d", cardId: enemy, owner: 1, loc: "nomster", space: 9, hearts: 10, ap: 0 }),
  );
  s.players[0]!.hand = hand.slice();
  return s;
}

const labels = (s: GameState) => s.queue[0]?.options.map((o) => o.label) ?? [];

test("Adrenaline Rush — Target Ally recovers 1AP and Gains +2 power / +2 move until the end of turn", () => {
  const s0 = table([RUSH]);
  const before = { power: stat(s0, by(s0, "a")!, "power"), move: stat(s0, by(s0, "a")!, "move") };
  const s = act(s0, { type: "call_event", cardId: RUSH });
  const a = by(s, "a")!;
  assert.equal(a.ap, 2);
  assert.equal(stat(s, a, "power"), before.power + 2);
  assert.equal(stat(s, a, "move"), before.move + 2);
  assert.ok(s.effects.every((e) => e.until === "end-of-turn"));
  assert.deepEqual(s.players[0]!.hand, []);
  assert.ok(s.players[0]!.discard.includes(RUSH), "an Event is Discarded after");
});

test("Adrenaline Rush asks which Ally when there is more than one", () => {
  const s0 = table([RUSH]);
  s0.inst.push(inst({ id: "b", cardId: "ks-bs-3", owner: 0, slot: 1, space: 2, ap: 0 }));
  let s = act(s0, { type: "call_event", cardId: RUSH });
  assert.deepEqual(labels(s), ["Ralph Branch", "Amos Saurus"]);
  s = act(s, { type: "choose", index: 1 });
  assert.equal(by(s, "b")!.ap, 1);
  assert.equal(by(s, "a")!.ap, 1, "Ralph is untouched");
});

test("Rampant Research — You may Discard X to Draw X+1", () => {
  const s0 = table([RESEARCH, "ks-bs-88", "ks-bs-91", "ks-bs-100"]);
  const top = s0.players[0]!.deck.slice(0, 2);
  let s = act(s0, { type: "call_event", cardId: RESEARCH });
  assert.deepEqual(labels(s), ["Discard Med-kit", "Discard Dragon Scale", "Discard Saw Blade", "Stop and draw 1"]);
  s = act(s, { type: "choose", index: 0 });
  assert.deepEqual(labels(s), ["Discard Dragon Scale", "Discard Saw Blade", "Stop and draw 2"]);
  s = act(s, { type: "choose", index: 2 });
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-91", "ks-bs-100", ...top]);
  assert.deepEqual(s.players[0]!.discard.slice(-2), ["ks-bs-88", RESEARCH], "the Event goes to the Discard after it resolves (owner ruling 2026-12-05)");
  assert.equal(s.queue.length, 0);
});

test("Rampant Research with X = 0 draws 1", () => {
  const s0 = table([RESEARCH]);
  const top = s0.players[0]!.deck[0]!;
  const s = act(s0, { type: "call_event", cardId: RESEARCH });
  assert.deepEqual(s.players[0]!.hand, [top]);
});

test("Cosmic Banishment — Release an Ally you control to K.O. target Nomster with Calling Cost 3 or higher", () => {
  // Cactuarnasaur costs 3 DP and has an XP Prize of 4.
  const s0 = table([BANISH], "ks-bs-42");
  s0.inst.push(inst({ id: "b", cardId: "ks-bs-14", owner: 0, slot: 1, space: 2 }));
  s0.players[0]!.xp = 0;
  let s = act(s0, { type: "call_event", cardId: BANISH });
  assert.deepEqual(labels(s), ["Ralph Branch", "Waggz"], "which Ally to Release");
  s = act(s, { type: "choose", index: 1 });
  assert.equal(by(s, "b"), undefined);
  assert.ok(s.players[0]!.discard.includes("ks-bs-14"));
  assert.equal(by(s, "d"), undefined, "the only Nomster that qualifies is K.O.'d");
  assert.equal(s.players[0]!.xp, 0, "no XP Prize for a Nomster K.O.'d this way (owner ruling 2026-12-01)");
});

test("Cosmic Banishment is not offered without a Nomster of Calling Cost 3 or higher", () => {
  const s = table([BANISH], "ks-bs-45"); // Nomkey costs 1
  assert.equal(Kernel.legal(s).some((x) => x.type === "call_event"), false);
});

test("Tag Team — Return a Party Ally to your hand to Call a Champion or Pathfinder into the same location for free", () => {
  const s0 = table([TAG, "ks-bs-3"]);
  by(s0, "a")!.gear.push({ id: "g-m", cardId: "ks-bs-88", owner: 0, role: "equipped" });
  by(s0, "a")!.damage = 5;
  s0.players[0]!.xp = 1;
  // Owner ruling 2026-12-01: the card Called is a different card, so Ralph himself is not offered.
  const s = act(s0, { type: "call_event", cardId: TAG });
  assert.deepEqual(labels(s), [], "Amos is the only card to Call");
  const amos = s.inst.find((i) => i.cardId === "ks-bs-3")!;
  assert.equal(amos.space, 4, "the same location");
  assert.equal(amos.slot, 0);
  assert.equal(amos.resting, false);
  assert.equal(amos.ap, 2);
  assert.equal(s.players[0]!.xp, 1, "for free");
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-1"]);
  assert.ok(s.players[0]!.discard.includes("ks-bs-88"), "what Ralph carried is Discarded");
});

test("Tag Team must Call a different card from the one it Returns (owner ruling 2026-12-01)", () => {
  const call = (s: GameState) => Kernel.legal(s).some((a) => a.type === "call_event" && a.cardId === TAG);
  assert.equal(call(table([TAG])), false, "with no other Champion or Pathfinder in hand it is not offered");
  assert.equal(call(table([TAG, "ks-bs-3"])), true);
});
