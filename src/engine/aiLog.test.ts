// The AI log, kept all the time (owner, 2026-12-04: "a full log of what the AI player does and why, all the time").
import assert from "node:assert/strict";
import { test } from "node:test";
import { MatchLog } from "../data/aiLog.ts";
import { decide, decider } from "./ai.ts";
import { describeAction } from "./debug.ts";
import { randomSetup } from "./invariants.ts";
import { Kernel } from "./kernel.ts";

test("every AI decision gets a note, and the match log holds every move with its reasons", () => {
  let s = Kernel.create({ ...randomSetup(3, "starter"), stage: 1 });
  const log = new MatchLog({ players: [s.players[0].name, s.players[1].name], ai: "normal, both seats", stage: "Basics" });
  let moves = 0;
  let weighed = 0;
  while (s.winner === null && moves < 150) {
    const who = decider(s);
    const d = decide("normal", s);
    assert.ok(d.action, "the AI always has a move while the game goes on");
    assert.ok(d.note && d.note.why.length > 0, "every decision says why, routine ones too");
    if (!d.note!.routine) weighed++;
    const next = Kernel.apply(s, d.action!);
    log.add({ turn: s.turn, who: s.players[who].name, did: describeAction(s, d.action!), note: d.note, events: next.log.slice(-1) });
    s = next;
    moves++;
  }
  const text = log.text();
  assert.equal(text.split("\n").filter((l) => /^- /.test(l)).length, moves, "one line a move");
  assert.ok(weighed > 0 && (text.match(/Why: /g) ?? []).length === weighed, "each weighed move gives its reasons");
  assert.match(text, /Passed over: /);
});
