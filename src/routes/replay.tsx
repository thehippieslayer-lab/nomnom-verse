import { Playmat } from "@/components/game/Playmat";
import { Button } from "@/components/ui/button";
import "@/components/game/table/retro.css";
import { RegionBackdrop } from "@/components/game/table/RegionBackdrop";
import { isMatchRecord, recentMatches, type MatchRecord } from "@/data/matches";
import { describeAction } from "@/engine/debug";
import { Kernel } from "@/engine/kernel";
import type { GameState } from "@/engine/types";
import { logFor } from "@/engine/view";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

export const Route = createFileRoute("/replay")({ component: Replay });

/**
 * P2: a saved match, step by step. The kernel is deterministic: applying the saved actions to the saved start rebuilds
 * every moment exactly. If an action no longer applies (the rules changed, or a bug), the replay says where.
 */
function Replay() {
  const [recent, setRecent] = useState<MatchRecord[]>([]);
  const [rec, setRec] = useState<MatchRecord | null>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => setRecent(recentMatches()), []);

  // Every state of the match, from the start; it stops at the first action that does not apply.
  const states = useMemo(() => {
    if (!rec) return [] as GameState[];
    const out: GameState[] = [rec.start];
    let s = rec.start;
    for (let k = 0; k < rec.actions.length; k++) {
      try {
        const next = Kernel.apply(s, rec.actions[k]!);
        if (next === s) throw new Error("it changed nothing");
        out.push(next);
        s = next;
      } catch (e) {
        setTimeout(() => setProblem(`Action ${k + 1} (${JSON.stringify(rec.actions[k])}) does not replay: ${String((e as Error).message ?? e)}`));
        break;
      }
    }
    return out;
  }, [rec]);

  useEffect(() => {
    if (!playing) return;
    if (step >= states.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setStep((n) => n + 1), 450);
    return () => clearTimeout(t);
  }, [playing, step, states.length]);

  function open(r: MatchRecord) {
    setProblem(null);
    setRec(r);
    setStep(0);
  }
  async function openFile(f: File | undefined) {
    if (!f) return;
    try {
      const r = JSON.parse(await f.text());
      if (isMatchRecord(r)) open(r);
      else setProblem("That file is not a saved NomNom match.");
    } catch {
      setProblem("That file could not be read.");
    }
  }

  const s = states[step];
  const did = rec && step > 0 ? describeAction(states[step - 1]!, rec.actions[step - 1]!) : null;
  return (
    <div className="nn-retro flex h-dvh flex-col overflow-clip">
      <RegionBackdrop region="mountain" />
      <header className="nn-layer flex flex-wrap items-center gap-3 border-b-[3px] border-[#f3973a] bg-[#0f1730]/90 px-3 py-2">
        <p className="nn-chrome text-[14px] leading-none">REPLAY</p>
        <label className="nn-btn cursor-pointer" data-variant="ghost">
          Open a match file
          <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => openFile(e.target.files?.[0])} />
        </label>
        {recent.length > 0 && (
          <select className="border-2 border-[#f3973a] bg-[#0f1730] px-2 py-1 text-sm" value="" onChange={(e) => e.target.value && open(recent[Number(e.target.value)]!)}>
            <option value="">Saved on this device…</option>
            {recent.map((r, k) => (
              <option key={k} value={k}>
                {r.title} ({r.savedAt.slice(0, 16).replace("T", " ")})
              </option>
            ))}
          </select>
        )}
        <nav className="nn-pixel ml-auto flex gap-3 !text-[8px] text-[#f2c47a]">
          <Link to="/play">PLAY</Link>
          <Link to="/decks">DECKS</Link>
        </nav>
      </header>
      <div className="nn-layer flex min-h-0 flex-1 flex-col gap-2 p-2">
        {problem && <p className="nn-panel p-2 text-sm text-[#ffb08a]">{problem}</p>}
        {!rec && <p className="nn-panel p-4 text-sm">Open a saved match (Save on the table keeps one here and gives you its file). It plays back exactly, step by step.</p>}
        {rec && s && (
          <>
            <div className="nn-panel flex flex-wrap items-center gap-2 p-2">
              <Button variant="ghost" onClick={() => setStep(0)}>
                ⏮
              </Button>
              <Button variant="ghost" onClick={() => setStep((n) => Math.max(0, n - 1))}>
                ◀
              </Button>
              <Button onClick={() => setPlaying((v) => !v)}>{playing ? "Pause" : "Play"}</Button>
              <Button variant="ghost" onClick={() => setStep((n) => Math.min(states.length - 1, n + 1))}>
                ▶
              </Button>
              <Button variant="ghost" onClick={() => setStep(states.length - 1)}>
                ⏭
              </Button>
              <input type="range" min={0} max={states.length - 1} value={step} onChange={(e) => setStep(Number(e.target.value))} className="min-w-40 flex-1 accent-[#8bd448]" aria-label="Step" />
              <span className="tabular-nums text-sm">
                {step}/{states.length - 1}
              </span>
            </div>
            <p className="text-sm">
              <span className="text-muted">
                Turn {s.turn} · {s.phase.replace("_", " ")} ·{" "}
              </span>
              {did ?? "The start."}
              {s.winner !== null && <b className="ml-2 text-[#8bd448]">{s.players[s.winner]!.name} wins.</b>}
            </p>
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="flex min-h-0 items-start justify-center overflow-auto">
                <div className="flex flex-col gap-1" style={{ width: "min(100%, calc((100dvh - 230px) * 0.845))" }}>
                  <Playmat state={s} owner={1} flipped onInspect={() => undefined} />
                  <Playmat state={s} owner={0} flipped={false} onInspect={() => undefined} />
                </div>
              </div>
              <ul className="nn-panel min-h-0 overflow-auto p-2 text-xs">
                {logFor(s, null)
                  .slice(-60)
                  .reverse()
                  .map((l, k) => (
                    <li key={k} className="border-b border-white/5 py-0.5">
                      {l}
                    </li>
                  ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
