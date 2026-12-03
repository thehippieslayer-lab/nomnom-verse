// Phase 3, wave 3b: the other Champions, Pathfinders and Bosses, encoded from docs/nomnom/faces.jsonl.
// Each test names the face line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Kernel } from "./kernel.ts";
import { hasKeyword, stat } from "./stats.ts";
import { act, by, fight, inst, pinDice } from "./testkit.ts";
import type { GameState } from "./types.ts";

const far = () => inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 });
const labels = (s: GameState) => s.queue[0]?.options.map((o) => o.label) ?? [];
function levelTo(s: GameState, id: string, n: number): GameState {
  for (let k = 0; k < n; k++) {
    s.players[0]!.xp = 5;
    s = act(s, { type: "level_up", instId: id });
  }
  return s;
}
function settle(s: GameState): GameState {
  while (s.combat && !s.queue.length) s = act(s, { type: "pass_combat" });
  return s;
}

test("Belmonti — Lvl.1: Draw 1 · Lvl.2: Draw 2 · Lvl.3: (1 AP) New Discovery", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-8", owner: 0, hearts: 6, ap: 0 }), far());
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-80", "ks-bs-82", "ks-bs-84", "ks-bs-90", "ks-bs-3", "ks-bs-45"];
  let s = levelTo(s0, "a", 1);
  assert.equal(s.players[0]!.hand.length, 1);
  s = levelTo(s, "a", 1);
  assert.equal(s.players[0]!.hand.length, 3);
  by(s, "a")!.ap = 3;
  assert.equal(Kernel.legal(s).some((x) => x.type === "activate"), false, "no New Discovery below Lvl.3");
  s = levelTo(s, "a", 1);
  by(s, "a")!.ap = 3;
  assert.ok(Kernel.legal(s).some((x) => x.type === "activate" && x.cardId === "ks-bs-8"));
});

test("Zara Deena — Lvl.1: Gain +1AP · Lvl.2: (1 AP) New Discovery", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-13", owner: 0, hearts: 6, ap: 0 }), far());
  s0.players[0]!.deck = [];
  const ap = stat(s0, by(s0, "a")!, "ap");
  let s = levelTo(s0, "a", 1);
  assert.equal(stat(s, by(s, "a")!, "ap"), ap + 1);
  s = levelTo(s, "a", 1);
  by(s, "a")!.ap = 3;
  assert.ok(Kernel.legal(s).some((x) => x.type === "activate" && x.cardId === "ks-bs-13"));
});

test("Genius (p.23) — Items Called targeting this card cost 1 XP less (Zoe Branch)", () => {
  const s = fight(inst({ id: "z", cardId: "ks-bs-6", owner: 0, hearts: 7 }), far());
  s.inst.push(inst({ id: "r", cardId: "ks-bs-1", owner: 0, slot: 1, space: 7 }));
  s.players[0]!.hand = ["ks-bs-90"]; // Dino Blood costs 4
  s.players[0]!.xp = 3;
  const offers = Kernel.legal(s).filter((x) => x.type === "attach").map((x) => x.targetId);
  assert.deepEqual(offers, ["z"], "3 XP is enough only for the Genius");
  const after = act(s, { type: "attach", cardId: "ks-bs-90", targetId: "z" });
  assert.equal(after.players[0]!.xp, 0, "paid 3");
});

test("Dawntree Guardian — Piercing · Demolishing Strike (+2 Attack Power to this card's 1st Attack each turn)", () => {
  const s = fight(inst({ id: "g", cardId: "ks-bs-22", owner: 0, hearts: 8 }), inst({ id: "n", cardId: "ks-bs-42", owner: 1, loc: "nomster", space: 7, hearts: 10 }));
  const g = by(s, "g")!;
  assert.ok(hasKeyword(s, g, "piercing"));
  assert.equal(stat(s, g, "power", by(s, "n")!), stat(s, g, "power") + 2, "first Attack this turn");
  g.attacksDeclared = 1;
  assert.equal(stat(s, g, "power", by(s, "n")!), stat(s, g, "power"), "not the second");
});

