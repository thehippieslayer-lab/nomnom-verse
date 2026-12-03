import { Table } from "@/components/game/table/Table";
import { AMOS_BOSS, AMOS_DECK, AMOS_SECTORS, RALPH_BOSS, RALPH_DECK, RALPH_SECTORS } from "@/data/decks";
import { Kernel } from "@/engine/kernel";
import { scenario } from "@/engine/scenario";
import { SCENARIOS } from "@/engine/scenarios";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

/** `/play?scenario=<name>` starts from a board in the scenario library instead of a new match. */
export const Route = createFileRoute("/play")({
  component: Play,
  validateSearch: (search: Record<string, unknown>): { scenario?: string } => (typeof search.scenario === "string" ? { scenario: search.scenario } : {}),
});

/** A starter match: you play Ralph, the AI plays Amos. Each new game shuffles with a new seed. */
function newMatch(seed: number) {
  return Kernel.create({
    seed,
    names: ["Ralph", "Amos"],
    decks: [[...RALPH_DECK], [...AMOS_DECK]],
    sectors: [[...RALPH_SECTORS], [...AMOS_SECTORS]],
    bosses: [RALPH_BOSS, AMOS_BOSS],
  });
}

function Play() {
  const { scenario: named } = Route.useSearch();
  const [seed, setSeed] = useState<number | null>(named ? null : 20260917);
  const sc = seed === null && named ? SCENARIOS.find((x) => x.name === named) : undefined;
  return (
    <Table
      key={seed ?? `scenario:${named}`}
      initial={() => (sc ? scenario(sc) : newMatch(seed ?? 20260917))}
      onNewGame={() => setSeed(Math.floor(Math.random() * 2 ** 31))}
    />
  );
}
