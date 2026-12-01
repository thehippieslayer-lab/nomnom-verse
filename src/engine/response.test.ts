// K8: the Response window (rulebook p.16; ENGINE_BLUEPRINT §6.4 step 2). Each test names the line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Kernel } from "./kernel.ts";
import { act, by, fight, inst } from "./testkit.ts";
import type { GameAction, GameState } from "./types.ts";

const COOKIES = "ks-bs-80";
const HOWLER = "ks-bs-82";
const SMOKE = "ks-bs-103";
const MEDKIT = "ks-bs-88";

/** Explorer 0's Cactuarnasaur (power 5) Attacks explorer 1's Ralph, who carries `gear`, in the Nomster phase. */
function ambush(gear: string[], damage = 5): GameState {
  return fight(
    inst({ id: "n", cardId: "ks-bs-42", owner: 0, loc: "nomster", space: 3, hearts: 10, ap: 2 }),
    inst({ id: "r", cardId: "ks-bs-1", owner: 1, space: 3, hearts: 8, damage, ap: 0, attached: gear }),
  );
}

const releases = (s: GameState) => Kernel.legal(s).filter((x): x is Extract<GameAction, { type: "release" }> => x.type === "release");

test("Kaiju Cookies — May be Released as a Response: the Defender heals before the Attack resolves", () => {
  let s = act(ambush([COOKIES]), { type: "attack", instId: "n", targetId: "r" });
  assert.equal(s.active, 1, "the window starts with the Defender (p.16)");
  assert.deepEqual(releases(s), [{ type: "release", instId: "r", cardId: COOKIES }]);
  s = act(s, releases(s)[0]!);
  assert.equal(by(s, "r")!.damage, 5, "the Response waits on the stack");
  assert.ok(s.players[1]!.discard.includes(COOKIES), "the card itself has left");
  assert.equal(s.combat?.step, "response", "the window is still open");
  assert.equal(s.active, 1, "the Attacker has nothing to respond with, so the Defender keeps the window");
  s = act(s, { type: "pass_combat" });
  assert.equal(s.combat?.step, "defense", "the window closed");
  assert.equal(by(s, "r")!.damage, 0, "Kaiju Cookies resolved: healed 5");
  while (s.combat && !s.queue.length) s = act(s, { type: "pass_combat" });
  assert.equal(by(s, "r")!.damage, 5, "then the Attack resolves for 5");
  assert.equal(s.active, 0);
});

test("Smoke Shell — Release in Response to a Local Attack: Cancel that Attack; the AP is not returned", () => {
  let s = act(ambush([SMOKE]), { type: "attack", instId: "n", targetId: "r" });
  s = act(s, { type: "release", instId: "r", cardId: SMOKE });
  assert.ok(s.combat, "the Attack stands until the window closes");
  s = act(s, { type: "pass_combat" });
  assert.equal(s.combat, null);
  assert.equal(by(s, "r")!.damage, 5, "no damage dealt");
  assert.equal(by(s, "n")!.ap, 1, "the Attack still cost its AP (p.17)");
  assert.equal(s.active, 0, "play returns to the attacking explorer");
  assert.ok(s.players[1]!.discard.includes(SMOKE));
});

test("Smoke Shell answers only a Local Attack: a bearer in another Sector is not offered it", () => {
  const s0 = ambush([]);
  s0.inst.push(inst({ id: "far", cardId: "ks-bs-3", owner: 1, slot: 1, space: 6, attached: [SMOKE] }));
  const s = act(s0, { type: "attack", instId: "n", targetId: "r" });
  assert.deepEqual(releases(s), []);
});

test("outside a Response window, Releasing Smoke Shell cancels nothing", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3, attached: [SMOKE] }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  const s = act(s0, { type: "release", instId: "a", cardId: SMOKE });
  assert.equal(by(s, "a")!.gear.length, 0);
  assert.equal(s.active, 0);
});

