// The owner rulings of 2026-12-02 and the cards they unblocked. Each test names the face line and the ruling it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { card } from "../data/cards.ts";
import { homeSpaces, sameSector } from "./board.ts";
import { Kernel } from "./kernel.ts";
import { stat } from "./stats.ts";
import { act, by, equipped, fight, inst, pinDice } from "./testkit.ts";
import type { GameState, Inst } from "./types.ts";

const labels = (s: GameState) => s.queue[0]?.options.map((o) => o.label) ?? [];
function settle(s: GameState): GameState {
  while (s.combat && !s.queue.length) s = act(s, { type: "pass_combat" });
  return s;
}
/** A space on `i`'s own Lane in the same Sector as `other`. */
function beside(s: GameState, i: Inst, other: Inst, not: number[] = []): number {
  return [...Array(30).keys()].find((n) => !not.includes(n) && sameSector(s, { ...i, space: n }, other))!;
}

test("Beta 3 — ATTACK: Roll a d6... if 3-4, +1 Attack Power; if 5-6, +2 (rolled as the Attack is declared, for that Attack)", () => {
  const go = (face: number) => {
    const s0 = fight(inst({ id: "b", cardId: "ks-bs-31", owner: 0, loc: "nomster", space: 3, hearts: 10, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3, hearts: 30 }));
    s0.inst.push(inst({ id: "w", cardId: "ks-bs-14", owner: 1, slot: 1, space: 9 }));
    pinDice(s0, face, 1); // Beta 3's roll, then Ralph's Quick Reflex (odd: after the Attack)
    const s = settle(act(s0, { type: "attack", instId: "b", targetId: "r" }));
    return { dealt: by(s, "r")!.damage, after: stat(s, by(s, "b")!, "power") };
  };
  const base = card("ks-bs-31").power!;
  assert.equal(go(2).dealt, base);
  assert.equal(go(3).dealt, base + 1);
  assert.equal(go(6).dealt, base + 2);
  assert.equal(go(6).after, base, "the bonus was for that Attack only");
});

test("Dino Wolf — ATTACK: Gain +1 Attack Power for each other Local Dino under your control (counted as the Attack is declared)", () => {
  const s0 = fight(inst({ id: "d", cardId: "ks-bs-43", owner: 0, loc: "nomster", space: 4, hearts: 8, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 4, hearts: 30 }), "ks-bs-109");
  s0.inst.push(inst({ id: "w", cardId: "ks-bs-14", owner: 1, slot: 1, space: 0 }));
  const c = inst({ id: "c", cardId: "ks-bs-42", owner: 0, loc: "nomster", slot: 1, space: 0, hearts: 10 });
  c.space = beside(s0, c, by(s0, "d")!, [4]);
  s0.inst.push(c);
  pinDice(s0, 1);
  const s = settle(act(s0, { type: "attack", instId: "d", targetId: "r" }));
  assert.equal(by(s, "r")!.damage, stat(s, by(s, "d")!, "power") + 1, "one other Local Dino: +1 for that Attack");
});

test("Volley from Above (Tankylosaurus; Zoe Branch Lvl.3) — Attack Damage is now AOE Damage to other Locals, Allies included", () => {
  const s0 = fight(inst({ id: "t", cardId: "ks-bs-38", owner: 0, loc: "nomster", space: 4, hearts: 12, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 4, hearts: 30 }), "ks-bs-109");
  s0.inst.push(inst({ id: "z", cardId: "ks-bs-14", owner: 1, slot: 1, space: 5, hearts: 30 }), inst({ id: "far", cardId: "ks-bs-3", owner: 1, slot: 2, space: 9, hearts: 30 }));
  const ally = inst({ id: "a", cardId: "ks-bs-45", owner: 0, loc: "nomster", slot: 1, space: 0, hearts: 30 });
  ally.space = beside(s0, ally, by(s0, "t")!, [4]);
  s0.inst.push(ally);
  pinDice(s0, 1, 1); // Ralph's and Waggz's Quick Reflex, if they roll
  const pow = stat(s0, by(s0, "t")!, "power");
  const s = settle(act(s0, { type: "attack", instId: "t", targetId: "r" }));
  assert.equal(by(s, "r")!.damage, pow, "the target still takes it");
  assert.equal(by(s, "z")!.damage, pow, "an Enemy in its Sector");
  assert.equal(by(s, "a")!.damage, pow, "an Ally in its Sector too");
  assert.equal(by(s, "far")!.damage, 0, "not a card in another Sector");
});

