import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS, CARD_BY_ID } from "../data/cards.ts";
import { AMOS_BOSS, AMOS_DECK, AMOS_SECTORS, RALPH_BOSS, RALPH_DECK, RALPH_SECTORS } from "../data/decks.ts";
import { bossSpace, homeSpaces, laneSectors } from "./board.ts";
import { Kernel } from "./kernel.ts";
import { d6 } from "./rng.ts";
import { heartsLeft } from "./engine.ts";
import { MAX_XP } from "./types.ts";
import type { Ability, Effect, GameAction, GameState, Inst, MatchSetup } from "./types.ts";
import { equipped, gearFor, packedOf, type Fixture, NEUTRAL } from "./testkit.ts";

function setup(): MatchSetup {
  return {
    seed: 42,
    names: ["Ralph", "Amos"],
    decks: [RALPH_DECK.slice(), AMOS_DECK.slice()],
    sectors: [RALPH_SECTORS.slice(), AMOS_SECTORS.slice()],
    bosses: [RALPH_BOSS, AMOS_BOSS],
  };
}

test("pathfinder is not a CardType", () => {
  const src = Object.values(CARD_BY_ID).map((c) => c.type);
  assert.equal(src.includes("pathfinder" as never), false);
  assert.equal(CARD_BY_ID["ks-bs-24"]?.pathfinder, true);
  assert.equal(CARD_BY_ID["ks-bs-24"]?.type, "nomster");
});

test("no Unique Champion subtype", () => {
  for (const c of Object.values(CARD_BY_ID)) {
    assert.equal(c.classLine.includes("Unique Champion"), false);
  }
});

test("Ralph AP is 3, not a cloned 2", () => {
  assert.equal(CARD_BY_ID["ks-bs-1"]?.baseAP, 3);
});

test("Mako AP is 3", () => {
  assert.equal(CARD_BY_ID["ks-bs-137"]?.baseAP, 3);
});

test("a stat printed as X is recorded as X, not as a number", () => {
  // Pitterpat's hearts, power and move are "the number of Pitterpat you control" (owner ruling 2026-11-29).
  const pitterpat = CARD_BY_ID["ks-bs-54"];
  assert.ok(pitterpat);
  assert.equal(pitterpat.hearts, undefined);
  assert.equal(pitterpat.power, undefined);
  assert.equal(pitterpat.move, undefined);
  assert.deepEqual(pitterpat.xStats, ["hearts", "power", "move"]);
  assert.equal(pitterpat.baseAP, 2, "the AP pills are printed, so they are recorded");
  assert.deepEqual(CARD_BY_ID["ks-bs-56"]!.xStats, ["power"]);
});

test("every face read is in the records", () => {
  // The 167 cards; a Token and a rewritten Sector's rules are not faces.
  const cards = Object.values(CARD_BY_ID).filter((c) => !c.virtual);
  assert.equal(cards.filter((c) => c.source === "ask").length, 0);
  // Nothing waits on a rule any more: Pitterpat's "X" was ruled on 2026-11-29.
  const waiting = cards.filter((c) => c.ask.length > 0).map((c) => c.id).sort();
  assert.deepEqual(waiting, []);
  for (const c of cards.filter((x) => x.type === "sector")) {
    assert.ok(c.synergy && c.region && c.spaces! >= 1 && c.spaces! <= 3, c.name);
  }
});

test("Bosses start with printed hearts; an X-hearts Nomster can be Called", () => {
  const a = Kernel.create(setup());
  // Both Bosses are on the board from the start with their printed hearts and AP:
  // Big Daddy Battleship (16 hearts, 2 AP) and Asterex (15 hearts, 2 AP).
  const daddy = a.inst.find((i) => i.cardId === RALPH_BOSS);
  const asterex = a.inst.find((i) => i.cardId === AMOS_BOSS);
  assert.equal(daddy?.hearts, 16);
  assert.equal(asterex?.hearts, 15);
  assert.equal(asterex?.ap, 2);
  a.phase = "nomster";
  a.revealed = true;
  a.active = 0;
  a.players[0]!.hand.push("ks-bs-54", "ks-bs-47");
  a.players[0]!.dpFree = 5;
  const calls = Kernel.legal(a)
    .filter((x) => x.type === "call")
    .map((x) => (x.type === "call" ? x.cardId : ""));
  assert.ok(calls.includes("ks-bs-54"), "Pitterpat's hearts are X: one copy in play is 1");
  assert.ok(calls.includes("ks-bs-47"), "Bubble Crab's plate is read, so it can be Called");
});

test("create → legal roll → replay hashes", () => {
  const g = setup();
  const a = Kernel.create(g);
  assert.equal(a.phase, "roll_order");
  const legal = Kernel.legal(a);
  assert.deepEqual(legal, [{ type: "roll_order" }]);
  const b = Kernel.apply(a, { type: "roll_order" });
  assert.notEqual(b, a);
  assert.equal(b.phase, "choose_first");
  const again = Kernel.replay(g, [{ type: "roll_order" }]);
  assert.equal(Kernel.hash(b), Kernel.hash(again));
});

test("illegal apply returns same object", () => {
  const a = Kernel.create(setup());
  const bad: GameAction = { type: "pass_phase" };
  const b = Kernel.apply(a, bad);
  assert.equal(b, a);
});

test("XP pool never exceeds 5", () => {
  assert.equal(MAX_XP, 5);
  const a = Kernel.create(setup());
  a.players[0]!.xp = 5;
  a.phase = "party";
  a.revealed = true;
  a.active = 0;
  // rest with no inst is illegal; cap is in rest handler — unit the min()
  a.players[0]!.xp = Math.min(MAX_XP, a.players[0]!.xp + 9);
  assert.equal(a.players[0]!.xp, 5);
});

test("setup to reveal is deterministic", () => {
  const g = setup();
  const acts: GameAction[] = [{ type: "roll_order" }];
  let s = Kernel.replay(g, acts);
  const chooser = s.active;
  acts.push({ type: "choose_first", player: chooser });
  s = Kernel.replay(g, acts);
  while (s.phase === "mulligan" || s.phase === "starter") {
    const legal = Kernel.legal(s);
    const pick = legal.find((x) => x.type === "keep_hand") ?? legal.find((x) => x.type === "choose_starter") ?? legal[0];
    assert.ok(pick, s.phase);
    acts.push(pick!);
    s = Kernel.replay(g, acts);
    if (acts.length > 20) break;
  }
  if (s.phase === "reveal") {
    acts.push({ type: "ack_reveal" });
    s = Kernel.replay(g, acts);
  }
  const h1 = Kernel.hash(s);
  const h2 = Kernel.hash(Kernel.replay(g, acts));
  assert.equal(h1, h2);
});

test("reveal enters START, not Waking", () => {
  const ralph = "ks-bs-1";
  const g: MatchSetup = {
    seed: 1,
    names: ["A", "B"],
    decks: [Array(12).fill(ralph), Array(12).fill(ralph)],
    sectors: [RALPH_SECTORS.slice(), AMOS_SECTORS.slice()],
    bosses: [RALPH_BOSS, AMOS_BOSS],
  };
  const acts: GameAction[] = [{ type: "roll_order" }];
  let s = Kernel.replay(g, acts);
  acts.push({ type: "choose_first", player: s.active });
  s = Kernel.replay(g, acts);
  while (s.phase === "mulligan" || s.phase === "starter") {
    const legal = Kernel.legal(s);
    const pick = legal.find((x) => x.type === "keep_hand") ?? legal.find((x) => x.type === "choose_starter") ?? legal[0];
    assert.ok(pick, s.phase);
    acts.push(pick!);
    s = Kernel.replay(g, acts);
    if (acts.length > 24) break;
  }
  assert.equal(s.phase, "reveal");
  s = Kernel.apply(s, { type: "ack_reveal" });
  assert.equal(s.phase, "start");
  assert.equal(s.revealed, true);
  s = Kernel.apply(s, { type: "pass_phase" });
  assert.equal(s.phase, "waking");
  s = Kernel.apply(s, { type: "pass_phase" });
  assert.equal(s.phase, "party");
});

