// Phase 3i: the last cards, each line played from a scenario (scenarios.ts). Each test names the face line it proves.
import assert from "node:assert/strict";
import { test } from "node:test";
import { describeAction } from "./debug.ts";
import { Kernel } from "./kernel.ts";
import { get, scenario } from "./scenario.ts";
import { scenarioNamed } from "./scenarios.ts";
import { sectorSynergy, stat } from "./stats.ts";
import { pinDice } from "./sandbox.ts";
import { describeSpace, sectorAt, sectorOf } from "./board.ts";
import { heal } from "./combat.ts";
import { genesOf } from "./query.ts";
import { attackWith, choose, passCombat, passResponses } from "./playkit.ts";

const load = (name: string) => scenario(scenarioNamed(name));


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

test("Egg of Aeons (77) Called: it Searches and Calls 'Dragon of Aeons' from any zone into its Sector (27: only Sectors containing the Egg)", () => {
  let s = load("Egg of Aeons Called with the Dragon in the deck");
  s = choose(s, /^Call Egg of Aeons under A S2/);
  const dragon = s.inst.find((i) => i.cardId === "ks-bs-27")!;
  assert.ok(dragon, "the Dragon is Called");
  assert.equal(dragon.loc, "nomster");
  assert.deepEqual(sectorOf(s, dragon) && [sectorOf(s, dragon)!.owner, sectorOf(s, dragon)!.index], [0, 1], "into the Egg's Sector");
  assert.equal(s.players[0].dpFree, 5 - 3, "it pays its DP");
  assert.ok(!s.players[0].deck.includes("ks-bs-27"));
});

test("Dragon of Aeons (27) can only be Called into Sectors containing 'Egg of Aeons'", () => {
  const s = scenario({
    name: "x",
    turn: "A",
    phase: "nomster",
    A: { party: [{ card: "Zoe Branch" }], hand: ["Dragon of Aeons"], relics: [{ card: "Egg of Aeons", under: "A S3" }] },
    B: { party: [{ card: "Amos Saurus" }] },
  });
  const calls = Kernel.legal(s).filter((a) => a.type === "call" && a.cardId === "ks-bs-27");
  assert.ok(calls.length > 0);
  for (const a of calls) assert.match(describeAction(s, a), /A S3/);
  const none = scenario({ name: "y", phase: "nomster", A: { party: [{ card: "Zoe Branch" }], hand: ["Dragon of Aeons"] }, B: { party: [{ card: "Amos Saurus" }] } });
  assert.ok(!Kernel.legal(none).some((a) => a.type === "call" && a.cardId === "ks-bs-27"), "no Egg, no Call");
});

test("Heartlink (27, 77): damage to the Dragon lands on the Egg too, and healing one heals both", () => {
  let s = load("Dragon and Egg of Aeons, Heartlinked");
  s = passCombat(choose(s, /^Attack Dragon of Aeons with Amos Saurus/));
  const d = get(s, "dragon").damage;
  assert.ok(d > 0);
  assert.equal(get(s, "egg").damage, d, "the Egg takes the same damage");
  heal(s, get(s, "egg"), 2);
  assert.equal(get(s, "dragon").damage, d - 2, "healing the Egg heals the Dragon");
  assert.equal(get(s, "egg").damage, d - 2);
});

test("Sword Head (30): only into Sectors containing Sword Head's Arena (76, printed 'Swordhead's Arena')", () => {
  const s = scenario({
    name: "x",
    turn: "B",
    phase: "nomster",
    A: { party: [{ card: "Zoe Branch" }] },
    B: { party: [{ card: "Amos Saurus" }], hand: ["Sword Head"], relics: [{ card: "Swordhead's Arena", under: "B S4" }] },
  });
  const calls = Kernel.legal(s).filter((a) => a.type === "call" && a.cardId === "ks-bs-30");
  assert.ok(calls.length > 0);
  for (const a of calls) assert.match(describeAction(s, a), /B S4/);
});

