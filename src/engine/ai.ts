import { Kernel } from "./kernel.ts";
import type { GameAction, GameState } from "./types.ts";

/** First legal that progresses. Not a rules player. */
export function pickAi(s: GameState): GameAction | null {
  const legal = Kernel.legal(s);
  if (!legal.length) return null;
  const prefer: GameAction["type"][] = [
    "roll_order",
    "choose_first",
    "keep_hand",
    "choose_starter",
    "ack_reveal",
    "attack",
    "move",
    "rest",
    "call",
    "attach",
    "pass_phase",
  ];
  for (const t of prefer) {
    const hit = legal.find((a) => a.type === t);
    if (hit) {
      if (t === "choose_first") return { type: "choose_first", player: 0 };
      return hit;
    }
  }
  return legal[0] ?? null;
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
