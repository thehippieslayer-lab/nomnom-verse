import { Table } from "@/components/game/table/Table";
import { AMOS_BOSS, AMOS_DECK, AMOS_SECTORS, RALPH_BOSS, RALPH_DECK, RALPH_SECTORS } from "@/data/decks";
import { Kernel } from "@/engine/kernel";
import { scenario } from "@/engine/scenario";
import { SCENARIOS } from "@/engine/scenarios";
import { REGION, type RegionId } from "@/data/regions";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

/**
 * `/play?scenario=<name>` starts from a board in the scenario library instead of a new match; `stage=<region>` keeps
 * one region's backdrop (city, jungle, water, tundra, mountain, desert) instead of following the fighting; `seat=B` plays
 * the second seat (Amos in a new match), the AI the first; `paused=1` starts with the AI paused.
 */
export const Route = createFileRoute("/play")({
  component: Play,
  validateSearch: (search: Record<string, unknown>): { scenario?: string; stage?: RegionId; seat?: "A" | "B"; paused?: boolean } => ({
    ...(search.seat === "A" || search.seat === "B" ? { seat: search.seat } : {}),
    ...(search.paused === "1" || search.paused === 1 ? { paused: true } : {}),
    ...(typeof search.scenario === "string" ? { scenario: search.scenario } : {}),
    ...(typeof search.stage === "string" && REGION.has(search.stage as RegionId) ? { stage: search.stage as RegionId } : {}),
  }),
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
  const { scenario: named, stage, seat, paused } = Route.useSearch();
  const [seed, setSeed] = useState<number | null>(named ? null : 20260917);
  const sc = seed === null && named ? SCENARIOS.find((x) => x.name === named) : undefined;
  return (
    <Table
      key={seed ?? `scenario:${named}`}
      initial={() => (sc ? scenario(sc) : newMatch(seed ?? 20260917))}
      onNewGame={() => setSeed(Math.floor(Math.random() * 2 ** 31))}
      stage={stage}
      seat={seat === "B" ? 1 : 0}
      paused={paused}
    />
  );
}