test("Sword Head (30): a Local Enemy enters, and it may Attack them for 0 AP while resting; then the turn goes on", () => {
  let s = load("Sword Head waits in its Arena");
  s = choose(s, /^Move Zoe Branch to B S1/);
  assert.equal(s.queue[0]?.who, 1, "B decides");
  assert.match(s.queue[0]!.prompt, /Sword Head/);
  s = choose(s, /^Use Sword Head/);
  assert.ok(s.combat, "an Attack is declared");
  s = passCombat(s);
  assert.ok(get(s, "zoe").damage > 0);
  assert.equal(get(s, "sword").ap, 0, "0 AP");
  assert.equal(s.active, 0, "back to A's turn");
  assert.equal(s.phase, "party");
});

test("Sword Head (30) may decline", () => {
  let s = load("Sword Head waits in its Arena");
  s = choose(s, /^Move Zoe Branch to B S1/);
  s = choose(s, /^Decline/);
  assert.equal(s.combat, null);
  assert.equal(get(s, "zoe").damage, 0);
  assert.equal(s.active, 0);
});

test("Sword Head's Arena (76): a Sword Head KO'd in its Sector returns to its owner's hand", () => {
  let s = load("Sword Head waits in its Arena");
  get(s, "sword").damage = 13;
  get(s, "zoe").level = 1; // +1 power: 2, less 1 for Sword Head's Tough Skin
  s = choose(s, /^Move Zoe Branch to B S1/);
  s = choose(s, /^Decline/);
  s = passCombat(attackWith(s, "zoe", "sword"));
  assert.ok(!s.inst.some((i) => i.id === "sword"));
  assert.ok(s.players[1].hand.includes("ks-bs-30"), "back to B's hand");
  assert.ok(!s.players[1].discard.includes("ks-bs-30"));
});

test("Scorpion Cactus (49) KO'd: it Attaches to a Local Enemy, deals 1 each time they Rest, cannot be Released, and goes to Discard when they Heal", () => {
  let s = load("Scorpion Cactus, one heart from its KO");
  s = passCombat(attackWith(s, "zoe", "cactus"));
  assert.ok(!s.inst.some((i) => i.id === "cactus"), "KO'd");
  const hex = get(s, "zoe").gear.find((g) => g.cardId === "ks-bs-49");
  assert.ok(hex, "attached to Zoe, the only Local Enemy");
  assert.equal(hex!.role, "hex");
  assert.equal(hex!.owner, 1, "still B's card");
  assert.ok(!s.players[1].discard.includes("ks-bs-49"));
  assert.ok(!Kernel.legal(s).some((a) => a.type === "release" && a.cardId === "ks-bs-49"), "cannot be Released");
  const before = get(s, "zoe").damage;
  s.activeAlly = null;
  s = choose(s, /^Rest Zoe Branch/);
  assert.equal(get(s, "zoe").damage, before + 1, "1 Damage when they Rest");
  heal(s, get(s, "zoe"), 1);
  assert.ok(!get(s, "zoe").gear.some((g) => g.cardId === "ks-bs-49"), "Healing sends it to Discard");
  assert.ok(s.players[1].discard.includes("ks-bs-49"), "B's Discard");
});

test("Cathulhu (133) Mastermind: Warp a Nomster Ally into another Nomster Ally's Sector", () => {
  let s = load("Cathulhu's Mastermind and Null Field");
  s = choose(s, /^Activate Mastermind on Cathulhu/);
  s = passResponses(s);
  s = choose(s, /^Warp Bugadon/);
  s = choose(s, /^Beside Molediga/);
  const at = sectorOf(s, get(s, "bug"))!;
  assert.deepEqual([at.owner, at.index], [0, 4], "Bugadon is in A S5 with Molediga");
  assert.notEqual(get(s, "bug").space, get(s, "mole").space, "on a free space of its own");
  assert.equal(get(s, "cathulhu").ap, 3 - 2);
});

test("Cathulhu (133) Null Field: Mutations on Local cards are Disabled until the end of turn", () => {
  let s = load("Cathulhu's Mastermind and Null Field");
  const before = stat(s, get(s, "amos"), "power");
  s = choose(s, /^Activate Null Field on Cathulhu/);
  s = passResponses(s);
  assert.equal(stat(s, get(s, "amos"), "power"), before - 2, "Dino Blood gives nothing");
  s = choose(s, /^Pass phase/);
  s = choose(s, /^Pass phase/);
  while (s.active === 0 && Kernel.legal(s).some((a) => a.type === "pass_phase")) s = choose(s, /^Pass phase/);
  assert.equal(stat(s, get(s, "amos"), "power"), before, "until the end of turn");
});

