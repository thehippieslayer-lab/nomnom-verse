// Phase 3, wave 3c: the other Nomsters, and Items that needed no new hook, encoded from docs/nomnom/faces.jsonl.
// Each test names the face line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { card } from "../data/cards.ts";
import { homeSpaces, sameSector } from "./board.ts";
import { Kernel } from "./kernel.ts";
import { genes, stat } from "./stats.ts";
import { act, by, equipped, fight, inst, pinDice } from "./testkit.ts";
import type { GameState } from "./types.ts";

const labels = (s: GameState) => s.queue[0]?.options.map((o) => o.label) ?? [];
function settle(s: GameState): GameState {
  while (s.combat && !s.queue.length) s = act(s, { type: "pass_combat" });
  return s;
}
/** Explorer 0's Nomster `cardId` at space 3, Attacking Ralph (explorer 1) there, who carries `gear`. */
function ambush(cardId: string, gear: string[] = [], hearts = 20) {
  const s = fight(inst({ id: "n", cardId, owner: 0, loc: "nomster", space: 3, hearts: 10, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3, hearts, attached: gear }));
  s.inst.push(inst({ id: "w", cardId: "ks-bs-14", owner: 1, slot: 1, space: 9 }));
  return s;
}

test("Grand Azura — Local Enemies have -1AP (minimum 1)", () => {
  const s = fight(inst({ id: "g", cardId: "ks-bs-29", owner: 0, loc: "nomster", space: 3, hearts: 12 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3 }));
  s.inst.push(inst({ id: "f", cardId: "ks-bs-3", owner: 1, slot: 1, space: 6 }), inst({ id: "w", cardId: "ks-bs-14", owner: 1, slot: 2, space: 3 }));
  assert.equal(stat(s, by(s, "r")!, "ap"), 2, "Ralph Branch prints 3");
  assert.equal(stat(s, by(s, "f")!, "ap"), 2, "Amos Saurus, not Local, keeps his 2");
  assert.equal(stat(s, by(s, "g")!, "ap"), card("ks-bs-29").baseAP, "not Grand Azura itself");
});

test("Molediga — CALL: Search your Deck for a \"Molediga\"", () => {
  const s0 = fight(inst({ id: "r", cardId: "ks-bs-1", owner: 0, space: 9 }), inst({ id: "x", cardId: "ks-bs-3", owner: 1, space: 2 }));
  s0.phase = "nomster";
  s0.players[0]!.hand = ["ks-bs-32"];
  s0.players[0]!.deck = ["ks-bs-80", "ks-bs-32"];
  const s = act(s0, { type: "call", cardId: "ks-bs-32", dest: "nomster", slot: 0, space: homeSpaces(s0, 0)[0]! });
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-32"], "the second Molediga comes to hand");
  assert.deepEqual(s.players[0]!.deck, ["ks-bs-80"]);
});

test("Scytheratops — Gain +2 move while in Jungle Sectors", () => {
  const jungle = fight(inst({ id: "s", cardId: "ks-bs-39", owner: 0, loc: "nomster", space: 3, hearts: 8 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }), "ks-bs-115");
  const city = fight(inst({ id: "s", cardId: "ks-bs-39", owner: 0, loc: "nomster", space: 3, hearts: 8 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }));
  assert.equal(stat(jungle, by(jungle, "s")!, "move"), stat(city, by(city, "s")!, "move") + 2);
});

test("Nomkey — -1 move (minimum 1) to Local Enemies", () => {
  const s = fight(inst({ id: "k", cardId: "ks-bs-45", owner: 0, loc: "nomster", space: 3, hearts: 4 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3 }));
  s.inst.push(inst({ id: "f", cardId: "ks-bs-3", owner: 1, slot: 1, space: 6 }));
  assert.equal(stat(s, by(s, "r")!, "move"), 2, "Ralph prints 3");
  assert.equal(stat(s, by(s, "f")!, "move"), 3, "Amos is not Local");
});

test("Televine — (2 AP) Channel Surf: Reveal the top 5, place 1 into your hand and the rest on the bottom in any order", () => {
  const s0 = fight(inst({ id: "t", cardId: "ks-bs-46", owner: 0, loc: "nomster", space: 3, hearts: 6, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }));
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-80", "ks-bs-82", "ks-bs-84", "ks-bs-90", "ks-bs-3", "ks-bs-45"];
  let s = act(s0, { type: "activate", instId: "t", cardId: "ks-bs-46" });
  assert.deepEqual(labels(s), ["Take Kaiju Cookies", "Take Howler Bar", "Take Shroom Burger", "Take Dino Blood", "Take Amos Saurus"], "any card, and one must be taken");
  s = act(s, { type: "choose", index: 4 });
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-3"]);
  for (const k of [3, 2, 1]) s = act(s, { type: "choose", index: k });
  assert.deepEqual(s.players[0]!.deck, ["ks-bs-45", "ks-bs-90", "ks-bs-84", "ks-bs-82", "ks-bs-80"], "the untouched card on top, the four on the bottom in the order picked");
});

