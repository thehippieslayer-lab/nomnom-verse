// A3: the AI thinking off the page, so the table never freezes while Hard (A2) looks ahead. It sends back its move and
// why (the AI log).
import { decide, type AiNote, type Level } from "@/engine/ai";
import type { GameAction, GameState } from "@/engine/types";

self.onmessage = (e: MessageEvent<{ id: number; level: Level; state: GameState; budgetMs?: number }>) => {
  const { id, level, state, budgetMs } = e.data;
  let action: GameAction | null = null;
  let note: AiNote | null = null;
  try {
    ({ action, note } = decide(level, state, budgetMs));
  } catch {
    action = null;
  }
  (self as unknown as Worker).postMessage({ id, action, note });
};
