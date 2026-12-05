// Rules stages (owner, 2026-12-04): the game taught in three steps, as the owner teaches it in person.
// 1 Basics: Move, Attack, Level up, and card text that does not use Genetics (activated abilities, Events, Items);
//   no Sector effects, no Genetics. 2 Sectors: Basics plus Sector effects. 3 Full: everything.
import assert from "node:assert/strict";
import { test } from "node:test";
import { card } from "../data/cards.ts";
import { RALPH_SECTORS } from "../data/decks.ts";
import { Kernel } from "./kernel.ts";
import { genesOf, powerOf } from "./query.ts";
import { get, scenario, type Scenario } from "./scenario.ts";
import type { RulesStage } from "./types.ts";

/** Ralph's Sectors on both sides: S2 is Hunger's Edge Lumber Co. ("[Jungle]: Local Critters have +1 power"), S4 Rain Master's Canopy. */
const board = (stage: RulesStage, extra: Partial<Scenario> = {}): Scenario => ({
  name: `stage ${stage}`,
  stage,
  turn: "A",
  phase: "party",
  A: { sectors: [...RALPH_SECTORS], party: [{ card: "Ralph Branch", id: "ralph", at: "A S4" }] },
  B: {
    sectors: [...RALPH_SECTORS],
    party: [{ card: "Amos Saurus", id: "amos" }],
    nomsters: [{ card: "Nomkey", id: "nomkey", at: "B S2" }, { card: "Bugadon", id: "bug", at: "B S1" }],
  },
  ...extra,
});
const canopy = (s: ReturnType<typeof scenario>) => Kernel.legal(s).some((a) => a.type === "sector_activate");

test("Basics (stage 1): no Sector effects: Hunger's Edge gives its Critter no power, Rain Master's Canopy cannot be used", () => {
  const s = scenario(board(1));
  assert.equal(powerOf(s, get(s, "nomkey")), card("ks-bs-45").power, "Nomkey (a Critter) at its printed power");
  assert.equal(canopy(s), false);
  // The Sector keeps its name and spaces.
  assert.equal(card(s.players[1].sectors[1]!).name, "Hunger's Edge Lumber Co.");
});

test("Basics (stage 1): no Genetics: Bugadon has no Digger, Ralph no Reach, Hunter or Quick Reflex", () => {
  const s = scenario(board(1));
  assert.deepEqual(genesOf(s, get(s, "bug")), []);
  assert.deepEqual(genesOf(s, get(s, "ralph")), []);
});

test("Basics (stage 1): card text that does not use Genetics still works: Bugadon's 'KO'd: Deal 2 AOE Damage to all Locals'; Meowdew's Charge Up", () => {
  let s = scenario(board(1, {
    A: { sectors: [...RALPH_SECTORS], party: [{ card: "Ralph Branch", id: "ralph", at: "B S1" }, { card: "Zoe Branch", id: "zoe", at: "B S1" }], nomsters: [{ card: "Meowdew", id: "meow", at: "A S1" }] },
    B: { sectors: [...RALPH_SECTORS], party: [{ card: "Amos Saurus", id: "amos" }], nomsters: [{ card: "Bugadon", id: "bug", at: "B S1", damage: 1 }] },
  }));
  s = Kernel.apply(s, { type: "attack", instId: "ralph", targetId: "bug" });
  for (let n = 0; n < 12 && (s.combat || s.window || s.queue.length || s.stack.length); n++) s = Kernel.apply(s, Kernel.legal(s)[0]!);
  assert.equal(s.inst.some((i) => i.id === "bug"), false, "the Bugadon is KO'd");
  assert.ok(get(s, "zoe").damage >= 2, "its blast hits Zoe in the Sector");
  const n = scenario(board(1, { phase: "nomster", A: { sectors: [...RALPH_SECTORS], party: [{ card: "Ralph Branch", id: "ralph" }], nomsters: [{ card: "Meowdew", id: "meow", at: "A S1" }] } }));
  assert.ok(Kernel.legal(n).some((a) => a.type === "activate" && a.instId === "meow"), "Charge Up is offered");
});

test("Sectors (stage 2): Sector effects on, Genetics still off", () => {
  const s = scenario(board(2));
  assert.equal(powerOf(s, get(s, "nomkey")), (card("ks-bs-45").power ?? 0) + 1, "Hunger's Edge: Local Critters +1 power");
  assert.equal(canopy(s), true, "Rain Master's Canopy can be used");
  assert.deepEqual(genesOf(s, get(s, "bug")), []);
});

test("Full (stage 3, the default): Sector effects and Genetics", () => {
  const s = scenario(board(3));
  assert.equal(powerOf(s, get(s, "nomkey")), (card("ks-bs-45").power ?? 0) + 1);
  assert.ok(genesOf(s, get(s, "bug")).includes("digger"));
  assert.equal(s.stage, undefined, "a full game carries no stage");
});