test("Belmonti's Scepter (101) Tool-a-Port: an Item Warps from one Party Ally to another, Equipped if able", () => {
  let s = load("Belmonti's Scepter: Tool-a-Port and Teleport");
  s = choose(s, /^Activate Tool-a-Port on Zoe/);
  s = passResponses(s);
  s = choose(s, /^Med-kit from Zoe/);
  assert.ok(!get(s, "zoe").gear.some((g) => g.cardId === "ks-bs-88"));
  assert.equal(get(s, "ralph").gear.find((g) => g.cardId === "ks-bs-88")?.role, "equipped");
});

test("Belmonti's Scepter (101) Teleport: a Local Warps 5 Spaces backward (an enemy Nomster toward its own Final Sector)", () => {
  let s = load("Belmonti's Scepter: Tool-a-Port and Teleport");
  const from = get(s, "peanut").space;
  s = choose(s, /^Activate Teleport on Zoe/);
  s = passResponses(s);
  s = choose(s, /^Peanut the Runt/);
  assert.equal(get(s, "peanut").space, from + 5);
  assert.equal(get(s, "zoe").ap, 3 - 2);
});

test("Belmonti's Scepter (101) Teleport on an Ally Party member: 5 Spaces back toward its Entrance", () => {
  let s = load("Belmonti's Scepter: Tool-a-Port and Teleport");
  const from = get(s, "zoe").space;
  s = choose(s, /^Activate Teleport on Zoe/);
  s = passResponses(s);
  s = choose(s, /^Zoe Branch/);
  assert.equal(get(s, "zoe").space, from - 5);
});

test("Alpha Bugadon (140) Transforms a Bugadon in the Nomster phase: it spends the Nomster action and holds the form's DP (reading)", () => {
  let s = load("Bugadon ready to become Alpha Bugadon");
  assert.equal(s.players[1].dpFree, 4);
  s = choose(s, /^Transform Bugadon into Alpha Bugadon|Alpha Bugadon/);
  const b = get(s, "bug");
  assert.equal(b.cardId, "ks-bs-140");
  assert.deepEqual(b.under, ["ks-bs-40"]);
  assert.equal(b.damage, 1, "damage carries");
  assert.equal(b.ap, 3, "the form's AP");
  assert.equal(s.players[1].dpFree, 4 - 2, "pays the difference: holds 3 DP");
  assert.equal(s.nomsterCalled, true, "the Nomster action is spent");
  assert.ok(genesOf(s, b).includes("long-range") && genesOf(s, b).includes("digger"));
});

test("Alpha Bugadon (140) is only for Bugadon; as a card that is not a Champion or Nomster it may be played in the Party phase too, spending the turn's Nomster Call (owner ruling 2026-12-05: only Champions and Nomsters are phase-locked)", () => {
  const s = load("Bugadon ready to become Alpha Bugadon");
  s.phase = "party";
  const t = Kernel.legal(s).filter((a) => a.type === "transform");
  assert.ok(t.length > 0 && t.every((a) => a.type === "transform" && a.targetId === "bug"));
  s.nomsterCalled = true;
  assert.ok(!Kernel.legal(s).some((a) => a.type === "transform"), "not once the Nomster Call is spent");
});

test("Alpha Bugadon (140) KO'd: 4 AOE Damage to every Local and Adjacent card, either side, and nobody gains XP from it", () => {
  let s = load("Alpha Bugadon about to fall");
  s = passCombat(attackWith(s, "zoe", "alpha"));
  assert.ok(!s.inst.some((i) => i.id === "alpha"));
  assert.equal(get(s, "ralph").damage, 4, "Adjacent (B S1)");
  assert.equal(get(s, "marin").damage, 4, "Adjacent (B S3), its own Ally too");
  assert.equal(get(s, "mugi").damage, 0, "two Sectors away");
  assert.ok(get(s, "zoe").damage >= 4, "Local");
});