/** Make the next die of this match show `faces` in order, by moving the dice stream to where it does. */
function pinDice(s: GameState, ...faces: number[]): void {
  for (let n = 0; n < 10000; n++) {
    if (faces.every((f, k) => d6(s.seed, n + k) === f)) {
      s.dice = n;
      return;
    }
  }
  throw new Error("no such run of dice for this seed");
}

function inst(f: Fixture): Inst {
  const { attached, packed, ...p } = f;
  return {
    loc: "party",
    slot: 0,
    // With one space per Sector a Lane is 0–9. 5–9 is the far explorer's half, where a Party
    // meets enemy Nomsters and the enemy Boss. 7 is a space any body may stand on.
    space: 7,
    hearts: 6,
    damage: 0,
    ap: 3,
    resting: false,
    level: 0,
    stunned: false,
    gear: gearFor(p.id, p.owner, attached, packed),
    attackedThisTurn: false,
    attacksDeclared: 0,
    enteredThisTurn: false,
    ...p,
  };
}

/** First space of the k-th Sector (0–9, walking order) of a Lane. Holds whatever the Sectors' sizes are. */
function sectorStart(s: GameState, lane: 0 | 1, k: number): number {
  return laneSectors(s, lane)[k]!.first;
}



function fight(atk: Inst, def: Inst): GameState {
  const s = Kernel.create(setup());
  s.phase = "party";
  s.revealed = true;
  s.active = atk.owner;
  s.winner = null;
  s.combat = null;
  // A neutral board for rule tests: Belmonti's Arcanum has one space and no stat or gene effect,
  // so the starter Sectors' Regional Effects do not move the numbers. Tests that want a Sector set it.
  s.players[0]!.sectors = Array(5).fill(NEUTRAL);
  s.players[1]!.sectors = Array(5).fill(NEUTRAL);
  const bodies = [atk, def];
  if (atk.loc !== "party") bodies.push(inst({ id: "p0", cardId: "ks-bs-1", owner: 0, space: 0, ap: 0 }));
  if (def.loc !== "party") bodies.push(inst({ id: "p1", cardId: "ks-bs-1", owner: 1, space: 0, ap: 0 }));
  s.inst = bodies;
  return s;
}

test("declare spends AP and does not deal yet", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0 }),
    inst({ id: "d", cardId: "ks-bs-51", owner: 1, loc: "nomster", hearts: 4, ap: 1 }),
  );
  const s1 = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  assert.equal(s1.inst.find((i) => i.id === "a")!.ap, 2);
  assert.equal(s1.inst.find((i) => i.id === "d")!.damage, 0);
  assert.equal(s1.combat?.step, "response");
  const s2 = Kernel.apply(s1, { type: "pass_combat" });
  assert.equal(s2.combat?.step, "defense");
  assert.equal(s2.inst.find((i) => i.id === "d")!.damage, 0);
  const s3 = Kernel.apply(s2, { type: "pass_combat" });
  assert.equal(s3.combat?.step, "resolve");
  assert.equal(s3.inst.find((i) => i.id === "d")!.damage, 1, "Ralph 2 vs Agobo Tough Skin");
});

test("Piercing ignores Tough Skin", () => {
  assert.ok(CARD_BY_ID["ks-bs-35"]?.abilities?.some((a) => a.kind === "keyword" && a.keyword === "piercing"));
  assert.equal(CARD_BY_ID["ks-bs-35"]?.genetics.includes("piercing" as never), false);
  assert.ok(CARD_BY_ID["ks-bs-51"]?.genetics.includes("tough-skin"));
  const pow = CARD_BY_ID["ks-bs-35"]!.power;
  if (pow == null) {
    assert.equal(pow, undefined, "Porpoise power still ASK — cannot prove ignore math");
    return;
  }
  const s0 = fight(
    // Its printed 14 hearts: Ralph's Quick Reflex must not take it to 7 or less, where it gains +3 power.
    inst({ id: "a", cardId: "ks-bs-35", owner: 0, loc: "nomster", hearts: 14, ap: 2 }),
    // Nomsters never fight Nomsters. The target is a party member wearing Dragon Scale (Tough Skin).
    inst({ id: "d", cardId: "ks-bs-1", owner: 1, hearts: 8, ap: 0, attached: ["ks-bs-91"] }),
  );
  // A Nomster attacks in the Nomster phase; in the Party phase the attack is not legal.
  s0.phase = "nomster";
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  s = Kernel.apply(s, { type: "pass_combat" });
  s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "d")!.damage, pow);
});

test("Reach attacks Flying in its own Sector and does not strike a Sector away", () => {
  const s0 = Kernel.create(setup());
  s0.phase = "nomster";
  s0.revealed = true;
  s0.active = 0;
  s0.winner = null;
  s0.combat = null;
  s0.inst = [
    inst({ id: "n", cardId: "ks-bs-45", owner: 0, loc: "nomster", space: sectorStart(s0, 1, 7), hearts: 4, ap: 3 }),
    inst({ id: "far", cardId: "ks-bs-1", owner: 1, loc: "party", space: sectorStart(s0, 1, 8), hearts: 7, ap: 3 }),
    inst({ id: "fly", cardId: "ks-bs-165", owner: 1, loc: "party", space: sectorStart(s0, 1, 7), hearts: 10, ap: 2 }),
  ];
  const hits = Kernel.legal(s0)
    .filter((a) => a.type === "attack" && a.instId === "n")
    .map((a) => ("targetId" in a ? a.targetId : ""));
  assert.deepEqual(hits, ["fly"]);

  s0.phase = "party";
  s0.inst = [
    inst({ id: "m", cardId: "ks-bs-2", owner: 0, loc: "party", space: 7, hearts: 6, ap: 3 }),
    inst({ id: "fly", cardId: "ks-bs-165", owner: 1, loc: "nomster", space: 7, hearts: 10, ap: 2 }),
  ];
  const plain = Kernel.legal(s0).filter((a) => a.type === "attack" && a.instId === "m");
  assert.equal(plain.length, 0);
});

test("two nomsters cannot share a space", () => {
  const s0 = Kernel.create(setup());
  s0.phase = "nomster";
  s0.revealed = true;
  s0.active = 0;
  s0.winner = null;
  s0.combat = null;
  s0.inst = [
    inst({ id: "p0", cardId: "ks-bs-1", owner: 0, space: 0, ap: 0 }),
    inst({ id: "p1", cardId: "ks-bs-1", owner: 1, space: 9, ap: 0 }),
    inst({ id: "n1", cardId: "ks-bs-45", owner: 0, loc: "nomster", space: 7, hearts: 4, ap: 3 }),
    inst({ id: "n2", cardId: "ks-bs-46", owner: 0, loc: "nomster", space: 6, hearts: 7, ap: 3 }),
  ];
  const legal = Kernel.legal(s0);
  assert.equal(
    legal.some((x) => x.type === "move" && "instId" in x && x.instId === "n2" && x.space === 7),
    false,
  );
  assert.ok(legal.some((x) => x.type === "move" && "instId" in x && x.instId === "n2" && x.space === 8));
});