test("Leo Draxis — SLAYER: Local Allies gain +3 power until the end of turn", () => {
  const s0 = fight(inst({ id: "l", cardId: "ks-bs-132", owner: 0, hearts: 12, space: 7 }), inst({ id: "n", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 7, hearts: 4, damage: 3 }));
  s0.inst.push(inst({ id: "w", cardId: "ks-bs-14", owner: 0, slot: 1, space: 7 }), inst({ id: "f", cardId: "ks-bs-3", owner: 0, slot: 2, space: 5 }));
  const before = { l: stat(s0, by(s0, "l")!, "power"), w: stat(s0, by(s0, "w")!, "power"), f: stat(s0, by(s0, "f")!, "power") };
  const s = settle(act(s0, { type: "attack", instId: "l", targetId: "n" }));
  assert.equal(by(s, "n"), undefined, "Leo K.O.'s the Nomkey");
  assert.equal(stat(s, by(s, "w")!, "power"), before.w + 3, "a Local Ally");
  assert.equal(stat(s, by(s, "l")!, "power"), before.l + 3, "Leo himself is one of his Allies");
  assert.equal(stat(s, by(s, "f")!, "power"), before.f, "an Ally in another Sector is not Local");
});

test("Leo Draxis — KO'd: Local Allies Heal 3 hearts", () => {
  const s0 = fight(inst({ id: "n", cardId: "ks-bs-42", owner: 1, loc: "nomster", space: 7, hearts: 10, ap: 2 }), inst({ id: "l", cardId: "ks-bs-132", owner: 0, hearts: 12, damage: 11, space: 7 }));
  s0.active = 1;
  s0.phase = "nomster";
  s0.inst.push(inst({ id: "w", cardId: "ks-bs-14", owner: 0, slot: 1, space: 7, damage: 3 }), inst({ id: "f", cardId: "ks-bs-3", owner: 0, slot: 2, space: 5, damage: 3 }));
  const s = settle(act(s0, { type: "attack", instId: "n", targetId: "l" }));
  assert.equal(by(s, "l"), undefined);
  assert.equal(by(s, "w")!.damage, 0, "the Local Ally heals 3");
  assert.equal(by(s, "f")!.damage, 3, "not one in another Sector");
});

test("Tamer T — (1 AP) Befriend: Target Local Enemy cannot declare Attacks until their next Rest. Roll a d6; if 1, Release this card", () => {
  const board = () => {
    const s = fight(inst({ id: "t", cardId: "ks-bs-167", owner: 0, hearts: 7, space: 7 }), inst({ id: "n", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 7, hearts: 4, ap: 2 }));
    s.inst.push(inst({ id: "w", cardId: "ks-bs-14", owner: 0, slot: 1, space: 7 }));
    return s;
  };
  let s = board();
  pinDice(s, 4);
  s = act(s, { type: "activate", instId: "t", cardId: "ks-bs-167" });
  assert.ok(by(s, "t"), "4: Tamer T stays");
  assert.ok(s.effects.some((e) => e.target === "n" && e.flag === "no-attack" && e.until === "target-next-rest"));
  s.active = 1;
  s.phase = "nomster";
  assert.equal(Kernel.legal(s).some((x) => x.type === "attack" && x.instId === "n"), false, "the Nomkey cannot declare Attacks");
  s = board();
  pinDice(s, 1);
  s = act(s, { type: "activate", instId: "t", cardId: "ks-bs-167" });
  assert.equal(by(s, "t"), undefined, "1: Tamer T is Released");
});

