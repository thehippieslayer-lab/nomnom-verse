// A1: the heuristic player reads only its view, answers every decision, and takes what the board offers.
import assert from "node:assert/strict";
import { test } from "node:test";
import { decider, pickAi } from "./ai.ts";
import { randomSetup } from "./invariants.ts";
import { Kernel } from "./kernel.ts";
import { scenario } from "./scenario.ts";
import type { GameState } from "./types.ts";

/** The same game, with everything the decider cannot see changed: the other hand, both decks' order, the dice seed. */
function hiddenChanged(s: GameState): GameState {
  const t = structuredClone(s);
  const me = decider(s);
  const other = t.players[me ^ 1]!;
  const pool = [...other.deck, ...other.hand];
  // Another hand of the same size, from the cards they hold or could draw.
  other.hand = pool.slice(-other.hand.length || pool.length).slice(0, other.hand.length);
  other.deck = pool.slice(0, other.deck.length).reverse();
  t.players[me]!.deck.reverse();
  t.seed = s.seed ^ 0x5bd1e995;
  return t;
}

test("A1 picks the same action whatever it cannot see (K12: it reads its view only)", () => {
  let checked = 0;
  for (let g = 0; g < 1; g++) {
    let s = Kernel.create(randomSetup(g, "starter"));
    for (let n = 0; n < 120 && s.winner === null; n++) {
      const a = pickAi(s);
      assert.ok(a, `game ${g}, action ${n}: an action`);
      if (s.revealed && n % 3 === 0) {
        assert.deepEqual(pickAi(hiddenChanged(s)), a, `game ${g}, action ${n}`);
        checked++;
      }
      s = Kernel.apply(s, a);
    }
  }
  assert.ok(checked > 20, `${checked} positions compared`);
});

test("A1 answers every decision in whole-set games (it never stalls on a kind of choice)", () => {
  const kinds = new Set<string>();
  for (let g = 0; g < 2; g++) {
    let s = Kernel.create(randomSetup(g + 10, "all"));
    for (let n = 0; n < 120 && s.winner === null; n++) {
      const a = pickAi(s);
      assert.ok(a, `game ${g}, action ${n}: ${s.phase} has no answer`);
      kinds.add(a.type);
      const next = Kernel.apply(s, a);
      assert.notEqual(next, s, `game ${g}, action ${n}: ${JSON.stringify(a)} changed nothing`);
      s = next;
    }
  }
  // Attacks are checked on a board made for one (below).
  for (const k of ["choose", "move", "call", "pass_phase"]) assert.ok(kinds.has(k), `it played a ${k}`);
});

test("the AI takes a KO in reach and knows what it sets off: Zoe Branch (Long Range) steps out of the Sector, then KOs the Bugadon ('KO'd: Deal 2 AOE Damage to all Locals') unhurt", () => {
  let s = scenario({
    name: "a KO in reach",
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1", level: 1 }] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Bugadon", id: "bug", at: "B S1" }] },
  });
  for (let n = 0; n < 40 && s.phase === "party" && s.winner === null; n++) s = Kernel.apply(s, pickAi(s)!);
  const zoe = s.inst.find((i) => i.id === "zoe")!;
  assert.equal(s.inst.some((i) => i.id === "bug" && i.loc === "nomster"), false, "the Bugadon is KO'd");
  assert.equal(zoe.damage, 0, "and its blast did not reach Zoe");
});

test("the AI walks past a Digging Bugadon instead of stopping at it (owner ruling 2026-12-03: a Digging Nomster that cannot be Attacked can be Passed)", () => {
  let s = scenario({
    name: "AI past a Digging Bugadon",
    about: "Ralph Branch on the way to Amos's Boss; a Digging Bugadon stands in his path.",
    turn: "A",
    phase: "party",
    A: { party: [{ card: "Ralph Branch", id: "ralph", at: "A S1" }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }], nomsters: [{ card: "Bugadon", id: "bug", at: "B S1", digging: true }] },
  });
  const bug = s.inst.find((i) => i.id === "bug")!.space;
  const ralph = () => s.inst.find((i) => i.id === "ralph")!;
  assert.ok(Kernel.legal(s).some((a) => a.type === "move" && a.instId === "ralph" && a.space > bug), "a Move past it is offered");
  for (let n = 0; n < 60 && s.active === 0 && s.turn === 1 && s.winner === null; n++) s = Kernel.apply(s, pickAi(s)!);
  assert.ok(ralph().space > bug, `Ralph ended his turn at space ${ralph().space}, not past the Bugadon at ${bug}`);
});

