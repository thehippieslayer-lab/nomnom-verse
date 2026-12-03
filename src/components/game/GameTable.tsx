import { Button } from "@/components/ui/button";
import { DebugConsole } from "@/components/game/DebugConsole";
import { CARD_BY_ID, card } from "@/data/cards";
import { Playmat } from "@/components/game/Playmat";
import { FaceText } from "@/components/game/FaceText";
import { describeAction } from "@/engine/debug";
import { pickAi } from "@/engine/ai";
import { Kernel } from "@/engine/kernel";
import { logFor } from "@/engine/view";
import type { GameAction, GameState } from "@/engine/types";
import { useMemo, useState } from "react";

function Face({ id, className }: { id: string; className?: string }) {
  const c = CARD_BY_ID[id];
  if (!c) return null;
  return (
    <img
      src={c.art}
      alt={c.label ?? c.name}
      className={className}
      draggable={false}
      crossOrigin="anonymous"
    />
  );
}

export function GameTable({ initial }: { initial: GameState }) {
  const [state, setState] = useState(initial);
  const [history, setHistory] = useState<GameAction[]>([]);
  const [debug, setDebug] = useState(false);
  const [inspect, setInspect] = useState<string | null>(null);
  const legal = useMemo(() => Kernel.legal(state), [state]);
  const human = 0;

  function act(a: GameAction): boolean {
    const next = Kernel.apply(state, a);
    if (next === state) return false;
    setState(next);
    setHistory((h) => [...h, a]);
    return true;
  }

  function rivalStep() {
    const a = pickAi(state);
    if (a) act(a);
  }

  const p0 = state.players[0]!;
  const p1 = state.players[1]!;

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-fg">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted">NomNom Verse</p>
          <p className="text-sm tabular-nums">
            Turn {state.turn || "—"} · {state.phase.replace("_", " ")} · {state.players[state.active]!.name}
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm tabular-nums text-muted">
          <span>
            {p0.name} XP {p0.xp}/{5} DP {p0.dpFree}
          </span>
          <span>
            {p1.name} XP {p1.xp}/{5} DP {p1.dpFree}
          </span>
          <Button variant="ghost" onClick={() => setDebug((v) => !v)}>
            {debug ? "Hide debug" : "Debug"}
          </Button>
        </div>
      </header>

      <div className="grid flex-1 gap-4 p-4 lg:grid-cols-[1fr_220px]">
        <div className="flex flex-col gap-4">
          {/* Two playmats end to end (rulebook p.5): the far explorer's turned to face them. */}
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-1">
            <Playmat state={state} owner={1} flipped onInspect={setInspect} />
            <Playmat state={state} owner={0} flipped={false} onInspect={setInspect} />
          </div>
          <div>
            <p className="mb-2 text-xs uppercase tracking-wide text-muted">Hand</p>
            <div className="flex flex-wrap gap-2">
              {p0.hand.map((id, n) => (
                <button key={id + n} type="button" onClick={() => setInspect(id)} className="w-16 overflow-hidden rounded-[8px] border border-line">
                  <Face id={id} className="aspect-[5/7] w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <aside className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4">
          <p className="text-xs uppercase tracking-wide text-muted">Legal</p>
          <div className="flex max-h-[50vh] flex-col gap-2 overflow-auto">
            {legal.map((a, i) => (
              <Button key={i} variant={a.type === "pass_phase" ? "ghost" : "primary"} onClick={() => act(a)}>
                {describeAction(state, a)}
              </Button>
            ))}
            {legal.length === 0 && <p className="text-sm text-muted">No actions.</p>}
          </div>
          {state.active !== human && state.winner === null && (
            <Button variant="ghost" onClick={rivalStep}>
              Rival acts
            </Button>
          )}
          {state.winner !== null && (
            <p className="text-lg font-medium">{state.players[state.winner]!.name} wins.</p>
          )}
          <ul className="mt-auto max-h-40 overflow-auto text-xs text-muted">
            {logFor(state, human).slice(-12).map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </aside>
      </div>

      {debug && <DebugConsole state={state} history={history} onApply={act} onAi={rivalStep} />}

      {inspect && CARD_BY_ID[inspect] && (
        <div
          className="fixed inset-0 z-20 flex items-center justify-center bg-bg/80 p-6"
          onClick={() => setInspect(null)}
        >
          <div className="max-h-[90dvh] max-w-md overflow-auto rounded-[20px] border border-line bg-surface p-4" onClick={(e) => e.stopPropagation()}>
            <Face id={inspect} className="w-full rounded-[12px]" />
            <p className="mt-3 font-medium">{card(inspect).label ?? card(inspect).name}</p>
            <p className="text-sm text-muted">
              {card(inspect).type}
              {card(inspect).pathfinder ? " · Pathfinder" : ""}
              {card(inspect).baseAP != null ? ` · AP ${card(inspect).baseAP}` : " · AP unset"}
            </p>
            <FaceText cardId={inspect} fallback={card(inspect).text} />
            {card(inspect).ask.length > 0 && (
              <p className="mt-2 text-sm text-danger">ASK {card(inspect).ask.join(", ")}</p>
            )}
            <Button className="mt-4 w-full" variant="ghost" onClick={() => setInspect(null)}>
              Close
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