/** End explorer 1's turn, so explorer 0's turn starts and its START lines trigger. */
function toStartOf0(s: GameState): GameState {
  s.active = 1;
  s.phase = "end";
  s.activeAlly = null;
  return act(s, { type: "pass_phase" });
}

test("Asterex — START: You may Warp 1 Adjacent Party Member into this Sector (an Enemy, pulled in)", () => {
  const s0 = fight(inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 0, hearts: 8 }), inst({ id: "f", cardId: "ks-bs-45", owner: 0, loc: "nomster", space: 2, hearts: 4 }));
  const x = inst({ id: "x", cardId: "ks-bs-17", owner: 0, loc: "boss", space: 0, hearts: 15 });
  // Asterex at the end of Ralph's Lane (its Final Sector), Ralph one Sector short of it.
  x.space = 9;
  s0.inst.push(x);
  by(s0, "r")!.space = 8;
  let s = toStartOf0(s0);
  assert.match(s.queue[0]!.prompt, /Warp an Adjacent Enemy Party Member/);
  assert.deepEqual(labels(s), ["Use Asterex", "Decline"], "a may");
  s = act(s, { type: "choose", index: 0 });
  assert.ok(sameSector(s, by(s, "r")!, by(s, "x")!), "Ralph is pulled into Asterex's Sector");
});

test("Dino Mart — START: Reveal the top card of your deck. If a Dino is revealed this way, Draw 1 (its owner's turn and deck)", () => {
  const go = (top: string) => {
    const s0 = fight(inst({ id: "r", cardId: "ks-bs-1", owner: 0, space: 9 }), inst({ id: "f", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 2, hearts: 4 }));
    s0.players[0]!.sectors = ["ks-bs-110", "ks-bs-108", "ks-bs-108", "ks-bs-108", "ks-bs-108"];
    s0.players[0]!.hand = [];
    s0.players[0]!.deck = [top, "ks-bs-80"];
    s0.players[1]!.deck = ["ks-bs-42"];
    return toStartOf0(s0);
  };
  assert.deepEqual(go("ks-bs-42").players[0]!.hand, ["ks-bs-42"], "Cactuarnasaur is a Dino: drawn");
  assert.deepEqual(go("ks-bs-80").players[0]!.hand, [], "Kaiju Cookies is not");
});

test("Rio — START: Choose 1 Local Ally; that card has +1 power until the end of turn", () => {
  const s0 = fight(inst({ id: "o", cardId: "ks-bs-135", owner: 0, loc: "nomster", space: 4, hearts: 6 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }), "ks-bs-109");
  const a = inst({ id: "a", cardId: "ks-bs-29", owner: 0, loc: "nomster", slot: 1, space: 0, hearts: 12 });
  a.space = beside(s0, a, by(s0, "o")!, [4]);
  s0.inst.push(a);
  const before = stat(s0, a, "power");
  let s = toStartOf0(s0);
  assert.deepEqual(labels(s), ["Rio", "Grand Azura"], "any Local Ally, Rio included");
  s = act(s, { type: "choose", index: 1 });
  assert.equal(stat(s, by(s, "a")!, "power"), before + 1);
});

/** Explorer 0 in the Nomster phase with `hand`, `deck` and `dp` DP free; Ralph far away for explorer 1. */
function caller(hand: string[], deck: string[], dp = 5) {
  const s = fight(inst({ id: "r", cardId: "ks-bs-1", owner: 0, space: 9 }), inst({ id: "x", cardId: "ks-bs-3", owner: 1, space: 2 }));
  s.phase = "nomster";
  s.players[0]!.hand = hand;
  s.players[0]!.deck = deck;
  s.players[0]!.dpFree = dp;
  return s;
}
const call = (s: GameState, id: string) => act(s, { type: "call", cardId: id, dest: "nomster", slot: 0, space: homeSpaces(s, 0)[0]! });
const nomsters = (s: GameState) => s.inst.filter((i) => i.owner === 0 && i.loc === "nomster").map((i) => [i.cardId, i.slot]);

test("Bugadon — CALL: You may Search and Call a \"Bugadon\" from your deck (it pays its DP, takes the next Nomster slot)", () => {
  let s = call(caller(["ks-bs-40"], ["ks-bs-80", "ks-bs-40"]), "ks-bs-40");
  assert.deepEqual(labels(s), ["Call Bugadon", "Decline"], "a may");
  s = act(s, { type: "choose", index: 0 });
  assert.deepEqual(nomsters(s), [["ks-bs-40", 0], ["ks-bs-40", 1]]);
  assert.equal(s.players[0]!.dpFree, 3, "each paid its DP");
  assert.deepEqual(s.players[0]!.deck, ["ks-bs-80"]);
});