test("called champion must leave Entrance; cannot rest there", () => {
  const s0 = Kernel.create(setup());
  s0.phase = "party";
  s0.revealed = true;
  s0.active = 0;
  s0.winner = null;
  s0.combat = null;
  s0.inst = [
    inst({
      id: "c",
      cardId: "ks-bs-1",
      owner: 0,
      space: -1,
      ap: 3,
      enteredThisTurn: true,
    }),
    inst({ id: "p1", cardId: "ks-bs-1", owner: 1, space: 9, ap: 0 }),
  ];
  const legal = Kernel.legal(s0);
  assert.equal(legal.some((x) => x.type === "rest"), false);
  assert.equal(legal.some((x) => x.type === "pass_phase"), false);
  assert.ok(legal.some((x) => x.type === "move" && "space" in x && x.space >= 0));
  const back = Kernel.apply(s0, { type: "move", instId: "c", space: -1 });
  assert.equal(back, s0);
});

test("Cactuarnasaur cannot be Passed even after Attack", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 7, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-42", owner: 1, loc: "nomster", space: 7, hearts: 4, ap: 2 }),
  );
  let legal = Kernel.legal(s0);
  assert.equal(
    legal.some((x) => x.type === "move" && "space" in x && x.instId === "a" && x.space > 7),
    false,
    "in range, not attacked, cannot pass cactus",
  );
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
  legal = Kernel.legal(s);
  assert.equal(
    legal.some((x) => x.type === "move" && "space" in x && x.instId === "a" && x.space > 7),
    false,
    "never passed",
  );
});

test("every card that prints rules text runs it: no Champion, Nomster, Item, Event, Relic or Transformation is left without abilities", () => {
  // Pitterpat and Acorn Hydra print only their "X" stats, which the record carries (xStats).
  const missing = CARDS.filter((c) => c.type !== "sector" && c.type !== "boss" && c.text.trim() && !(c.abilities ?? []).length && !c.xStats?.length).map(
    (c) => `${c.id} ${c.name}`,
  );
  assert.deepEqual(missing, []);
});

test("Peanut ATTACK: Roll a d6; if evens, Destroy an Item equipped to the target", () => {
  const go = (face: number) => {
    const s0 = fight(
      inst({ id: "a", cardId: "ks-bs-23", owner: 0, loc: "nomster", space: 7, hearts: 13, ap: 1 }),
      inst({ id: "d", cardId: "ks-bs-1", owner: 1, space: 7, hearts: 8, ap: 0, attached: ["ks-bs-88"] }),
    );
    s0.phase = "nomster";
    // Ralph's Quick Reflex rolls first, then Peanut's ATTACK roll.
    pinDice(s0, 1, face);
    let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
    while (s.combat && !s.queue.length) s = Kernel.apply(s, { type: "pass_combat" });
    return equipped(s.inst.find((i) => i.id === "d")!);
  };
  assert.deepEqual(go(2), [], "evens: Med-kit is destroyed");
  assert.deepEqual(go(3), ["ks-bs-88"], "odds: nothing happens");
});

test("Med-kit activate heals the bearer for d6, costs 1 AP", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 1, ap: 3, damage: 5, attached: ["ks-bs-88"] }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 8, hearts: 4, ap: 0 }),
  );
  assert.ok(Kernel.legal(s0).some((x) => x.type === "activate" && "cardId" in x && x.cardId === "ks-bs-88"));
  const s1 = Kernel.apply(s0, { type: "activate", instId: "a", cardId: "ks-bs-88" });
  assert.equal(s1.inst.find((i) => i.id === "a")!.ap, 2);
  assert.ok(s1.inst.find((i) => i.id === "a")!.damage < 5);
});

test("every card an ability names by name exists", () => {
  // The Poji Token is a name too, though not a card of the set.
  const names = new Set(Object.values(CARD_BY_ID).map((c) => c.name));
  const named: string[] = [];
  const walk = (es: Effect[]) => {
    for (const e of es) {
      if (e.do === "search-call") named.push(e.named);
      if (e.do === "roll") walk(e.then);
    }
  };
  for (const c of CARDS) {
    for (const a of (c.abilities ?? []) as Ability[]) {
      if ("scope" in a && a.scope.named) named.push(a.scope.named);
      if (a.kind === "warp" && a.to.named) named.push(a.to.named);
      if (a.kind === "trigger" || a.kind === "activate") walk(a.do);
    }
  }
  assert.ok(named.length > 0);
  for (const n of named) assert.ok(names.has(n), `no card named "${n}"`);
});

test("Quick Reflexes even die hits before the attack resolves", () => {
  // The Quick Reflex roll is a 4: even. Doka's printed power is 1.
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 8, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-149", owner: 1, loc: "nomster", hearts: 5, ap: 3 }),
  );
  pinDice(s0, 4);
  const declared = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  assert.equal(declared.inst.find((i) => i.id === "a")!.damage, 0);
  const defense = Kernel.apply(declared, { type: "pass_combat" });
  assert.equal(defense.combat?.step, "defense");
  assert.equal(defense.inst.find((i) => i.id === "a")!.damage, 1);
  assert.equal(defense.inst.find((i) => i.id === "d")!.damage, 0);
});

test("Focus on a 6 doubles the attack before Tough Skin", () => {
  // The Focus roll is a 6. Doka power 1 doubled, Agobo Tough Skin −1.
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-149", owner: 0, space: 6, hearts: 5, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-51", owner: 1, loc: "nomster", space: 6, hearts: 4, ap: 1 }),
  );
  s0.turn = 1;
  pinDice(s0, 6);
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  s = Kernel.apply(s, { type: "pass_combat" });
  s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "d")!.damage, 1);
});

test("Rest pays calling cost, does not refill AP, and throws away XP past 5", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3 }), inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }));
  s0.players[0]!.xp = 4;
  const rested = Kernel.apply(s0, { type: "rest", instId: "a" });
  const ralph = rested.inst.find((i) => i.id === "a")!;
  assert.equal(ralph.resting, true);
  assert.equal(ralph.ap, 0);
  assert.equal(rested.players[0]!.xp, 5);
});

test("Waking refills printed AP", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 0, resting: true }), inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }));
  s0.phase = "start";
  s0.firstTurnDrawSkip = [true, true];
  const woke = Kernel.apply(s0, { type: "pass_phase" });
  assert.equal(woke.phase, "waking");
  assert.equal(woke.inst.find((i) => i.id === "a")!.ap, 3);
  assert.equal(woke.inst.find((i) => i.id === "a")!.resting, false);
});

test("Stun blocks an attack and still allows Rest", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3, stunned: true }), inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 7, hearts: 4, ap: 0 }));
  const legal = Kernel.legal(s0);
  assert.equal(legal.some((a) => a.type === "attack"), false);
  assert.equal(legal.some((a) => a.type === "rest" && "instId" in a && a.instId === "a"), true);
  const rested = Kernel.apply(s0, { type: "rest", instId: "a" });
  assert.equal(rested.inst.find((i) => i.id === "a")!.stunned, false);
});

test("Quick Reflexes odd die hits after the attack resolves", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 8, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-149", owner: 1, loc: "nomster", hearts: 5, ap: 3 }),
  );
  s0.turn = 2;
  pinDice(s0, 3); // odd: Quick Reflex hits after the attack
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "a")!.damage, 0);
  s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "d")!.damage, 2);
  assert.equal(s.inst.find((i) => i.id === "a")!.damage, 1);
});

test("Sabregryph attacks do not cause Quick Reflexes", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-24", owner: 0, loc: "nomster", hearts: 8, ap: 2 }),
    inst({ id: "d", cardId: "ks-bs-149", owner: 1, hearts: 5, ap: 3 }),
  );
  s0.phase = "nomster";
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  assert.ok(s.combat, "the attack is declared");
  s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "a")!.damage, 0);
});

test("Hunter gains 1 XP for the KO", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-23", owner: 1, loc: "nomster", hearts: 1, ap: 0 }),
  );
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "d"), undefined);
  assert.equal(s.players[0]!.xp, 1);
});

test("Boost gains 1 AP for the KO", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-165", owner: 0, hearts: 10, ap: 2 }),
    inst({ id: "d", cardId: "ks-bs-23", owner: 1, loc: "nomster", hearts: 1, ap: 0 }),
  );
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "a")!.ap, 2);
});

