/**
 * One match at the table: the whole state lives here, the screen reads the human's view (K12) and each action's
 * events (K13). The other seat is the AI (A1), which plays at a pace a person can follow.
 */
import { decider, pickAi } from "@/engine/ai";
import { describeAction } from "@/engine/debug";
import type { GameEvent } from "@/engine/journal";
import { Kernel } from "@/engine/kernel";
import type { GameAction, GameState } from "@/engine/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** A floating mark on the board from one event: damage, a heal, a KO, a die. */
export type Fx = { key: number; kind: "damage" | "heal" | "ko" | "roll" | "attack"; target?: string; amount?: number; by?: string };

/** One line of what just happened, as the table tells it. */
export type Beat = { key: number; who: 0 | 1; text: string };

const SLOW: GameAction["type"][] = ["attack", "move", "call", "attach", "transform", "call_event", "call_relic", "activate", "sector_activate", "warp", "tame", "level_up"];

/**
 * `ai`: the other seat is the AI (A1). Without it both seats are people at one screen (P1, hot-seat): the human is
 * whoever decides, and nothing plays itself but a pass with nothing else to choose.
 */
export function useMatch(initial: () => GameState, human: 0 | 1 = 0, startPaused = false, ai = true) {
  const [state, setState] = useState(initial);
  // P2: the match as it began, so it can be saved as its start and its actions and replayed.
  const [start] = useState(() => state);
  const [history, setHistory] = useState<GameAction[]>([]);
  const [fx, setFx] = useState<Fx[]>([]);
  const [beats, setBeats] = useState<Beat[]>([]);
  const [paused, setPaused] = useState(startPaused);
  const [speed, setSpeed] = useState(1);
  const seq = useRef(0);

  const legal = useMemo(() => Kernel.legal(state), [state]);
  const view = useMemo(() => Kernel.view(state, human), [state, human]);
  const turnOf = state.winner === null && legal.length ? decider(state) : null;

  const current = useRef(state);
  current.current = state;

  const act = useCallback(
    (a: GameAction): boolean => {
      const cur = current.current;
      const who = decider(cur);
      let next: GameState;
      try {
        next = Kernel.apply(cur, a);
      } catch {
        return false;
      }
      if (next === cur) return false;
      current.current = next;
      setState(next);
      setHistory((h) => [...h, a]);
      // What the human may see of this action's events.
      const seen = Kernel.view(next, human).events ?? [];
      const marks = seen.flatMap((e: GameEvent): Fx[] => {
        const key = ++seq.current;
        if (e.type === "damage") return [{ key, kind: "damage", target: e.target, amount: e.amount }];
        if (e.type === "heal") return [{ key, kind: "heal", target: e.target, amount: e.amount }];
        if (e.type === "ko") return [{ key, kind: "ko", target: e.target }];
        if (e.type === "roll") return [{ key, kind: "roll", amount: e.value }];
        if (e.type === "attack") return [{ key, kind: "attack", target: e.target, by: e.attacker }];
        return [];
      });
      if (marks.length) {
        setFx((f) => [...f, ...marks]);
        const keys = new Set(marks.map((m) => m.key));
        setTimeout(() => setFx((f) => f.filter((m) => !keys.has(m.key))), 1600);
      }
      if (a.type !== "pass_combat" && a.type !== "pass_response") {
        const text = describeAction(cur, a);
        setBeats((b) => [...b.slice(-30), { key: ++seq.current, who, text }]);
      }
      return true;
    },
    [human],
  );

  // The AI's turn, and the human's moments with nothing to decide: played on their own, at a readable pace.
  useEffect(() => {
    if (state.winner !== null || !legal.length || paused) return;
    const who = decider(state);
    if (who === human || !ai) {
      // Nothing to decide: a combat step or a Response window with no Response to make.
      const only = legal.length === 1 ? legal[0]! : null;
      if (only && (only.type === "pass_combat" || only.type === "pass_response")) {
        const t = setTimeout(() => act(only), 250 / speed);
        return () => clearTimeout(t);
      }
      return;
    }
    const a = pickAi(state);
    if (!a) return;
    const quick = !SLOW.includes(a.type);
    // While a chain is open, slower: a person should see each Response and pass go by.
    const busy = state.combat || state.window || state.stack.length;
    const t = setTimeout(() => act(a), (busy ? 650 : quick ? 220 : 750) / speed);
    return () => clearTimeout(t);
  }, [state, legal, human, act, paused, speed, ai]);

  return { state, start, view, legal, act, history, fx, beats, turnOf, paused, setPaused, speed, setSpeed };
}