test("A Search and Call cannot take an explorer over their Maximum DP (owner ruling 2026-12-02)", () => {
  const s = call(caller(["ks-bs-40"], ["ks-bs-40"], 1), "ks-bs-40");
  assert.equal(s.queue.length, 0, "no DP left, so not even asked");
  assert.deepEqual(nomsters(s), [["ks-bs-40", 0]]);
  assert.deepEqual(s.players[0]!.deck, ["ks-bs-40"]);
});

test("Crocopossum — CALL: Search and Call a \"Crocopossum\" from your deck", () => {
  const s = call(caller(["ks-bs-59"], ["ks-bs-59", "ks-bs-80"]), "ks-bs-59");
  assert.deepEqual(nomsters(s).map((x) => x[0]), ["ks-bs-59", "ks-bs-59"], "not a may");
});

test("Agobo — CALL: Reveal the top card of your deck, if an \"Agobo\" is revealed, you may Call it into Play", () => {
  let s = call(caller(["ks-bs-51"], ["ks-bs-51", "ks-bs-80"]), "ks-bs-51");
  assert.deepEqual(labels(s), ["Call Agobo", "Decline"]);
  s = act(s, { type: "choose", index: 0 });
  assert.equal(nomsters(s).length, 2);
  const miss = call(caller(["ks-bs-51"], ["ks-bs-80", "ks-bs-51"]), "ks-bs-51");
  assert.equal(miss.queue.length, 0, "Kaiju Cookies on top: nothing");
  assert.equal(nomsters(miss).length, 1);
});

test("Alpha Horned Fly — ATTACK: Search and Call a \"Horned Fly\" from your Discard", () => {
  const s0 = fight(inst({ id: "b", cardId: "ks-bs-21", owner: 0, loc: "boss", space: 9, hearts: 15, ap: 2 }), inst({ id: "r", cardId: "ks-bs-3", owner: 1, space: 9, hearts: 30 }));
  s0.phase = "nomster";
  s0.players[0]!.discard = ["ks-bs-62"];
  s0.players[0]!.dpFree = 5;
  pinDice(s0, 1, 1, 1);
  const s = settle(act(s0, { type: "attack", instId: "b", targetId: "r" }));
  assert.deepEqual(nomsters(s).map((x) => x[0]), ["ks-bs-62"]);
  assert.deepEqual(s.players[0]!.discard, []);
});

test("Cliffview Labs — Artifacts and Mods cost 1 less to Call into this Sector", () => {
  const go = (sector: string, item: string) => {
    const s = fight(inst({ id: "r", cardId: "ks-bs-1", owner: 0, space: 4 }), inst({ id: "x", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4 }), sector);
    s.players[0]!.hand = [item];
    s.players[0]!.xp = 5;
    return 5 - act(s, { type: "attach", cardId: item, targetId: "r" }).players[0]!.xp;
  };
  const sawBlade = card("ks-bs-100").callingCost!;
  assert.equal(go("ks-bs-109", "ks-bs-100"), sawBlade - 1, "Saw Blade is a Mod");
  assert.equal(go("ks-bs-108", "ks-bs-100"), sawBlade, "not in another Sector");
  assert.equal(go("ks-bs-109", "ks-bs-90"), card("ks-bs-90").callingCost, "Dino Blood is a Mutation");
});

test("Hunger's Edge Lumber Co. — Equipped Locals generate 1 additional XP at each Rest", () => {
  const go = (gear: string[]) => {
    const s = fight(inst({ id: "r", cardId: "ks-bs-1", owner: 0, space: 4, attached: gear }), inst({ id: "x", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4 }), "ks-bs-115");
    s.players[0]!.xp = 0;
    return act(s, { type: "rest", instId: "r" }).players[0]!.xp;
  };
  assert.equal(go(["ks-bs-100"]), go([]) + 1);
});