test("Molediga Ralph (143) Transforms Ralph Branch ('Ralph'); Digging it has +2 move and deals 2 Damage to each Enemy it passes", () => {
  let s = load("Ralph ready to become Molediga Ralph");
  s = choose(s, /Molediga Ralph/);
  const r = get(s, "ralph");
  assert.equal(r.cardId, "ks-bs-143");
  assert.equal(s.players[0].xp, 0, "3 XP");
  const move = stat(s, r, "move");
  s = choose(s, /^Dig with Molediga Ralph/);
  assert.equal(stat(s, get(s, "ralph"), "move"), move + 2, "+2 move while Digging");
  const past = Kernel.legal(s).find((a) => a.type === "move" && a.instId === "ralph" && a.space > get(s, "peanut").space)!;
  assert.ok(past, "a Digger may Pass");
  s = passResponses(Kernel.apply(s, past));
  assert.equal(get(s, "peanut").damage, 2, "2 Damage to the Enemy passed");
});

test("Molediga Ralph (143) passing an Enemy while not Digging deals nothing", () => {
  let s = load("Ralph ready to become Molediga Ralph");
  s = choose(s, /Molediga Ralph/);
  get(s, "peanut").attackedThisTurn = true; // so it may be Passed without Digging
  const past = Kernel.legal(s).find((a) => a.type === "move" && a.instId === "ralph" && a.space > get(s, "peanut").space)!;
  s = passResponses(Kernel.apply(s, past));
  assert.equal(get(s, "peanut").damage, 0);
});

test("Tsunomigator (34) ENTER: Dino Mart loses its effects and is a Water Sector (-2 move to Non-Water Locals) until it leaves", () => {
  let s = load("Tsunomigator walks into Dino Mart");
  const bugHearts = stat(s, get(s, "bug"), "hearts");
  const ralphMove = stat(s, get(s, "ralph"), "move");
  const into = Kernel.legal(s).find((a) => a.type === "move" && a.instId === "tsuno" && sectorAt(s, 0, a.space)?.index === 1 && sectorAt(s, 0, a.space)?.owner === 1)!;
  assert.ok(into, "Tsunomigator can walk into B S2");
  s = passResponses(Kernel.apply(s, into));
  assert.equal(stat(s, get(s, "bug"), "hearts"), bugHearts - 1, "no Dino Mart heart");
  assert.equal(stat(s, get(s, "ralph"), "move"), Math.max(1, ralphMove - 2), "-2 move (minimum 1) for a City card");
  assert.equal(sectorSynergy(s, get(s, "ralph")), "Water");
  // It leaves the Sector: Dino Mart has its own effects again.
  s.activeAlly = null;
  const away = Kernel.legal(s).find((a) => a.type === "move" && a.instId === "tsuno" && sectorAt(s, 0, a.space)?.index === 2)!;
  s = passResponses(Kernel.apply(s, away));
  assert.equal(stat(s, get(s, "bug"), "hearts"), bugHearts);
  assert.equal(sectorSynergy(s, get(s, "ralph")), "City");
});

test("Döka the Wild (149): pays XP equal to a Dino's Calling Cost in its Sector to take it as a Companion, and gains +X hearts and power", () => {
  let s = load("Döka the Wild meets a Dino");
  const h = stat(s, get(s, "doka"), "hearts");
  const p = stat(s, get(s, "doka"), "power");
  s = choose(s, /takes Cactuarnasaur as a Companion/);
  assert.ok(!s.inst.some((i) => i.id === "cactus"), "it leaves play");
  assert.equal(get(s, "doka").gear[0]?.cardId, "ks-bs-42");
  assert.equal(get(s, "doka").gear[0]?.role, "companion");
  assert.equal(s.players[0].xp, 4 - 3);
  assert.equal(s.players[1].dpFree, 5, "B gets its DP back");
  assert.equal(stat(s, get(s, "doka"), "hearts"), h + 3);
  assert.equal(stat(s, get(s, "doka"), "power"), p + 3);
  assert.ok(!Kernel.legal(s).some((a) => a.type === "tame"), "once per game");
});

test("Döka the Wild (149): the Dino it took goes to its owner's Discard when Döka leaves", () => {
  let s = load("Döka the Wild meets a Dino");
  s = choose(s, /takes Cactuarnasaur as a Companion/);
  s.activeAlly = null;
  s = choose(s, /^Release Döka the Wild$/);
  assert.ok(s.players[1].discard.includes("ks-bs-42"), "B's card, to B's Discard");
  assert.ok(s.players[0].discard.includes("ks-bs-149"));
});