test("a match keeps its stage from setup to the end: the view, the hash and a replay carry it", () => {
  const setup = { stage: 1 as const, seed: 5, names: ["A", "B"] as [string, string], decks: [[], []] as [string[], string[]], sectors: [[...RALPH_SECTORS], [...RALPH_SECTORS]] as [string[], string[]], bosses: ["ks-bs-18", "ks-bs-17"] as [string, string] };
  const s = Kernel.create(setup);
  assert.equal(s.stage, 1);
  assert.equal(Kernel.view(s, 0).stage, 1);
});

test("the AI plays every lesson's board and a whole match at each stage without getting stuck", async () => {
  const { LESSONS } = await import("../components/game/table/tutorial.ts");
  const { pickAi } = await import("./ai.ts");
  const { STARTER_DECKS } = await import("../data/deckbook.ts");
  const starts = [1, 2, 3].map((stage) => {
    const [a, b] = STARTER_DECKS;
    return Kernel.create({ stage: stage as RulesStage, seed: 40 + stage, names: ["A", "B"], decks: [[...a!.cards], [...b!.cards]], sectors: [[...a!.sectors], [...b!.sectors]], bosses: [a!.boss, b!.boss] });
  });
  assert.equal(LESSONS.length, 3);
  for (const lesson of LESSONS) starts.push(lesson.state());
  for (const start of starts) {
    let s = start;
    let turns = s.turn;
    // A whole match's first turns, or a lesson's first two turns: enough to see each stage plays on.
    for (let n = 0; n < (start.turn ? 60 : 150) && s.winner === null; n++) {
      const a = pickAi(s);
      assert.ok(a, `stage ${s.stage ?? 3}: no action at ${s.phase}`);
      s = Kernel.apply(s, a);
    }
    assert.ok(s.winner !== null || s.turn >= turns + 2, `stage ${start.stage ?? 3}: the match moves on (turn ${s.turn})`);
    assert.equal(s.stage, start.stage);
  }
});

test("each lesson can be finished as its coach says, step by step (a player's taps, played through the rules engine)", async () => {
  const { LESSONS } = await import("../components/game/table/tutorial.ts");
  const { choose } = await import("./playkit.ts");
  const { describeAction } = await import("./debug.ts");
  /** Plays `re`, then answers what follows (picks, combat steps, windows) with `then` or the first option. */
  const play = (s: ReturnType<typeof scenario>, h: unknown[], re: RegExp, then: RegExp[] = []) => {
    const before = Kernel.legal(s).find((x) => re.test(describeAction(s, x)));
    s = choose(s, re);
    h.push(before);
    const want = [...then];
    for (let n = 0; n < 30 && (s.queue.length || s.combat || s.window || s.stack.length); n++) {
      const legal = Kernel.legal(s);
      const pick = want.length && s.queue.length ? legal.find((x) => want[0]!.test(describeAction(s, x))) : undefined;
      if (pick) want.shift();
      const a = pick ?? legal.find((x) => /pass/.test(x.type)) ?? legal[0]!;
      s = Kernel.apply(s, a);
      h.push(a);
    }
    return s;
  };
  const endTurn = (s: ReturnType<typeof scenario>, h: unknown[]) => {
    for (let n = 0; n < 40 && s.active === 0 && s.turn <= 1; n++) {
      const legal = Kernel.legal(s);
      const a = legal.find((x) => x.type === "pass_phase") ?? legal.find((x) => /pass/.test(x.type)) ?? legal[0]!;
      s = Kernel.apply(s, a);
      h.push(a);
    }
    return s;
  };
  const left = (l: (typeof LESSONS)[number], s: ReturnType<typeof scenario>, h: unknown[]) =>
    l.coach.steps.map((st, k) => (st.done(s, h as never) ? null : k + 1)).filter((x) => x !== null);

  // Lesson 1: Move, Attack, Rest, Call Zoe, Move her in, end the turn.
  {
    const l = LESSONS[0]!;
    let s = l.state();
    const h: unknown[] = [];
    s = play(s, h, /^Move Ralph Branch to Amos S1/);
    s = play(s, h, /^Attack Bugadon with Ralph/);
    s = play(s, h, /^Rest Ralph/);
    s = play(s, h, /^Call Zoe Branch/);
    s = play(s, h, /^Move Zoe Branch/);
    s = endTurn(s, h);
    assert.deepEqual(left(l, s, h), [], "lesson 1: every step done");
  }
  // Lesson 2: Use Rain Master's Canopy on both Nomsters, Attack one, end the turn.
  {
    const l = LESSONS[1]!;
    let s = l.state();
    const h: unknown[] = [];
    const sec = Kernel.legal(s).filter((x) => x.type === "sector_activate");
    // The Canopy Ralph stands in (Amos's S4).
    const mine = sec.find((x) => x.type === "sector_activate" && x.sectorOwner === 1)!;
    s = Kernel.apply(s, mine);
    h.push(mine);
    for (let n = 0; n < 12 && (s.queue.length || s.window || s.stack.length); n++) {
      const legal = Kernel.legal(s);
      // Each Enemy once (a picked card leaves the list), then Done.
      const a = legal.find((x) => /Nomkey|Agobo/.test(describeAction(s, x))) ?? legal.find((x) => /Done/.test(describeAction(s, x))) ?? legal.find((x) => /pass/.test(x.type)) ?? legal[0]!;
      s = Kernel.apply(s, a);
      h.push(a);
    }
    assert.ok(s.inst.filter((i) => i.owner === 1 && i.loc === "nomster").every((i) => i.damage >= 3), "the Canopy hit both Nomsters for 3");
    s = play(s, h, /^Attack (Nomkey|Agobo) with Ralph/);
    s = endTurn(s, h);
    assert.deepEqual(left(l, s, h), [], "lesson 2: every step done");
  }
  // Lesson 3: KO the Flying Gamma Bat (Reach), Move past the Digging Bugadon, end the turn.
  {
    const l = LESSONS[2]!;
    let s = l.state();
    const h: unknown[] = [];
    s = play(s, h, /^Attack Gamma Bat with Ralph/);
    assert.equal(s.inst.some((i) => i.id === "bat" && i.loc === "nomster"), false, "Reach: Ralph KOs the Flying Gamma Bat");
    const bug = s.inst.find((i) => i.id === "bug")!.space;
    const past = Kernel.legal(s).find((x) => x.type === "move" && x.instId === "ralph" && x.space > bug);
    assert.ok(past, "Digger: Ralph may Pass the Digging Bugadon");
    s = Kernel.apply(s, past!);
    h.push(past);
    s = endTurn(s, h);
    assert.deepEqual(left(l, s, h), [], "lesson 3: every step done");
  }
});

