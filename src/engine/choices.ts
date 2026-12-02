// Decisions put to a player (ENGINE_BLUEPRINT §6.2): "may", "choose", "target", and what each answer does.
// Split out of engine.ts in K10 with no change in behaviour.
import { card } from "../data/cards.ts";
import type { ChoiceOption, Effect, GameState, Pending } from "./types.ts";
import { heal } from "./combat.ts";
import { drain, emit, job, pushJobs } from "./events.ts";
import { discardGear, releaseBody } from "./gear.ts";
import { log, takeFromHand, unique } from "./query.ts";
import { shuffle } from "./rng.ts";
import { callBody } from "./primitives.ts";
import { draw, spawn } from "./setup.ts";

/**
 * Put a decision to an explorer (ENGINE_BLUEPRINT §6.2). Play passes to them until it is answered.
 * A decision with one option and no way to decline is not a decision: it resolves at once.
 */
export function ask(s: GameState, who: 0 | 1, prompt: string, options: ChoiceOption[], then: Pending["then"]): void {
  if (!options.length) return;
  if (options.length === 1 && options[0]!.value !== null) {
    resolveChoice(s, then, options[0]!.value);
    return;
  }
  // Remember whose turn it was only for the first decision: a decision that follows one is still theirs.
  if (!s.queue.length && s.queueResume === null) s.queueResume = s.active;
  s.queue.push({ who, prompt, options, then });
  s.active = s.queue[0]!.who;
}

export function answer(s: GameState, index: number): void {
  const front = s.queue.shift();
  if (!front) return;
  const picked = front.options[index];
  if (!picked) return;
  log(s, `${s.players[front.who]!.name}: ${picked.label}.`);
  resolveChoice(s, front.then, picked.value);
  drain(s);
  if (s.queue.length) s.active = s.queue[0]!.who;
  else if (s.queueResume !== null) {
    s.active = s.queueResume;
    s.queueResume = null;
  }
}

