/**
 * A1: the heuristic player. It reads only its view (K12): its own hand, the board, the counts, never the other hand,
 * the decks' order or the dice seed.
 *
 * For each legal action it plays the action forward on a copy of its view, with dice of its own (a seed it makes up,
 * so the real rolls stay unknown), until the position is quiet again: the Attack resolved, the Response window shut,
 * the "may" answered. Then it scores the position (`evaluate`) and takes the best. Inside that play-forward, its own
 * further decisions are made the same way one level down; the other explorer passes and takes the first option.
 *
 * The score: a won or lost match; each card in play, for its Power, hearts left, level and gear; a Party member's
 * progress toward the enemy Boss (worth more as the match goes on, so two careful players do not stand off for ever);
 * the Bosses' hearts; XP, free DP and cards in hand; and the risk of standing where an enemy can Attack.
 *
 * Tuned against the first AI (`pickBasic`) with `scripts/ai-match.ts`. Simpler scores beat cleverer ones there: a
 * version that counted each enemy's AP and valued damage as a share of hearts lost more games, not fewer.
 */
import { bossSpace } from "./board.ts";
import { Kernel } from "./kernel.ts";
import { card } from "../data/cards.ts";
import { currentHearts, isChampion, powerOf, rival } from "./query.ts";
import { targets } from "./reach.ts";
import { PARTY_SLOTS, type GameAction, type GameState, type Inst } from "./types.ts";
import { HIDDEN } from "./view.ts";

/** Who answers the next action: the front decision's explorer, else the active one (Response windows pass it). */
export function decider(s: GameState): 0 | 1 {
  return s.queue.length ? s.queue[0]!.who : s.active;
}

const BODY = new Set<Inst["loc"]>(["party", "nomster", "boss"]);

/** Nothing is half done: no decision, window, Attack, Move or trigger waiting. */
function quiet(s: GameState): boolean {
  return !s.queue.length && !s.window && !s.combat && !s.moving && !s.stack.length;
}

/** What walking the whole Lane to the enemy Boss is worth to a Party member. */
const PROGRESS = 6;
/** Turns over which the worth of progress doubles. */
const URGENCY = 20;

/**
 * Cards in hand: a card it knows is worth a little more than an unknown one (a card drawn in the play-forward, or the
 * other hand), and a Champion more while the Party has room for it.
 */
function handValue(s: GameState, who: 0 | 1, hand: string[]): number {
  const room = s.inst.filter((i) => i.owner === who && i.loc === "party").length < PARTY_SLOTS;
  let v = 0;
  for (const id of hand) v += id === HIDDEN ? 0.9 : room && isChampion(card(id)) ? 1.6 : 1.1;
  return v;
}

/** Switches for measuring one version of the AI against another (scripts/ai-match.ts); play uses the defaults. */
export const TUNE = { gearByCost: true, plan: true, lasting: true };

/**
 * What a card's Items are worth to it. An Item's printed lines often pay later (a heal on Rest, a Food's Release), which
 * one move of looking ahead cannot see: so an equipped Item counts for a little more than the XP it cost. Then calling
 * it is worth doing, and a Food is Released only when what it gives beats that.
 */
function gearWorth(i: Inst): number {
  if (!TUNE.gearByCost) return 2 * i.gear.length;
  let v = 0;
  for (const g of i.gear) v += g.cardId === HIDDEN ? 2 : 1.3 + 1.25 * (card(g.cardId).callingCost ?? 0);
  return v;
}

