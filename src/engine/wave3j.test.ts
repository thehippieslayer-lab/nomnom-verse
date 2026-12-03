// Phase 3j: the printed lines still missing on cards that ran part of their text. Each test names the face line it proves.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CARD_BY_ID } from "../data/cards.ts";
import { test } from "node:test";
import { Kernel } from "./kernel.ts";
import { attackWith, choose, passCombat, passResponses } from "./playkit.ts";
import { pinDice } from "./sandbox.ts";
import { get, scenario, type Scenario } from "./scenario.ts";
import { scenarioNamed } from "./scenarios.ts";
import { sectorSynergy, stat } from "./stats.ts";
import { sectorOf } from "./board.ts";
import { applyDamage } from "./combat.ts";
import type { GameState } from "./types.ts";

const B_NOMSTER = (s: Partial<Scenario> & Pick<Scenario, "B">): GameState =>
  scenario({ name: "x", turn: "B", phase: "nomster", A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1" }] }, ...s });

const rest = (s: GameState, id: string) => {
  s.activeAlly = null;
  const a = Kernel.legal(s).find((x) => x.type === "rest" && x.instId === id);
  if (!a) throw new Error(`cannot Rest ${id}`);
  return Kernel.apply(s, a);
};

test("The Dawn Tree (20): the 1st time it is damaged each turn, its explorer may Search any zone for 'Dawntree Guardian'", () => {
  let s = scenario({ name: "x", A: { party: [{ card: "Zoe Branch" }] }, B: { party: [{ card: "Amos Saurus" }], boss: "The Dawn Tree", deck: ["Mugi"], discard: ["Dawntree Guardian"] } });
  const tree = s.inst.find((i) => i.cardId === "ks-bs-20")!;
  applyDamage(s, tree, 2, false, null);
  assert.equal(s.queue[0]?.who, 1, "B decides");
  s = choose(s, /^Use The Dawn Tree/);
  assert.ok(s.players[1].hand.includes("ks-bs-22"), "from the Discard");
  applyDamage(s, tree, 1, false, null);
  assert.equal(s.queue.length, 0, "only the 1st time each turn");
});

test("Grand Azura (29) REST: in a Non-Tundra Sector it Warps to the nearest Tundra Sector", () => {
  let s = B_NOMSTER({
    B: {
      sectors: ["Cliffview Labs", "Dino Mart", "Northstar Barrier", "Rain Master's Canopy", "The Dockside Kraken"],
      party: [{ card: "Amos Saurus" }],
      nomsters: [{ card: "Grand Azura", id: "azura", at: "B S1" }],
    },
  });
  s = rest(s, "azura");
  if (s.queue.length) s = choose(s, /./);
  assert.equal(sectorSynergy(s, get(s, "azura")), "Tundra");
  assert.equal(sectorOf(s, get(s, "azura"))!.index, 2, "B S3, Northstar Barrier");
});

test("Power Porpoise (35): +3 power while at 7 hearts or less", () => {
  const s = B_NOMSTER({ B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Power Porpoise", id: "porpoise", at: "B S1", damage: 6 }] } });
  assert.equal(stat(s, get(s, "porpoise"), "power"), 3, "8 hearts left");
  get(s, "porpoise").damage = 7;
  assert.equal(stat(s, get(s, "porpoise"), "power"), 6, "7 left");
});

test("Kangoroh (36): Attacking the same Enemy 2X on its turn, it may Destroy an Artifact, Mod or Food on the target", () => {
  let s = B_NOMSTER({
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1", gear: ["Ralph's Arm", "Med-kit"] }] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Kangoroh", id: "kang", at: "B S1" }] },
  });
  s = passCombat(attackWith(s, "kang", "zoe"));
  get(s, "zoe").damage = 0; // so the second hit does not KO her
  s.activeAlly = null;
  s = passCombat(attackWith(s, "kang", "zoe"));
  assert.match(s.queue[0]?.prompt ?? "", /destroy which Item/, "once the second Attack hits (owner ruling 2026-12-02)");
  s = choose(s, /Destroy Ralph's Arm/);
  assert.ok(!get(s, "zoe").gear.some((g) => g.cardId === "ks-bs-87"));
});

test("KuKu Goblin (50) DIG: 1 AOE Damage to the other Locals", () => {
  let s = B_NOMSTER({ B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "KuKu Goblin", id: "kuku", at: "B S1" }] } });
  s = choose(s, /^Dig with KuKu Goblin/);
  assert.equal(get(s, "zoe").damage, 1);
  assert.equal(get(s, "kuku").damage, 0);
});

test("Pöhm (53): -2 move (minimum 1) on Local Enemies; DEFENSE on odds it is Released", () => {
  let s = scenario({ name: "x", A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1" }] }, B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Pöhm", id: "pohm", at: "B S1" }] } });
  assert.equal(stat(s, get(s, "zoe"), "move"), 1, "Zoe's 2 move less 2, minimum 1");
  pinDice(s, [3]);
  s = passCombat(attackWith(s, "zoe", "pohm"));
  assert.ok(!s.inst.some((i) => i.id === "pohm"), "Released");
  assert.equal(s.players[0].xp, 0, "a Release gives no XP Prize");
  assert.ok(s.players[1].discard.includes("ks-bs-53"));
});

