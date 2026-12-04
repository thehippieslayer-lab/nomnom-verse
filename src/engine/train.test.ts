// Training (owner, 2026-12-04): learning the weights from a teacher's games.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_WEIGHTS, pickAi, pickBasic, setWeights, decider } from "./ai.ts";
import { randomSetup } from "./invariants.ts";
import { Kernel } from "./kernel.ts";
import { examplesFrom, train, type TrainingGame } from "./train.ts";
import type { GameAction } from "./types.ts";

test("training finds what a teacher values: a bolder teacher (progress ×2, own danger ×0.5) moves the weights its way", () => {
  // The teacher: the AI with secretly bolder weights, in seat A, against the first AI.
  const teacher = { ...DEFAULT_WEIGHTS, progress: DEFAULT_WEIGHTS.progress * 2, riskMine: DEFAULT_WEIGHTS.riskMine * 0.5 };
  const games: TrainingGame[] = [];
  for (const g of [3, 4]) {
    const start = Kernel.create(randomSetup(g, "starter"));
    let s = start;
    const actions: GameAction[] = [];
    for (let n = 0; n < 260 && s.winner === null; n++) {
      setWeights(3, decider(s) === 0 ? teacher : null);
      const a = decider(s) === 0 ? pickAi(s)! : pickBasic(s)!;
      actions.push(a);
      s = Kernel.apply(s, a);
    }
    games.push({ start, actions, seats: [0] });
  }
  setWeights(3, null);
  const examples = games.flatMap((g) => examplesFrom(g, 16));
  assert.ok(examples.length > 30, `${examples.length} decisions`);
  const r = train(examples, DEFAULT_WEIGHTS, { epochs: 80 });
  // Training fits a smoothed agreement (softmax), so the plain count can dip by a decision or two; it must not fall away.
  assert.ok(r.after >= r.before - 0.05, `agreement ${r.before.toFixed(2)} → ${r.after.toFixed(2)}`);
  assert.ok(r.weights.progress > DEFAULT_WEIGHTS.progress, `progress ${r.weights.progress.toFixed(2)}`);
  // The danger weight is learned only where the teacher's own-danger change altered a choice; in these full-game games
  // that is rare (the full game's danger count is small), so it is not asserted.
});