/** The position as `me` sees it: higher is better for `me`. */
export function evaluate(s: GameState, me: 0 | 1): number {
  if (s.winner !== null) return s.winner === me ? 1e5 : -1e5;
  let score = 0;
  // The board without what ends with the turn: "+3 power until the end of turn" is worth what is done with it this turn
  // (an Attack, which the play-forward makes), not a stronger card. Counting it as one had the AI spend AP on Charge Up
  // and then Rest.
  const fleeting = TUNE.lasting && s.effects.some((e) => e.until === "end-of-turn" || e.until === "this-attack");
  const calm = fleeting ? { ...s, effects: s.effects.filter((e) => e.until !== "end-of-turn" && e.until !== "this-attack") } : s;
  const value = new Map<string, number>();
  for (const i of s.inst) {
    if (!BODY.has(i.loc)) continue;
    const sign = i.owner === me ? 1 : -1;
    const hl = Math.max(0, currentHearts(s, i));
    let v: number;
    if (i.loc === "boss") v = 4 * hl;
    else if (i.loc === "party") {
      v = 14 + 3 * i.level + 1.5 * powerOf(calm, i) + 1.2 * hl + gearWorth(i);
      const end = bossSpace(s, rival(i.owner));
      // It counts for more as the match goes on, so a standoff breaks.
      v += (PROGRESS * (1 + s.turn / URGENCY) * (i.space + 1)) / Math.max(1, end + 1);
      if (i.resting) v -= 0.5;
    } else v = 5 + 1.2 * powerOf(calm, i) + 0.8 * hl + i.gear.length;
    value.set(i.id, v);
    score += sign * v;
  }
  for (const p of s.players) {
    const sign = p.id === me ? 1 : -1;
    score += sign * (1.2 * p.xp + 0.6 * p.dpFree + handValue(s, p.id, p.hand));
  }
  // Threat: the Power each card could bring on what it can Attack from where it stands. A card that would be KO'd counts
  // as half lost. The explorer who moves next weighs more: the other side's threat on `me` most while it is their turn.
  const threat = new Map<string, number>();
  for (const e of s.inst) {
    if ((e.loc !== "party" && e.loc !== "nomster" && e.loc !== "boss") || currentHearts(s, e) <= 0 || e.digging) continue;
    // This turn's bonuses count only for a card that can still Attack this turn.
    const now = e.owner === s.active && e.ap > 0 && !e.resting ? s : calm;
    for (const t of targets(now, e)) if (BODY.has(t.loc)) threat.set(t.id, (threat.get(t.id) ?? 0) + powerOf(now, e, t));
  }
  for (const [id, thr] of threat) {
    const t = s.inst.find((x) => x.id === id)!;
    const hl = currentHearts(s, t);
    const mine = t.owner === me;
    const w = mine ? (s.active === me ? 0.8 : 1) : s.active === me ? 0.5 : 0.3;
    const lost = t.loc === "boss" ? Math.min(thr, hl) * 4 : thr >= hl ? 0.5 * (value.get(id) ?? 0) : 0.4 * thr;
    score -= (mine ? 1 : -1) * w * lost;
  }
  return score;
}

type Rng = () => number;