test("Tamer T — Cards with the \"Companion\" Ability will Attach to this card for 1XP less", () => {
  const s = fight(inst({ id: "t", cardId: "ks-bs-167", owner: 0, hearts: 7 }), far());
  s.inst.push(inst({ id: "r", cardId: "ks-bs-1", owner: 0, slot: 1, space: 7 }));
  s.players[0]!.hand = ["ks-bs-15"]; // Lenny, Companion, costs 3
  s.players[0]!.xp = 2;
  assert.deepEqual(Kernel.legal(s).filter((x) => x.type === "attach").map((x) => x.targetId), ["t"]);
  const after = act(s, { type: "attach", cardId: "ks-bs-15", targetId: "t" });
  assert.equal(after.players[0]!.xp, 0);
});

test("Raise Shields (Mugi Lvl.2, Kaya Lvl.1, Roland-1) — (1 AP) Nullify the next Damage dealt to this card", () => {
  const s0 = fight(inst({ id: "k", cardId: "ks-bs-7", owner: 0, hearts: 8, ap: 0, space: 3 }), inst({ id: "n", cardId: "ks-bs-42", owner: 1, loc: "nomster", space: 3, hearts: 10, ap: 2 }));
  s0.players[0]!.deck = [];
  let s = levelTo(s0, "k", 1);
  by(s, "k")!.ap = 2;
  s = act(s, { type: "activate", instId: "k", cardId: "ks-bs-7" });
  assert.ok(s.effects.some((e) => e.target === "k" && e.flag === "shield" && e.until === "used"));
  // Hand the turn to the Nomster's explorer.
  s.active = 1;
  s.phase = "nomster";
  s.activeAlly = null;
  s = settle(act(s, { type: "attack", instId: "n", targetId: "k" }));
  assert.equal(by(s, "k")!.damage, 0, "the shield takes the hit");
  assert.equal(s.effects.some((e) => e.flag === "shield"), false, "and is used up");
});

test("Kaya — Lvl.3: Target Explorer Discards 2 (that explorer picks)", () => {
  const s0 = fight(inst({ id: "k", cardId: "ks-bs-7", owner: 0, hearts: 8, ap: 0 }), far());
  s0.players[0]!.deck = [];
  let s = levelTo(s0, "k", 2);
  s.players[1]!.hand = ["ks-bs-80", "ks-bs-82", "ks-bs-90"];
  s = levelTo(s, "k", 1);
  assert.deepEqual(labels(s), ["Amos", "Ralph"], "either explorer");
  s = act(s, { type: "choose", index: 0 });
  assert.equal(s.queue[0]!.who, 1, "the target explorer picks");
  s = act(s, { type: "choose", index: 2 });
  s = act(s, { type: "choose", index: 0 });
  assert.deepEqual(s.players[1]!.hand, ["ks-bs-82"]);
  assert.deepEqual(s.players[1]!.discard.slice(-2), ["ks-bs-90", "ks-bs-80"]);
});

test("Udoni — Lvl.1: Chef's Kiss · Lvl.2: I Need Backup: Search your deck for a Champion", () => {
  const s0 = fight(inst({ id: "u", cardId: "ks-bs-11", owner: 0, ap: 0 }), far());
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-80", "ks-bs-3"];
  let s = levelTo(s0, "u", 1);
  by(s, "u")!.ap = 2;
  assert.ok(Kernel.legal(s).some((x) => x.type === "activate" && x.cardId === "ks-bs-11"));
  s = levelTo(s, "u", 1);
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-3"]);
});

test("Lily — REST: Roll a d6; Heal all Local and Adjacent Allies by the result", () => {
  const s0 = fight(inst({ id: "l", cardId: "ks-bs-16", owner: 1, loc: "boss", space: 9, hearts: 20, damage: 2, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 0, space: 5 }));
  s0.phase = "nomster";
  s0.inst.push(
    inst({ id: "a", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, damage: 3 }),
    inst({ id: "b", cardId: "ks-bs-45", owner: 1, loc: "nomster", slot: 1, space: 8, hearts: 4, damage: 3 }),
    inst({ id: "c", cardId: "ks-bs-45", owner: 1, loc: "nomster", slot: 2, space: 6, hearts: 4, damage: 3 }),
  );
  const rest = Kernel.legal(s0).find((x) => x.type === "rest" && x.instId === "l");
  assert.ok(rest, "the Boss may Rest");
  pinDice(s0, 2);
  const s = act(s0, rest!);
  assert.equal(by(s, "l")!.damage, 0, "Lily herself is one of her Allies");
  assert.equal(by(s, "a")!.damage, 1, "Local");
  assert.equal(by(s, "b")!.damage, 1, "Adjacent");
  assert.equal(by(s, "c")!.damage, 3, "two Sectors away");
});