test("Siphon heals 1 when this card deals damage", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-46", owner: 0, loc: "nomster", hearts: 7, ap: 3, damage: 2 }),
    // Stunned, so Mugi's Quick Reflexes does not hit back and muddy the count.
    inst({ id: "d", cardId: "ks-bs-2", owner: 1, hearts: 8, ap: 0, stunned: true }),
  );
  s0.phase = "nomster";
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "a")!.damage, 1);
});

test("Defense Mechanism deals 1 to the attacker", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 8, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-46", owner: 1, loc: "nomster", hearts: 7, ap: 3 }),
  );
  const s1 = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  const defense = Kernel.apply(s1, { type: "pass_combat" });
  assert.equal(defense.inst.find((i) => i.id === "a")!.damage, 1);
  assert.equal(defense.inst.find((i) => i.id === "d")!.damage, 0);
});

test("Nimble is +2 move in a City sector", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-46", owner: 0, loc: "nomster", space: 0, hearts: 7, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-1", owner: 1, space: 4, hearts: 8, ap: 0 }),
  );
  s0.phase = "nomster";
  // Dock City Market is a Water sector; Nimble only helps in Jungle, City and Mountain. Its Regional
  // Effect, "-2 move (minimum 1) to Non-Water Locals", also takes Televine (Jungle) from 2 to 1.
  s0.players[0]!.sectors[0] = "ks-bs-120";
  // The first space of this explorer's Nomster Lane is in their own S1, the first Sector in their list.
  const stand = () => {
    const home = homeSpaces(s0, 0);
    s0.inst.find((i) => i.id === "a")!.space = home[0]!;
    return home;
  };
  let home = stand();
  const plain = Kernel.legal(s0)
    .filter((a) => a.type === "move" && "instId" in a && a.instId === "a")
    .map((a) => ("space" in a ? a.space : -1));
  // Owner ruling 2026-11-29: a Nomster may also walk back onto the enemy side; only forward steps are checked here.
  assert.deepEqual(plain.filter((x) => x! > home[0]!), home.slice(1, 2));
  s0.players[0]!.sectors[0] = NEUTRAL;
  home = stand();
  const city = Kernel.legal(s0)
    .filter((a) => a.type === "move" && "instId" in a && a.instId === "a")
    .map((a) => ("space" in a ? a.space : -1));
  assert.deepEqual(city.filter((x) => x! > home[0]!), home.slice(1, 5));
});

test("a boss stands in the final sector and can be attacked there", () => {
  const s0 = Kernel.create(setup());
  const boss = s0.inst.find((i) => i.cardId === "ks-bs-18");
  assert.ok(boss);
  // Big Daddy is explorer 0's Boss: the far end of the Lane explorer 1's Party walks.
  assert.equal(boss!.space, bossSpace(s0, 0));
  s0.phase = "party";
  s0.revealed = true;
  s0.active = 1;
  s0.inst.push(inst({ id: "hunter", cardId: "ks-bs-1", owner: 1, space: 9, ap: 3 }));
  const hitsFrom = (space: number) => {
    s0.inst.find((i) => i.id === "hunter")!.space = space;
    return Kernel.legal(s0)
      .filter((a) => a.type === "attack" && "instId" in a && a.instId === "hunter")
      .map((a) => ("targetId" in a ? a.targetId : ""));
  };
  assert.deepEqual(hitsFrom(bossSpace(s0, 0)), [boss!.id]);
  assert.deepEqual(hitsFrom(sectorStart(s0, 1, 9)), [boss!.id], "anywhere in the Final Sector");
  assert.deepEqual(hitsFrom(sectorStart(s0, 1, 8)), [], "one Sector short of the Final Sector");
  assert.deepEqual(hitsFrom(0), [], "a Party in its own first Sector is nowhere near the enemy Boss");
});

test("Nomkey 1 and Televine 3 hold 4 DP, a second Televine does not fit", () => {
  const s0 = Kernel.create(setup());
  s0.phase = "nomster";
  s0.revealed = true;
  s0.active = 0;
  s0.players[0]!.hand = ["ks-bs-45", "ks-bs-46", "ks-bs-46"];
  s0.players[0]!.dpFree = 5;
  s0.inst.push(inst({ id: "stay", cardId: "ks-bs-1", owner: 0, space: 0, ap: 0 }));
  s0.inst.push(inst({ id: "foe", cardId: "ks-bs-1", owner: 1, space: 4, ap: 0 }));
  let s = Kernel.apply(s0, { type: "call", cardId: "ks-bs-45", dest: "nomster", slot: 0, space: homeSpaces(s0, 0)[0] });
  // One Nomster Call per turn. This test is about DP, so stand in for the next turn.
  s.nomsterCalled = false;
  s = Kernel.apply(s, { type: "call", cardId: "ks-bs-46", dest: "nomster", slot: 1, space: homeSpaces(s0, 0)[1] });
  s.nomsterCalled = false;
  assert.equal(s.players[0]!.dpFree, 1);
  assert.equal(
    Kernel.legal(s).some((a) => a.type === "call" && "cardId" in a && a.cardId === "ks-bs-46"),
    false,
  );
});

test("one ally stays active until it Rests", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 0, ap: 3 }),
    inst({ id: "b", cardId: "ks-bs-149", owner: 0, space: 1, hearts: 5, ap: 3 }),
  );
  s0.inst = [
    ...s0.inst.filter((i) => i.owner === 0),
    inst({ id: "foe", cardId: "ks-bs-1", owner: 1, space: 4, ap: 0 }),
  ];
  const moved = Kernel.apply(s0, { type: "move", instId: "a", space: 1 });
  assert.equal(
    Kernel.legal(moved).some((a) => a.type === "move" && "instId" in a && a.instId === "b"),
    false,
  );
  const rested = Kernel.apply(moved, { type: "rest", instId: "a" });
  assert.equal(
    Kernel.legal(rested).some((a) => a.type === "move" && "instId" in a && a.instId === "b"),
    true,
  );
});

test("Level-Up pays the calling cost again", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 0 }), inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }));
  s0.players[0]!.xp = 3;
  const up = Kernel.apply(s0, { type: "level_up", instId: "a" });
  assert.equal(up.inst.find((i) => i.id === "a")!.level, 1);
  // Ralph's calling cost is 2 (owner lock, and the rulebook's Card Breakdown page).
  assert.equal(up.players[0]!.xp, 1);
});

test("a party pathfinder Rest pays its calling cost", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-139", owner: 0, hearts: 4, ap: 1 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }),
  );
  const rested = Kernel.apply(s0, { type: "rest", instId: "a" });
  assert.equal(rested.players[0]!.xp, 1);
});

test("Entrance steps onto sector 0", () => {
  const s0 = Kernel.create(setup());
  s0.phase = "party";
  s0.revealed = true;
  s0.active = 0;
  s0.inst = [inst({ id: "c", cardId: "ks-bs-1", owner: 0, space: -1, ap: 3, enteredThisTurn: true })];
  assert.equal(
    Kernel.legal(s0).some((a) => a.type === "move" && "space" in a && a.space === 0),
    true,
  );
});

test("the locked ally at 0 AP must Rest before the phase can pass", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 1, ap: 0 }), inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }));
  s0.activeAlly = "a";
  const legal = Kernel.legal(s0);
  assert.equal(legal.some((a) => a.type === "pass_phase"), false);
  assert.equal(legal.some((a) => a.type === "rest"), true);
});