function rngFrom(seed: number): Rng {
  let x = seed | 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

function tryApply(s: GameState, a: GameAction): GameState | null {
  try {
    return Kernel.apply(s, a);
  } catch {
    return null;
  }
}

/** Play on until the position is quiet; `me` decides with `depth` more levels of look, the other passes. */
function settle(s: GameState, me: 0 | 1, depth: number): GameState {
  for (let n = 0; n < 40; n++) {
    if (s.winner !== null || quiet(s)) return s;
    // A decision the view hides (the other explorer's, pending before this one): stop here.
    if (s.queue.length && s.queue[0]!.then.do === "hidden") return s;
    let legal: GameAction[];
    try {
      legal = Kernel.legal(s);
    } catch {
      return s;
    }
    if (!legal.length) return s;
    let a: GameAction | undefined = legal.find((x) => x.type === "pass_combat" || x.type === "pass_response");
    if (decider(s) === me && depth > 0 && (s.queue.length || s.moving)) a = best(s, legal, me, depth - 1, null).action;
    const next = tryApply(s, a ?? legal[0]!);
    if (!next || next === s) return s;
    s = next;
  }
  return s;
}

/** Actions whose result rides on a die, sampled more than once. */
function dicey(a: GameAction): boolean {
  return a.type === "attack" || a.type === "activate" || a.type === "sector_activate" || a.type === "call_event";
}

/**
 * A card that acts can still Rest afterwards (Rest is an explorer ability, p.15): a Move or an Attack is worth at least
 * what it is worth followed by that card's Rest. Without this the AI compared "Move" with "Rest now" and Rested in
 * place, stopping short of an Enemy it could walk past (owner, 2026-12-03: a Digging Nomster never holds it up).
 */
function restAfter(s: GameState, a: GameAction, me: 0 | 1): number {
  if (!("instId" in a) || a.type === "rest" || s.winner !== null || !quiet(s) || decider(s) !== me) return -Infinity;
  let legal: GameAction[];
  try {
    legal = Kernel.legal(s);
  } catch {
    return -Infinity;
  }
  const rest = legal.find((x) => x.type === "rest" && x.instId === a.instId);
  const next = rest && tryApply(s, rest);
  return next ? evaluate(settle(next, me, 0), me) : -Infinity;
}

/** A small cost on doing something rather than moving on, so equal positions end the phase instead of churning. */
const BUSY = 0.05;

function best(s: GameState, legal: GameAction[], me: 0 | 1, depth: number, rng: Rng | null): { action: GameAction; score: number } {
  let top: { action: GameAction; score: number } | null = null;
  for (const { action, score } of scored(s, legal, me, depth, rng)) if (!top || score > top.score) top = { action, score };
  return top ?? { action: legal[0]!, score: -Infinity };
}

function scored(s: GameState, legal: GameAction[], me: 0 | 1, depth: number, rng: Rng | null): { action: GameAction; score: number }[] {
  const out: { action: GameAction; score: number; after: GameState | null; base: number }[] = [];
  const plan = !!rng && TUNE.plan;
  for (const a of legal) {
    const runs = rng && dicey(a) ? 3 : 1;
    let sum = 0;
    let ok = 0;
    let after: GameState | null = null;
    let base = 0;
    for (let r = 0; r < runs; r++) {
      let from = s;
      if (rng) {
        from = { ...s, seed: Math.floor(rng() * 2 ** 31) };
      }
      const next = tryApply(from, a);
      if (!next) continue;
      const end = settle(next, me, depth);
      // Whatever a card does, it can Rest after: every line of play is weighed as if it ends that way.
      const e = Math.max(evaluate(end, me), restAfter(end, a, me));
      if (!after) {
        after = end;
        base = e;
      }
      sum += e;
      ok++;
    }
    if (!ok) continue;
    out.push({ action: a, score: sum / ok - (a.type === "pass_phase" ? 0 : BUSY), after, base });
  }
  if (plan) {
    // The second step, for the moves worth it: the best few as they stand, and every move that sets another up.
    const order = out.filter((o) => o.action.type !== "pass_phase" && o.score > -1e4).sort((x, y) => y.score - x.score);
    const chosen = new Set(order.slice(0, PLAN_TOP));
    for (const o of order) if (chosen.size < PLAN_MAX && SETUP.has(o.action.type)) chosen.add(o);
    for (const o of chosen) {
      if (!o.after || o.action.type === "pass_phase") continue;
      const follow = bestFollow(o.after, o.action, me, rng!);
      // What the follow-up adds to the position this move led to (the same roll of the dice for both).
      // A step that only comes before another has to earn its place: otherwise a pointless first step (an Item swapped
      // to packed and back) borrows the worth of the move after it.
      if (follow - PLAN_STEP > o.base) o.score += follow - PLAN_STEP - o.base;
    }
  }
  return out;
}

/** How many of the best first moves get a second step, and how many moves in all (the set-up moves fill the rest). */
const PLAN_TOP = 5;
const PLAN_MAX = 10;
/** What a two-step plan must beat its first step by. */
const PLAN_STEP = 0.3;
/** Moves that do little by themselves and much for the move after: an Item, a Food Released, a level, a place to stand. */
const SETUP = new Set<GameAction["type"]>(["attach", "release", "activate", "sector_activate", "call_event", "level_up", "transform", "swap", "dig", "move", "warp"]);

/**
 * A turn is a plan, not one move: the worth of a move includes the best move it sets up. A Food Released for its Power
 * and then the Attack, an Item called and then the Rest its line answers, a Move and then the Attack from there, an
 * Attack and then the Rest. The rules engine plays both steps, so this reads what the cards do from the cards.
 * Returns the best position a second move reaches, or -Infinity when there is none to make.
 */
function bestFollow(s: GameState, first: GameAction, me: 0 | 1, rng: Rng): number {
  if (s.winner !== null || !quiet(s) || decider(s) !== me || s.active !== me) return -Infinity;
  let legal: GameAction[];
  try {
    legal = Kernel.legal(s);
  } catch {
    return -Infinity;
  }
  const mover = "instId" in first ? first.instId : null;
  // The card the first move was about: only its own next move counts. Anything another card could do is there whatever
  // comes first, and counting it would favour short plans (Rest, then the Boss's move) over long ones (Move, Rest, …).
  const subject = first.type === "attach" || first.type === "transform" ? first.targetId : mover;
  let top = -Infinity;
  let n = 0;
  // Attacks first, then the rest: the count is capped, and an Attack is what most set-ups are for.
  const ordered = [...legal.filter((b) => b.type === "attack"), ...legal.filter((b) => b.type !== "attack")];
  for (const b of ordered) {
    if (b.type === "pass_phase" || (b.type === "release" && !b.cardId)) continue;
    if (subject && !("instId" in b && b.instId === subject)) continue;
    // A second Move by the card that just Moved is the same Move made longer: the first step already weighed those.
    if ((b.type === "move" || b.type === "warp") && (first.type === "move" || first.type === "warp") && b.instId === mover) continue;
    if (++n > 16) break;
    const runs = dicey(b) ? 2 : 1;
    let sum = 0;
    let ok = 0;
    for (let r = 0; r < runs; r++) {
      const next = tryApply({ ...s, seed: Math.floor(rng() * 2 ** 31) }, b);
      if (!next) continue;
      const end = settle(next, me, 0);
      sum += Math.max(evaluate(end, me), restAfter(end, b, me));
      ok++;
    }
    if (ok && sum / ok - BUSY > top) top = sum / ok - BUSY;
  }
  return top;
}

/** The heuristic player's action for whoever decides now, or null when nobody can act. */
export function pickAi(s: GameState): GameAction | null {
  const legal = Kernel.legal(s);
  if (!legal.length) return null;
  if (legal.length === 1) return legal[0]!;
  const me = decider(s);
  const keep = legal.find((a) => a.type === "keep_hand");
  if (keep) return keep;
  if (s.phase === "choose_first" && !s.queue.length) return { type: "choose_first", player: me };
  return scoreActions(s, legal)[0]!.action;
}

/** Every legal action with the score A1 gives it, best first (for the sandbox and for tuning). */
export function scoreActions(s: GameState, legal = Kernel.legal(s)): { action: GameAction; score: number }[] {
  const me = decider(s);
  // Everything it weighs comes from its view. The view hides the seed; its dice are its own.
  const v = Kernel.view(s, me);
  const rng = rngFrom((s.turn * 7919) ^ (s.log.length * 104729) ^ (me + 1));
  v.seed = Math.floor(rng() * 2 ** 31);
  // The actions are the real state's; the view offers the same ones to `me`.
  return scored(v, legal, me, 1, rng).sort((a, b) => b.score - a.score);
}

// ---- A2: look-ahead ----

const MAIN = new Set(["party", "nomster", "last_call"]);
const now = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** One fast move in a play-forward: A1's score at one level, one roll each. */
function quick(s: GameState): GameAction | null {
  let legal: GameAction[];
  try {
    legal = Kernel.legal(s);
  } catch {
    return null;
  }
  if (!legal.length) return null;
  if (legal.length === 1) return legal[0]!;
  const pass = legal.find((a) => a.type === "pass_combat" || a.type === "pass_response");
  if (pass && !s.queue.length) return pass;
  return best(s, legal, decider(s), 0, null).action;
}

/** Play on from `s` with quick moves for both sides, to the end of the other explorer's next turn, then score it. */
function playout(s: GameState, me: 0 | 1, cap = 120): number {
  const startTurn = s.turn;
  for (let n = 0; n < cap && s.winner === null; n++) {
    // Done once the other explorer's turn after this one is over and play is back with `me`.
    if (s.turn >= startTurn + 2 && s.active === me && quiet(s)) break;
    if (s.queue.length && s.queue[0]!.then.do === "hidden") break;
    const a = quick(s);
    if (!a) break;
    const next = tryApply(s, a);
    if (!next || next === s) break;
    s = next;
  }
  return evaluate(s, me);
}

/**
 * A2, the Hard AI. At a decision of its own turn's main phases it takes A1's best few actions and, for each, plays the
 * match forward (quick moves for both sides, its own dice) to the end of the other explorer's next turn, as many times
 * as the time budget allows, and picks the best average. Elsewhere (a Response, a pick, setup) it plays as A1. Like A1
 * it reads only its view: the other hand stays unknown in the play-forward, so the other side plays from the board.
 */
export function pickHard(s: GameState, budgetMs = 900, width = 4): GameAction | null {
  const legal = Kernel.legal(s);
  if (!legal.length) return null;
  if (legal.length === 1) return legal[0]!;
  const me = decider(s);
  if (!quiet(s) || s.active !== me || !MAIN.has(s.phase)) return pickAi(s);
  const ranked = scoreActions(s, legal);
  const top = ranked.slice(0, width).map((r) => ({ ...r, sum: 0, n: 0 }));
  if (top.length < 2) return ranked[0]?.action ?? null;
  const v = Kernel.view(s, me);
  const rng = rngFrom((s.turn * 31337) ^ (s.log.length * 7919) ^ 0x2a);
  const t0 = now();
  for (let round = 0; round < 64 && (round === 0 || now() - t0 < budgetMs); round++) {
    for (const r of top) {
      const from = { ...v, seed: Math.floor(rng() * 2 ** 31) };
      const next = tryApply(from, r.action);
      if (!next) continue;
      r.sum += playout(settle(next, me, 0), me);
      r.n++;
    }
  }
  // The best average; A1's order breaks ties (and stands where a play-forward failed).
  let pick = top[0]!;
  for (const r of top) if (r.n && (!pick.n || r.sum / r.n > pick.sum / pick.n + 1e-9)) pick = r;
  return pick.action;
}

/** A3: the three levels. Easy is the first AI, Normal is A1, Hard is A2. */
export type Level = "easy" | "normal" | "hard";

export function pickFor(level: Level, s: GameState, budgetMs?: number): GameAction | null {
  return level === "easy" ? pickBasic(s) : level === "hard" ? pickHard(s, budgetMs) : pickAi(s);
}

/** The first AI (before A1): the first legal action that makes progress. Kept as the yardstick A1 is measured against. */
export function pickBasic(s: GameState): GameAction | null {
  const legal = Kernel.legal(s);
  s = Kernel.view(s, s.active);
  if (!legal.length) return null;
  const prefer: GameAction["type"][] = [
    "roll_order",
    "choose_first",
    "keep_hand",
    "choose_starter",
    "ack_reveal",
    "attack",
    "move",
    "declare_move",
    "rest",
    "call",
    "attach",
    "pass_phase",
  ];
  for (const t of prefer) {
    const hit = legal.find((a) => a.type === t && (a.type !== "move" || advances(s, a)) && (a.type !== "attack" || !ownRelic(s, a)));
    if (hit) {
      if (t === "choose_first") return { type: "choose_first", player: 0 };
      return hit;
    }
  }
  // Never throw a card away just because nothing better is on the list.
  return legal.find((a) => a.type !== "release") ?? legal[0] ?? null;
}

/** Either side may Attack a Relic, its owner included. This player leaves its own alone. */
function ownRelic(s: GameState, a: Extract<GameAction, { type: "attack" }>): boolean {
  const t = s.inst.find((x) => x.id === a.targetId);
  return t?.loc === "relic" && t.owner === s.active;
}

/** A Party member stepping toward the enemy Boss. Nomsters hold their ground. */
function advances(s: GameState, a: Extract<GameAction, { type: "move" }>): boolean {
  const i = s.inst.find((x) => x.id === a.instId);
  return i != null && i.loc === "party" && a.space > i.space;
}

export function aiUntilHuman(s: GameState, human: 0 | 1, cap = 40): GameState {
  let cur = s;
  for (let i = 0; i < cap; i++) {
    if (cur.winner !== null) break;
    if (cur.active === human && cur.phase !== "roll_order") break;
    if (cur.phase === "choose_first") break;
    const a = pickAi(cur);
    if (!a) break;
    const next = Kernel.apply(cur, a);
    if (next === cur) break;
    cur = next;
  }
  return cur;
}
