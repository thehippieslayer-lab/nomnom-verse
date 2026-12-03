// A3: the AI thinking off the page, so the table never freezes while Hard (A2) looks ahead.
import { pickFor, type Level } from "@/engine/ai";
import type { GameState } from "@/engine/types";

self.onmessage = (e: MessageEvent<{ id: number; level: Level; state: GameState; budgetMs?: number }>) => {
  const { id, level, state, budgetMs } = e.data;
  let action = null;
  try {
    action = pickFor(level, state, budgetMs);
  } catch {
    action = null;
  }
  (self as unknown as Worker).postMessage({ id, action });
};
