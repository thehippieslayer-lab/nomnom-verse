// K3: timed effects and counters (ENGINE_BLUEPRINT §4.3).
import assert from "node:assert/strict";
import { test } from "node:test";
import { AMOS_BOSS, AMOS_DECK, RALPH_BOSS, RALPH_DECK } from "../data/decks.ts";
import { addEffect, bump, count, leftPlay, once } from "./effects.ts";
import { Kernel } from "./kernel.ts";
import { stat } from "./stats.ts";
import type { GameState, Inst } from "./types.ts";

const NEUTRAL = "ks-bs-108";

function table(): GameState {
  const s = Kernel.create({
    seed: 3,
    names: ["Ralph", "Amos"],
    decks: [RALPH_DECK.slice(), AMOS_DECK.slice()],
    sectors: [Array(5).fill(NEUTRAL), Array(5).fill(NEUTRAL)],
    bosses: [RALPH_BOSS, AMOS_BOSS],
  });
  s.phase = "party";
  s.revealed = true;
  s.active = 0;
  s.inst = s.inst.filter((i) => i.loc === "boss");
  // The other explorer needs a Party, or the match is already over.
  put(s, "ks-bs-4", { id: "enemy", owner: 1, space: 0 });
  return s;
}

function put(s: GameState, cardId: string, extra: Partial<Inst> = {}): Inst {
  const i: Inst = {
    id: `t${s.inst.length}`, cardId, owner: 0, loc: "party", slot: 0, space: 2, hearts: 8, damage: 0, ap: 3,
    resting: false, level: 0, stunned: false, attached: [], packed: [], attackedThisTurn: false,
    attacksDeclared: 0, enteredThisTurn: false, ...extra,
  };
  s.inst.push(i);
  return i;
}

const toEnd = (s: GameState) => {
  let x = s;
  for (let n = 0; n < 6 && x.active === 0; n++) x = Kernel.apply(x, { type: "pass_phase" });
  return x;
};

test("'+N until the end of turn' counts now and is gone after End of Turn", () => {
  const s = table();
  const ralph = put(s, "ks-bs-1");
  addEffect(s, { target: ralph.id, label: "Shroom Burger", mod: { power: 3 }, until: "end-of-turn" });
  assert.equal(stat(s, ralph, "power"), 5);
  const next = toEnd(s);
  assert.equal(next.active, 1);
  assert.equal(stat(next, next.inst.find((i) => i.id === ralph.id)!, "power"), 2);
  assert.equal(next.effects.length, 0);
});

test("'cannot declare Attacks until their next Rest' blocks Attack until that card Rests", () => {
  const s = table();
  const ralph = put(s, "ks-bs-1", { space: 9 });
  const daddy = s.inst.find((i) => i.cardId === AMOS_BOSS)!;
  ralph.space = daddy.space;
  const attacks = (x: GameState) => Kernel.legal(x).filter((a) => a.type === "attack").length;
  assert.ok(attacks(s) > 0);
  addEffect(s, { target: ralph.id, label: "Befriend", flag: "no-attack", until: "target-next-rest" });
  assert.equal(attacks(s), 0);
  const after = Kernel.apply(s, { type: "rest", instId: ralph.id });
  assert.equal(after.effects.length, 0, "the Rest ends it");
});

test("an effect that lasts while its source stays ends when the source leaves play", () => {
  const s = table();
  const ralph = put(s, "ks-bs-1");
  const vincen = put(s, "ks-bs-4", { slot: 1, hearts: 1 });
  addEffect(s, { source: vincen.id, target: ralph.id, mod: { move: 1 }, until: "source-leaves" });
  assert.equal(stat(s, ralph, "move"), 4);
  s.inst = s.inst.filter((i) => i.id !== vincen.id);
  // The kernel calls leftPlay on every KO and Release; here we check the sweep itself.
  leftPlay(s, vincen.id);
  assert.equal(stat(s, ralph, "move"), 3);
});

test("once per turn resets at End of Turn; once per game does not", () => {
  const s = table();
  put(s, "ks-bs-1");
  assert.equal(once(s, "turn:hush-street:p0"), true);
  assert.equal(once(s, "turn:hush-street:p0"), false);
  assert.equal(once(s, "game:rain-canopy:p0"), true);
  bump(s, "turn:attacks:t1>t2");
  bump(s, "turn:attacks:t1>t2");
  assert.equal(count(s, "turn:attacks:t1>t2"), 2);
  const next = toEnd(s);
  assert.equal(once(next, "turn:hush-street:p0"), true);
  assert.equal(once(next, "game:rain-canopy:p0"), false);
  assert.equal(count(next, "turn:attacks:t1>t2"), 0);
});

test("effects and counters are part of the hash", () => {
  const a = table();
  const b = table();
  assert.equal(Kernel.hash(a), Kernel.hash(b));
  bump(b, "game:x");
  assert.notEqual(Kernel.hash(a), Kernel.hash(b));
});