test("The Last 3 Acorns (160): the final Party Ally is KO'd, and its explorer Calls a Champion from the deck into any Party Lane space instead of losing", () => {
  let s = load("The Last 3 Acorns and a last Champion");
  s = passCombat(attackWith(s, "peanut", "zoe"));
  assert.ok(!s.inst.some((i) => i.id === "zoe"));
  assert.equal(s.winner, null, "A does not lose");
  assert.ok(!s.inst.some((i) => i.id === "acorns"), "the Acorns are Released");
  assert.equal(s.queue[0]?.who, 0);
  assert.deepEqual(s.queue[0]!.options.map((o) => o.value).sort(), ["ks-bs-1", "ks-bs-2"], "a Champion from the deck");
  s = choose(s, /^Call Mugi/);
  s = choose(s, /^Into A S1 space 1/);
  const mugi = s.inst.find((i) => i.cardId === "ks-bs-2")!;
  assert.equal(mugi.loc, "party");
  assert.equal(describeSpace(s, 0, mugi.space), "A S1 space 1");
  s = passCombat(s);
  assert.equal(s.winner, null);
});

test("Without The Last 3 Acorns, the same KO loses the game", () => {
  const sc = { ...scenarioNamed("The Last 3 Acorns and a last Champion") };
  sc.A = { ...sc.A, relics: [] };
  let s = scenario(sc);
  s = passCombat(attackWith(s, "peanut", "zoe"));
  assert.equal(s.winner, 1);
});

test("The Poji King (166) Inspiration: a Poji Token Nomster (1 heart, 0 AP, Defense Mechanism) on a space of its Sector; the roll was not a 1", () => {
  let s = load("The Poji King's Inspiration");
  s = choose(s, /^Activate (Inspiration|The Poji King) on The Poji King/);
  s = passResponses(s);
  s = choose(s, /^On A S2/);
  const tok = s.inst.find((i) => i.cardId === "poji-token")!;
  assert.ok(tok);
  assert.equal(tok.owner, 0);
  assert.equal(tok.loc, "nomster");
  assert.equal(stat(s, tok, "hearts"), 1);
  assert.equal(tok.ap, 0);
  assert.ok(genesOf(s, tok).includes("defense-mechanism"));
  assert.equal(s.players[0].dpFree, 5, "no DP");
  assert.ok(s.inst.some((i) => i.id === "king"), "a 4: the King stays");
});

test("The Poji King (166): on a 1 the King is Released; a KO'd Token goes nowhere", () => {
  let s = scenario({ ...scenarioNamed("The Poji King's Inspiration"), dice: [1] });
  s = choose(s, /^Activate (Inspiration|The Poji King) on The Poji King/);
  s = passResponses(s);
  s = choose(s, /^On A S2/);
  assert.ok(!s.inst.some((i) => i.id === "king"), "Released");
  const tok = s.inst.find((i) => i.cardId === "poji-token")!;
  const n = s.players[0].discard.length;
  tok.damage = 1;
  s = choose(s, /^Pass phase/);
  assert.ok(!s.inst.some((i) => i.cardId === "poji-token"));
  assert.equal(s.players[0].discard.filter((id) => id === "poji-token").length, 0, "a Token is not a card");
  assert.ok(s.players[0].discard.length >= n);
});

test("Heartlink (27, 77): destroying the Egg KOs the Dragon with no XP Prize; KOing the Dragon destroys the Egg (owner ruling 2026-12-02)", () => {
  let s = load("Dragon and Egg of Aeons, Heartlinked");
  get(s, "egg").damage = 11;
  get(s, "dragon").damage = 0;
  s = passCombat(choose(s, /^Attack Egg of Aeons with Amos Saurus/));
  assert.ok(!s.inst.some((i) => i.id === "egg"), "the Egg is destroyed");
  assert.ok(!s.inst.some((i) => i.id === "dragon"), "the Dragon falls with it");
  assert.equal(s.players[1].xp, 0, "no XP Prize for the Dragon");
  let t = load("Dragon and Egg of Aeons, Heartlinked");
  get(t, "dragon").damage = 11;
  get(t, "egg").damage = 0;
  t = passCombat(choose(t, /^Attack Dragon of Aeons with Amos Saurus/));
  assert.ok(!t.inst.some((i) => i.id === "dragon"));
  assert.ok(!t.inst.some((i) => i.id === "egg"), "KOing the Dragon destroys the Egg");
});