test("King Regulos — (1 AP) Primal Roar: +1 Attack Power to Kaiju Allies until the end of turn", () => {
  const s0 = fight(inst({ id: "k", cardId: "ks-bs-19", owner: 0, loc: "boss", space: 9, hearts: 15, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 5 }));
  s0.phase = "nomster";
  s0.inst.push(inst({ id: "b", cardId: "ks-bs-33", owner: 0, loc: "nomster", space: 8, hearts: 6 }), inst({ id: "v", cardId: "ks-bs-37", owner: 0, loc: "nomster", slot: 1, space: 8, hearts: 6 }));
  const before = (s: GameState, id: string) => stat(s, by(s, id)!, "power");
  const s = act(s0, { type: "activate", instId: "k", cardId: "ks-bs-19" });
  assert.equal(before(s, "b"), before(s0, "b") + 1, "Gamma Bat is a Kaiju");
  assert.equal(before(s, "v"), before(s0, "v"), "Voltaraptor is not");
});

test("The Dawn Tree — (1 AP) Rejuvenate: Heal 1 heart on any Ally, itself included (owner ruling 2026-12-03)", () => {
  const s0 = fight(inst({ id: "t", cardId: "ks-bs-20", owner: 0, loc: "boss", space: 9, hearts: 15, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 5 }));
  s0.phase = "nomster";
  s0.inst.push(inst({ id: "n", cardId: "ks-bs-45", owner: 0, loc: "nomster", space: 2, hearts: 4, damage: 2 }));
  let s = act(s0, { type: "activate", instId: "t", cardId: "ks-bs-20" });
  assert.deepEqual(labels(s), ["Heal The Dawn Tree by 1", "Heal Ralph Branch by 1", "Heal Nomkey by 1"], "the explorer picks the Ally, The Dawn Tree too");
  s = act(s, { type: "choose", index: 2 });
  assert.equal(by(s, "n")!.damage, 1);
});

test("Bell Dragon — +1 heart / +1 power / +1 move to Local and Adjacent Allies", () => {
  const mk = (bell: boolean) => {
    const s = fight(inst({ id: "a", cardId: "ks-bs-45", owner: 0, loc: "nomster", space: 4, hearts: 4 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }));
    s.inst.push(inst({ id: "b", cardId: "ks-bs-45", owner: 0, loc: "nomster", slot: 1, space: 2, hearts: 4 }));
    if (bell) s.inst.push(inst({ id: "d", cardId: "ks-bs-25", owner: 0, loc: "nomster", slot: 2, space: 5, hearts: 8 }));
    return s;
  };
  const off = mk(false), on = mk(true);
  for (const k of ["hearts", "power", "move"] as const) assert.equal(stat(on, by(on, "a")!, k), stat(off, by(off, "a")!, k) + 1, `Adjacent Ally ${k}`);
  assert.equal(stat(on, by(on, "b")!, "power"), stat(off, by(off, "b")!, "power"), "three Sectors away");
});

test("Roland-1 — Gain +1 heart for each Item equipped to this card", () => {
  const bare = fight(inst({ id: "r", cardId: "ks-bs-136", owner: 0, hearts: 9 }), far());
  const two = fight(inst({ id: "r", cardId: "ks-bs-136", owner: 0, hearts: 9, attached: ["ks-bs-88", "ks-bs-100"] }), far());
  assert.equal(stat(two, by(two, "r")!, "hearts"), stat(bare, by(bare, "r")!, "hearts") + 2);
});