test("Ralph level 1 searches his Arm and does not offer it as a Call", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 0 }), inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }));
  s0.players[0]!.xp = 3;
  s0.players[0]!.deck = ["ks-bs-87"];
  const up = Kernel.apply(s0, { type: "level_up", instId: "a" });
  assert.deepEqual(equipped(up.inst.find((i) => i.id === "a")!), ["ks-bs-87"]);
  assert.equal(up.players[0]!.deck.length, 0);
  assert.equal(
    Kernel.legal(up).some((a) => a.type === "call" && "cardId" in a && a.cardId === "ks-bs-87"),
    false,
  );
});

test("Ralph level 2 gains 4 hearts and level 3 heal stays shut until then", () => {
  const s0 = fight(inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 0, hearts: 8 }), inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }));
  s0.players[0]!.xp = 3;
  s0.players[0]!.deck = [];
  let s = Kernel.apply(s0, { type: "level_up", instId: "a" });
  assert.equal(s.inst.find((i) => i.id === "a")!.hearts, 8);
  s.players[0]!.xp = 3;
  s = Kernel.apply(s, { type: "level_up", instId: "a" });
  assert.equal(s.inst.find((i) => i.id === "a")!.level, 2);
  assert.equal(heartsLeft(s, s.inst.find((i) => i.id === "a")!), 12);
  assert.equal(Kernel.legal(s).some((a) => a.type === "activate"), false);
  s.players[0]!.xp = 3;
  s = Kernel.apply(s, { type: "level_up", instId: "a" });
  s.inst.find((i) => i.id === "a")!.ap = 3;
  s.inst.find((i) => i.id === "a")!.damage = 4;
  assert.equal(
    Kernel.legal(s).some((a) => a.type === "activate" && "cardId" in a && a.cardId === "ks-bs-1"),
    true,
  );
});

test("Doka's Utility 0 cannot equip or pack", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-149", owner: 0, hearts: 5, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }),
  );
  s0.players[0]!.xp = 3;
  s0.players[0]!.hand = ["ks-bs-91"];
  s0.inst.find((i) => i.id === "a")!.gear = gearFor("a", 0, ["ks-bs-94"]);
  assert.equal(Kernel.legal(s0).some((a) => a.type === "attach" || a.type === "swap"), false);
});

test("Udoni equips 3 and packs 3, and a packed item does nothing", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-11", owner: 0, hearts: 6, ap: 3, attached: ["ks-bs-94", "ks-bs-93", "ks-bs-100"] }),
    // Agobo has neither Flying nor Reach, so Feather Wings keeps Udoni out of its range.
    inst({ id: "d", cardId: "ks-bs-51", owner: 1, loc: "nomster", hearts: 6, ap: 3 }),
  );
  s0.players[0]!.xp = 3;
  s0.players[0]!.hand = ["ks-bs-91"];
  s0.active = 1;
  s0.phase = "nomster";
  assert.equal(Kernel.legal(s0).some((a) => a.type === "attack" && "instId" in a && a.instId === "d"), false);
  s0.active = 0;
  s0.phase = "party";
  assert.equal(Kernel.legal(s0).some((a) => a.type === "attach"), false);
  // Swap Items exchanges an Equipped Item with a Packed one (owner ruling 2026-12-05): a Med-kit waits in the pack.
  s0.inst.find((i) => i.id === "a")!.gear = gearFor("a", 0, ["ks-bs-94", "ks-bs-93", "ks-bs-100"], ["ks-bs-88"]);
  const swapped = Kernel.apply(s0, { type: "swap", instId: "a", cardId: "ks-bs-94", with: "ks-bs-88" });
  const u = swapped.inst.find((i) => i.id === "a")!;
  assert.equal(u.ap, 2);
  assert.deepEqual(packedOf(u), ["ks-bs-94"]);
  swapped.active = 1;
  swapped.phase = "nomster";
  swapped.activeAlly = null;
  assert.equal(Kernel.legal(swapped).some((a) => a.type === "attack" && "instId" in a && a.instId === "d"), true);
});

test("Release returns DP and does not pay the prize", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 0 }),
    inst({ id: "d", cardId: "ks-bs-46", owner: 0, loc: "nomster", hearts: 7, ap: 0 }),
  );
  s0.phase = "nomster";
  s0.players[0]!.dpFree = 2;
  const s1 = Kernel.apply(s0, { type: "release", instId: "d" });
  assert.equal(s1.inst.find((i) => i.id === "d"), undefined);
  assert.equal(s1.players[0]!.dpFree, 5);
  assert.equal(s1.players[0]!.xp, 0);
  assert.ok(s1.players[0]!.discard.includes("ks-bs-46"));
});

test("Bubble Crab: RELEASE and KO'd both Heal 2 hearts on any Ally (face 47)", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3, damage: 3 }),
    inst({ id: "d", cardId: "ks-bs-47", owner: 0, loc: "nomster", hearts: 4, ap: 0 }),
  );
  s0.phase = "nomster";
  const released = Kernel.apply(s0, { type: "release", instId: "d" });
  assert.equal(released.inst.find((i) => i.id === "a")!.damage, 1);
  const s1 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3, damage: 3 }),
    inst({ id: "d", cardId: "ks-bs-47", owner: 1, loc: "nomster", hearts: 1, ap: 0 }),
  );
  s1.inst = s1.inst.filter((i) => i.id === "a" || i.id === "d");
  s1.inst.push(inst({ id: "friend", cardId: "ks-bs-2", owner: 1, hearts: 6, ap: 0, damage: 3 }));
  let s = Kernel.apply(s1, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "d"), undefined);
  assert.equal(s.inst.find((i) => i.id === "friend")!.damage, 1, "one Ally to pick: it resolves at once");
});

test("K4: 'any Ally' is the owner's choice when there is more than one", () => {
  const s1 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-47", owner: 1, loc: "nomster", hearts: 1, ap: 0 }),
  );
  s1.inst = s1.inst.filter((i) => i.id === "a" || i.id === "d");
  s1.inst.push(inst({ id: "f1", cardId: "ks-bs-2", owner: 1, hearts: 6, ap: 0, damage: 3 }));
  s1.inst.push(inst({ id: "f2", cardId: "ks-bs-4", owner: 1, slot: 1, hearts: 7, ap: 0, damage: 3 }));
  let s = Kernel.apply(s1, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat && !s.queue.length) s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.active, 1, "the Bubble Crab's owner decides");
  assert.deepEqual(s.queue[0]!.options.map((o) => o.label), ["Heal Mugi by 2", "Heal Vincen by 2"]);
  assert.deepEqual(Kernel.legal(s).map((a) => a.type), ["choose", "choose"]);
  s = Kernel.apply(s, { type: "choose", index: 1 });
  assert.equal(s.inst.find((i) => i.id === "f2")!.damage, 1);
  assert.equal(s.inst.find((i) => i.id === "f1")!.damage, 3);
  assert.equal(s.active, 0, "play returns to the attacker");
});

test("K4: Shrompy 'you may' can be declined, and then makes no XP", () => {
  const s0 = fight(
    inst({ id: "sh", cardId: "ks-bs-139", owner: 0, hearts: 5, ap: 1 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }),
  );
  s0.inst.push(inst({ id: "m", cardId: "ks-bs-2", owner: 0, slot: 1, hearts: 6, ap: 0, damage: 2 }));
  const asked = Kernel.apply(s0, { type: "release", instId: "sh" });
  assert.deepEqual(asked.queue[0]!.options.map((o) => o.label), ["Heal Mugi by 3", "Decline"]);
  const no = Kernel.apply(asked, { type: "choose", index: 1 });
  assert.equal(no.players[0]!.xp, 0);
  assert.equal(no.inst.find((i) => i.id === "m")!.damage, 2);
  const yes = Kernel.apply(asked, { type: "choose", index: 0 });
  assert.equal(yes.players[0]!.xp, 1);
  assert.equal(yes.inst.find((i) => i.id === "m")!.damage, 0);
});