test("Sand Turtle — ATTACK: Roll a d6; if 5-6, Stun the target", () => {
  const s0 = ambush("ks-bs-48");
  pinDice(s0, 1, 5); // Ralph's Quick Reflex rolls first (odd: after), then the Sand Turtle's ATTACK roll
  const s = settle(act(s0, { type: "attack", instId: "n", targetId: "r" }));
  assert.equal(by(s, "r")!.stunned, true);
});

test("Garden Sprites — (1 AP) Regen: Heal Local Allies by 4 hearts · REST: Heal 1 heart", () => {
  const s0 = fight(inst({ id: "g", cardId: "ks-bs-57", owner: 0, loc: "nomster", space: 3, hearts: 7, damage: 2, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }));
  s0.inst.push(inst({ id: "a", cardId: "ks-bs-29", owner: 0, loc: "nomster", slot: 1, space: 3, hearts: 12, damage: 6 }), inst({ id: "b", cardId: "ks-bs-29", owner: 0, loc: "nomster", slot: 2, space: 6, hearts: 12, damage: 6 }));
  let s = act(s0, { type: "activate", instId: "g", cardId: "ks-bs-57" });
  assert.deepEqual([by(s, "g")!.damage, by(s, "a")!.damage, by(s, "b")!.damage], [0, 2, 6], "itself and the Local Ally, not the far one");
  by(s, "g")!.damage = 3;
  s = act(s, { type: "rest", instId: "g" });
  assert.equal(by(s, "g")!.damage, 2);
});

test("Misthowler Pack — REST: Release Misthowler Pack if you have no \"Misthowler\" under your control", () => {
  const alone = fight(inst({ id: "p", cardId: "ks-bs-61", owner: 0, loc: "nomster", space: 3, hearts: 8 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }));
  assert.equal(by(act(alone, { type: "rest", instId: "p" }), "p"), undefined, "Released");
  const pack = fight(inst({ id: "p", cardId: "ks-bs-61", owner: 0, loc: "nomster", space: 3, hearts: 8 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 9 }));
  pack.inst.push(inst({ id: "m", cardId: "ks-bs-60", owner: 0, loc: "nomster", slot: 1, space: 6, hearts: 6 }));
  assert.ok(by(act(pack, { type: "rest", instId: "p" }), "p"), "a Misthowler under your control keeps it");
});

test("Elecko — ATTACK: Destroy an Artifact or Mod on the target; Hammerdactyl guards them", () => {
  // Saw Blade is an Artifact; Kaiju Cookies a Food.
  let s = settle(act(ambush("ks-bs-68", ["ks-bs-100", "ks-bs-80"]), { type: "attack", instId: "n", targetId: "r" }));
  assert.deepEqual(equipped(by(s, "r")!), ["ks-bs-80"], "the only Artifact or Mod goes, without a choice");
  const guarded = ambush("ks-bs-68", ["ks-bs-100"]);
  // Hammerdactyl is explorer 1's Nomster, on the other Lane: find the space of that Lane in Ralph's Sector.
  const h = inst({ id: "h", cardId: "ks-bs-41", owner: 1, loc: "nomster", slot: 1, space: 0, hearts: 7 });
  h.space = [...Array(10).keys()].find((n) => sameSector(guarded, { ...h, space: n }, by(guarded, "r")!))!;
  guarded.inst.push(h);
  s = settle(act(guarded, { type: "attack", instId: "n", targetId: "r" }));
  assert.deepEqual(equipped(by(s, "r")!), ["ks-bs-100"], "Hammerdactyl in the same Sector keeps it");
});

test("Purreocelium — If an Enemy Enters this Sector, reduce their move to 0 until the end of turn; no move bonus raises it (owner ruling 2026-12-02)", () => {
  const s0 = fight(inst({ id: "r", cardId: "ks-bs-1", owner: 0, space: 2, ap: 3, attached: ["ks-bs-94"] }), inst({ id: "p", cardId: "ks-bs-69", owner: 1, loc: "nomster", space: 3, hearts: 7 }));
  const s = act(s0, { type: "move", instId: "r", space: 3 });
  assert.ok(s.effects.some((e) => e.target === "r" && e.flag === "move-zero" && e.until === "end-of-turn"));
  assert.equal(stat(s, by(s, "r")!, "move"), 0, "Feather Wings' +2 move does not raise it");
  assert.equal(Kernel.legal(s).some((x) => x.type === "move" && x.instId === "r"), false);
});