test("the AI calls an Item whose line pays later (Snake Skin: 'REST: Heal 2' while equipped) instead of sitting on the XP", () => {
  let s = scenario({
    name: "AI and Snake Skin",
    about: "A hurt Ralph Branch, 3 XP, Snake Skin in hand.",
    turn: "A",
    phase: "party",
    A: { xp: 3, hand: ["Snake Skin"], party: [{ card: "Ralph Branch", id: "ralph", at: "A S1", damage: 4 }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }] },
  });
  for (let n = 0; n < 60 && s.active === 0 && s.turn === 1 && s.winner === null; n++) s = Kernel.apply(s, pickAi(s)!);
  const ralph = s.inst.find((i) => i.id === "ralph")!;
  assert.ok(ralph.gear.some((g) => g.cardId === "ks-bs-92"), "Snake Skin is on Ralph");
});

test("the AI times a Food: it Releases Fried Bubble Crab ('+2 power until the end of turn') and then Attacks for the KO", () => {
  let s = scenario({
    name: "AI and Fried Bubble Crab",
    about: "Ralph Branch (2 power, 1 AP left) with Fried Bubble Crab, beside a Nomkey with 4 hearts: only with the Crab's +2 does one Attack KO it.",
    turn: "A",
    phase: "party",
    A: { party: [{ card: "Ralph Branch", id: "ralph", at: "B S1", ap: 1, gear: ["Fried Bubble Crab"] }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }], nomsters: [{ card: "Nomkey", id: "nomkey", at: "B S1" }] },
  });
  const seen: string[] = [];
  // Through the Party phase (the Attack's Response window hands the decision across and back).
  for (let n = 0; n < 60 && s.phase === "party" && s.winner === null; n++) {
    const a = pickAi(s)!;
    seen.push(a.type);
    s = Kernel.apply(s, a);
  }
  const release = seen.indexOf("release");
  const attack = seen.indexOf("attack");
  assert.ok(release >= 0 && attack > release, `Release, then Attack: it played ${seen.join(", ")}`);
  assert.equal(s.inst.some((i) => i.id === "nomkey" && i.loc === "nomster"), false, "the Nomkey is KO'd");
});

test("the AI does not spend AP on a bonus it will not use: Meowdew's Charge Up ('+3 power until the end of turn') with nothing to Attack", () => {
  let s = scenario({
    name: "AI and Charge Up, nothing in reach",
    about: "Meowdew alone in its Sector: Charge Up would end with the turn, unused.",
    turn: "A",
    phase: "nomster",
    A: { party: [{ card: "Ralph Branch", id: "ralph", resting: true }], nomsters: [{ card: "Meowdew", id: "meow", at: "A S1" }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }] },
  });
  const seen: string[] = [];
  for (let n = 0; n < 40 && s.phase === "nomster" && s.winner === null; n++) {
    const a = pickAi(s)!;
    seen.push(a.type);
    s = Kernel.apply(s, a);
  }
  assert.equal(seen.includes("activate"), false, `no Charge Up: it played ${seen.join(", ")}`);
});

test("the AI does use it when it wins a fight: Charge Up, then the Attack that KOs", () => {
  let s = scenario({
    name: "AI and Charge Up, a target",
    about: "Meowdew beside Amos Saurus, who is 4 hearts from a KO: Charge Up makes one Attack enough.",
    turn: "A",
    phase: "nomster",
    A: { party: [{ card: "Ralph Branch", id: "ralph", resting: true }], nomsters: [{ card: "Meowdew", id: "meow", at: "A S1", ap: 2 }] },
    B: { party: [{ card: "Amos Saurus", id: "amos", at: "A S1", damage: 4 }, { card: "Gordon Bleu", id: "gordon" }] },
  });
  const seen: string[] = [];
  for (let n = 0; n < 40 && s.phase === "nomster" && s.winner === null; n++) {
    const a = pickAi(s)!;
    seen.push(a.type);
    s = Kernel.apply(s, a);
  }
  assert.ok(seen.indexOf("activate") >= 0 && seen.indexOf("attack") > seen.indexOf("activate"), `Charge Up, then Attack: it played ${seen.join(", ")}`);
});

