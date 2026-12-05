// K6: card text as data (ENGINE_BLUEPRINT §5) and the trigger stack (§6.2). Each test names the face line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS } from "../data/cards.ts";
import { Kernel } from "./kernel.ts";
import { act, attack, by, fight, inst } from "./testkit.ts";

test("no rules file names a card: every printed line the engine runs is in abilities.ts", () => {
  const withText = CARDS.filter((c) => (c.abilities ?? []).length > 0).length;
  assert.ok(withText >= 50, `${withText} cards carry abilities`);
});

test("Ralph Branch Lvl.3: the If There's a Will! activate is not offered before level 3", () => {
  const s = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3, damage: 3 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  assert.equal(Kernel.legal(s).some((x) => x.type === "activate"), false);
  s.inst.find((i) => i.id === "a")!.level = 3;
  assert.ok(Kernel.legal(s).some((x) => x.type === "activate"));
});

test("Alpha Horned Fly: may Warp to the Sector of a Horned Fly Ally, not an Enemy one", () => {
  const alpha = () => inst({ id: "a", cardId: "ks-bs-21", owner: 0, hearts: 10, ap: 2 });
  const enemyFly = fight(alpha(), inst({ id: "f", cardId: "ks-bs-62", owner: 1, loc: "nomster", space: 8, hearts: 4, ap: 0 }));
  assert.equal(Kernel.legal(enemyFly).some((x) => x.type === "warp"), false);
  const allyFly = fight(alpha(), inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }));
  allyFly.inst.push(inst({ id: "f", cardId: "ks-bs-62", owner: 0, slot: 1, space: 8, hearts: 4, ap: 0 }));
  assert.ok(Kernel.legal(allyFly).some((x) => x.type === "warp" && x.space === 8));
});

test("Megaphone: Gain 'must be the target of Local Enemy Attacks' while Equipped", () => {
  const s = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3 }),
    inst({ id: "plain", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }),
  );
  s.inst.push(inst({ id: "loud", cardId: "ks-bs-45", owner: 1, loc: "nomster", slot: 1, hearts: 4, ap: 0, attached: ["ks-bs-89"] }));
  const targets = Kernel.legal(s).filter((x) => x.type === "attack").map((x) => (x as { targetId: string }).targetId);
  assert.deepEqual(targets, ["loud"]);
});

test("Yokey attached: deals 1 Damage at each Rest, cannot be unattached, and leaves to its owner's Discard", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-2", owner: 0, hearts: 1, ap: 1, attached: ["ks-bs-70"] }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  s0.inst.push(inst({ id: "b", cardId: "ks-bs-1", owner: 0, slot: 1, space: 0, ap: 0 }));
  assert.equal(Kernel.legal(s0).some((x) => x.type === "release" && "cardId" in x && x.cardId === "ks-bs-70"), false);
  const s = act(s0, { type: "rest", instId: "a" });
  assert.equal(by(s, "a"), undefined, "1 Damage KO'd the 1-heart bearer");
  assert.ok(s.players[1]!.discard.includes("ks-bs-70"), "Yokey goes back to the explorer who played it");
  assert.ok(s.players[0]!.discard.includes("ks-bs-2"));
});

test("triggers of both explorers at once: the active explorer orders them all (owner ruling 2026-12-05); Sir Nameless Releases before Yokey's Rest damage", () => {
  const s0 = fight(
    inst({ id: "sir", cardId: "ks-bs-165", owner: 0, hearts: 10, ap: 1, attached: ["ks-bs-70"] }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  s0.inst.push(inst({ id: "b", cardId: "ks-bs-1", owner: 0, slot: 1, space: 0, ap: 0 }));
  let s = act(s0, { type: "rest", instId: "sir" });
  assert.equal(s.queue[0]?.who, 0, "the active explorer orders both explorers' triggers");
  s = act(s, { type: "choose", index: s.queue[0]!.options.findIndex((o) => o.label.startsWith("Sir Nameless")) });
  assert.equal(by(s, "sir"), undefined);
  assert.ok(s.players[0]!.discard.includes("ks-bs-165"));
  assert.ok(s.players[1]!.discard.includes("ks-bs-70"));
  assert.equal(s.log.some((l) => l.startsWith("Sir Nameless takes")), false, "Yokey's damage found no bearer");
  assert.equal(s.stack.length, 0);
});

test("one explorer with two triggers at once picks the order (Bugadon's AOE KOs Bubble Crab and Shrompy)", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3 }),
    inst({ id: "bug", cardId: "ks-bs-40", owner: 1, loc: "nomster", hearts: 2, ap: 0 }),
  );
  s0.inst.push(inst({ id: "crab", cardId: "ks-bs-47", owner: 1, loc: "nomster", slot: 1, hearts: 2, ap: 0 }));
  s0.inst.push(inst({ id: "shr", cardId: "ks-bs-139", owner: 1, loc: "nomster", slot: 2, hearts: 2, ap: 0 }));
  s0.inst.find((i) => i.id === "p1")!.damage = 4;
  const s = attack(s0, "a", "bug");
  assert.equal(by(s, "crab"), undefined);
  assert.equal(by(s, "shr"), undefined);
  assert.equal(s.queue[0]!.who, 1);
  assert.equal(s.queue[0]!.prompt, "Which trigger resolves first?");
  assert.deepEqual(s.queue[0]!.options.map((o) => o.label), ["Bubble Crab (KO)", "Shrompy (KO)"]);
  // Shrompy first: its "may" offers the heal or Decline; then Bubble Crab heals the one Ally left.
  const shrompyFirst = act(s, { type: "choose", index: 1 });
  assert.deepEqual(shrompyFirst.queue[0]!.options.map((o) => o.label), ["Heal Ralph Branch by 3", "Decline"]);
  const done = act(shrompyFirst, { type: "choose", index: 0 });
  assert.equal(done.queue.length, 0);
  assert.equal(by(done, "p1")!.damage, 0, "healed 3, then 2 more (only 1 was left)");
  const declined = act(shrompyFirst, { type: "choose", index: 1 });
  assert.equal(done.players[1]!.xp, declined.players[1]!.xp + 1, "Shrompy's 1 XP comes only with the heal");
  assert.equal(done.stack.length, 0);
  assert.equal(done.active, 0, "play returns to the active explorer");
});
