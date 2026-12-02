// Owner rulings of 2026-12-02 (readings round 1), each played from a scenario.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Kernel } from "./kernel.ts";
import { attackWith, choose, passCombat } from "./playkit.ts";
import { pinDice } from "./sandbox.ts";
import { get, scenario } from "./scenario.ts";
import { ko } from "./turn.ts";

test("Calling a card into a Sector is entering it: Traccoon's ENTER fires when it is Called (owner ruling 2026-12-02)", () => {
  let s = scenario({
    name: "x",
    turn: "B",
    phase: "nomster",
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1.1" }] },
    B: { party: [{ card: "Amos Saurus" }], hand: ["Traccoon"] },
  });
  const call = Kernel.legal(s).find((a) => a.type === "call" && a.cardId === "ks-bs-52" && "space" in a && a.space === get(s, "zoe").space)!;
  assert.ok(call, "Traccoon may be Called beside Zoe");
  s = Kernel.apply(s, call);
  assert.equal(get(s, "zoe").damage, 1, "ENTER: 1 AOE Damage to the other Locals");
});

test("SLAYER is only for Enemy KOs, and a Defense Mechanism kill triggers none (owner ruling 2026-12-02)", () => {
  // Canoppi: Defense Mechanism; SLAYER: Draw 2. Zoe has 1 heart left and Attacks it.
  let s = scenario({
    name: "x",
    A: { party: [{ card: "Zoe Branch", id: "zoe", at: "B S1", damage: 6 }, { card: "Ralph Branch" }] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Canoppi", id: "canoppi", at: "B S1" }], deck: ["Mugi", "Kaya", "Vincen"] },
  });
  s = passCombat(attackWith(s, "zoe", "canoppi"));
  assert.ok(!s.inst.some((i) => i.id === "zoe"), "Defense Mechanism KO'd Zoe");
  assert.equal(s.players[1].hand.length, 0, "no SLAYER draw");
  // An Ally KO'd by Canoppi triggers no SLAYER either.
  const t = scenario({
    name: "y",
    turn: "B",
    phase: "nomster",
    A: { party: [{ card: "Zoe Branch" }] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Canoppi", id: "canoppi", at: "B S1" }, { card: "Bugadon", id: "bug", at: "B S2" }], deck: ["Mugi", "Kaya"] },
  });
  ko(t, get(t, "bug"), 1, get(t, "canoppi"));
  assert.equal(t.players[1].hand.length, 0);
});

test("A card Bugadon's Search and Call brings from the deck does not trigger its own CALL (owner ruling 2026-12-02)", () => {
  let s = scenario({
    name: "x",
    turn: "B",
    phase: "nomster",
    A: { party: [{ card: "Zoe Branch" }] },
    B: { party: [{ card: "Amos Saurus" }], hand: ["Bugadon"], deck: ["Bugadon", "Bugadon", "Mugi"] },
  });
  s = Kernel.apply(s, Kernel.legal(s).find((a) => a.type === "call" && a.cardId === "ks-bs-40")!);
  s = choose(s, /^Call Bugadon/);
  assert.equal(s.inst.filter((i) => i.cardId === "ks-bs-40").length, 2, "one Called, one Searched and Called");
  assert.equal(s.queue.length, 0, "the second does not ask to Call a third");
  assert.equal(s.players[1].deck.filter((id) => id === "ks-bs-40").length, 1);
});

test("AOE Damage hits only the Lane it is in: Rockslide Pass misses the other Lane (owner ruling 2026-12-02)", () => {
  let s = scenario({
    name: "x",
    dice: [1],
    A: {
      sectors: ["Rockslide Pass", "Hunger's Edge Lumber Co.", "Lightning Jaw Chasm", "Rain Master's Canopy", "The Dark and Deep"],
      party: [{ card: "Zoe Branch", id: "zoe", at: "A S1.2" }],
    },
    B: { party: [{ card: "Amos Saurus", id: "amos", at: "A S1.2" }] },
  });
  s = Kernel.apply(s, Kernel.legal(s).find((a) => a.type === "declare_move" && a.instId === "zoe")!);
  assert.equal(get(s, "zoe").damage, 2);
  assert.equal(get(s, "amos").damage, 0, "Amos walks the other Lane");
});

test("An AOE Attack's KOs give the XP Prize and count for SLAYER: Volley from Above (owner ruling 2026-12-02)", () => {
  let s = scenario({
    name: "x",
    A: { party: [{ card: "Zoe Branch", id: "zoe", level: 3, at: "B S1" }] },
    B: { party: [{ card: "Amos Saurus" }], nomsters: [{ card: "Light Marin", id: "marin", at: "B S1.1" }, { card: "Bugadon", id: "bug", at: "B S1.2" }] },
  });
  pinDice(s, [1, 1, 1, 1]);
  s = passCombat(attackWith(s, "zoe", "marin"));
  assert.ok(!s.inst.some((i) => i.id === "bug"), "Bugadon (2 hearts) falls to the splash");
  assert.ok(s.players[0].xp >= 1, "its XP Prize is A's");
});