test("the Defender's chance comes first, then the Attacker's; the window closes when both have passed", () => {
  const s0 = ambush([COOKIES]);
  by(s0, "p0")!.gear.push({ id: "g-x", cardId: HOWLER, owner: 0, role: "equipped" });
  let s = act(s0, { type: "attack", instId: "n", targetId: "r" });
  s = act(s, { type: "pass_combat" });
  assert.equal(s.combat?.step, "response", "the Defender's pass does not close it");
  assert.equal(s.active, 0, "the Attacker may respond now");
  assert.deepEqual(releases(s), [{ type: "release", instId: "p0", cardId: HOWLER }]);
  s = act(s, { type: "pass_combat" });
  assert.equal(s.combat?.step, "defense");
});

test("each explorer gets one chance: the Defender's Responses keep the chance, then the Attacker has theirs (owner ruling 2026-12-01)", () => {
  const s0 = ambush([COOKIES]);
  by(s0, "p0")!.gear.push({ id: "g-x", cardId: HOWLER, owner: 0, role: "equipped" });
  let s = act(s0, { type: "attack", instId: "n", targetId: "r" });
  s = act(s, { type: "release", instId: "r", cardId: COOKIES });
  assert.equal(s.active, 1, "a Response opens no window of its own: the Defender keeps the chance");
  s = act(s, { type: "pass_combat" });
  assert.equal(s.active, 0, "then the Attacker's one chance");
  s = act(s, { type: "release", instId: "p0", cardId: HOWLER });
  assert.equal(s.active, 0, "the Attacker keeps the chance after a Response too");
  s = act(s, { type: "pass_combat" });
  assert.equal(s.combat?.step, "defense", "both have passed: no second chance for the Defender");
});

test("Responses resolve first in, last out when the window closes", () => {
  const s0 = ambush([COOKIES]);
  by(s0, "p0")!.damage = 3;
  by(s0, "p0")!.gear.push({ id: "g-x", cardId: HOWLER, owner: 0, role: "equipped" });
  let s = act(s0, { type: "attack", instId: "n", targetId: "r" });
  s = act(s, { type: "release", instId: "r", cardId: COOKIES }); // first in
  s = act(s, { type: "pass_combat" });
  s = act(s, { type: "release", instId: "p0", cardId: HOWLER }); // last in
  assert.equal(by(s, "r")!.damage, 5);
  assert.equal(by(s, "p0")!.damage, 3);
  s = act(s, { type: "pass_combat" });
  const heals = s.log.filter((l) => l.includes(" heals "));
  assert.deepEqual(heals.slice(-2), ["Ralph Branch heals 2.", "Ralph Branch heals 5."], "Howler Bar (last in) first, then Kaiju Cookies");
  assert.equal(by(s, "p0")!.damage, 1);
  assert.equal(by(s, "r")!.damage, 0);
});

test("Smoke Shell made last resolves first and cancels the Attack; the earlier Response still resolves", () => {
  const s0 = ambush([COOKIES, SMOKE]);
  let s = act(s0, { type: "attack", instId: "n", targetId: "r" });
  s = act(s, { type: "release", instId: "r", cardId: COOKIES });
  s = act(s, { type: "release", instId: "r", cardId: SMOKE });
  s = act(s, { type: "pass_combat" });
  assert.equal(s.combat, null, "Smoke Shell cancelled the Attack");
  assert.equal(by(s, "r")!.damage, 0, "Kaiju Cookies still resolved after it");
  assert.equal(s.active, 0);
});

test("a declared Move waits for the other explorer's Response, then resolves", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 2, ap: 3 }),
    inst({ id: "e", cardId: "ks-bs-3", owner: 1, space: 2, hearts: 8, damage: 4, attached: [HOWLER] }),
  );
  let s = act(s0, { type: "move", instId: "a", space: 3 });
  assert.equal(s.active, 1);
  assert.equal(by(s, "a")!.space, 2, "not moved yet");
  assert.equal(by(s, "a")!.ap, 2, "the AP is spent on declaring (p.14)");
  assert.deepEqual(Kernel.legal(s), [{ type: "pass_response" }, { type: "release", instId: "e", cardId: HOWLER }]);
  s = act(s, { type: "release", instId: "e", cardId: HOWLER });
  assert.equal(by(s, "e")!.damage, 4, "it waits on the stack");
  s = act(s, { type: "pass_response" });
  assert.equal(by(s, "e")!.damage, 2, "Howler Bar heals 2 when the window closes");
  assert.equal(s.window, null);
  assert.equal(by(s, "a")!.space, 3);
  assert.equal(s.active, 0);
});