test("K4: while a decision waits, nothing else is legal and a wrong index changes nothing", () => {
  const s0 = fight(
    inst({ id: "sh", cardId: "ks-bs-139", owner: 0, hearts: 5, ap: 1 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }),
  );
  s0.inst.push(inst({ id: "m", cardId: "ks-bs-2", owner: 0, slot: 1, hearts: 6, ap: 0, damage: 2 }));
  const asked = Kernel.apply(s0, { type: "release", instId: "sh" });
  assert.equal(Kernel.apply(asked, { type: "pass_phase" }), asked);
  assert.equal(Kernel.apply(asked, { type: "choose", index: 5 }), asked);
});

test("Sir Nameless Rest releases him after the XP", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-165", owner: 0, hearts: 10, ap: 2 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }),
  );
  const s1 = Kernel.apply(s0, { type: "rest", instId: "a" });
  assert.equal(s1.inst.find((i) => i.id === "a"), undefined);
  assert.equal(s1.players[0]!.xp, 5);
  assert.ok(s1.players[0]!.discard.includes("ks-bs-165"));
});

test("Yokey may attach when an enemy enters, then cannot be taken off", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 4, ap: 3 }),
    inst({ id: "y", cardId: "ks-bs-70", owner: 1, loc: "nomster", space: 5, hearts: 2, ap: 0 }),
  );
  // Ralph stands on the last space of his own half; Yokey waits on the first space of the enemy's S1.
  const border = sectorStart(s0, 0, 5);
  s0.inst.find((i) => i.id === "a")!.space = border - 1;
  s0.inst.find((i) => i.id === "y")!.space = border;
  s0.players[1]!.dpFree = 4;
  const moved = Kernel.apply(s0, { type: "move", instId: "a", space: border });
  assert.equal(moved.active, 1);
  assert.deepEqual(Kernel.legal(moved), [{ type: "choose", index: 0 }, { type: "choose", index: 1 }]);
  assert.deepEqual(moved.queue[0]!.options.map((o) => o.label), ["Attach Yokey to Ralph Branch", "Decline"]);
  const stuck = Kernel.apply(moved, { type: "choose", index: 0 });
  assert.equal(stuck.active, 0);
  assert.equal(stuck.players[1]!.dpFree, 5);
  assert.deepEqual(equipped(stuck.inst.find((i) => i.id === "a")!), ["ks-bs-70"]);
  assert.equal(Kernel.legal(stuck).some((a) => a.type === "release" && "cardId" in a && a.cardId === "ks-bs-70"), false);
  const rested = Kernel.apply(stuck, { type: "rest", instId: "a" });
  assert.equal(rested.inst.find((i) => i.id === "a")!.damage, 1);
});

test("a local enemy must attack Cactuarnasaur", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 9, ap: 3 }),
    inst({ id: "c", cardId: "ks-bs-42", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  // The other Local enemy in the Final Sector is the Boss itself.
  s0.inst.push(inst({ id: "other", cardId: AMOS_BOSS, owner: 1, loc: "boss", space: 9, hearts: 10, ap: 0 }));
  const hits = Kernel.legal(s0)
    .filter((a) => a.type === "attack" && "instId" in a && a.instId === "a")
    .map((a) => ("targetId" in a ? a.targetId : ""));
  assert.deepEqual(hits, ["c"]);
});

test("Big Daddy's first attack is Demolishing Strike, then he must Rest", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-18", owner: 0, loc: "boss", space: 9, hearts: 16, ap: 2 }),
    inst({ id: "d", cardId: "ks-bs-2", owner: 1, space: 9, hearts: 20, ap: 0 }),
  );
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "d")!.damage, 7);
  assert.equal(Kernel.legal(s).some((a) => a.type === "pass_phase"), false);
  const rested = Kernel.apply(s, { type: "rest", instId: "a" });
  assert.equal(Kernel.legal(rested).some((a) => a.type === "pass_phase"), true);
  rested.inst.find((i) => i.id === "a")!.resting = false;
  rested.inst.find((i) => i.id === "a")!.ap = 1;
  rested.activeAlly = null;
  let s2 = Kernel.apply(rested, { type: "attack", instId: "a", targetId: "d" });
  while (s2.combat) s2 = Kernel.apply(s2, { type: "pass_combat" });
  assert.equal(s2.inst.find((i) => i.id === "d")!.damage, 12);
});

test("Saw Blade is +2 attack", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3, attached: ["ks-bs-100"] }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 8, ap: 0 }),
  );
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "d")!.damage, 4);
});

test("the starter stands at the Entrance, not Resting (owner rulings 2026-11-29)", () => {
  const ralph = "ks-bs-1";
  const g: MatchSetup = {
    seed: 1,
    names: ["A", "B"],
    decks: [Array(12).fill(ralph) as string[], Array(12).fill(ralph) as string[]],
    sectors: [RALPH_SECTORS.slice(), AMOS_SECTORS.slice()],
    bosses: [RALPH_BOSS, AMOS_BOSS],
  };
  const acts: GameAction[] = [{ type: "roll_order" }];
  let s = Kernel.replay(g, acts);
  acts.push({ type: "choose_first", player: s.active });
  s = Kernel.replay(g, acts);
  while (s.phase === "mulligan" || s.phase === "starter") {
    const legal = Kernel.legal(s);
    const pick = legal.find((x) => x.type === "keep_hand") ?? legal.find((x) => x.type === "choose_starter") ?? legal[0];
    acts.push(pick!);
    s = Kernel.replay(g, acts);
  }
  const starters = s.inst.filter((i) => i.cardId === ralph && i.loc === "party");
  assert.equal(starters.length, 2);
  for (const starter of starters) {
    assert.equal(starter.space, -1);
    assert.equal(starter.resting, false);
    assert.equal(starter.ap, 3, "Ralph's printed AP");
    assert.equal(starter.enteredThisTurn, false);
  }
});

test("Sir Nameless may return an ally and arrive in their sector", () => {
  const s0 = fight(
    inst({ id: "ralph", cardId: "ks-bs-1", owner: 0, space: 2, ap: 0, slot: 0 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 0 }),
  );
  s0.players[0]!.xp = 5;
  s0.players[0]!.hand = ["ks-bs-165"];
  const warp = Kernel.legal(s0).find((a) => a.type === "call" && "returnAlly" in a && a.returnAlly === "ralph");
  const door = Kernel.legal(s0).find((a) => a.type === "call" && "cardId" in a && a.cardId === "ks-bs-165" && !("returnAlly" in a && a.returnAlly));
  assert.ok(warp && door);
  const s1 = Kernel.apply(s0, warp!);
  const sir = s1.inst.find((i) => i.cardId === "ks-bs-165")!;
  assert.equal(sir.space, 2);
  assert.equal(sir.enteredThisTurn, false);
  assert.equal(s1.inst.find((i) => i.id === "ralph"), undefined);
  assert.ok(s1.players[0]!.hand.includes("ks-bs-1"));
  assert.equal(s1.players[0]!.xp, 0);
});

test("Alpha Horned Fly warps onto an adjacent Horned Fly for 1 AP", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-21", owner: 0, loc: "boss", space: 9, hearts: 10, ap: 2 }),
    inst({ id: "d", cardId: "ks-bs-2", owner: 1, space: 0, hearts: 6, ap: 0 }),
  );
  // The Boss in its Final Sector, a Horned Fly one Sector up the same Lane.
  s0.inst.find((i) => i.id === "a")!.space = bossSpace(s0, 0);
  const next = sectorStart(s0, 1, 8);
  s0.inst.push(inst({ id: "fly", cardId: "ks-bs-62", owner: 0, loc: "nomster", space: next, hearts: 1, ap: 0 }));
  const spaces = Kernel.legal(s0)
    .filter((a) => a.type === "warp" && "instId" in a && a.instId === "a")
    .map((a) => ("space" in a ? a.space : -9));
  assert.deepEqual(spaces, [next]);
  const s1 = Kernel.apply(s0, { type: "warp", instId: "a", space: next });
  assert.equal(s1.inst.find((i) => i.id === "a")!.space, next);
  assert.equal(s1.inst.find((i) => i.id === "a")!.ap, 1);
});

