// Interactions between cards, each played from a scenario (scenarios.ts) rather than found in random games.
// Each test names the face lines and rulings it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { describeAction } from "./debug.ts";
import { Kernel } from "./kernel.ts";
import { heartsLeft } from "./query.ts";
import { whyNotTarget } from "./reach.ts";
import { checkBoard, get, scenario } from "./scenario.ts";
import { SCENARIOS, scenarioNamed } from "./scenarios.ts";
import { choose, passCombat } from "./playkit.ts";

const load = (name: string) => scenario(scenarioNamed(name));

test("every scenario is a legal board", () => {
  for (const sc of SCENARIOS) {
    const bad = checkBoard(scenario(sc)).filter((p) => !p.startsWith("note:"));
    assert.deepEqual(bad, [], sc.name);
  }
});

test("Zoe Lvl.3 Volley from Above: the target and an unshielded Ally take the damage; a raised shield takes it instead (rulings 2026-12-02)", () => {
  let s = load("Volley from Above against a raised shield");
  s = passCombat(choose(s, /^Attack Peanut the Runt with Zoe Branch/));
  assert.equal(get(s, "peanut").damage, 2, "the target still takes the damage");
  assert.equal(get(s, "ralph").damage, 2, "Allies are hit too");
  assert.equal(get(s, "mugi").damage, 0, "Raise Shields nullifies AOE damage");
  assert.ok(!s.effects.some((e) => e.target === "mugi" && e.flag === "shield"), "and is used up");
  assert.equal(get(s, "zoe").damage, 0, "never the Attacker");
});

test("Peanut's ATTACK destroys Roland-1's Item after a shield took the Attack: the lost Heart KOs Roland, no XP (rulings 2026-12-01, 2026-12-02)", () => {
  let s = load("Peanut destroys the Item holding Roland-1 up");
  s = passCombat(choose(s, /^Attack Roland-1 with Peanut/));
  assert.ok(s.log.includes("Roland-1 takes no damage (shield)."));
  assert.ok(s.log.includes("Peanut the Runt destroys Med-kit."));
  assert.ok(!s.inst.some((i) => i.id === "roland"), "Roland-1 is KO'd");
  assert.equal(s.players[1].xp, 0, "nobody gains its XP Prize");
});

test("Smoke Shell cancels a Local Nomster's Attack (103; ruling 2026-12-01)", () => {
  let s = load("Smoke Shell against a Nomster's Attack");
  s = choose(s, /^Attack Ralph Branch with Peanut/);
  s = choose(s, /Smoke Shell/);
  s = passCombat(s);
  assert.equal(get(s, "ralph").damage, 0);
  assert.ok(!get(s, "ralph").gear.length, "the Shell is Released");
});

test("Bugadon Digging in Dino Mart loses the Dino Mart Heart, and with 2 damage it is KO'd (owner ruling 2026-12-02: Dino Mart is Regional)", () => {
  let s = load("Bugadon digs in Dino Mart while hurt");
  assert.equal(heartsLeft(s, get(s, "bug")), 1, "+1 Heart from Dino Mart while Local");
  s = choose(s, /^Dig/);
  assert.ok(!s.inst.some((i) => i.id === "bug"), "Digging ignores Dino Mart, so 2 damage on 2 Hearts KOs it");
  assert.equal(s.players[0].xp, 0, "a heart bonus ending gives no XP");
});

test("Zara Deena KO'd at Lvl.3 while her explorer holds 6 DP: they must Release Nomsters until they hold 5 or less (13; ruling 2026-12-02)", () => {
  let s = load("Zara Deena leaves at Lvl.3 while 6 DP is held");
  assert.equal(s.players[0].dpMax, 6);
  s = passCombat(choose(s, /^Attack Zara Deena with Peanut/));
  assert.ok(!s.inst.some((i) => i.id === "zara"));
  assert.equal(s.players[0].dpMax, 5);
  assert.equal(s.queue[0]?.who, 0, "A decides");
  assert.deepEqual(s.queue[0]!.options.map((o) => o.value), ["cactus", "mole", "bug"], "any of their Nomsters");
  s = passCombat(choose(s, /Release Bugadon/));
  assert.ok(!s.inst.some((i) => i.id === "bug"));
  assert.ok(s.inst.some((i) => i.id === "cactus") && s.inst.some((i) => i.id === "mole"), "only as many as it takes");
  assert.equal(s.players[0].dpFree, 0);
  assert.ok(!s.queue.some((q) => q.then.do === "release-over-dp"), "within the Maximum: no more asks");
});

