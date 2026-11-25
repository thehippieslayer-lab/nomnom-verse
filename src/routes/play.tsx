import { GameTable } from "@/components/game/GameTable";
import {
  AMOS_BOSS,
  AMOS_DECK,
  AMOS_SECTORS,
  RALPH_BOSS,
  RALPH_DECK,
  RALPH_SECTORS,
} from "@/data/decks";
import { Kernel } from "@/engine/kernel";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/play")({ component: Play });

function Play() {
  const state = Kernel.create({
    seed: 20260917,
    names: ["Ralph", "Amos"],
    decks: [[...RALPH_DECK], [...AMOS_DECK]],
    sectors: [[...RALPH_SECTORS], [...AMOS_SECTORS]],
    bosses: [RALPH_BOSS, AMOS_BOSS],
  });
  return <GameTable initial={state} />;
}
