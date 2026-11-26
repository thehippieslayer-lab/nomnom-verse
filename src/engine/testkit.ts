// Shared helpers for engine tests. Not a test file itself.
import { AMOS_BOSS, AMOS_DECK, RALPH_BOSS, RALPH_DECK } from "../data/decks.ts";
import { Kernel } from "./kernel.ts";
import { d6 } from "./rng.ts";
import type { GameAction, GameState, Inst } from "./types.ts";

/** Belmonti's Arcanum: one space, City, no stat or gene effect. */
export const NEUTRAL = "ks-bs-108";

export function inst(p: Partial<Inst> & Pick<Inst, "id" | "cardId" | "owner">): Inst {
  return {
    loc: "party", slot: 0, space: 7, hearts: 6, damage: 0, ap: 3, resting: false, level: 0, stunned: false,
    attached: [], packed: [], attackedThisTurn: false, attacksDeclared: 0, enteredThisTurn: false, ...p,
  };
}

/**
 * A board of ten one-space neutral Sectors (`sector` to change them), in the Party phase of `atk`'s owner.
 * Space 7 is in the far half of Lane 0, where a Party meets enemy Nomsters. Each side gets a Party.
 */
export function fight(atk: Inst, def: Inst, sector = NEUTRAL): GameState {
  const s = Kernel.create({
    seed: 42,
    names: ["Ralph", "Amos"],
    decks: [RALPH_DECK.slice(), AMOS_DECK.slice()],
    sectors: [Array(5).fill(sector), Array(5).fill(sector)],
    bosses: [RALPH_BOSS, AMOS_BOSS],
  });
  s.phase = atk.loc === "nomster" ? "nomster" : "party";
  s.revealed = true;
  s.active = atk.owner;
  const bodies = [atk, def];
  if (atk.loc !== "party") bodies.push(inst({ id: "p0", cardId: "ks-bs-1", owner: atk.owner, space: 0, ap: 0 }));
  if (def.loc !== "party") bodies.push(inst({ id: "p1", cardId: "ks-bs-1", owner: def.owner, space: 0, ap: 0 }));
  s.inst = bodies;
  return s;
}

/** Make the next dice of this match show `faces` in order. */
export function pinDice(s: GameState, ...faces: number[]): void {
  for (let n = 0; n < 20000; n++) {
    if (faces.every((f, k) => d6(s.seed, n + k) === f)) {
      s.dice = n;
      return;
    }
  }
  throw new Error("no such run of dice for this seed");
}

/** Apply, failing loudly if the action was not legal. */
export function act(s: GameState, a: GameAction): GameState {
  const next = Kernel.apply(s, a);
  if (next === s) throw new Error("illegal: " + JSON.stringify(a));
  return next;
}

/** Declare an Attack and pass every window until combat ends or a decision waits. */
export function attack(s: GameState, atk: string, target: string): GameState {
  let x = act(s, { type: "attack", instId: atk, targetId: target });
  while (x.combat && !x.queue.length) x = act(x, { type: "pass_combat" });
  return x;
}

export const by = (s: GameState, id: string): Inst | undefined => s.inst.find((i) => i.id === id);
