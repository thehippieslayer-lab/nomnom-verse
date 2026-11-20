import { DebugConsole } from "@/components/game/DebugConsole";
import {
  HUNGER_BOSS,
  HUNGER_DECK,
  HUNGER_SECTORS,
  HUNTERS_BOSS,
  HUNTERS_DECK,
  HUNTERS_SECTORS,
} from "@/data/cards";
import { pickAi } from "@/engine/ai";
import { Kernel } from "@/engine/kernel";
import type { GameAction } from "@/engine/types";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/debug")({ component: Debug });

function Debug() {
  const [state, setState] = useState(() =>
    Kernel.create({
      seed: 20260917,
      names: ["Hunters", "Hunger"],
      decks: [[...HUNTERS_DECK], [...HUNGER_DECK]],
      sectors: [[...HUNTERS_SECTORS], [...HUNGER_SECTORS]],
      bosses: [HUNTERS_BOSS, HUNGER_BOSS],
    }),
  );
  const [history, setHistory] = useState<GameAction[]>([]);

  function act(a: GameAction): boolean {
    const next = Kernel.apply(state, a);
    if (next === state) return false;
    setState(next);
    setHistory((h) => [...h, a]);
    return true;
  }

  function rival() {
    const a = pickAi(state);
    if (a) act(a);
  }

  return (
    <div className="min-h-dvh bg-[#16140f] text-[#e7e1d1]">
      <header className="flex items-center justify-between px-4 py-3">
        <p className="font-mono text-xs uppercase tracking-widest text-[#a39880]">NomNom engine</p>
        <Link to="/play" className="font-mono text-xs text-[#d7b56d]">
          Table
        </Link>
      </header>
      <DebugConsole state={state} history={history} onApply={act} onAi={rival} />
    </div>
  );
}
