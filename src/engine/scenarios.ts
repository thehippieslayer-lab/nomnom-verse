/**
 * Boards for testing interactions between cards, one conflict each. `interactions.test.ts` plays them;
 * the sandbox (/sandbox) loads them from its Scenario list. Add one per new card or new conflict:
 * put the cards where they meet, give the test the actions, and assert what the face or ruling says.
 */
import type { Scenario } from "./scenario.ts";

export const SCENARIOS: Scenario[] = [
  {
    name: "Volley from Above against a raised shield",
    about: "Zoe Branch Lvl.3 (6): Attack Damage is AOE to other Locals, Allies too (ruling 2026-12-02). Raise Shields pops on any damage (ruling 2026-12-02).",
    A: {
      party: [
        { card: "Zoe Branch", id: "zoe", level: 3, at: "B S1" },
        { card: "Mugi", id: "mugi", at: "B S1", shield: true },
        { card: "Ralph Branch", id: "ralph", at: "B S1" },
      ],
    },
    B: { party: [{ card: "Amos Saurus", id: "amos" }], nomsters: [{ card: "Peanut the Runt", id: "peanut", at: "B S1" }] },
  },
  {
    name: "Peanut destroys the Item holding Roland-1 up",
    about: "Peanut the Runt (23) ATTACK: d6 evens destroys an Item on the target. Roland-1 (136): +1 Heart per Item. A heart bonus ending at or under the damage KOs, no XP (ruling 2026-12-01).",
    turn: "B",
    phase: "nomster",
    dice: [2],
    A: { party: [{ card: "Roland-1", id: "roland", at: "B S1", damage: 7, shield: true, gear: ["Med-kit"] }, { card: "Ralph Branch", id: "ralph" }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }], nomsters: [{ card: "Peanut the Runt", id: "peanut", at: "B S1" }] },
  },
  {
    name: "Bugadon digs in Dino Mart while hurt",
    about: "Dino Mart (110): Dinos have +1 Heart while Local. Digger: ignores Regional Effects while Digging. Bugadon (40) is a Dino Digger with 2 Hearts. Dino Mart is Regional (ruling 2026-12-02).",
    turn: "B",
    phase: "nomster",
    A: { party: [{ card: "Ralph Branch", id: "ralph" }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }], nomsters: [{ card: "Bugadon", id: "bug", at: "B S2", damage: 2 }] },
  },
  {
    name: "Zara Deena leaves at Lvl.3 while 6 DP is held",
    about: "Zara Deena (13) Lvl.3: Your Max DP is now 6, only while she is in play at Lvl.3; DP held over the Maximum must be Released down to it (rulings 2026-12-02).",
    turn: "B",
    phase: "nomster",
    A: {
      party: [{ card: "Zara Deena", id: "zara", level: 3, at: "B S1", damage: 5 }, { card: "Ralph Branch", id: "ralph" }],
      nomsters: [{ card: "Cactuarnasaur", id: "cactus", at: "A S1" }, { card: "Molediga", id: "mole", at: "A S2" }, { card: "Bugadon", id: "bug", at: "A S3" }],
    },
    B: { party: [{ card: "Amos Saurus", id: "amos" }], nomsters: [{ card: "Peanut the Runt", id: "peanut", at: "B S1" }] },
  },
  {
    name: "Smoke Shell against a Nomster's Attack",
    about: "Smoke Shell (103): Release in Response to a Local Attack to Cancel it. Local is same Lane and Sector, so a Party's Smoke Shell answers enemy Nomsters (ruling 2026-12-01).",
    turn: "B",
    phase: "nomster",
    A: { party: [{ card: "Ralph Branch", id: "ralph", at: "B S1", gear: ["Smoke Shell"] }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }], nomsters: [{ card: "Peanut the Runt", id: "peanut", at: "B S1" }] },
  },
];

export const scenarioNamed = (name: string): Scenario => {
  const sc = SCENARIOS.find((x) => x.name === name);
  if (!sc) throw new Error(`no scenario "${name}"`);
  return sc;
};
