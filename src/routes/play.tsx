import { GameTable } from "@/components/game/GameTable";
import {
  HUNGER_BOSS,
  HUNGER_DECK,
  HUNGER_SECTORS,
  HUNTERS_BOSS,
  HUNTERS_DECK,
  HUNTERS_SECTORS,
} from "@/data/cards";
import { Kernel } from "@/engine/kernel";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/play")({ component: Play });

function Play() {
  const state = Kernel.create({
    seed: 20260917,
    names: ["Hunters", "Hunger"],
    decks: [[...HUNTERS_DECK], [...HUNGER_DECK]],
    sectors: [[...HUNTERS_SECTORS], [...HUNGER_SECTORS]],
    bosses: [HUNTERS_BOSS, HUNGER_BOSS],
  });
  return <GameTable initial={state} />;
}
