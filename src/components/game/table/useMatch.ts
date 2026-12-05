/**
 * One match at the table: the whole state lives here, the screen reads the human's view (K12) and each action's
 * events (K13). The other seat is the AI (A1), which plays at a pace a person can follow.
 */
import { autoStep } from "@/engine/autoplay";
import { decide, decider, setWeights, type AiNote, type Level, type Weights } from "@/engine/ai";
import { trainedWeights } from "@/data/training";
import { MatchLog } from "@/data/aiLog";
import { sfx, soundsFor } from "./audio";
import { logLine } from "@/engine/query";
import { describeAction } from "@/engine/debug";
import type { GameEvent } from "@/engine/journal";
import { Kernel } from "@/engine/kernel";
import type { GameAction, GameState } from "@/engine/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** A floating mark on the board from one event: damage, a heal, a KO, a die. */
export type Fx = { key: number; kind: "damage" | "heal" | "ko" | "roll" | "attack" | "gene" | "slayer"; target?: string; amount?: number; by?: string; cardId?: string; gene?: string };

/** An Event just played, shown large over the board for a moment (owner, 2026-12-05: "I didn't see that Tag Team was played"). */
export type Played = { key: number; who: 0 | 1; cardId: string };

/** How long a played Event stays up, and holds the AI's next move, at speed 1. */
const PLAYED_MS = 2600;

/** One line of what just happened, as the table tells it. */
export type Beat = { key: number; who: 0 | 1; text: string };

const SLOW: GameAction["type"][] = ["attack", "move", "call", "attach", "transform", "call_event", "call_relic", "activate", "sector_activate", "warp", "tame", "level_up"];

/**
 * `ai`: the other seat is the AI (A1). Without it both seats are people at one screen (P1, hot-seat): the human is
 * whoever decides, and nothing plays itself but a pass with nothing else to choose.
 */
