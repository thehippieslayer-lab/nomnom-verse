// Phase 3h: the Sector lines that were not running, each played from a scenario. Each test names the face line it proves.
// A Sector's text is its Regional Effects (p.27) and its triggers fire for any Local (p.19).
import assert from "node:assert/strict";
import { test } from "node:test";
import { Kernel } from "./kernel.ts";
import { choose, passCombat, passResponses } from "./playkit.ts";
import { pinDice } from "./sandbox.ts";
import { get, scenario, type Body, type Side } from "./scenario.ts";
import { stat } from "./stats.ts";
import type { GameState } from "./types.ts";

const RALPH = ["Cliffview Labs", "Hunger's Edge Lumber Co.", "Lightning Jaw Chasm", "Rain Master's Canopy", "The Dark and Deep"];

/** A's Party (Zoe Branch by default) in A S1, which is `sector`; A's turn, Party phase. */
function at(sector: string, more: { A?: Side; B?: Side; party?: Body[]; dice?: number[] } = {}): GameState {
  return scenario({
    name: sector,
    dice: more.dice,
    A: { sectors: [sector, ...RALPH.slice(1)], party: more.party ?? [{ card: "Zoe Branch", id: "zoe", at: "A S1" }], ...more.A },
    B: { party: [{ card: "Amos Saurus", id: "amos" }], ...more.B },
  });
}

/** Rest the card, with no other Ally holding the turn. */
function rest(s: GameState, id: string): GameState {
  s.activeAlly = null;
  const a = Kernel.legal(s).find((x) => x.type === "rest" && x.instId === id);
  if (!a) throw new Error(`cannot Rest ${id}`);
  return Kernel.apply(s, a);
}

/** Move the card to the space `n` steps along its walk (negative: back toward its Entrance). */
function step(s: GameState, id: string, n: number): GameState {
  const i = get(s, id);
  // In a Sector with a MOVE line the Move is declared first, then its spaces chosen (owner ruling 2026-12-02).
  const declare = Kernel.legal(s).find((x) => x.type === "declare_move" && x.instId === id);
  if (declare) {
    s = Kernel.apply(s, declare);
    if (!s.moving) return s;
  }
  const a = Kernel.legal(s).find((x) => x.type === "move" && x.instId === id && x.space === i.space + n);
  if (!a) throw new Error(`${id} cannot move ${n}`);
  return passResponses(Kernel.apply(s, a));
}

const useSector = (s: GameState) => {
  const a = Kernel.legal(s).find((x) => x.type === "sector_activate" && x.sectorOwner === 0 && x.index === 0);
  if (!a) throw new Error("the Sector's line is not offered");
  return Kernel.apply(s, a);
};

