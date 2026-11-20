import { Button } from "@/components/ui/button";
import { DebugConsole } from "@/components/game/DebugConsole";
import { CARD_BY_ID, card } from "@/data/cards";
import { describeAction } from "@/engine/debug";
import { pickAi } from "@/engine/ai";
import { heartsLeft } from "@/engine/engine";
import { Kernel } from "@/engine/kernel";
import type { GameAction, GameState, Inst } from "@/engine/types";
import { useMemo, useState } from "react";

function Face({ id, className }: { id: string; className?: string }) {
  const c = CARD_BY_ID[id];
  if (!c) return null;
  return (
    <img
      src={c.art}
      alt={c.name}
      className={className}
      draggable={false}
      crossOrigin="anonymous"
    />
  );
}

function Mini({ inst }: { inst: Inst }) {
  const c = card(inst.cardId);
  const hp = heartsLeft(inst);
  const where = inst.space < 0 ? "Entrance" : `S${inst.space}`;
  return (
    <button type="button" className="relative w-16 overflow-hidden rounded-[8px] border border-line bg-raised">
      <Face id={c.id} className="block aspect-[5/7] w-full object-cover" />
      <span className="absolute left-0 right-0 top-0 bg-bg/80 px-1 py-0.5 text-[10px] tabular-nums">
        {where}
        {inst.resting ? " · rest" : ""}
        {inst.stunned ? " · stun" : ""}
      </span>
      <span className="absolute bottom-0 left-0 right-0 bg-bg/80 px-1 py-0.5 text-[10px] tabular-nums">
        {hp}♥ {inst.ap}AP
      </span>
    </button>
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
          <Lane
            title={`${p1.name} party`}
            inst={state.inst.filter((i) => i.owner === 1 && i.loc === "party")}
            onInspect={(id) => setInspect(id)}
          />
          <Lane
            title={`${p1.name} nomsters`}
            inst={state.inst.filter((i) => i.owner === 1 && i.loc === "nomster")}
            onInspect={(id) => setInspect(id)}
          />
          <div className="grid grid-cols-5 gap-2">
            {[...p1.sectors].reverse().map((id) => (
              <button key={id} type="button" onClick={() => setInspect(id)} className="overflow-hidden rounded-[12px] border border-line">
                <Face id={id} className="aspect-[5/7] w-full object-cover" />
              </button>
            ))}
          </div>
          <div className="flex justify-center gap-6">
            {state.inst
              .filter((i) => i.loc === "boss")
              .map((i) => (
                <button key={i.id} type="button" onClick={() => setInspect(i.cardId)} className="w-28 overflow-hidden rounded-[12px] border border-line">
                  <Face id={i.cardId} className="aspect-[5/7] w-full object-cover" />
                  <p className="bg-raised px-2 py-1 text-center text-xs tabular-nums">
                    {card(i.cardId).name} {heartsLeft(i)}♥
                  </p>
                </button>
              ))}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {p0.sectors.map((id) => (
              <button key={id} type="button" onClick={() => setInspect(id)} className="overflow-hidden rounded-[12px] border border-line">
                <Face id={id} className="aspect-[5/7] w-full object-cover" />
              </button>
            ))}
          </div>
          <Lane
            title={`${p0.name} nomsters`}
            inst={state.inst.filter((i) => i.owner === 0 && i.loc === "nomster")}
            onInspect={(id) => setInspect(id)}
          />
          <Lane
            title={`${p0.name} party`}
            inst={state.inst.filter((i) => i.owner === 0 && i.loc === "party")}
            onInspect={(id) => setInspect(id)}
          />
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
            {state.log.slice(-12).map((l, i) => (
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
            <p className="mt-3 font-medium">{card(inspect).name}</p>
            <p className="text-sm text-muted">
              {card(inspect).type}
              {card(inspect).pathfinder ? " · Pathfinder" : ""}
              {card(inspect).baseAP != null ? ` · AP ${card(inspect).baseAP}` : " · AP unset"}
            </p>
            {card(inspect).text && <p className="mt-2 text-sm">{card(inspect).text}</p>}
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

function Lane({
  title,
  inst,
  onInspect,
}: {
  title: string;
  inst: Inst[];
  onInspect: (id: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-xs uppercase tracking-wide text-muted">{title}</p>
      <div className="flex gap-2">
        {inst.length === 0 && <p className="text-sm text-subtle">Empty</p>}
        {inst.map((i) => (
          <div key={i.id} onClick={() => onInspect(i.cardId)}>
            <Mini inst={i} />
          </div>
        ))}
      </div>
    </div>
  );
}