export function useMatch(initial: () => GameState, human: 0 | 1 = 0, startPaused = false, ai = true, level: Level = "normal", watch = false) {
  const [state, setState] = useState(initial);
  // P2: the match as it began, so it can be saved as its start and its actions and replayed.
  const [start] = useState(() => state);
  const [history, setHistory] = useState<GameAction[]>([]);
  const [fx, setFx] = useState<Fx[]>([]);
  const [beats, setBeats] = useState<Beat[]>([]);
  // The AI's log: each of its decisions and why (owner, 2026-12-04).
  const [notes, setNotes] = useState<AiNote[]>([]);
  const [played, setPlayed] = useState<Played | null>(null);
  const holdUntil = useRef(0);
  const [paused, setPaused] = useState(startPaused);
  const [speed, setSpeed] = useState(1);
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const seq = useRef(0);
  // The full AI log, kept all the time (owner, 2026-12-04): every move, the AI's with its reasons, and the game's lines.
  const matchLog = useRef<MatchLog | null>(null);
  const pending = useRef<AiNote | null>(null);
  if (!matchLog.current && (ai || watch)) {
    const p = state.players;
    matchLog.current = new MatchLog({
      players: [p[0]?.name ?? "Explorer 1", p[1]?.name ?? "Explorer 2"],
      ai: watch ? `${level}, both seats` : `${level}, seat ${human === 0 ? 2 : 1}`,
      stage: ["", "Basics", "Sectors", "Full rules"][state.stage ?? 3] ?? "Full rules",
    });
  }
  // The weights trained on the /train page (read once the page is live), for the AI and for its fallback on the page.
  const weights = useRef<Partial<Record<1 | 2 | 3, Weights>>>({});
  useEffect(() => {
    weights.current = trainedWeights();
    for (const st of [1, 2, 3] as const) setWeights(st, weights.current[st] ?? null);
  }, []);
  // A3: the AI thinks in a worker (Hard looks ahead for about a second); on the page if no worker can start.
  const worker = useRef<Worker | null>(null);
  const asked = useRef(0);
  useEffect(() => {
    try {
      worker.current = new Worker(new URL("./aiWorker.ts", import.meta.url), { type: "module" });
    } catch {
      worker.current = null;
    }
    return () => worker.current?.terminate();
  }, []);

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
        if (e.type === "ko") return [{ key, kind: "ko", target: e.target, cardId: e.cardId }];
        if (e.type === "roll") return [{ key, kind: "roll", amount: e.value }];
        if (e.type === "attack") return [{ key, kind: "attack", target: e.target, by: e.attacker }];
        if (e.type === "gene") return [{ key, kind: "gene", target: e.who, gene: e.gene }];
        if (e.type === "slayer") return [{ key, kind: "slayer", target: e.target, by: e.by }];
        return [];
      });
      if (marks.length) {
        setFx((f) => [...f, ...marks]);
        const keys = new Set(marks.map((m) => m.key));
        setTimeout(() => setFx((f) => f.filter((m) => !keys.has(m.key))), 2200);
      }
      soundsFor(a.type === "call_event" ? null : a, seen, new Set(next.inst.filter((i) => i.loc === "boss").map((i) => i.id)), next.winner, human, cur.winner !== null, (id) => (next.inst.find((i) => i.id === id) ?? cur.inst.find((i) => i.id === id))?.cardId);
      if (a.type === "call_event") {
        sfx("event");
        const key = ++seq.current;
        setPlayed({ key, who, cardId: a.cardId });
        holdUntil.current = Date.now() + PLAYED_MS / speedRef.current;
        setTimeout(() => setPlayed((p) => (p?.key === key ? null : p)), PLAYED_MS / speedRef.current);
      }
      const did = describeAction(cur, a);
      const ml = matchLog.current;
      if (ml) {
        // The log lines this action added (the log keeps its last 80): as the human's seat may read them.
        let k = Math.min(cur.log.length, next.log.length);
        while (k > 0 && cur.log.slice(cur.log.length - k).join("\n") !== next.log.slice(0, k).join("\n")) k--;
        const added = next.log.slice(k).map((l) => logLine(l, human));
        const note = pending.current && pending.current.who === who ? pending.current : null;
        pending.current = null;
        ml.add({ turn: cur.turn, who: cur.players[who]?.name ?? `Explorer ${who + 1}`, did, note, events: added });
        if (next.winner !== null && cur.winner === null) ml.end(`${next.players[next.winner]?.name ?? "?"} wins on turn ${next.turn}.`);
      }
      if (a.type !== "pass_combat" && a.type !== "pass_response") {
        const text = did;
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
    // `watch`: the AI plays both seats (to watch the bots, and to soak-test the table).
    if ((who === human && !watch) || !ai) {
      // Nothing to decide: a combat step or a Response window with no Response to make.
      const only = legal.length === 1 ? legal[0]! : null;
      if (only && (only.type === "pass_combat" || only.type === "pass_response")) {
        const t = setTimeout(() => act(only), 250 / speed);
        return () => clearTimeout(t);
      }
      const auto = autoStep(state, legal);
      if (auto) {
        const t = setTimeout(() => act(auto), 450);
        return () => clearTimeout(t);
      }
      return;
    }
    // Ask the AI (in its worker when there is one), then play its answer at a readable pace.
    const id = ++asked.current;
    const started = Date.now();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const play = (a: GameAction | null, note?: AiNote | null) => {
      if (!a || id !== asked.current) return;
      if (note) {
        pending.current = note;
        if (!note.routine) setNotes((n) => [...n.slice(-199), note]);
      }
      const quick = !SLOW.includes(a.type);
      const busy = state.combat || state.window || state.stack.length;
      // A played Event stays up a moment before the AI moves on.
      const wait = Math.max(0, (busy ? 650 : quick ? 220 : 750) / speed - (Date.now() - started), holdUntil.current - Date.now());
      timer = setTimeout(() => {
        if (id === asked.current) act(a);
      }, wait);
    };
    const w = worker.current;
    if (w) {
      // A worker that never answers must not stall the match: after 6 s the page plays a Normal move itself.
      const fallback = setTimeout(() => {
        w.removeEventListener("message", onMsg);
        const d = decide("normal", state);
        play(d.action, d.note);
      }, 6000);
      const onMsg = (e: MessageEvent<{ id: number; action: GameAction | null; note: AiNote | null }>) => {
        if (e.data.id !== id) return;
        clearTimeout(fallback);
        w.removeEventListener("message", onMsg);
        if (e.data.action) play(e.data.action, e.data.note);
        else {
          const d = decide("normal", state);
          play(d.action, d.note);
        }
      };
      w.addEventListener("message", onMsg);
      w.postMessage({ id, level, state, budgetMs: 900, weights: weights.current });
      return () => {
        clearTimeout(fallback);
        w.removeEventListener("message", onMsg);
        if (timer) clearTimeout(timer);
        asked.current++;
      };
    }
    const d = decide(level === "hard" ? "normal" : level, state);
    play(d.action, d.note);
    return () => {
      if (timer) clearTimeout(timer);
      asked.current++;
    };
  }, [state, legal, human, act, paused, speed, ai, level, watch]);

  // Keep the log when the page is hidden or left mid-match.
  useEffect(() => {
    const save = () => matchLog.current?.save();
    const onHide = () => document.visibilityState === "hidden" && save();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", save);
      save();
    };
  }, []);

  const dismissPlayed = useCallback(() => {
    setPlayed(null);
    holdUntil.current = 0;
  }, []);

  return { aiLog: matchLog, played, dismissPlayed, state, start, view, legal, act, history, fx, beats, notes, turnOf, paused, setPaused, speed, setSpeed };
}
