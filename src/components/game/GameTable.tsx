import { Button } from "@/components/ui/button";
import { DebugConsole } from "@/components/game/DebugConsole";
import { CARD_BY_ID, card } from "@/data/cards";
import { describeSpace, laneOf, laneSectors, type LaneSector } from "@/engine/board";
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

function Mini({ inst, state }: { inst: Inst; state: GameState }) {
  const c = card(inst.cardId);
  const hp = heartsLeft(state, inst);
  const where = inst.loc === "boss" ? "Boss" : inst.loc === "party" ? `P${inst.slot + 1}` : `N${inst.slot + 1}`;
  return (
    <button
      type="button"
      title={`${c.name}, ${describeSpace(state, laneOf(inst), inst.space)}`}
      className={`relative w-14 shrink-0 overflow-hidden rounded-[8px] border bg-raised sm:w-16 ${inst.owner === 0 ? "border-accent" : "border-danger"}`}
    >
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
          <Dungeon state={state} onInspect={(id) => setInspect(id)} />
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

/** The sector card files are portrait with the art lying sideways. Turn them to read across. */
function SectorFace({ id }: { id: string }) {
  const c = CARD_BY_ID[id];
  if (!c) return null;
  return (
    <span className="relative block aspect-[7/5] w-full overflow-hidden rounded-[8px] border border-line bg-raised">
      <img
        src={c.art}
        alt={c.name}
        draggable={false}
        crossOrigin="anonymous"
        className="absolute left-1/2 top-1/2 aspect-[5/7] w-[71.43%] max-w-none -translate-x-1/2 -translate-y-1/2 -rotate-90"
      />
    </span>
  );
}

function Cell({
  state,
  inst,
  spaces,
  first,
  onInspect,
  align,
}: {
  state: GameState;
  inst: Inst[];
  spaces: number;
  first: number;
  onInspect: (id: string) => void;
  align: "start" | "end";
}) {
  return (
    <div className={`flex min-h-16 flex-wrap items-center gap-1 ${align === "end" ? "justify-end" : "justify-start"}`}>
      {inst.map((i) => (
        <div key={i.id} onClick={() => onInspect(i.cardId)} className="flex flex-col items-center">
          <Mini inst={i} state={state} />
          {spaces > 1 && <span className="text-[10px] tabular-nums text-subtle">space {i.space - first + 1}</span>}
        </div>
      ))}
    </div>
  );
}

/**
 * Rulebook p.5. Ten Sectors in a line, the far explorer's Final Sector at the top and yours at
 * the bottom. Your Party walks up the left Lane; the far Party walks down the right one.
 */
function Dungeon({ state, onInspect }: { state: GameState; onInspect: (id: string) => void }) {
  const near = state.players[0]!;
  const far = state.players[1]!;
  const left = laneSectors(state, 0);
  const right = laneSectors(state, 1);
  const bodies = state.inst.filter((i) => i.loc === "party" || i.loc === "nomster" || i.loc === "boss");
  const inSector = (lane: 0 | 1, sec: LaneSector) =>
    bodies.filter((i) => laneOf(i) === lane && i.space >= sec.first && i.space < sec.first + sec.spaces);
  const waiting = (lane: 0 | 1) => bodies.filter((i) => laneOf(i) === lane && i.space < 0);
  const rows = [...left].reverse();
  return (
    <div className="mx-auto w-full max-w-xl">
      <div className="mb-2 grid grid-cols-[1fr_minmax(0,9rem)_1fr] items-end gap-2 text-[10px] uppercase tracking-wide text-muted sm:grid-cols-[1fr_11rem_1fr]">
        <span>{near.name} party lane ↑</span>
        <span className="text-center">{far.name}</span>
        <span className="text-right">↓ {far.name} party lane</span>
      </div>
      <div className="grid grid-cols-[1fr_minmax(0,9rem)_1fr] items-center gap-2 sm:grid-cols-[1fr_11rem_1fr]">
        <span />
        <span className="text-center text-[10px] uppercase tracking-wide text-subtle">Entrance</span>
        <Cell state={state} inst={waiting(1)} spaces={1} first={-1} onInspect={onInspect} align="end" />
      </div>
      {rows.map((sec) => {
        const mirror = right[right.length - 1 - sec.k]!;
        const owner = state.players[sec.owner]!;
        const edge = sec.k === 5;
        return (
          <div
            key={sec.k}
            className={`grid grid-cols-[1fr_minmax(0,9rem)_1fr] items-center gap-2 py-1 sm:grid-cols-[1fr_11rem_1fr] ${edge ? "mb-2 border-b border-line pb-3" : ""}`}
          >
            <Cell state={state} inst={inSector(0, sec)} spaces={sec.spaces} first={sec.first} onInspect={onInspect} align="end" />
            <button type="button" onClick={() => onInspect(sec.cardId)} className="relative block w-full">
              <SectorFace id={sec.cardId} />
              <span className="absolute left-1 top-1 rounded-[4px] bg-bg/80 px-1 text-[10px] tabular-nums">
                {owner.name} S{sec.index + 1}
              </span>
            </button>
            <Cell state={state} inst={inSector(1, mirror)} spaces={mirror.spaces} first={mirror.first} onInspect={onInspect} align="start" />
          </div>
        );
      })}
      <div className="grid grid-cols-[1fr_minmax(0,9rem)_1fr] items-center gap-2 sm:grid-cols-[1fr_11rem_1fr]">
        <Cell state={state} inst={waiting(0)} spaces={1} first={-1} onInspect={onInspect} align="end" />
        <span className="text-center text-[10px] uppercase tracking-wide text-subtle">Entrance</span>
        <span />
      </div>
      <p className="mt-2 text-center text-[10px] uppercase tracking-wide text-muted">{near.name}</p>
    </div>
  );
}
