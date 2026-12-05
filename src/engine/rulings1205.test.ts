// The owner's rulings of 2026-12-05, from the rule-by-rule audit of the engine against the rulebook (the ask sheet).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Kernel } from "./kernel.ts";
import { describeAction } from "./debug.ts";
import { choose } from "./playkit.ts";
import { scenario, type Scenario } from "./scenario.ts";
import type { GameState } from "./types.ts";

const board = (sc: Omit<Scenario, "about"> & { about?: string }): GameState => scenario({ about: sc.name, ...sc } as Scenario);
const offers = (s: GameState) => Kernel.legal(s).map((a) => describeAction(s, a));
const has = (s: GameState, re: RegExp) => offers(s).some((t) => re.test(t));

test("Rest is not an Action: with one Ally active, another can still Rest, and the lock ends with the phase (rulebook p.11; ruling 2026-12-05)", () => {
  let s = board({
    name: "lock and rest",
    turn: "A",
    phase: "party",
    A: { party: [{ card: "Ralph Branch", id: "ralph", at: "A S4" }, { card: "Mugi", id: "mugi", at: "A S4" }], nomsters: [{ card: "Bugadon", id: "bug", at: "A S3" }] },
    B: { party: [{ card: "Amos Saurus" }] },
  });
  s = choose(s, /^Move Ralph Branch to A S3/);
  assert.equal(s.activeAlly, "ralph");
  assert.ok(!has(s, /^Move Mugi/), "another Ally still cannot take an Action");
  assert.ok(has(s, /^Rest Mugi$/), "but may Rest");
  s = choose(s, /^Rest Mugi$/);
  assert.equal(s.activeAlly, "ralph", "Resting Mugi leaves the lock on Ralph");
  s = choose(s, /^Pass phase$/);
  assert.equal(s.phase, "nomster");
  assert.equal(s.activeAlly, null, "the lock ends with the phase");
  assert.ok(has(s, /^Move Bugadon/), "a Nomster can act in the Nomster phase");
});

test("A Pathfinder Called as a Nomster makes no XP on Rest, and only Party members with level text Level Up (p.9, p.11, p.13; rulings 2026-12-05)", () => {
  let s = board({
    name: "pathfinder nomster",
    turn: "A",
    phase: "nomster",
    A: { party: [{ card: "Ralph Branch", id: "ralph" }], nomsters: [{ card: "Peanut the Runt", id: "peanut", at: "A S3" }], xp: 5 },
    B: { party: [{ card: "Amos Saurus" }] },
  });
  assert.ok(!has(s, /^Level up Peanut/), "no Level-Up in the Nomster lane");
  s = choose(s, /^Rest Peanut the Runt$/);
  assert.equal(s.players[0].xp, 5, "no XP");
  const p = board({ name: "peanut party", turn: "A", phase: "party", A: { party: [{ card: "Peanut the Runt", id: "peanut" }, { card: "Ralph Branch", id: "ralph" }], xp: 5 }, B: { party: [{ card: "Amos Saurus" }] } });
  assert.ok(!has(p, /^Level up Peanut/), "Peanut prints no level text");
  assert.ok(has(p, /^Level up Ralph Branch$/));
});

test("Release is an Explorer Ability: offered in Last Call, Packed Items too; never the last Party member (rulings 2026-12-05)", () => {
  const s = board({
    name: "release in last call",
    turn: "A",
    phase: "last_call",
    A: { party: [{ card: "Ralph Branch", id: "ralph", gear: ["Rocket Pack", { card: "Med-kit", role: "packed" }] }] },
    B: { party: [{ card: "Amos Saurus" }] },
  });
  assert.ok(has(s, /^Release Rocket Pack from Ralph Branch$/));
  assert.ok(has(s, /^Release Med-kit from Ralph Branch$/), "a Packed Item");
  const p = board({ name: "last member", turn: "A", phase: "party", A: { party: [{ card: "Ralph Branch", id: "ralph" }] }, B: { party: [{ card: "Amos Saurus" }] } });
  assert.ok(!has(p, /^Release Ralph Branch$/), "the last Party member cannot be Released");
});

test("Only Champions and Nomsters keep to their phase: Items in the Nomster phase and Last Call, at their cost after cuts (rulings 2026-12-05)", () => {
  const s = board({
    name: "items any phase",
    turn: "A",
    phase: "nomster",
    A: { party: [{ card: "Zoe Branch", id: "zoe" }], hand: ["Rocket Pack", "Mugi"], xp: 2 },
    B: { party: [{ card: "Amos Saurus" }] },
  });
  assert.ok(has(s, /^Attach Rocket Pack to Zoe Branch$/), "an Item in the Nomster phase");
  assert.ok(!has(s, /^Call Mugi/), "a Champion only in the Party phase");
  const l = board({ name: "genius last call", turn: "A", phase: "last_call", A: { party: [{ card: "Zoe Branch", id: "zoe" }], hand: ["Rocket Pack"], xp: 1 }, B: { party: [{ card: "Amos Saurus" }] } });
  assert.ok(has(l, /^Attach Rocket Pack to Zoe Branch$/), "Genius cuts the cost in Last Call too");
});

test("All Relics are Unique, key printed or not (ruling 2026-12-05)", () => {
  const s = board({
    name: "relic unique",
    turn: "A",
    phase: "party",
    A: { party: [{ card: "Ralph Branch", id: "ralph" }], relics: [{ card: "Glaring Obelisk", under: "A S3" }], hand: ["Glaring Obelisk"], xp: 5 },
    B: { party: [{ card: "Amos Saurus" }] },
  });
  assert.ok(!Kernel.legal(s).some((a) => a.type === "call_relic"));
});

test("Swap Items exchanges an Equipped Item with a Packed one, and needs both (rulebook p.14; ruling 2026-12-05)", () => {
  let s = board({
    name: "swap",
    turn: "A",
    phase: "party",
    A: { party: [{ card: "Ralph Branch", id: "ralph", gear: ["Rocket Pack", { card: "Med-kit", role: "packed" }] }, { card: "Mugi", id: "mugi", gear: ["Saw Blade"] }] },
    B: { party: [{ card: "Amos Saurus" }] },
  });
  assert.ok(!has(s, /^Swap .* on Mugi$/), "nothing Packed: no Swap");
  s = choose(s, /^Swap Rocket Pack for Med-kit on Ralph Branch$/);
  const r = s.inst.find((i) => i.id === "ralph")!;
  assert.deepEqual(r.gear.map((g) => `${g.cardId}:${g.role}`).sort(), ["ks-bs-88:equipped", "ks-bs-96:packed"].sort());
  assert.equal(r.ap, 2, "1 AP");
});

test("Pass needs a successful Attack: the Nomster is marked when the hit lands, not when the Attack is declared (p.9; ruling 2026-12-05)", async () => {
  const { attackWith, passCombat } = await import("./playkit.ts");
  let s = board({
    name: "pass after hit",
    turn: "A",
    phase: "party",
    A: { party: [{ card: "Ralph Branch", id: "ralph", at: "B S2" }] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Bugadon", id: "bug", at: "B S2" }] },
  });
  s = attackWith(s, "ralph", "bug");
  assert.equal(s.inst.find((i) => i.id === "bug")!.attackedThisTurn, false, "declared, not yet hit");
  s = passCombat(s);
  const bug = s.inst.find((i) => i.id === "bug");
  assert.ok(!bug || bug.attackedThisTurn, "hit");
});