test("Grandpa Acorn — Gain Focus / +2 hearts / +1AP and generate +1XP at each Rest, while this card is equipped", () => {
  const bare = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0 }), inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9 }));
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, attached: ["ks-bs-95"] }), inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9 }));
  const a = by(s0, "a")!;
  assert.ok(genes(s0, a).includes("focus"));
  assert.equal(stat(s0, a, "hearts"), stat(bare, by(bare, "a")!, "hearts") + 2);
  assert.equal(stat(s0, a, "ap"), stat(bare, by(bare, "a")!, "ap") + 1);
  s0.players[0]!.xp = 0;
  const xpBare = act(bare, { type: "rest", instId: "a" });
  const xpWith = act(s0, { type: "rest", instId: "a" });
  assert.equal(xpWith.players[0]!.xp, xpBare.players[0]!.xp - bare.players[0]!.xp + 1, "1 more XP than a plain Rest");
});

test("Chef's Knife — +1 power · +1 more while Equipped to a Chef · SLAYER: Search your deck for a Food", () => {
  const bare = fight(inst({ id: "c", cardId: "ks-bs-9", owner: 0, space: 3, hearts: 10 }), inst({ id: "n", cardId: "ks-bs-58", owner: 1, loc: "nomster", space: 3, hearts: 6, damage: 5 }));
  const s0 = fight(inst({ id: "c", cardId: "ks-bs-9", owner: 0, space: 3, hearts: 10, attached: ["ks-bs-99"] }), inst({ id: "n", cardId: "ks-bs-58", owner: 1, loc: "nomster", space: 3, hearts: 6, damage: 5 }));
  assert.equal(stat(s0, by(s0, "c")!, "power"), stat(bare, by(bare, "c")!, "power") + 2, "Chikinhead is a Chef");
  const ralph = fight(inst({ id: "c", cardId: "ks-bs-1", owner: 0, attached: ["ks-bs-99"] }), inst({ id: "n", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9 }));
  const ralphBare = fight(inst({ id: "c", cardId: "ks-bs-1", owner: 0 }), inst({ id: "n", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9 }));
  assert.equal(stat(ralph, by(ralph, "c")!, "power"), stat(ralphBare, by(ralphBare, "c")!, "power") + 1, "Ralph is not");
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-90", "ks-bs-80"];
  const s = settle(act(s0, { type: "attack", instId: "c", targetId: "n" }));
  assert.equal(by(s, "n"), undefined);
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-80"], "a Food, found when its bearer K.O.'s a card");
});

test("Amplicat — (2 AP) Turn Up: Roll a d6; if 4 or higher, Stun target Local", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-134", owner: 0, loc: "nomster", space: 3, hearts: 8, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3 }));
  pinDice(s0, 4);
  const s = act(s0, { type: "activate", instId: "a", cardId: "ks-bs-134" });
  assert.equal(by(s, "r")!.stunned, true, "the only other Local");
  const low = fight(inst({ id: "a", cardId: "ks-bs-134", owner: 0, loc: "nomster", space: 3, hearts: 8, ap: 2 }), inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3 }));
  pinDice(low, 3);
  assert.equal(by(act(low, { type: "activate", instId: "a", cardId: "ks-bs-134" }), "r")!.stunned, false);
});

test("Catana — ATTACK: Destroy a Food equipped to the target to gain +1 power until the end of turn", () => {
  const s0 = ambush("ks-bs-66", ["ks-bs-80", "ks-bs-100"]);
  const before = stat(s0, by(s0, "n")!, "power");
  const s = settle(act(s0, { type: "attack", instId: "n", targetId: "r" }));
  assert.deepEqual(equipped(by(s, "r")!), ["ks-bs-100"], "the Food goes, the Saw Blade stays");
  assert.equal(stat(s, by(s, "n")!, "power"), before + 1);
  const none = settle(act(ambush("ks-bs-66", ["ks-bs-100"]), { type: "attack", instId: "n", targetId: "r" }));
  assert.equal(stat(none, by(none, "n")!, "power"), before, "no Food, no gain");
});

test("Kittersnat — ATTACK: Destroy a Food equipped to the target and resolve its RELEASE effects on this card", () => {
  const s0 = ambush("ks-bs-67", ["ks-bs-80"]);
  by(s0, "n")!.damage = 6;
  const s = settle(act(s0, { type: "attack", instId: "n", targetId: "r" }));
  assert.deepEqual(equipped(by(s, "r")!), [], "Kaiju Cookies is Destroyed");
  assert.equal(by(s, "n")!.damage, 3, "6, plus 2 from Ralph's Quick Reflex, less the 5 Kaiju Cookies heals Kittersnat");
  assert.ok(s.log.includes("Kittersnat heals 5."), "the Food's RELEASE resolved on Kittersnat");
  assert.ok(s.players[1]!.discard.includes("ks-bs-80"), "to its owner's Discard");
});