test("Mako — Lvl.1: I Need Backup! (Search your Deck for a Champion or Pathfinder) · Lvl.3: Draw 2 to Discard 1", () => {
  const s0 = fight(inst({ id: "m", cardId: "ks-bs-137", owner: 0, ap: 0 }), far());
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-80", "ks-bs-135", "ks-bs-45"];
  let s = levelTo(s0, "m", 1);
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-135"], "Rio, a Pathfinder printed as a Nomster");
  s = levelTo(s, "m", 1);
  s.players[0]!.deck = ["ks-bs-82", "ks-bs-84"];
  s = levelTo(s, "m", 1);
  assert.deepEqual(labels(s), ["Discard Rio", "Discard Howler Bar", "Discard Shroom Burger"]);
  s = act(s, { type: "choose", index: 0 });
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-82", "ks-bs-84"]);
});

test("Game Ghost (148) — SLAYER: Gain +1 move / +1 power / +1 heart (lasting)", () => {
  // Canoppi (6 hearts, no aura) is the card K.O.'d.
  const s0 = fight(inst({ id: "g", cardId: "ks-bs-148", owner: 0, hearts: 8, space: 7 }), inst({ id: "n", cardId: "ks-bs-58", owner: 1, loc: "nomster", space: 7, hearts: 6, damage: 5 }));
  s0.inst.push(inst({ id: "w", cardId: "ks-bs-14", owner: 1, slot: 1, space: 9 }));
  const before = ["move", "power", "hearts"].map((k) => stat(s0, by(s0, "g")!, k as "move"));
  const s = settle(act(s0, { type: "attack", instId: "g", targetId: "n" }));
  assert.deepEqual(["move", "power", "hearts"].map((k) => stat(s, by(s, "g")!, k as "move")), before.map((v) => v + 1));
  assert.ok(s.effects.some((e) => e.target === "g" && e.until === "permanent"), "not only until the end of turn");
});

test("Leroy — Lvl.1: Fire with Fire (+X Attack Power this turn, X the Damage on this card): only the turn Lvl.1 is reached (owner ruling 2026-12-02)", () => {
  const s0 = fight(inst({ id: "l", cardId: "ks-bs-5", owner: 0, hearts: 10, damage: 4, ap: 0 }), far());
  s0.players[0]!.deck = [];
  const foe = s0.inst.find((i) => i.owner === 1)!;
  const before = stat(s0, by(s0, "l")!, "power", foe);
  const s = levelTo(s0, "l", 1);
  assert.equal(stat(s, by(s, "l")!, "power", foe), before + 4, "Attack Power, this turn");
  assert.equal(stat(s, by(s, "l")!, "power"), before, "not printed power");
  s.effects = s.effects.filter((e) => e.label !== "Fire with Fire"); // as at the end of that turn
  assert.equal(stat(s, by(s, "l")!, "power", foe), before, "gone after the turn it was reached");
});

test("Dino Gauntlets on Leroy: Fire with Fire is always active, for every Attack (owner ruling 2026-12-02)", () => {
  const s = fight(inst({ id: "l", cardId: "ks-bs-5", owner: 0, hearts: 10, damage: 3, ap: 0, level: 1, attached: ["ks-bs-98"] }), far());
  const foe = s.inst.find((i) => i.owner === 1)!;
  const plain = fight(inst({ id: "l", cardId: "ks-bs-5", owner: 0, hearts: 10, damage: 3, ap: 0, level: 1 }), far());
  const foe2 = plain.inst.find((i) => i.owner === 1)!;
  // The Gauntlets give +2 power and Demolishing Strike (+2 on the 1st Attack); Fire with Fire adds the 3 damage.
  assert.equal(stat(s, by(s, "l")!, "power", foe), stat(plain, by(plain, "l")!, "power", foe2) + 2 + 2 + 3);
});