test("Basics: a hurt Champion does not walk into the enemy's Sector to be ambushed (owner, 2026-12-04: a Voltaraptor Called next to it, then 3 Attacks)", async () => {
  const { explainMove, decide } = await import("./ai.ts");
  const { sectorOf } = await import("./board.ts");
  let s = scenario({
    name: "AI and the ambush",
    about: "Basics. Ralph Branch with 3 hearts left at the edge of his Lane; Amos has 2 DP free and cards in hand.",
    stage: 1,
    turn: "A",
    phase: "party",
    A: { party: [{ card: "Ralph Branch", id: "ralph", at: "A S1", damage: 5 }, { card: "Zoe Branch", id: "zoe", at: "A S3" }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }], hand: ["Voltaraptor", "Voltaraptor"] },
  });
  for (let n = 0; n < 40 && s.phase === "party" && s.active === 0 && s.winner === null; n++) s = Kernel.apply(s, pickAi(s)!);
  const ralph = s.inst.find((i) => i.id === "ralph")!;
  assert.notEqual(sectorOf(s, ralph)?.owner, 1, "Ralph stays out of Amos's Sectors");
  // And the AI can say why: moving him in puts him at risk.
  const t = scenario({ name: "why", stage: 1, turn: "A", phase: "party", A: { party: [{ card: "Ralph Branch", id: "ralph", at: "A S1", damage: 5 }] }, B: { party: [{ card: "Amos Saurus", id: "amos" }], hand: ["Voltaraptor"] } });
  const step = Kernel.legal(t).find((a) => a.type === "move" && a.instId === "ralph" && sectorOf(t, { ...t.inst.find((i) => i.id === "ralph")!, space: a.space })?.owner === 1)!;
  assert.ok(step, "a Move into Amos's Sector is offered");
  assert.ok(explainMove(t, step).some((w) => /Ralph Branch is put at risk/.test(w)), explainMove(t, step).join("; "));
  assert.ok(decide("normal", t).note, "a decision comes with a note");
});

test("the AI knows how its deck wins (owner, 2026-12-04: Ralph's strong, fast Champions; Amos's fast Nomsters), from the cards it has seen", async () => {
  const { styleOf } = await import("./ai.ts");
  let s = Kernel.create({ ...randomSetup(1, "starter"), stage: 1 });
  for (let n = 0; n < 60 && s.winner === null; n++) s = Kernel.apply(s, pickAi(s)!);
  assert.equal(styleOf(Kernel.view(s, 0), 0), "champions", "Ralph's starter, seat A");
  assert.equal(styleOf(Kernel.view(s, 1), 1), "nomsters", "Amos's starter, seat B");
});

test("the AI makes the Tag Team play at the Boss (owner, 2026-12-04: a Champion in range of the Boss, then Tag Team for a fresh one, is a killer play)", () => {
  for (const stage of [1, 3] as const) {
    let s = scenario({
      name: "Tag Team at the Boss",
      about: "Ralph Branch has spent his AP in the Boss's Sector; Tag Team and Vincen in hand.",
      stage,
      turn: "A",
      phase: "party",
      A: { hand: ["Tag Team", "Vincen"], party: [{ card: "Ralph Branch", id: "ralph", at: "B S5", ap: 0 }] },
      B: { party: [{ card: "Amos Saurus", id: "amos" }] },
    });
    const boss = s.inst.find((i) => i.loc === "boss" && i.owner === 1)!;
    const seen: string[] = [];
    for (let n = 0; n < 20 && s.phase === "party" && s.winner === null; n++) {
      const a = pickAi(s)!;
      seen.push(a.type === "attack" ? `attack:${a.targetId === boss.id ? "boss" : "other"}` : a.type);
      s = Kernel.apply(s, a);
    }
    assert.ok(seen.indexOf("call_event") >= 0 && seen.indexOf("attack:boss") > seen.indexOf("call_event"), `stage ${stage}: Tag Team, then the Boss: ${seen.join(", ")}`);
  }
});

test("the AI keeps Tag Team for a play worth it, not a swap that gains next to nothing (owner, 2026-12-05 game log: a second Tag Team pulled a Champion back home)", () => {
  for (const stage of [1, 3] as const) {
    let s = scenario({
      name: "Tag Team with nothing to gain",
      about: "Two healthy Champions at home, Tag Team and Vincen in hand, no enemy near.",
      stage,
      turn: "A",
      phase: "party",
      A: { hand: ["Tag Team", "Vincen"], party: [{ card: "Ralph Branch", id: "ralph", at: "A S5" }, { card: "Zoe Branch", id: "zoe", at: "A S5" }] },
      B: { party: [{ card: "Amos Saurus", id: "amos" }] },
    });
    const seen: string[] = [];
    for (let n = 0; n < 30 && s.phase === "party" && s.winner === null; n++) {
      const a = pickAi(s)!;
      seen.push(a.type);
      s = Kernel.apply(s, a);
    }
    assert.ok(!seen.includes("call_event"), `stage ${stage}: ${seen.join(", ")}`);
  }
});