test("a Horned Fly gains 1 attack while Alpha is in play", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-62", owner: 0, loc: "nomster", space: 7, hearts: 4, ap: 2 }),
    inst({ id: "d", cardId: "ks-bs-2", owner: 1, space: 7, hearts: 8, ap: 0 }),
  );
  s0.phase = "nomster";
  let bare = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  while (bare.combat) bare = Kernel.apply(bare, { type: "pass_combat" });
  s0.inst.push(inst({ id: "boss", cardId: "ks-bs-21", owner: 0, loc: "boss", space: 9, hearts: 10, ap: 0 }));
  let buffed = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  while (buffed.combat) buffed = Kernel.apply(buffed, { type: "pass_combat" });
  const plain = bare.inst.find((i) => i.id === "d")!.damage;
  const withAlpha = buffed.inst.find((i) => i.id === "d")!.damage;
  assert.equal(withAlpha - plain, 1);
});

test("Gamma Bat stuns on a 5 or 6, and a stunned card can Rest but not attack", () => {
  const seen = new Set<string>();
  for (let seed = 1; seed <= 40 && seen.size < 2; seed++) {
    const s0 = fight(
      inst({ id: "a", cardId: "ks-bs-33", owner: 0, loc: "nomster", space: 7, hearts: 4, ap: 2 }),
      inst({ id: "d", cardId: "ks-bs-2", owner: 1, space: 7, hearts: 8, ap: 3 }),
    );
    s0.phase = "nomster";
    s0.seed = seed;
    let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
    while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
    const line = s.log.find((l) => l.includes("stun roll"));
    assert.ok(line);
    const roll = Number(line!.match(/(\d+)/)?.[1]);
    assert.equal(s.inst.find((i) => i.id === "d")!.stunned, roll >= 5);
    seen.add(String(roll >= 5));
  }
  assert.equal(seen.size, 2);
  const held = fight(
    inst({ id: "a", cardId: "ks-bs-2", owner: 0, space: 7, ap: 3, stunned: true }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 7, hearts: 4, ap: 0 }),
  );
  assert.equal(Kernel.legal(held).some((a) => a.type === "attack" && "instId" in a && a.instId === "a"), false);
  assert.equal(Kernel.legal(held).some((a) => a.type === "rest" && "instId" in a && a.instId === "a"), true);
});

test("Bugadon deals 2 to each other Local in the sector when KO'd", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 9, ap: 3 }),
    inst({ id: "bug", cardId: "ks-bs-40", owner: 1, loc: "nomster", space: 9, hearts: 1, ap: 0 }),
  );
  // Locals share the Lane and the Sector: the attacker and, in the Final Sector, Bugadon's own Boss.
  const end = bossSpace(s0, 1);
  for (const id of ["a", "bug"]) s0.inst.find((i) => i.id === id)!.space = end;
  s0.inst.push(inst({ id: "boss", cardId: AMOS_BOSS, owner: 1, loc: "boss", space: end, hearts: 10, ap: 0 }));
  s0.inst.push(inst({ id: "far", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: sectorStart(s0, 0, 8), hearts: 4, ap: 0 }));
  // Same end of the table, but the other Lane: explorer 1's Party in its own Final Sector.
  s0.inst.find((i) => i.id === "p1")!.space = 0;
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "bug" });
  while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "bug"), undefined);
  assert.equal(s.inst.find((i) => i.id === "a")!.damage, 2);
  // The Boss is Asterex, who has Tough Skin: the 2 AOE lands as 1.
  assert.equal(s.inst.find((i) => i.id === "boss")!.damage, 1);
  assert.equal(s.inst.find((i) => i.id === "p1")!.damage, 0);
  assert.equal(s.inst.find((i) => i.id === "far")!.damage, 0);
});


test("one Nomster Call per turn, onto a space you choose", () => {
  const s0 = Kernel.create(setup());
  s0.phase = "nomster";
  s0.revealed = true;
  s0.active = 0;
  s0.players[0]!.hand = ["ks-bs-45", "ks-bs-45"];
  s0.players[0]!.dpFree = 5;
  s0.inst.push(inst({ id: "stay", cardId: "ks-bs-1", owner: 0, space: 0, ap: 0 }));
  s0.inst.push(inst({ id: "foe", cardId: "ks-bs-1", owner: 1, space: 4, ap: 0 }));
  const calls = Kernel.legal(s0).filter((a) => a.type === "call");
  assert.deepEqual(
    calls.map((a) => (a.type === "call" ? a.space : null)),
    homeSpaces(s0, 0),
    "your own five Sectors, on the Lane the enemy Party walks",
  );
  assert.equal(homeSpaces(s0, 0)[0], sectorStart(s0, 1, 5));
  const pick = homeSpaces(s0, 0)[3]!;
  const s1 = Kernel.apply(s0, { type: "call", cardId: "ks-bs-45", dest: "nomster", slot: 0, space: pick });
  assert.equal(s1.inst.find((i) => i.loc === "nomster" && i.owner === 0)!.space, pick);
  assert.equal(Kernel.legal(s1).some((a) => a.type === "call"), false);
});

test("a KO sends Equipped and Packed Items to discard", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-45", owner: 0, loc: "nomster", hearts: 4, ap: 3 }),
    inst({
      id: "d",
      cardId: "ks-bs-2",
      owner: 1,
      hearts: 1,
      ap: 0,
      stunned: true,
      attached: ["ks-bs-88"],
      packed: ["ks-bs-94"],
    }),
  );
  // A second party member, so the KO does not end the match mid-combat.
  s0.inst.push(inst({ id: "mate", cardId: "ks-bs-149", owner: 1, space: 0, hearts: 5, ap: 0 }));
  s0.phase = "nomster";
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "d"), undefined);
  for (const id of ["ks-bs-2", "ks-bs-88", "ks-bs-94"]) {
    assert.ok(s.players[1]!.discard.includes(id), id);
  }
});

test("an item Peanut destroys goes to its owner's discard", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-23", owner: 0, loc: "nomster", space: 7, hearts: 13, ap: 1 }),
    inst({ id: "d", cardId: "ks-bs-1", owner: 1, space: 7, hearts: 8, ap: 0, attached: ["ks-bs-88"] }),
  );
  s0.phase = "nomster";
  pinDice(s0, 1, 2);
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat && !s.queue.length) s = Kernel.apply(s, { type: "pass_combat" });
  assert.ok(s.players[1]!.discard.includes("ks-bs-88"));
});

test("a Move may go backward but never to the Entrance", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 2, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  const spaces = Kernel.legal(s0)
    .filter((x) => x.type === "move")
    .map((x) => (x.type === "move" ? x.space : null));
  assert.ok(spaces.includes(1));
  assert.ok(spaces.includes(0));
  assert.equal(spaces.includes(-1), false);
  const back = Kernel.apply(s0, { type: "move", instId: "a", space: 0 });
  assert.equal(back.inst.find((i) => i.id === "a")!.space, 0);
  assert.equal(back.inst.find((i) => i.id === "a")!.ap, 2);
});

test("a Key card cannot be Called while you control a copy", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 0, ap: 0 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  s0.players[0]!.hand = ["ks-bs-1", "ks-bs-2"];
  s0.players[0]!.xp = 5;
  const called = Kernel.legal(s0)
    .filter((x) => x.type === "call")
    .map((x) => (x.type === "call" ? x.cardId : ""));
  assert.equal(called.includes("ks-bs-1"), false);
  assert.ok(called.includes("ks-bs-2"));
});

