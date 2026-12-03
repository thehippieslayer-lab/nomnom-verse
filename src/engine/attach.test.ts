// K7: attachments as records with a role and a controller (ENGINE_BLUEPRINT §4.2). Each test names the face line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { endOfTurn } from "./effects.ts";
import { Kernel } from "./kernel.ts";
import { genes, hasKeyword, stat } from "./stats.ts";
import { act, attack, by, equipped, fight, inst } from "./testkit.ts";
import type { GameState } from "./types.ts";

const ralphWith = (gear: string[], damage = 0, sector?: string): GameState =>
  fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 8, ap: 3, damage, attached: gear }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
    sector,
  );

const release = (s: GameState, cardId: string) => act(s, { type: "release", instId: "a", cardId });

test("Kaiju Cookies — RELEASE: Heal 5 hearts (a Food resolves when Released, p.11)", () => {
  const s = release(ralphWith(["ks-bs-80"], 6), "ks-bs-80");
  assert.equal(by(s, "a")!.damage, 1);
  assert.deepEqual(equipped(by(s, "a")!), []);
  assert.ok(s.players[0]!.discard.includes("ks-bs-80"));
});

test("a Food on a card that leaves play goes to the Discard without resolving", () => {
  const s0 = ralphWith(["ks-bs-80"], 6);
  s0.inst.push(inst({ id: "b", cardId: "ks-bs-3", owner: 0, slot: 1, space: 0, ap: 0 }));
  const s = act(s0, { type: "release", instId: "a" });
  assert.ok(s.players[0]!.discard.includes("ks-bs-80"));
  assert.equal(s.log.some((l) => l.includes("heals")), false);
});

test("Howler Bar — Heal 2 hearts and Gain +2 move until the end of turn", () => {
  const s = release(ralphWith(["ks-bs-82"], 3), "ks-bs-82");
  const a = by(s, "a")!;
  assert.equal(a.damage, 1);
  assert.equal(stat(s, a, "move"), 5);
  endOfTurn(s);
  assert.equal(stat(s, a, "move"), 3, "the boost ends with the turn");
});

test("Bubble Crab Chips — gain Water Synergy until the end of turn (Dock City Market's -2 move to Non-Water stops)", () => {
  const s0 = ralphWith(["ks-bs-81"], 2, "ks-bs-120");
  assert.equal(stat(s0, by(s0, "a")!, "move"), 1);
  const s = release(s0, "ks-bs-81");
  assert.equal(by(s, "a")!.damage, 0);
  assert.equal(stat(s, by(s, "a")!, "move"), 3);
});

test("Spicy Swoodlez — Target Local Heals 3 hearts and gains +1 power", () => {
  const s0 = ralphWith(["ks-bs-83"]);
  s0.inst.push(inst({ id: "m", cardId: "ks-bs-3", owner: 0, slot: 1, space: 7, hearts: 8, damage: 4, ap: 0 }));
  s0.inst.push(inst({ id: "e", cardId: "ks-bs-45", owner: 1, loc: "nomster", slot: 1, space: 7, hearts: 4, ap: 0 }));
  const s1 = release(s0, "ks-bs-83");
  assert.deepEqual(
    s1.queue[0]!.options.map((o) => o.label),
    ["Ralph Branch", "Amos Saurus", "Nomkey (Enemy)"],
    "any Local, either side",
  );
  const s = act(s1, { type: "choose", index: 1 });
  assert.equal(by(s, "m")!.damage, 1);
  assert.equal(stat(s, by(s, "m")!, "power"), 4);
  assert.equal(stat(s, by(s, "a")!, "power"), 2);
});

test("Fried Bubble Crab — Full Heal; Gain +2 power and +1 move; Clown Shark Taiyaki — +1AP", () => {
  const fried = release(ralphWith(["ks-bs-86"], 7), "ks-bs-86");
  assert.equal(by(fried, "a")!.damage, 0);
  assert.equal(stat(fried, by(fried, "a")!, "power"), 4);
  assert.equal(stat(fried, by(fried, "a")!, "move"), 4);
  const taiyaki = release(ralphWith(["ks-bs-85"], 3), "ks-bs-85");
  assert.equal(by(taiyaki, "a")!.ap, 4);
});

test("Waggz — Companion: Draw 1, Gain +1 power and Piercing (Called Attached to a Party Ally)", () => {
  const s0 = ralphWith([]);
  s0.players[0]!.xp = 1;
  s0.players[0]!.hand = ["ks-bs-14"];
  s0.players[0]!.deck = ["ks-bs-80", ...s0.players[0]!.deck];
  const s = act(s0, { type: "attach", cardId: "ks-bs-14", targetId: "a" });
  const a = by(s, "a")!;
  assert.deepEqual(a.gear.map((g) => g.role), ["companion"]);
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-80"], "Draw 1");
  assert.equal(s.players[0]!.xp, 0);
  assert.equal(stat(s, a, "power"), 3);
  assert.ok(hasKeyword(s, a, "piercing"));
  // Owner ruling 2026-11-29: a Companion uses a Utility slot, so Ralph has one left. One Companion per Ally.
  s.players[0]!.xp = 5;
  s.players[0]!.hand = ["ks-bs-88", "ks-bs-14"];
  const legal = Kernel.legal(s);
  assert.ok(legal.some((x) => x.type === "attach" && x.cardId === "ks-bs-88"));
  assert.equal(legal.some((x) => x.type === "attach" && x.cardId === "ks-bs-14"), false);
});