test("a declared Activate waits for a Response too", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 2, ap: 3, hearts: 8, damage: 6, attached: [MEDKIT] }),
    inst({ id: "e", cardId: "ks-bs-3", owner: 1, space: 2, attached: [COOKIES] }),
  );
  let s = act(s0, { type: "activate", instId: "a", cardId: MEDKIT });
  assert.equal(s.active, 1);
  assert.equal(by(s, "a")!.damage, 6, "not healed yet");
  s = act(s, { type: "pass_response" });
  assert.ok(by(s, "a")!.damage < 6, "If There's a Will! resolves");
  assert.equal(s.active, 0);
});

test("a Move opens the window for its own explorer when only they can respond (owner ruling 2026-12-01)", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 2, ap: 3, attached: [COOKIES] }),
    inst({ id: "e", cardId: "ks-bs-3", owner: 1, space: 2 }),
  );
  let s = act(s0, { type: "move", instId: "a", space: 3 });
  assert.ok(s.window, "the acting explorer may respond to their own action");
  assert.equal(s.active, 0);
  assert.equal(by(s, "a")!.space, 2, "the Move waits");
  s = act(s, { type: "pass_response" });
  assert.equal(s.window, null);
  assert.equal(by(s, "a")!.space, 3);
});

test("no Response window opens when neither explorer can respond", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 2, ap: 3 }), inst({ id: "e", cardId: "ks-bs-3", owner: 1, space: 2 }));
  const s = act(s0, { type: "move", instId: "a", space: 3 });
  assert.equal(s.window, null);
  assert.equal(by(s, "a")!.space, 3);
});

test("Smoke Shell — a Local Attack is one whose Attacker is in the bearer's Sector (owner ruling 2026-12-01)", () => {
  // Kaya has Long Range and Attacks from the next Sector: the target carries Smoke Shell but the Attacker is not Local to it.
  const far = fight(
    inst({ id: "a", cardId: "ks-bs-7", owner: 0, ap: 3, space: 4 }),
    inst({ id: "d", cardId: "ks-bs-37", owner: 1, loc: "nomster", space: 5, hearts: 6, ap: 0, attached: [SMOKE] }),
  );
  assert.deepEqual(releases(act(far, { type: "attack", instId: "a", targetId: "d" })), []);
  const near = fight(
    inst({ id: "a", cardId: "ks-bs-7", owner: 0, ap: 3, space: 5 }),
    inst({ id: "d", cardId: "ks-bs-37", owner: 1, loc: "nomster", space: 5, hearts: 6, ap: 0, attached: [SMOKE] }),
  );
  assert.deepEqual(releases(act(near, { type: "attack", instId: "a", targetId: "d" })), [{ type: "release", instId: "d", cardId: SMOKE }]);
});

test("once both have passed the whole stack resolves in one go, with no window between Responses (owner ruling 2026-12-01)", () => {
  let s = act(ambush([COOKIES, HOWLER, SMOKE]), { type: "attack", instId: "n", targetId: "r" });
  s = act(s, { type: "release", instId: "r", cardId: COOKIES });
  s = act(s, { type: "release", instId: "r", cardId: HOWLER });
  assert.equal(s.active, 1, "any number of Responses in one chance");
  s = act(s, { type: "pass_combat" });
  assert.equal(by(s, "r")!.damage, 0, "Howler Bar then Kaiju Cookies resolved together: 5 - 2 - 5");
  assert.equal(s.combat?.step, "defense", "the Attacker had nothing, so the window closed");
  assert.deepEqual(releases(s), [], "Smoke Shell can no longer answer this Attack");
});