/** What each kind of decision does with its answer. A null answer is "decline". */
export function resolveChoice(s: GameState, then: Pending["then"], value: string | null): void {
  const ctx = then.ctx;
  switch (then.do) {
    case "order": {
      // The picked trigger goes first; the others of its batch wait their turn.
      const ix = s.stack.findIndex((j) => j.id === value);
      if (ix < 0) return;
      const [j] = s.stack.splice(ix, 1);
      j!.ordered = true;
      s.stack.unshift(j!);
      return;
    }
    case "release-over-dp": {
      // Over Maximum DP (owner ruling 2026-12-02): the picked Nomster is Released.
      const i = s.inst.find((x) => x.id === value && x.loc === "nomster");
      if (i) releaseBody(s, i);
      return;
    }
    case "may": {
      // Yes: the trigger resolves. Decline: it is gone.
      const j = s.stack.find((x) => x.id === ctx.job);
      if (!j) return;
      if (value === null) s.stack = s.stack.filter((x) => x !== j);
      else j.may = false;
      return;
    }
    case "heal-ally": {
      if (value === null) {
        // "You may Heal … and gain 1 XP": declining the heal declines the whole line.
        s.stack = s.stack.filter((x) => x.id !== ctx.job);
        return;
      }
      // Picking an Ally is the "yes" to a may: the rest of the line resolves without asking again.
      const j = s.stack.find((x) => x.id === ctx.job);
      if (j) j.may = false;
      const t = s.inst.find((i) => i.id === value);
      if (t) heal(s, t, Number(ctx.n));
      return;
    }
    case "destroy-item": {
      const t = s.inst.find((i) => i.id === ctx.targetId);
      const g = t?.gear.find((x) => x.id === value);
      if (!t || !g) return;
      t.gear = t.gear.filter((x) => x !== g);
      discardGear(s, [g]);
      log(s, `${card(String(ctx.by))?.name ?? "?"} destroys ${card(g.cardId).name}.`);
      const j = s.stack.find((x) => x.id === ctx.job);
      if (j && ctx.then) j.effects.unshift(...(JSON.parse(String(ctx.then)) as Effect[]));
      // Kittersnat: the Destroyed Food's RELEASE lines resolve for the card that Destroyed it, under its explorer.
      const me = s.inst.find((x) => x.id === ctx.self);
      if (ctx.release && me) {
        const lines = (card(g.cardId).abilities ?? []).filter((a) => a.kind === "trigger" && a.on === "RELEASE");
        pushJobs(s, lines.map((a) => job(s, me.owner, g.cardId, "RELEASE", me, a.kind === "trigger" ? a.do : [])));
      }
      return;
    }
    case "defense-first": {
      const cbt = s.combat;
      if (!cbt?.order || value === null) return;
      cbt.order.push(value);
      const left = String(ctx.all).split(",").filter((x) => !cbt.order!.includes(x));
      if (left.length > 1) askDefenseOrder(s, Number(ctx.who) as 0 | 1, left, String(ctx.all));
      else cbt.order.push(...left);
      return;
    }
    case "call-body": {
      if (value !== null) callBody(s, Number(ctx.who) as 0 | 1, value, ctx.from as "deck" | "discard" | "top");
      return;
    }
    case "discard-who": {
      askDiscard(s, Number(value) as 0 | 1, String(ctx.name), Number(ctx.n));
      return;
    }
    case "discard-pick": {
      const who = Number(ctx.who) as 0 | 1;
      const pl = s.players[who]!;
      if (value === null || !pl.hand.includes(value)) return;
      takeFromHand(pl, value);
      pl.discard.push(value);
      log(s, `${pl.name} discards ${card(value).name}.`);
      askDiscard(s, who, String(ctx.name), Number(ctx.left) - 1);
      return;
    }
    case "reveal-take": {
      const pl = s.players[Number(ctx.who) as 0 | 1]!;
      const cards = String(ctx.cards).split(",");
      if (value !== null && cards.includes(value)) {
        cards.splice(cards.indexOf(value), 1);
        pl.hand.push(value);
        log(s, `${pl.name} places ${card(value).name} into their hand.`);
      }
      askReturnOrder(s, Number(ctx.who) as 0 | 1, String(ctx.name), cards, [], ctx.where === "bottom" ? "bottom" : "top");
      return;
    }
    case "reveal-order": {
      const rest = String(ctx.rest).split(",");
      const placed = ctx.placed ? String(ctx.placed).split(",") : [];
      if (value === null || !rest.includes(value)) return;
      rest.splice(rest.indexOf(value), 1);
      askReturnOrder(s, Number(ctx.who) as 0 | 1, String(ctx.name), rest, [...placed, value], ctx.where === "bottom" ? "bottom" : "top");
      return;
    }
    case "search-take": {
      const pl = s.players[Number(ctx.who) as 0 | 1]!;
      const ix = value === null ? -1 : pl.deck.indexOf(value);
      if (ix < 0) return;
      pl.deck.splice(ix, 1);
      pl.hand.push(value!);
      pl.deck = shuffle(pl.deck, s.seed + 700 + s.dice);
      log(s, `${pl.name} searches ${card(value!).name} into their hand.`);
      return;
    }
    case "recover": {
      const pl = s.players[Number(ctx.who) as 0 | 1]!;
      const ix = value === null ? -1 : pl.discard.indexOf(value);
      if (ix < 0) return;
      pl.discard.splice(ix, 1);
      pl.hand.push(value!);
      log(s, `${pl.name} returns ${card(value!).name} to their hand.`);
      return;
    }
    case "reveal-who": {
      const pl = s.players[Number(value) as 0 | 1]!;
      log(s, `${pl.name} reveals: ${pl.hand.map((id) => card(id).name).join(", ") || "an empty hand"}.`);
      if (!pl.hand.length) return;
      ask(
        s,
        pl.id,
        "Discard which card?",
        unique(pl.hand).map((id) => ({ label: `Discard ${card(id).name}`, value: id })),
        { do: "discard-one", ctx: { who: pl.id } },
      );
      return;
    }
    case "discard-one": {
      const pl = s.players[Number(ctx.who) as 0 | 1]!;
      if (value === null) return;
      takeFromHand(pl, value);
      pl.discard.push(value);
      log(s, `${pl.name} discards ${card(value).name}.`);
      return;
    }
    case "research": {
      // Rampant Research: one more card Discarded, or stop and Draw X+1.
      const pl = s.players[Number(ctx.who) as 0 | 1]!;
      const n = Number(ctx.n);
      if (value === null) {
        draw(pl, n + 1);
        log(s, `${pl.name} discards ${n} and draws ${n + 1}.`);
        return;
      }
      takeFromHand(pl, value);
      pl.discard.push(value);
      askResearch(s, pl.id, n + 1);
      return;
    }
    case "tag-call": {
      if (value === null) return;
      const pl = s.players[Number(ctx.who) as 0 | 1]!;
      takeFromHand(pl, value);
      const c = card(value);
      const body = spawn(s, value, pl.id, "party", Number(ctx.slot), { resting: false, ap: c.baseAP ?? 0, space: Number(ctx.space), level: 0 });
      log(s, `${pl.name} calls ${c.name} for free.`);
      emit(s, "CALL", body);
      return;
    }
    case "bottom": {
      const pl = s.players[Number(ctx.who) as 0 | 1]!;
      if (value === null) return;
      takeFromHand(pl, value);
      pl.deck.push(value);
      askBottom(s, pl.id, Number(ctx.left) - 1);
      return;
    }
    case "pick": {
      // "Target Local …": the rest of the line runs on the card picked.
      const j = s.stack.find((x) => x.id === ctx.job);
      if (!j) return;
      if (value !== null) {
        j.target = value;
        (j.picked ??= []).push(value);
      } else j.effects = []; // "Done": an "up to N" pick stops, and the rest of its line with it.
      return;
    }
    default:
      throw new Error("no handler for decision " + then.do);
  }
}