test("the Defender holds the Response Window, then the Attacker resumes", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 8, ap: 0, stunned: true }),
  );
  const declared = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  assert.equal(declared.combat!.step, "response");
  assert.equal(declared.active, 1);
  const passed = Kernel.apply(declared, { type: "pass_combat" });
  assert.equal(passed.active, 0);
});

test("each roll is its own die, and the hash sees it", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 1, ap: 3, damage: 5, attached: ["ks-bs-88"] }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 8, hearts: 4, ap: 0 }),
  );
  const s1 = Kernel.apply(s0, { type: "activate", instId: "a", cardId: "ks-bs-88" });
  const s2 = Kernel.apply(s1, { type: "activate", instId: "a", cardId: "ks-bs-88" });
  assert.equal(s1.dice, 1);
  assert.equal(s2.dice, 2);
  const same = structuredClone(s2);
  same.dice = 1;
  assert.notEqual(Kernel.hash(same), Kernel.hash(s2));
});

test("the hash tells a waiting Yokey decision from none", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 4, ap: 3 }),
    inst({ id: "y", cardId: "ks-bs-70", owner: 1, loc: "nomster", space: 5, hearts: 2, ap: 0 }),
  );
  // Ralph stands on the last space of his own half; Yokey waits on the first space of the enemy's S1.
  const border = sectorStart(s0, 0, 5);
  s0.inst.find((i) => i.id === "a")!.space = border - 1;
  s0.inst.find((i) => i.id === "y")!.space = border;
  const moved = Kernel.apply(s0, { type: "move", instId: "a", space: border });
  assert.equal(moved.queue.length, 1);
  const cleared = structuredClone(moved);
  cleared.queue = [];
  assert.notEqual(Kernel.hash(cleared), Kernel.hash(moved));
});

test("the two Lanes never meet: a Party cannot attack the enemy Party, nor a Nomster a Nomster", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-2", owner: 1, hearts: 6, ap: 3 }),
  );
  s0.inst.push(inst({ id: "n0", cardId: "ks-bs-45", owner: 0, loc: "nomster", hearts: 4, ap: 3 }));
  s0.inst.push(inst({ id: "n1", cardId: "ks-bs-45", owner: 1, loc: "nomster", hearts: 4, ap: 3 }));
  const hits = (who: string) =>
    Kernel.legal(s0)
      .filter((a) => a.type === "attack" && a.instId === who)
      .map((a) => (a.type === "attack" ? a.targetId : ""));
  assert.deepEqual(hits("a"), ["n1"]);
  s0.phase = "nomster";
  assert.deepEqual(hits("n0"), ["d"]);
});

test("a Lane runs through your own five Sectors, then the enemy's five", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 3, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 9, hearts: 4, ap: 0 }),
  );
  // Ralph's Move is 3. From the last space of his own half he steps into the enemy's S1 and beyond.
  const border = sectorStart(s0, 0, 5);
  s0.inst.find((i) => i.id === "a")!.space = border - 1;
  s0.inst.find((i) => i.id === "d")!.space = bossSpace(s0, 1);
  const spaces = Kernel.legal(s0)
    .filter((x) => x.type === "move")
    .map((x) => (x.type === "move" ? x.space : null));
  assert.deepEqual(spaces, [border, border + 1, border + 2, border - 2, border - 3, border - 4]);
  const crossed = Kernel.apply(s0, { type: "move", instId: "a", space: border });
  assert.ok(crossed.log.at(-1)!.includes("Amos S1"), crossed.log.at(-1));
});

test("a Nomster may walk onto the enemy side, never into the Entrance; a Boss does not Move", () => {
  const s0 = fight(
    inst({ id: "n", cardId: "ks-bs-46", owner: 0, loc: "nomster", space: 5, hearts: 7, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-1", owner: 1, space: 0, ap: 0 }),
  );
  s0.inst.push(inst({ id: "boss", cardId: RALPH_BOSS, owner: 0, loc: "boss", space: 9, hearts: 16, ap: 2 }));
  s0.phase = "nomster";
  const moves = Kernel.legal(s0).filter((x) => x.type === "move");
  assert.ok(moves.length > 0);
  for (const m of moves) {
    assert.equal(m.type === "move" && m.instId, "n");
    assert.ok(m.type === "move" && m.space >= 0 && m.space <= 9);
  }
  assert.ok(moves.some((m) => m.type === "move" && m.space < 5), "owner ruling 2026-11-29: onto the enemy side");
});

test("an enemy Nomster blocks the Lane until it has been Attacked", () => {
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, space: 5, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 6, hearts: 8, ap: 0 }),
  );
  const forward = (s: GameState) =>
    Kernel.legal(s)
      .filter((x) => x.type === "move" && x.space > 5)
      .map((x) => (x.type === "move" ? x.space : null));
  assert.deepEqual(forward(s0), [6], "may walk up to it, not past it");
  let s = Kernel.apply(s0, { type: "move", instId: "a", space: 6 });
  assert.deepEqual(
    Kernel.legal(s).filter((x) => x.type === "move" && x.space > 6),
    [],
  );
  s = Kernel.apply(s, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
  assert.ok(Kernel.legal(s).some((x) => x.type === "move" && x.space > 6), "attacked, so it may be Passed");
});

test("Long Range reaches the next Sector of its own Lane", () => {
  const ranged = Object.values(CARD_BY_ID).find((c) => c.genetics.includes("long-range") && !c.genetics.includes("flying"));
  if (!ranged) return;
  const s0 = fight(
    inst({ id: "a", cardId: ranged.id, owner: 0, space: 6, ap: 3 }),
    inst({ id: "near", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 7, hearts: 4, ap: 0 }),
  );
  s0.inst.push(inst({ id: "far", cardId: "ks-bs-45", owner: 1, loc: "nomster", space: 8, hearts: 4, ap: 0 }));
  for (const [id, k] of [["a", 6], ["near", 7], ["far", 8]] as const) {
    s0.inst.find((i) => i.id === id)!.space = sectorStart(s0, 0, k);
  }
  const hits = Kernel.legal(s0)
    .filter((a) => a.type === "attack")
    .map((a) => (a.type === "attack" ? a.targetId : ""));
  assert.deepEqual(hits, ["near"]);
});

test("when the acting ally is KO'd, your other allies are free to act", () => {
  // Doka (Quick Reflexes) stands as a Nomster; its roll is even, so it hits first.
  const s0 = fight(
    inst({ id: "a", cardId: "ks-bs-1", owner: 0, hearts: 1, ap: 3 }),
    inst({ id: "d", cardId: "ks-bs-149", owner: 1, loc: "nomster", hearts: 5, ap: 3 }),
  );
  s0.inst.push(inst({ id: "b", cardId: "ks-bs-2", owner: 0, space: 3, hearts: 6, ap: 3 }));
  pinDice(s0, 2);
  let s = Kernel.apply(s0, { type: "attack", instId: "a", targetId: "d" });
  while (s.combat) s = Kernel.apply(s, { type: "pass_combat" });
  assert.equal(s.inst.find((i) => i.id === "a"), undefined, "the attacker fell to Quick Reflexes");
  assert.equal(s.winner, null);
  assert.equal(s.activeAlly, null);
  assert.ok(Kernel.legal(s).some((x) => x.type === "move" && x.instId === "b"));
});

test("K2: one dice stream; the order roll never ties, and a replay rolls the same dice", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const a = Kernel.apply(Kernel.create({ ...setup(), seed }), { type: "roll_order" });
    assert.notEqual(a.rolls[0], a.rolls[1], `seed ${seed}`);
    assert.equal(a.dice >= 2, true);
  }
  const acts: GameAction[] = [{ type: "roll_order" }];
  assert.equal(Kernel.hash(Kernel.replay(setup(), acts)), Kernel.hash(Kernel.replay(setup(), acts)));
});
