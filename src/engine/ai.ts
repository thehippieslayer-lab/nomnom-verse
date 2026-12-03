import { Kernel } from "./kernel.ts";
import type { GameAction, GameState } from "./types.ts";

/** First legal that progresses. Not a rules player. */
export function pickAi(s: GameState): GameAction | null {
  // The legal actions are the acting explorer's own; everything it weighs comes from its view (K12).
  const legal = Kernel.legal(s);
  s = Kernel.view(s, s.active);
  if (!legal.length) return null;
  const prefer: GameAction["type"][] = [
    "roll_order",
    "choose_first",
    "keep_hand",
    "choose_starter",
    "ack_reveal",
    "attack",
    "move",
    "declare_move",
    "rest",
    "call",
    "attach",
    "pass_phase",
  ];
  for (const t of prefer) {
    const hit = legal.find((a) => a.type === t && (a.type !== "move" || advances(s, a)) && (a.type !== "attack" || !ownRelic(s, a)));
    if (hit) {
      if (t === "choose_first") return { type: "choose_first", player: 0 };
      return hit;
    }
  }
  // Never throw a card away just because nothing better is on the list.
  return legal.find((a) => a.type !== "release") ?? legal[0] ?? null;
}

/** Either side may Attack a Relic, its owner included. This player leaves its own alone. */
function ownRelic(s: GameState, a: Extract<GameAction, { type: "attack" }>): boolean {
  const t = s.inst.find((x) => x.id === a.targetId);
  return t?.loc === "relic" && t.owner === s.active;
}

/** A Party member stepping toward the enemy Boss. Nomsters hold their ground. */
function advances(s: GameState, a: Extract<GameAction, { type: "move" }>): boolean {
  const i = s.inst.find((x) => x.id === a.instId);
  return i != null && i.loc === "party" && a.space > i.space;
}

export function aiUntilHuman(s: GameState, human: 0 | 1, cap = 40): GameState {
  let cur = s;
  for (let i = 0; i < cap; i++) {
    if (cur.winner !== null) break;
    if (cur.active === human && cur.phase !== "roll_order") break;
    if (cur.phase === "choose_first") break;
    const a = pickAi(cur);
    if (!a) break;
    const next = Kernel.apply(cur, a);
    if (next === cur) break;
    cur = next;
  }
  return cur;
}