export function askResearch(s: GameState, who: 0 | 1, n: number): void {
  const pl = s.players[who]!;
  if (!pl.hand.length) {
    draw(pl, n + 1);
    log(s, `${pl.name} discards ${n} and draws ${n + 1}.`);
    return;
  }
  ask(
    s,
    who,
    `Discard another card? (${n} discarded so far)`,
    [...unique(pl.hand).map((id) => ({ label: `Discard ${card(id).name}`, value: id })), { label: `Stop and draw ${n + 1}`, value: null }],
    { do: "research", ctx: { who, n } },
  );
}

export function askBottom(s: GameState, who: 0 | 1, left: number): void {
  const hand = s.players[who]!.hand;
  if (left <= 0 || !hand.length) return;
  ask(
    s,
    who,
    `Mulligan: put which card on the bottom of your deck? (${left} to go)`,
    unique(hand).map((id) => ({ label: `Bottom ${card(id).name}`, value: id })),
    { do: "bottom", ctx: { who, left } },
  );
}

export const DEFENSE_NAMES: Record<string, string> = {
  evasive: "Evasive Maneuvers",
  "defense-mechanism": "Defense Mechanism",
  "quick-reflexes": "Quick Reflex",
};

export function askDefenseOrder(s: GameState, who: 0 | 1, left: string[], all = left.join(",")): void {
  ask(
    s,
    who,
    "Which DEFENSE trigger resolves first?",
    left.map((x) => ({ label: DEFENSE_NAMES[x] ?? x, value: x })),
    { do: "defense-first", ctx: { all, who } },
  );
}

/**
 * "The rest back in any order": the explorer picks the first card, then the next, and so on. `placed` are the
 * cards already chosen in order; the last one left goes after them. `where`: all of it back on top of the deck
 * (the first picked on top), or on the bottom (the first picked nearest the rest of the deck).
 */
export function askReturnOrder(s: GameState, who: 0 | 1, name: string, rest: string[], placed: string[], where: "top" | "bottom" = "top"): void {
  const pl = s.players[who]!;
  if (rest.length <= 1 || new Set(rest).size === 1) {
    if (where === "top") pl.deck.unshift(...placed, ...rest);
    else pl.deck.push(...placed, ...rest);
    if (placed.length + rest.length) log(s, `${pl.name} puts ${placed.length + rest.length} card(s) on the ${where} of their deck.`);
    return;
  }
  const first = where === "top" ? "on top of your deck" : "first, under your deck";
  ask(s, who, `${name}: which card goes ${placed.length ? "next" : first}?`, unique(rest).map((id) => ({ label: card(id).name, value: id })), {
    do: "reveal-order",
    ctx: { who, name, rest: rest.join(","), placed: placed.join(","), where },
  });
}

/** "Discards N": the explorer picks the cards, one at a time, from their own hand (all of it if it holds fewer). */
export function askDiscard(s: GameState, who: 0 | 1, name: string, left: number): void {
  const pl = s.players[who]!;
  if (left <= 0 || !pl.hand.length) return;
  ask(s, who, `${name}: discard which card? (${left} to go)`, unique(pl.hand).map((id) => ({ label: `Discard ${card(id).name}`, value: id })), {
    do: "discard-pick",
    ctx: { who, name, left },
  });
}