test("Rain Master's Canopy — Once per game, Active Explorer may deal 3 Damage to up to 2 Locals", () => {
  const s0 = fight(inst({ id: "r", cardId: "ks-bs-1", owner: 0, space: 9 }), inst({ id: "a", cardId: "ks-bs-3", owner: 1, space: 0, hearts: 20 }));
  s0.players[1]!.sectors = ["ks-bs-116", "ks-bs-108", "ks-bs-108", "ks-bs-108", "ks-bs-108"];
  // Amos and a Nomkey in the Canopy, on either Lane; a Waggz elsewhere.
  const canopy = { owner: 1 as const, index: 0 };
  const into = (i: Inst) => {
    i.space = [...Array(30).keys()].find((n) => sameSector(s0, { ...i, space: n }, { ...i, loc: "relic", sector: canopy } as Inst))!;
    return i;
  };
  into(by(s0, "a")!);
  const w = inst({ id: "w", cardId: "ks-bs-14", owner: 1, slot: 1, space: 0 });
  w.space = [...Array(10).keys()].find((n) => !sameSector(s0, { ...w, space: n }, { ...w, loc: "relic", sector: canopy } as Inst))!;
  s0.inst.push(into(inst({ id: "k", cardId: "ks-bs-45", owner: 0, loc: "nomster", space: 0, hearts: 10 })), w);
  const use = Kernel.legal(s0).find((x) => x.type === "sector_activate");
  assert.deepEqual(use, { type: "sector_activate", sectorOwner: 1, index: 0 }, "any explorer's Sector, by the explorer whose turn it is");
  let s = act(s0, use!);
  assert.deepEqual(labels(s), ["Amos Saurus (Enemy)", "Nomkey", "Done"], "the cards in that Sector, both Lanes");
  s = act(s, { type: "choose", index: 0 });
  s = act(s, { type: "choose", index: 0 });
  assert.equal(by(s, "a")!.damage, 3);
  assert.equal(by(s, "k")!.damage, 3);
  assert.equal(Kernel.legal(s).some((x) => x.type === "sector_activate"), false, "once per game");
});

test("Zara Deena — Lvl.3: Your Max DP is now 6 (only while she is in play at Lvl.3)", () => {
  const s0 = fight(inst({ id: "z", cardId: "ks-bs-13", owner: 0, ap: 0 }), inst({ id: "x", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4 }));
  s0.inst.push(inst({ id: "r", cardId: "ks-bs-1", owner: 0, slot: 1, space: 5 }));
  s0.players[0]!.deck = [];
  let s = s0;
  for (let k = 0; k < 3; k++) {
    s.players[0]!.xp = 5;
    s = act(s, { type: "level_up", instId: "z" });
    while (s.queue.length) s = act(s, { type: "choose", index: s.queue[0]!.options.length - 1 });
  }
  assert.equal(s.players[0]!.dpFree, 6, "6 DP at Lvl.3");
  s = act(s, { type: "release", instId: "z" });
  assert.equal(s.players[0]!.dpFree, 5, "back to 5 once she leaves play");
});

test("Zoe's Holo Ring — May be Called into Play for 1XP if the target is a card named \"Zoe\" (Zoe Branch)", () => {
  const s = fight(inst({ id: "z", cardId: "ks-bs-6", owner: 0, hearts: 7 }), inst({ id: "x", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4 }));
  s.inst.push(inst({ id: "r", cardId: "ks-bs-1", owner: 0, slot: 1, space: 7 }));
  s.players[0]!.hand = ["ks-bs-97", "ks-bs-97"];
  s.players[0]!.xp = 5;
  const toZoe = act(s, { type: "attach", cardId: "ks-bs-97", targetId: "z" });
  assert.equal(5 - toZoe.players[0]!.xp, 0, "1 XP, less 1 for Zoe's Genius");
  const toRalph = act(s, { type: "attach", cardId: "ks-bs-97", targetId: "r" });
  assert.equal(5 - toRalph.players[0]!.xp, card("ks-bs-97").callingCost, "its printed cost on anyone else");
});

test("Raise Shields — raised ahead, used up by the next Attack declared on the card; other damage leaves it (owner ruling 2026-12-02)", () => {
  // Kaya at Lvl.1 with a raised shield, in a Sector with Rain Master (Rainsong deals 3).
  const s0 = fight(inst({ id: "m", cardId: "ks-bs-28", owner: 1, loc: "nomster", space: 3, hearts: 8, ap: 3 }), inst({ id: "k", cardId: "ks-bs-7", owner: 0, space: 3, hearts: 8, level: 1 }));
  s0.effects.push({ id: "sh", source: "k", target: "k", label: "Raise Shields", flag: "shield", until: "used" });
  pinDice(s0, 2);
  let s = act(s0, { type: "activate", instId: "m", cardId: "ks-bs-28" });
  assert.equal(by(s, "k")!.damage, 3, "Rainsong is not an Attack: Kaya takes it");
  assert.ok(s.effects.some((e) => e.flag === "shield"), "the shield is still up");
  s.activeAlly = null;
  pinDice(s, 1, 1);
  s = settle(act(s, { type: "attack", instId: "m", targetId: "k" }));
  assert.equal(by(s, "k")!.damage, 3, "the Attack deals Kaya no damage");
  assert.equal(s.effects.some((e) => e.flag === "shield"), false, "and uses the shield up");
});
