// Phase 3i: the last cards, each line played from a scenario (scenarios.ts). Each test names the face line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { describeAction } from "./debug.ts";
import { Kernel } from "./kernel.ts";
import { get, scenario } from "./scenario.ts";
import { scenarioNamed } from "./scenarios.ts";
import { stat } from "./stats.ts";
import { pinDice } from "./sandbox.ts";
import type { GameState } from "./types.ts";

/** Play the legal action whose description matches. */
export function choose(s: GameState, re: RegExp): GameState {
  const a = Kernel.legal(s).find((x) => re.test(describeAction(s, x)));
  if (!a) throw new Error(`no action like ${re}; legal: ${Kernel.legal(s).map((x) => describeAction(s, x)).join(" | ")}`);
  return Kernel.apply(s, a);
}

/** Pass every combat step until the combat ends or someone must decide something else. */
export function passCombat(s: GameState): GameState {
  while (s.combat && s.winner === null) {
    const pass = Kernel.legal(s).find((a) => a.type === "pass_combat");
    if (!pass) break;
    s = Kernel.apply(s, pass);
  }
  return s;
}

const load = (name: string) => scenario(scenarioNamed(name));

/** Declare an Attack by these two scenario ids (two cards may share a name). */
export function attackWith(s: GameState, atk: string, target: string): GameState {
  const a = Kernel.legal(s).find((x) => x.type === "attack" && x.instId === atk && x.targetId === target);
  if (!a) throw new Error(`${atk} cannot Attack ${target}; legal: ${Kernel.legal(s).map((x) => describeAction(s, x)).join(" | ")}`);
  return Kernel.apply(s, a);
}

test("Horned Fly (62) ATTACK: the other Horned Fly deals +1 Damage to that target this turn, the first one does not", () => {
  let s = load("Two Horned Flies on one target");
  const hit = stat(s, get(s, "fly1"), "power", get(s, "zoe"));
  s = passCombat(attackWith(s, "fly1", "zoe"));
  assert.equal(get(s, "zoe").damage, hit);
  // fly1 marked Zoe for the other Flies, not for itself.
  s.activeAlly = null;
  s = passCombat(attackWith(s, "fly1", "zoe"));
  assert.equal(get(s, "zoe").damage, 2 * hit, "the Fly that marked gains nothing from its own mark");
  s.activeAlly = null;
  s = passCombat(attackWith(s, "fly2", "zoe"));
  assert.equal(get(s, "zoe").damage, 3 * hit + 1, "another Horned Fly hits for +1");
});

test("Light Marin (131) ATTACK on a 6: Artifacts and Mods on the target are Disabled until their next Rest, and it may Destroy 1 Item", () => {
  let s = load("Light Marin rolls a 6 on a geared Champion");
  const before = stat(s, get(s, "zoe"), "power");
  s = passCombat(choose(s, /^Attack Zoe Branch with Light Marin/));
  assert.ok(s.log.some((l) => l.includes("Light Marin rolls 6")));
  assert.equal(stat(s, get(s, "zoe"), "power"), before - 2, "Ralph's Arm (Mod) and Chef's Knife (Artifact) give nothing");
  assert.equal(get(s, "zoe").gear.length, 3, "Disabled Items stay equipped");
  assert.match(s.queue[0]!.prompt, /destroy which Item/);
  assert.ok(s.queue[0]!.options.some((o) => o.label === "Destroy none"), "may: the explorer can decline");
  s = choose(s, /Destroy Med-kit/);
  assert.deepEqual(get(s, "zoe").gear.map((g) => g.cardId).length, 2);
  s = passCombat(s);
  // Until their next Rest.
  s.active = 0;
  s.phase = "party";
  s.activeAlly = null;
  s = choose(s, /^Rest Zoe Branch/);
  assert.equal(stat(s, get(s, "zoe"), "power"), before, "they work again after Zoe Rests");
});

test("Light Marin (131) on an odd roll does nothing", () => {
  const sc = { ...scenarioNamed("Light Marin rolls a 6 on a geared Champion"), dice: [3] };
  let s = scenario(sc);
  const before = stat(s, get(s, "zoe"), "power");
  s = passCombat(choose(s, /^Attack Zoe Branch with Light Marin/));
  assert.equal(stat(s, get(s, "zoe"), "power"), before);
  assert.equal(s.queue.length, 0);
});

test("Smandergeist (64) DEFENSE on evens: the Attack Damage is Reflected back to the Attacker, not dealt to Smandergeist", () => {
  let s = load("Smandergeist Reflects and Respawns");
  pinDice(s, [2]);
  const pow = stat(s, get(s, "zoe"), "power", get(s, "smander"));
  s = passCombat(choose(s, /^Attack Smandergeist with Zoe/));
  assert.equal(get(s, "zoe").damage, pow, "the Attacker takes the Attack Damage");
  assert.equal(get(s, "smander").damage, 7 - 1, "Smandergeist takes none, and its Siphon heals 1 for the damage it dealt back");
});

test("Smandergeist (64) KO'd: it Respawns on the same space, Resting, with 4 hearts, once per game; the KO still gives its XP Prize (reading)", () => {
  let s = load("Smandergeist Reflects and Respawns");
  pinDice(s, [1]);
  const space = get(s, "smander").space;
  s = passCombat(choose(s, /^Attack Smandergeist with Zoe/));
  assert.equal(s.players[0].xp, 2, "the XP Prize");
  const back = s.inst.find((i) => i.cardId === "ks-bs-64" && i.loc === "nomster")!;
  assert.ok(back, "it Respawned");
  assert.equal(back.space, space);
  assert.equal(back.resting, true);
  assert.equal(stat(s, back, "hearts") - back.damage, 4);
  assert.equal(s.players[1].dpFree, 5 - 3, "it holds its DP again");
  // KO'd again: no second Respawn.
  back.damage = 7;
  s.inst.find((i) => i.id === "zoe")!.ap = 3;
  pinDice(s, [1]);
  s = passCombat(choose(s, /^Attack Smandergeist with Zoe/));
  assert.ok(!s.inst.some((i) => i.cardId === "ks-bs-64"), "once per game");
});