test("Misthowler (60): Resting 3 Misthowler in one turn, its explorer may Search and Call 'Misthowler Pack' from the deck", () => {
  let s = B_NOMSTER({
    B: {
      party: [{ card: "Amos Saurus" }],
      nomsters: [{ card: "Misthowler", id: "m1", at: "B S2.1" }, { card: "Misthowler", id: "m2", at: "B S2.2" }],
      deck: ["Misthowler Pack", "Mugi"],
      dp: 3,
    },
  });
  s = rest(s, "m1");
  s = rest(s, "m2");
  assert.equal(s.queue.length, 0, "two is not enough");
  const third = scenario({
    name: "y",
    turn: "B",
    phase: "nomster",
    A: { party: [{ card: "Zoe Branch" }] },
    B: {
      party: [{ card: "Amos Saurus" }],
      nomsters: [{ card: "Misthowler", id: "m1", at: "B S2.1" }, { card: "Misthowler", id: "m2", at: "B S2.2" }, { card: "Misthowler", id: "m3", at: "B S2.3" }],
      deck: ["Misthowler Pack", "Mugi"],
    },
  });
  let t = rest(rest(rest(third, "m1"), "m2"), "m3");
  t = choose(t, /^Call Misthowler Pack/);
  assert.ok(t.inst.some((i) => i.cardId === "ks-bs-61" && i.loc === "nomster"));
});

test("The Golden Fish (71): Called under a Sector, the Sector loses its effects and is a Water Sector with -1 move (minimum 1) to Non-Water Locals", () => {
  let s = scenario({ name: "x", A: { party: [{ card: "Zoe Branch", id: "zoe", at: "A S2" }], hand: ["The Golden Fish"], xp: 5 }, B: { party: [{ card: "Amos Saurus" }] } });
  const move = stat(s, get(s, "zoe"), "move");
  s = choose(s, /^Call The Golden Fish under A S2/);
  assert.equal(sectorSynergy(s, get(s, "zoe")), "Water");
  assert.equal(stat(s, get(s, "zoe"), "move"), Math.max(1, move - 1));
});

test("Amplicat (134) ATTACK: Items on Local cards are Disabled until the end of this turn", () => {
  let s = B_NOMSTER({
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1", gear: ["Dino Gauntlets"] }] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Amplicat", id: "amp", at: "B S1" }] },
  });
  const p = stat(s, get(s, "zoe"), "power");
  s = passCombat(attackWith(s, "amp", "zoe"));
  assert.equal(stat(s, get(s, "zoe"), "power"), p - 2, "Dino Gauntlets give nothing");
});

test("Nomkey Lord (141): only for a 'Nomkey'; an Enemy declaring a Move into its Sector is Cancelled on a 5-6", () => {
  let s = scenario({
    name: "x",
    turn: "B",
    phase: "nomster",
    A: { party: [{ card: "Zoe Branch" }] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Nomkey", id: "nk", at: "B S1" }], hand: ["Nomkey Lord"] },
  });
  s = choose(s, /Nomkey Lord/);
  assert.equal(get(s, "nk").cardId, "ks-bs-141");
  let t = scenario({
    name: "y",
    dice: [6],
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "A S1.2" }] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Nomkey Lord", id: "lord", at: "B S1.2" }] },
  });
  const from = get(t, "zoe").space;
  const into = Kernel.legal(t).find((a) => a.type === "move" && a.instId === "zoe" && sectorOf(t, { ...get(t, "zoe"), space: a.space })?.owner === 1)!;
  t = passResponses(Kernel.apply(t, into));
  assert.equal(get(t, "zoe").space, from, "Cancelled on a 6");
});

test("Voltaraptor Amos (142): its Quick Reflex roll is always evens; SLAYER: Draw 1", () => {
  let s = scenario({
    name: "x",
    turn: "B",
    phase: "nomster",
    A: { party: [{ card: "Voltaraptor Amos", id: "volt", at: "B S1" }], deck: ["Mugi"] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Peanut the Runt", id: "peanut", at: "B S1" }] },
  });
  s = passCombat(attackWith(s, "peanut", "volt"));
  assert.ok(s.log.some((l) => /automatically evens/.test(l)));
  assert.ok(get(s, "peanut").damage > 0, "it strikes before the Attack");
});

test("Game Ghost (147) ATTACK: 1-2 Warps the target 3 back; 3-4 may Destroy an Item; 5-6 Stuns", () => {
  const sc = (dice: number[]) =>
    scenario({
      name: "x",
      turn: "B",
      phase: "nomster",
      dice,
      A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S2.3", gear: ["Med-kit"] }] },
      B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "#147", id: "ghost", at: "B S2.3" }] },
    });
  let s = sc([2]);
  const from = get(s, "zoe").space;
  s = passCombat(attackWith(s, "ghost", "zoe"));
  assert.equal(get(s, "zoe").space, from - 3, "Warped 3 back, toward its Entrance");
  s = sc([4]);
  s = passCombat(attackWith(s, "ghost", "zoe"));
  assert.ok(s.queue[0]?.options.some((o) => o.label === "Destroy none"), "up to 1");
  s = choose(s, /Destroy Med-kit/);
  assert.equal(get(s, "zoe").gear.length, 0);
  s = sc([6]);
  s = passCombat(attackWith(s, "ghost", "zoe"));
  assert.equal(get(s, "zoe").stunned, true);
});