test("still over the Maximum after one Release: they are asked again (ruling 2026-12-02)", () => {
  let s = load("Zara Deena leaves at Lvl.3 while 6 DP is held");
  s.players[0].dpFree = -2; // as if 7 DP were held: one Bugadon (1 DP) is not enough
  s.players[0].dpMax = 5;
  s.inst = s.inst.filter((i) => i.id !== "zara");
  s = choose(s, /^Rest|^Pass phase/);
  assert.equal(s.queue[0]?.then.do, "release-over-dp");
  s = choose(s, /Release Bugadon/);
  assert.equal(s.players[0].dpFree, -1);
  assert.equal(s.queue[0]?.then.do, "release-over-dp", "asked again");
  s = choose(s, /Release Molediga/);
  assert.equal(s.players[0].dpFree, 1);
  assert.equal(s.queue.length, 0);
});

test("A Digging Bugadon in the way: no Attack on it, a Move past it, and the reason (Digger p.23; owner ruling 2026-12-03)", () => {
  const s = scenario(scenarioNamed("A Digging Bugadon in the way"));
  const legal = Kernel.legal(s);
  const bug = s.inst.find((i) => i.id === "bug")!;
  assert.equal(legal.some((a) => a.type === "attack" && a.targetId === "bug"), false, "a Digging card cannot be Attacked");
  assert.ok(legal.some((a) => a.type === "move" && a.instId === "ralph" && a.space > bug.space), "it can be Passed");
  assert.match(whyNotTarget(s, s.inst.find((i) => i.id === "ralph")!, bug) ?? "", /Digging/);
});

test("a Resting Champion can be leveled up, and the lock onto another Ally does not stop it (owner ruling 2026-12-04; Level-Up is an explorer ability, rulebook p.15)", () => {
  const s = scenario({
    name: "Level up while Resting",
    about: "Ralph Branch Resting, Zoe Branch awake and already acting (the lock), 5 XP.",
    turn: "A",
    phase: "party",
    A: { xp: 5, party: [{ card: "Ralph Branch", id: "ralph", at: "A S3", resting: true }, { card: "Zoe Branch", id: "zoe", at: "A S3", acted: true }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }] },
  });
  s.activeAlly = "zoe";
  const legal = Kernel.legal(s);
  assert.ok(legal.some((a) => a.type === "level_up" && a.instId === "ralph"), "Level up the Resting Ralph");
  assert.equal(legal.some((a) => a.type === "move" && a.instId === "ralph"), false, "but no card action for him");
  const after = Kernel.apply(s, legal.find((a) => a.type === "level_up" && a.instId === "ralph")!);
  assert.equal(get(after, "ralph").level, 1);
  assert.equal(get(after, "ralph").resting, true, "still Resting");
});

test("Leo Draxis slays a Bugadon: the KO and the SLAYER are in the journal for the table to show (owner, 2026-12-05)", () => {
  let s = scenario(scenarioNamed("Leo Draxis slays a Bugadon"));
  s = choose(s, /^Attack Bugadon with Leo Draxis/);
  const seen: string[] = (s.events ?? []).map((e) => e.type);
  for (let k = 0; k < 40 && s.inst.some((i) => i.id === "bug"); k++) {
    const opts = Kernel.legal(s);
    const pass = opts.find((a) => a.type === "pass_response" || a.type === "pass_combat") ?? opts[0]!;
    s = Kernel.apply(s, pass);
    seen.push(...(s.events ?? []).map((e) => e.type));
  }
  assert.ok(!s.inst.some((i) => i.id === "bug"), "the Bugadon is KO'd");
  assert.ok(seen.includes("ko"), "a KO event");
  assert.ok(seen.includes("slayer"), "a SLAYER event");
});

test("Tough Skin at work is in the journal as a gene event (owner, 2026-12-05: a sound and a mark for each gene)", () => {
  let s = scenario(scenarioNamed("Tough Skin takes the edge off"));
  s = choose(s, /^Attack Tankylosaurus with Ralph Branch/);
  const seen: { type: string; gene?: string }[] = [...(s.events ?? [])];
  for (let k = 0; k < 20 && s.combat; k++) {
    const opts = Kernel.legal(s);
    s = Kernel.apply(s, opts.find((a) => a.type === "pass_response" || a.type === "pass_combat") ?? opts[0]!);
    seen.push(...(s.events ?? []));
  }
  assert.ok(seen.some((e) => e.type === "gene" && e.gene === "tough-skin"), "Tough Skin is heard");
});