test("Belmonti's Arcanum (108): its owner Discards 1 at the end of their turn; Discarding an Artifact, Mod or Relic draws 1", () => {
  let s = at("Belmonti's Arcanum", { A: { hand: ["Mugi", "Med-kit"], deck: ["Ralph Branch", "Kaya"] } });
  while (s.phase !== "end") s = choose(s, /^Pass phase/);
  assert.match(s.queue[0]?.prompt ?? "", /Belmonti's Arcanum: discard which card/);
  s = choose(s, /^Discard Med-kit/);
  assert.ok(s.players[0].discard.includes("ks-bs-88"));
  assert.deepEqual(s.players[0].hand, ["ks-bs-2", "ks-bs-1"], "Med-kit is a Mod: draw 1");
});

test("Belmonti's Arcanum (108): Discarding a card that is not an Artifact, Mod or Relic draws nothing", () => {
  let s = at("Belmonti's Arcanum", { A: { hand: ["Mugi"], deck: ["Ralph Branch"] } });
  while (s.phase !== "end") s = choose(s, /^Pass phase/);
  assert.equal(s.players[0].hand.length, 0, "Mugi, the only card, was Discarded (one choice: no question)");
  assert.equal(s.players[0].deck.length, 1);
});

test("Zoe's Garage (111): once per turn, pay to Call an Artifact or Mod from the Discard onto a Party Ally", () => {
  let s = at("Zoe's Garage", { A: { discard: ["Ralph's Arm", "Mugi"], xp: 5 } });
  s = useSector(s);
  s = choose(s, /^Call Ralph's Arm/);
  assert.equal(get(s, "zoe").gear[0]?.cardId, "ks-bs-87");
  assert.equal(s.players[0].xp, 5 - 2, "Zoe has Genius: 1 less than Ralph's Arm's 3");
  assert.ok(!s.players[0].discard.includes("ks-bs-87"));
  assert.ok(!Kernel.legal(s).some((a) => a.type === "sector_activate" && a.index === 0 && a.sectorOwner === 0), "once per turn");
});

test("Zoe's Garage (111): Resting Zoe ('Zoe' is Zoe Branch) there, its explorer may Draw 1 and Discard 1", () => {
  let s = at("Zoe's Garage", { A: { hand: ["Mugi"], deck: ["Kaya"] } });
  s = rest(s, "zoe");
  s = choose(s, /^Draw 1 and Discard 1/);
  s = choose(s, /^Discard Mugi/);
  assert.deepEqual(s.players[0].hand, ["ks-bs-7"]);
  assert.ok(s.players[0].discard.includes("ks-bs-2"));
});

test("Hush Street Alley (112): once per turn, Discard 1 to deal X Damage to any Local, X its Calling Cost", () => {
  let s = at("Hush Street Alley", { A: { hand: ["Mugi"] }, party: [{ card: "Zoe Branch", id: "zoe", at: "A S1" }] });
  s = useSector(s);
  // Mugi is the only card in hand and Zoe the only Local: neither needs a question.
  assert.equal(get(s, "zoe").damage, 2, "Mugi costs 2");
  assert.ok(s.players[0].discard.includes("ks-bs-2"));
});

test("Street Top Marketplace (113): once per turn, pay 5 XP to Search the deck for any Item or Relic", () => {
  let s = at("Street Top Marketplace", { A: { xp: 5, deck: ["Mugi", "Egg of Aeons", "Kaya"] } });
  s = useSector(s);
  assert.equal(s.players[0].xp, 0);
  assert.deepEqual(s.players[0].hand, ["ks-bs-77"], "the Relic, the only Item or Relic");
});

test("Restful Bonfire (114): REST heals 2; Local Enemies may be Passed without Combat", () => {
  let s = at("Restful Bonfire", { party: [{ card: "Zoe Branch", id: "zoe", at: "A S1", damage: 3 }] });
  s = rest(s, "zoe");
  assert.equal(get(s, "zoe").damage, 1);
  const b = scenario({
    name: "bonfire pass",
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1.1" }] },
    B: { sectors: ["Restful Bonfire", "Dino Mart", "Lightning Jaw Chasm", "Rain Master's Canopy", "The Dockside Kraken"], party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Light Marin", id: "marin", at: "B S2.1" }] },
  });
  assert.ok(!Kernel.legal(b).some((a) => a.type === "move" && a.instId === "zoe" && a.space > get(b, "marin").space), "Light Marin in Dino Mart blocks");
  const c = scenario({
    name: "bonfire pass 2",
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1.1" }] },
    B: { sectors: ["Restful Bonfire", "Dino Mart", "Lightning Jaw Chasm", "Rain Master's Canopy", "The Dockside Kraken"], party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Light Marin", id: "marin", at: "B S1.1" }] },
  });
  assert.ok(Kernel.legal(c).some((a) => a.type === "move" && a.instId === "zoe" && a.space > get(c, "marin").space), "in the Bonfire it may be Passed");
});

test("Whispering Swamplands (117): ENTER on odds, that Local cannot Move further this turn; REST: take 1 Damage", () => {
  let s = scenario({
    name: "swamp",
    dice: [3],
    A: { sectors: ["Whispering Swamplands", ...RALPH.slice(1)], party: [{ card: "Zoe Branch", id: "zoe", at: "A S2.2" }] },
    B: { party: [{ card: "Amos Saurus" }] },
  });
  s = step(s, "zoe", 1);
  assert.ok(!Kernel.legal(s).some((a) => a.type === "move" && a.instId === "zoe"), "cannot Move further");
  s = rest(s, "zoe");
  assert.equal(get(s, "zoe").damage, 1);
});

test("Tangleroot Ravine (118): MOVE on odds, the Move is Cancelled (its AP stays spent); on evens it happens", () => {
  let s = at("Tangleroot Ravine", { dice: [5] });
  const from = get(s, "zoe").space;
  s = step(s, "zoe", -1);
  assert.equal(get(s, "zoe").space, from, "Cancelled");
  assert.equal(get(s, "zoe").ap, 2);
  let t = at("Tangleroot Ravine", { dice: [4] });
  t = step(t, "zoe", -1);
  assert.equal(get(t, "zoe").space, from - 1);
});

test("Grove of Silence (119): REST heals 1; Artifacts and Mods do nothing while Local", () => {
  let s = at("Grove of Silence", { party: [{ card: "Zoe Branch", id: "zoe", at: "A S1", damage: 2, gear: ["Ralph's Arm", "Med-kit"] }] });
  assert.equal(stat(s, get(s, "zoe"), "power"), 1, "Ralph's Arm (a Mod) gives nothing here");
  s = rest(s, "zoe");
  assert.equal(get(s, "zoe").damage, 1);
  const away = scenario({ name: "away", A: { party: [{ card: "Zoe Branch", id: "zoe", at: "A S2", gear: ["Ralph's Arm"] }] }, B: { party: [{ card: "Amos Saurus" }] } });
  assert.equal(stat(away, get(away, "zoe"), "power"), 2, "elsewhere it works");
});

test("Dock City Market (120): pay 2 XP to Search a Food or Artifact, as often as the XP allows", () => {
  let s = at("Dock City Market", { A: { xp: 4, deck: ["Mugi", "Shroom Burger", "Smoke Shell", "Med-kit"] } });
  s = useSector(s);
  s = choose(s, /^Take (Shroom Burger|Smoke Shell)/);
  s = useSector(s);
  assert.equal(s.players[0].xp, 0);
  assert.equal(s.players[0].hand.length, 2);
  assert.ok(!s.players[0].hand.includes("ks-bs-88"), "Med-kit is a Mod, not an Artifact");
});

test("Slippery Caverns (123): ENTER deals 1 to a Non-Tundra Local; MOVE on a 1 Warps it back 4 instead of the Move", () => {
  let s = scenario({ name: "slip", dice: [3], A: { sectors: ["Slippery Caverns", ...RALPH.slice(1)], party: [{ card: "Zoe Branch", id: "zoe", at: "A S2.2" }] }, B: { party: [{ card: "Amos Saurus" }] } });
  s = step(s, "zoe", 1);
  assert.equal(get(s, "zoe").damage, 1, "City Zoe takes 1 entering");
  let t = scenario({ name: "slip2", dice: [1], A: { sectors: ["Slippery Caverns", ...RALPH.slice(1)], party: [{ card: "Zoe Branch", id: "zoe", at: "A S1.3" }] }, B: { party: [{ card: "Amos Saurus" }] } });
  const from = get(t, "zoe").space;
  t = step(t, "zoe", 1);
  assert.equal(get(t, "zoe").space, from - 4, "Warped back 4, toward its Entrance");
});

test("Northstar Barrier (124): its Locals cannot be targeted by Long Range Attacks", () => {
  const sc = (b1: string) =>
    scenario({
      name: "north",
      A: { party: [{ card: "Zoe Branch", id: "zoe", at: "A S1" }] },
      B: { sectors: [b1, "Dino Mart", "Lightning Jaw Chasm", "Rain Master's Canopy", "The Dockside Kraken"], party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Light Marin", id: "marin", at: "B S1" }] },
    });
  const open = sc("Cliffview Labs");
  assert.ok(Kernel.legal(open).some((a) => a.type === "attack" && a.instId === "zoe" && a.targetId === "marin"), "Zoe has Long Range");
  const barred = sc("Northstar Barrier");
  assert.ok(!Kernel.legal(barred).some((a) => a.type === "attack" && a.instId === "zoe" && a.targetId === "marin"));
});

test("Rockslide Pass (125): MOVE on odds, 2 AOE Damage to every card in the Sector, the mover too", () => {
  let s = at("Rockslide Pass", { dice: [1], party: [{ card: "Zoe Branch", id: "zoe", at: "A S1.2" }, { card: "Ralph Branch", id: "ralph", at: "A S1.1" }] });
  s = step(s, "zoe", 1);
  assert.equal(get(s, "zoe").damage, 2);
  assert.equal(get(s, "ralph").damage, 2);
});

test("Drakkenspear Peak (127): REST, take 1 Damage", () => {
  let s = at("Drakkenspear Peak");
  s = rest(s, "zoe");
  assert.equal(get(s, "zoe").damage, 1);
});

test("Gemstone Oasis (128): Level-Up a Local Ally, Draw 1", () => {
  let s = at("Gemstone Oasis", { A: { xp: 3, deck: ["Mugi"] } });
  s.activeAlly = null;
  s = choose(s, /^Level/);
  assert.equal(get(s, "zoe").level, 1);
  assert.deepEqual(s.players[0].hand, ["ks-bs-2"]);
});

test("Spiny Gardens (129): MOVE, take 1 Damage unless a Desert Local", () => {
  let s = at("Spiny Gardens");
  s = step(s, "zoe", -1);
  assert.equal(get(s, "zoe").damage, 1);
});

test("Serpent's Ruins (130): Defense Mechanism deals 2 Damage when triggered, while Local", () => {
  // Light Marin has Defense Mechanism; it stands in B's Serpent's Ruins.
  let s = scenario({
    name: "ruins2",
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1" }] },
    B: { sectors: ["Serpent's Ruins", "Dino Mart", "Lightning Jaw Chasm", "Rain Master's Canopy", "The Dockside Kraken"], party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Light Marin", id: "marin", at: "B S1" }] },
  });
  pinDice(s, [1, 1, 1]);
  s = passCombat(choose(s, /^Attack Light Marin with Zoe/));
  assert.ok(s.log.some((l) => l === "Zoe Branch takes 2 damage."), "Defense Mechanism: 2 in Serpent's Ruins");
});

test("A Move is declared first, then its movement spent (owner ruling 2026-12-02): in Tangleroot Ravine the spaces are chosen after its roll", () => {
  let s = at("Tangleroot Ravine", { dice: [2] });
  assert.ok(!Kernel.legal(s).some((a) => a.type === "move" && a.instId === "zoe"), "no destination at declaration");
  s = Kernel.apply(s, Kernel.legal(s).find((a) => a.type === "declare_move" && a.instId === "zoe")!);
  assert.ok(s.log.some((l) => /Tangleroot Ravine rolls 2/.test(l)), "the MOVE line resolved on the declaration");
  assert.equal(get(s, "zoe").ap, 2, "the Move's AP is spent");
  const legal = Kernel.legal(s);
  assert.ok(legal.length > 1 && legal.every((a) => a.type === "move" && a.instId === "zoe"), "now only where it goes");
  s = passResponses(Kernel.apply(s, legal[0]!));
  assert.equal(get(s, "zoe").ap, 2, "no second AP");
  assert.equal(s.moving, undefined);
});

test("Where no Sector's MOVE line applies, a Move is one action, as before", () => {
  const s = at("Cliffview Labs");
  assert.ok(Kernel.legal(s).some((a) => a.type === "move" && a.instId === "zoe"));
  assert.ok(!Kernel.legal(s).some((a) => a.type === "declare_move"));
});