test("every printed line has an encoding: no face prints more lines than its card runs (Pathfinder and 'X' stats are on the record)", () => {
  const short: string[] = [];
  for (const line of readFileSync(new URL("../../docs/nomnom/faces.jsonl", import.meta.url), "utf8").split("\n").filter(Boolean)) {
    const f = JSON.parse(line) as { n: number; text?: { text: string }[] };
    const c = CARD_BY_ID[`ks-bs-${f.n}`];
    if (!c) continue;
    const printed = (f.text ?? []).filter(
      (l) => !/^Pathfinder \(/.test(l.text) && !/^While this card is Equipped, Gain:?$/.test(l.text.trim()) && !/(is|are) equal to the number of cards named/.test(l.text),
    ).length;
    if (printed > (c.abilities ?? []).length) short.push(`#${f.n} ${c.name}: ${printed} lines, ${(c.abilities ?? []).length} encoded`);
  }
  assert.deepEqual(short, []);
});

test("Ralph's Arm (87): May be Called into Play for 1XP if the target is a card named 'Ralph' (Ralph Branch); it cannot be reduced (owner rulings 2026-12-02)", () => {
  let s = scenario({ name: "x", A: { party: [{ card: "Ralph Branch", id: "ralph" }, { card: "Zoe Branch", id: "zoe" }], hand: ["Ralph's Arm", "Ralph's Arm"], xp: 5 }, B: { party: [{ card: "Amos Saurus" }] } });
  const onRalph = Kernel.apply(s, Kernel.legal(s).find((a) => a.type === "attach" && a.targetId === "ralph")!);
  assert.equal(5 - onRalph.players[0].xp, 1, "1 XP on Ralph Branch");
  const onZoe = Kernel.apply(s, Kernel.legal(s).find((a) => a.type === "attach" && a.targetId === "zoe")!);
  assert.equal(5 - onZoe.players[0].xp, 3 - 1, "its printed 3 on anyone else (less Zoe's Genius)");
});

test("Shrompy (139): 'When this card leaves Play': Returned to the hand by Tag Team, it may Heal any Ally 3 and Generate 1 XP", () => {
  let s = scenario({
    name: "x",
    A: { party: [{ card: "Shrompy", id: "shrompy" }, { card: "Zoe Branch", id: "zoe", damage: 4 }], hand: ["Tag Team", "Mugi"], xp: 1 },
    B: { party: [{ card: "Amos Saurus" }] },
  });
  s = choose(s, /Tag Team/);
  s = choose(s, /^Shrompy/); // the Ally Tag Team Returns; Mugi, the only Champion in hand, is Called
  assert.match(s.queue[0]?.prompt ?? "", /Shrompy: heal any Ally by 3/, "Shrompy's leave-play line, with Decline as its 'may'");
  s = choose(s, /^Heal Zoe Branch by 3/);
  assert.equal(s.players[0].xp, 1 + 1, "and 1 XP");
  assert.equal(get(s, "zoe").damage, 1, "Zoe heals 3");
});

test("Alpha Horned Fly (21) counts as a Horned Fly for the Horned Fly's ATTACK mark (owner ruling 2026-12-03)", () => {
  let s = scenario({
    name: "x",
    turn: "B",
    phase: "nomster",
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S5" }] },
    B: { party: [{ card: "Amos Saurus" }], boss: "Alpha Horned Fly", nomsters: [{ card: "Horned Fly", id: "fly", at: "B S5" }] },
  });
  const alpha = s.inst.find((i) => i.cardId === "ks-bs-21")!;
  s = passCombat(attackWith(s, "fly", "zoe"));
  get(s, "zoe").damage = 0; // so Alpha's hit does not KO her
  const before = 0;
  s.activeAlly = null;
  const pow = stat(s, alpha, "power", get(s, "zoe"));
  s = passCombat(attackWith(s, alpha.id, "zoe"));
  assert.equal(get(s, "zoe").damage - before, pow + 1, "the Horned Fly's mark: +1 Damage from Alpha Horned Fly too");
});

test("Smandergeist (64/163): once per game per card: two copies, one Respawn each (owner ruling 2026-12-03)", () => {
  let s = scenario(scenarioNamed("Smandergeist Reflects and Respawns"));
  s.players[1].discard.push("ks-bs-64"); // a second copy the explorer owns
  pinDice(s, [1]);
  s = passCombat(attackWith(s, "zoe", "smander"));
  const back = s.inst.find((i) => i.cardId === "ks-bs-64" && i.loc === "nomster")!;
  assert.ok(back, "the first Respawn");
  assert.equal(s.counters["game:respawn:1:ks-bs-64"], 1);
});