test("Lenny — Companion: +1 move / +2 power / + Tough Skin; its own Demolishing Strike stays with Lenny", () => {
  const s = ralphWith(["ks-bs-15"]);
  const a = by(s, "a")!;
  assert.equal(stat(s, a, "move"), 4);
  assert.equal(stat(s, a, "power"), 4);
  assert.equal(stat(s, a, "power", by(s, "d")), 4, "no +2 Attack Power from Demolishing Strike on the bearer");
  assert.ok(genes(s, a).includes("tough-skin"));
});

test("Leroy Lvl.3 — Search and Call \"Lenny\" from your deck and Attach", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-5", owner: 0, hearts: 12, ap: 2, level: 2 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  s0.players[0]!.xp = 3;
  s0.players[0]!.deck = ["ks-bs-80", "ks-bs-15"];
  const s = act(s0, { type: "level_up", instId: "a" });
  assert.deepEqual(by(s, "a")!.gear.map((g) => [g.cardId, g.role]), [["ks-bs-15", "companion"]]);
  assert.deepEqual(s.players[0]!.deck, ["ks-bs-80"]);
});

test("Mugi Lvl.3 — Search your deck for \"Big Red\"", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-2", owner: 0, hearts: 6, ap: 3, level: 2 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  s0.players[0]!.xp = 2;
  s0.players[0]!.hand = [];
  s0.players[0]!.deck = ["ks-bs-80", "ks-bs-79", "ks-bs-81"];
  const s = act(s0, { type: "level_up", instId: "a" });
  assert.deepEqual(s.players[0]!.hand, ["ks-bs-79"]);
  assert.equal(s.players[0]!.deck.length, 2);
});

test("Big Red — Only for \"Mugi\"; CALL: Release all Items from the target; nothing attaches; cannot be Stunned", () => {
  const s0 = fight(
    inst({ id: "m", cardId: "ks-bs-2", owner: 0, hearts: 6, ap: 1, damage: 3, attached: ["ks-bs-88", "ks-bs-80"] }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  s0.inst.push(inst({ id: "r", cardId: "ks-bs-1", owner: 0, slot: 1, space: 0, ap: 0 }));
  s0.players[0]!.xp = 5;
  s0.players[0]!.hand = ["ks-bs-79", "ks-bs-2", "ks-bs-82"];
  const offered = Kernel.legal(s0).filter((x) => x.type === "transform");
  assert.deepEqual(offered, [{ type: "transform", cardId: "ks-bs-79", targetId: "m" }], "Mugi only, not Ralph");

  const s = act(s0, { type: "transform", cardId: "ks-bs-79", targetId: "m" });
  const big = by(s, "m")!;
  assert.equal(big.cardId, "ks-bs-79");
  assert.deepEqual(big.under, ["ks-bs-2"]);
  assert.deepEqual(big.gear, []);
  assert.ok(s.players[0]!.discard.includes("ks-bs-88") && s.players[0]!.discard.includes("ks-bs-80"));
  assert.equal(big.damage, 0, "Kaiju Cookies was Released, so it resolved: 3 damage, healed 5");
  assert.equal(big.ap, 3, "owner ruling 2026-11-29: AP resets to Big Red's printed AP");
  assert.equal(big.level, 0, "and the level is lost");
  assert.equal(stat(s, big, "power"), 5);
  assert.equal(stat(s, big, "hearts"), 14);

  s.players[0]!.xp = 5;
  const after = Kernel.legal(s);
  assert.equal(after.some((x) => x.type === "attach" && x.targetId === "m"), false, "cannot be equipped or attached");
  assert.equal(after.some((x) => x.type === "call" && x.cardId === "ks-bs-2"), false, "Mugi (Key) is still in play, under Big Red");
});

test("Big Red cannot be Stunned, and when it leaves play Mugi under it follows", () => {
  const s0 = fight(
    inst({ id: "g", cardId: "ks-bs-33", owner: 1, loc: "nomster", space: 7, hearts: 4, ap: 1 }),
    inst({ id: "m", cardId: "ks-bs-79", owner: 0, hearts: 14, ap: 0, under: ["ks-bs-2"] }),
  );
  s0.inst.push(inst({ id: "r", cardId: "ks-bs-1", owner: 0, slot: 1, space: 0, ap: 0 }));
  for (let n = 0; n < 6; n++) {
    const s = attack({ ...structuredClone(s0), dice: n }, "g", "m");
    assert.equal(by(s, "m")!.stunned, false);
  }
  const p = structuredClone(s0);
  p.active = 0;
  p.phase = "party";
  const gone = act(p, { type: "release", instId: "m" });
  assert.ok(gone.players[0]!.discard.includes("ks-bs-79"));
  assert.ok(gone.players[0]!.discard.includes("ks-bs-2"));
});

test("owner ruling: nobody gains the XP Prize of a Nomster KO'd by Bugadon's explosion", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 8, ap: 3 }),
    inst({ id: "bug", cardId: "ks-bs-40", owner: 1, loc: "nomster", hearts: 2, ap: 0 }),
  );
  s0.inst.push(inst({ id: "nk", cardId: "ks-bs-45", owner: 1, loc: "nomster", slot: 1, hearts: 4, damage: 2, ap: 0 }));
  const xp0 = s0.players[0]!.xp;
  const xp1 = s0.players[1]!.xp;
  const s = attack(s0, "a", "bug");
  assert.equal(by(s, "nk"), undefined, "the explosion KO'd Nomkey");
  assert.equal(s.players[0]!.xp, xp0 + 1 + 1, "Bugadon's own Prize and Hunter, nothing for Nomkey");
  assert.equal(s.players[1]!.xp, xp1);
});
