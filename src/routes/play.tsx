import { Table } from "@/components/game/table/Table";
import { AMOS_BOSS, AMOS_DECK, AMOS_SECTORS, RALPH_BOSS, RALPH_DECK, RALPH_SECTORS } from "@/data/decks";
import { Kernel } from "@/engine/kernel";
import { scenario } from "@/engine/scenario";
import { SCENARIOS } from "@/engine/scenarios";
import { REGION, type RegionId } from "@/data/regions";
import { STARTER_DECKS, checkDeck, findDeck, type Deck } from "@/data/deckbook";
import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

/**
 * `/play?scenario=<name>` starts from a board in the scenario library instead of a new match; `stage=<region>` keeps
 * one region's backdrop (city, jungle, water, tundra, mountain, desert) instead of following the fighting; `seat=B` plays
 * the second seat (Amos in a new match), the AI the first; `paused=1` starts with the AI paused; `deck=<id>` plays one
 * of your decks (from /decks) and `vs=<id>` gives the AI one (a starter by default); `hotseat=1` is two people at one
 * screen, no AI (`vs` is then the second player's deck).
 */
export const Route = createFileRoute("/play")({
  component: Play,
  validateSearch: (search: Record<string, unknown>): { scenario?: string; stage?: RegionId; seat?: "A" | "B"; paused?: boolean; deck?: string; vs?: string; hotseat?: boolean } => ({
    ...(search.seat === "A" || search.seat === "B" ? { seat: search.seat } : {}),
    ...(typeof search.deck === "string" ? { deck: search.deck } : {}),
    ...(search.hotseat === "1" || search.hotseat === 1 ? { hotseat: true } : {}),
    ...(typeof search.vs === "string" ? { vs: search.vs } : {}),
    ...(search.paused === "1" || search.paused === 1 ? { paused: true } : {}),
    ...(typeof search.scenario === "string" ? { scenario: search.scenario } : {}),
    ...(typeof search.stage === "string" && REGION.has(search.stage as RegionId) ? { stage: search.stage as RegionId } : {}),
  }),
});

/** A short name for a deck at the table: the starters by their Champion, others by their own name. */
function seatName(d: Deck): string {
  return d.id === "starter-ralph" ? "Ralph" : d.id === "starter-amos" ? "Amos" : d.name.slice(0, 18);
}

/** A match: you play Ralph and the AI Amos, unless decks are chosen. Each new game shuffles with a new seed. */
function newMatch(seed: number, decks?: [Deck, Deck]) {
  if (decks) {
    return Kernel.create({
      seed,
      names: [seatName(decks[0]), seatName(decks[1])],
      decks: [[...decks[0].cards], [...decks[1].cards]],
      sectors: [[...decks[0].sectors], [...decks[1].sectors]],
      bosses: [decks[0].boss, decks[1].boss],
    });
  }
  return Kernel.create({
    seed,
    names: ["Ralph", "Amos"],
    decks: [[...RALPH_DECK], [...AMOS_DECK]],
    sectors: [[...RALPH_SECTORS], [...AMOS_SECTORS]],
    bosses: [RALPH_BOSS, AMOS_BOSS],
  });
}

function Play() {
  const { scenario: named, stage, seat, paused, deck, vs, hotseat } = Route.useSearch();
  // Decks live on this device: read them once the page is in the browser. Yours, and the AI's (a starter by default).
  const [chosen, setChosen] = useState<[Deck, Deck] | null>(null);
  useEffect(() => {
    if (!deck && !vs) return;
    const mine = findDeck(deck) ?? STARTER_DECKS[0]!;
    const theirs = findDeck(vs) ?? (mine.id === "starter-amos" ? STARTER_DECKS[0]! : STARTER_DECKS[1]!);
    if (checkDeck(mine).ok && checkDeck(theirs).ok) setChosen([mine, theirs]);
  }, [deck, vs]);
  const [seed, setSeed] = useState<number | null>(named ? null : 20260917);
  const sc = seed === null && named ? SCENARIOS.find((x) => x.name === named) : undefined;
  return (
    <Table
      key={`${seed ?? `scenario:${named}`}|${chosen ? chosen[0].id + chosen[1].id : ""}`}
      initial={() => (sc ? scenario(sc) : newMatch(seed ?? 20260917, chosen ?? undefined))}
      onNewGame={() => setSeed(Math.floor(Math.random() * 2 ** 31))}
      stage={stage}
      seat={seat === "B" ? 1 : 0}
      paused={paused}
      hotseat={hotseat}
    />
  );
}