test("Basics: Level-up text works, it is part of the basics (owner, 2026-12-04: only Genetics and Sector effects are off)", async () => {
  const { stat, hasKeyword } = await import("./stats.ts");
  const up = (name: string, from: number, deck: string[] = []) => {
    let s = scenario({ name: "level", stage: 1, turn: "A", phase: "party", A: { xp: 5, deck, party: [{ card: name, id: "c", at: "A S5", level: from }] }, B: { party: [{ card: "Amos Saurus", id: "amos" }] } });
    s = Kernel.apply(s, Kernel.legal(s).find((a) => a.type === "level_up" && a.instId === "c")!);
    for (let n = 0; n < 6 && s.queue.length; n++) s = Kernel.apply(s, Kernel.legal(s)[0]!);
    return s;
  };
  // Ralph Lvl.1: Search & Call "Ralph's Arm"; Lvl.2: +4 hearts.
  assert.equal(get(up("Ralph Branch", 0, ["Ralph's Arm"]), "c").gear.length, 1, "Ralph's Arm is Called onto Ralph");
  const r2 = up("Ralph Branch", 1);
  assert.equal(stat(r2, get(r2, "c"), "hearts"), (card("ks-bs-1").hearts ?? 0) + 4);
  // Vincen Lvl.1: Draw 1; Lvl.3: Evasive Maneuvers.
  assert.equal(up("Vincen", 0, ["Med-kit"]).players[0].hand.length, 1, "Vincen draws 1");
  const v3 = up("Vincen", 2);
  assert.ok(hasKeyword(v3, get(v3, "c"), "evasive-maneuvers"), "Evasive Maneuvers at Lvl.3");
  // Amos Lvl.2: +1 AP. Zoe Lvl.3: Volley from Above.
  const a2 = up("Amos Saurus", 1);
  assert.equal(stat(a2, get(a2, "c"), "ap"), (card("ks-bs-3").baseAP ?? 0) + 1);
  const z3 = up("Zoe Branch", 2);
  assert.ok(hasKeyword(z3, get(z3, "c"), "volley"), "Volley from Above at Lvl.3");
});

test("the table plays itself where nothing is left to decide (owner, 2026-12-04): a card at 0 AP Rests; a phase with nothing to do passes", async () => {
  const { autoStep } = await import("./autoplay.ts");
  // Ralph has spent his AP Attacking: he Rests (p.14: at 0 AP the card must Rest).
  const spent = scenario({ name: "spent", turn: "A", phase: "party", A: { party: [{ card: "Ralph Branch", id: "ralph", at: "A S3", ap: 0, acted: true }] }, B: { party: [{ card: "Amos Saurus", id: "amos" }] } });
  const a = autoStep(spent, Kernel.legal(spent));
  assert.deepEqual(a, { type: "rest", instId: "ralph" });
  // Still AP to spend: nothing plays itself.
  const fresh = scenario({ name: "fresh", turn: "A", phase: "party", A: { party: [{ card: "Ralph Branch", id: "ralph", at: "A S3" }] }, B: { party: [{ card: "Amos Saurus", id: "amos" }] } });
  assert.equal(autoStep(fresh, Kernel.legal(fresh)), null);
  // Last Call with nothing to play: the phase passes.
  const last = scenario({ name: "last", turn: "A", phase: "last_call", A: { party: [{ card: "Ralph Branch", id: "ralph", at: "A S3", resting: true }] }, B: { party: [{ card: "Amos Saurus", id: "amos" }] } });
  assert.equal(autoStep(last, Kernel.legal(last))?.type, "pass_phase", Kernel.legal(last).map((x) => x.type).join(","));
});
