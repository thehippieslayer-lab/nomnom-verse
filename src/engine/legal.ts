// The list of legal actions (ENGINE_BLUEPRINT §10 legal.ts): every decision a player can make right now.
// Split out of engine.ts in K10 with no change in behaviour.
import { card } from "../data/cards.ts";
import { laneLength, laneOf, local, sameSector, sectorOf, sectorRules, sectorsApart } from "./board.ts";
import { count } from "./effects.ts";
import { sectorOnceKey } from "./actions.ts";
import { hasFlag } from "./effects.ts";
import { isType, printsKeyword, readOnly } from "./stats.ts";
import { MAX_LEVEL, NOMSTER_SLOTS, PARTY_SLOTS, type CardDef, type Effect, type GameAction, type GameState, type Inst } from "./types.ts";
import { attachCost, mayEquip, releasable, roomForCompanion, roomToEquip, roomToPack, transformDp, transformOnto } from "./gear.ts";
import { ON_BOARD, callSpaces, canStart, currentHearts, defOf, freeNomsterSpaces, genesOf, hasBody, isPathfinder, keyTaken, lines, moveOf, nomsOf, partyOf, unique, warpSpaces } from "./query.ts";
import { entranceStuck, nomsterOn, pathBlocked, targets } from "./reach.ts";
import { responses } from "./respond.ts";

/**
 * K14: the action objects legal() last returned for a state object. `applyAction` skips re-deriving the legal list
 * when handed one of these very objects (the caller just picked it); anything else is checked in full.
 */
export const offered = new WeakMap<GameState, Set<GameAction>>();

export function getLegalActions(s: GameState): GameAction[] {
  // K14: finding the legal actions only reads the state, so stats are remembered while it runs.
  const acts = readOnly(() => legalNow(s));
  offered.set(s, new Set(acts));
  return acts;
}

function legalNow(s: GameState): GameAction[] {
  if (s.winner !== null || s.phase === "game_over") return [];
  if (s.queue.length) return s.queue[0]!.options.map((_, index) => ({ type: "choose" as const, index }));
  if (s.window) return [{ type: "pass_response" }, ...responses(s, s.active)];
  if (s.combat) {
    const open = s.combat.step === "response" && !s.combat.closed;
    return [{ type: "pass_combat" }, ...(open ? responses(s, s.active) : [])];
  }
  // A Move was declared: now where it goes (owner ruling 2026-12-02).
  if (s.moving) {
    const m = s.inst.find((x) => x.id === s.moving);
    return m ? moveSpaces(s, m).map((space) => ({ type: "move" as const, instId: m.id, space })) : [];
  }
  const p = s.players[s.active]!;
  switch (s.phase) {
    case "roll_order":
      return [{ type: "roll_order" }];
    case "choose_first":
      return [
        { type: "choose_first", player: 0 },
        { type: "choose_first", player: 1 },
      ];
    case "mulligan": {
      const acts: GameAction[] = [{ type: "mulligan" }];
      if (p.hand.some((id) => canStart(card(id)))) acts.unshift({ type: "keep_hand" });
      return acts;
    }
    case "starter": {
      const opts = p.hand
        .filter((id) => canStart(card(id)))
        .filter((id, i, a) => a.indexOf(id) === i);
      return opts.map((cardId) => ({ type: "choose_starter" as const, cardId }));
    }
    case "reveal":
      return [{ type: "ack_reveal" }];
    default:
      return turnActions(s);
  }
}

export function turnActions(s: GameState): GameAction[] {
  const acts: GameAction[] = [];
  if (!entranceStuck(s) && !mustRestLocked(s)) acts.push({ type: "pass_phase" });
  const p = s.players[s.active]!;
  const me = s.active;

  if (s.phase === "start" || s.phase === "waking" || s.phase === "end") {
    return acts;
  }

  // A Sector's "Active Explorer may …" (Rain Master's Canopy once per game, Hush Street Alley once per turn, Dock City
  // Market any number of times): any of the ten, in the Party or Nomster phase, paying any XP it asks.
  if (s.phase === "party" || s.phase === "nomster") {
    for (const owner of [0, 1] as const) {
      s.players[owner]!.sectors.forEach((_, index) => {
        const line = (card(sectorRules(s, owner, index)).abilities ?? []).find((x) => x.kind === "activate");
        if (!line || line.kind !== "activate") return;
        if (line.once && count(s, sectorOnceKey(owner, index, me, line.once)) > 0) return;
        if ((line.cost.xp ?? 0) > p.xp) return;
        if (!sectorActivateUseful(s, me, line.do)) return;
        acts.push({ type: "sector_activate", sectorOwner: owner, index });
      });
    }
  }

  const bosses = s.inst.filter((i) => i.owner === me && i.loc === "boss" && currentHearts(s, i) > 0);
  const allies =
    s.phase === "party"
      ? [...partyOf(s, me), ...bosses]
      : s.phase === "nomster"
        ? [...nomsOf(s, me), ...bosses]
        : [];

  // Cards from hand. Only Champions and Nomsters are tied to a phase (owner ruling 2026-12-05): Champions are Called
  // in the Party phase, Nomsters in the Nomster phase; every other card may be played in the Party, Nomster or Last
  // Call phase.
  for (const id of unique(p.hand)) {
    const c = card(id);
    if (s.phase === "party") {
      if ((c.type === "champion" || isPathfinder(c)) && hasBody(c) && c.callingCost != null && c.callingCost <= p.xp && !keyTaken(s, me, c)) {
        for (let slot = 0; slot < PARTY_SLOTS; slot++) {
          const sitting = partyOf(s, me).find((i) => i.slot === slot);
          if (!sitting) acts.push({ type: "call", cardId: id, dest: "party", slot });
          if (sitting && printsKeyword(id, "call-return-ally")) {
            acts.push({ type: "call", cardId: id, dest: "party", slot, returnAlly: sitting.id });
          }
        }
      }
    }
    // An Item, at its cost after any cut (Genius, Zoe's Holo Ring, Cliffview Labs), in any of the three phases.
    if (c.type === "item" && encoded(c) && c.callingCost != null && !keyTaken(s, me, c)) {
      for (const t of partyOf(s, me)) {
        if (!mayEquip(s, t, c) || attachCost(s, c, t) > p.xp) continue;
        acts.push({ type: "attach", cardId: id, targetId: t.id });
      }
    }
    // "You may Call this card into play Attached to a Party Ally."
    if (printsKeyword(id, "companion") && c.callingCost != null && !keyTaken(s, me, c)) {
      for (const t of partyOf(s, me)) {
        if (roomForCompanion(s, t) && attachCost(s, c, t) <= p.xp) acts.push({ type: "attach", cardId: id, targetId: t.id });
      }
    }
    // Rulebook p.11: a Relic slides under a Sector. Any of the ten, and any number per Sector (owner rulings 2026-11-30).
    if (c.type === "relic" && encoded(c) && hasBody(c) && c.callingCost != null && c.callingCost <= p.xp && !keyTaken(s, me, c)) {
      for (const sectorOwner of [0, 1] as const) {
        for (let index = 0; index < s.players[sectorOwner]!.sectors.length; index++) {
          acts.push({ type: "call_relic", cardId: id, sectorOwner, index });
        }
      }
    }
    // Rulebook p.11: a Champion's Transformation is Called by paying its Calling Cost, on top of the target.
    if (c.type === "transformation" && c.callingColor !== "red" && c.callingCost != null && c.callingCost <= p.xp && !keyTaken(s, me, c)) {
      for (const t of transformOnto(s, me, c)) acts.push({ type: "transform", cardId: id, targetId: t.id });
    }
    // Rulebook p.11: a Nomster's Transformation spends the turn's Nomster Call. It holds the form's DP: it pays the
    // difference, within Maximum DP (reading).
    if (c.type === "transformation" && c.callingColor === "red" && !s.nomsterCalled && !keyTaken(s, me, c)) {
      for (const t of transformOnto(s, me, c)) if (transformDp(t, c) <= p.dpFree) acts.push({ type: "transform", cardId: id, targetId: t.id });
    }
    if (c.type === "event" && eventReady(s, me, c) && (c.callingCost ?? 99) <= p.xp) {
      acts.push({ type: "call_event", cardId: id });
    }
    // One regular Nomster Call a turn (owner ruling 2026-12-05).
    if (s.phase === "nomster") {
      if (
        (c.type === "nomster" || isPathfinder(c)) &&
        hasBody(c) &&
        c.baseAP != null &&
        (c.dp ?? c.callingCost) != null &&
        (c.dp ?? c.callingCost ?? 99) <= p.dpFree &&
        !s.nomsterCalled &&
        !keyTaken(s, me, c)
      ) {
        let slot = -1;
        for (let n = 0; n < NOMSTER_SLOTS && slot < 0; n++) {
          if (!nomsOf(s, me).some((i) => i.slot === n)) slot = n;
        }
        if (slot >= 0) {
          for (const space of callSpaces(s, me, id)) {
            acts.push({ type: "call", cardId: id, dest: "nomster", slot, space });
          }
        }
      }
    }
  }

  if (s.phase === "last_call") {
    releases(s, me, acts);
    return acts;
  }

  // Digger (p.23; owner rulings 2026-12-02): a card may Dig before its first Action of the turn. It is free and
  // not an Action, so another Ally being active does not stop it.
  for (const a of allies) {
    if (!a.resting && !a.digging && !a.actedThisTurn && genesOf(s, a).includes("digger")) acts.push({ type: "dig", instId: a.id });
  }

  // Rest is an Explorer Ability, not an Action (rulebook p.11; owner ruling 2026-12-05): the lock onto one Ally never
  // stops another Ally from Resting.
  for (const a of allies) {
    if (!a.resting && !(a.loc === "party" && a.space < 0)) acts.push({ type: "rest", instId: a.id });
  }
  for (const a of allies) {
    if (s.activeAlly && s.activeAlly !== a.id && !a.resting) continue;
    if (a.resting) continue;
    const cardActions = !a.stunned;
    // Rulebook p.8: a Boss remains in its Final Sector.
    if (cardActions && a.ap > 0 && moveOf(s, a) > 0 && a.loc !== "boss" && !hasFlag(s, a, "no-move")) {
      const spaces = moveSpaces(s, a);
      // Where a Sector's MOVE line applies, the Move is declared first and its spaces chosen after the line resolves.
      // Elsewhere nothing happens in between, so one action does both.
      if (spaces.length && moveLineHere(s, a)) acts.push({ type: "declare_move", instId: a.id });
      else for (const space of spaces) acts.push({ type: "move", instId: a.id, space });
    }
    if (cardActions && a.ap > 0) {
      // Digger (p.23): a Digging card cannot declare Attacks.
      if (!hasFlag(s, a, "no-attack") && !a.digging) {
        for (const t of targets(s, a)) acts.push({ type: "attack", instId: a.id, targetId: t.id });
      }
      for (const space of warpSpaces(s, a)) {
        acts.push({ type: "warp", instId: a.id, space });
      }
    }
    // Swap Items exchanges one Equipped Item with one Packed Item, for 1 AP (rulebook p.14; owner ruling 2026-12-05).
    if (cardActions && a.ap > 0 && a.loc === "party") {
      const seenSwap = new Set<string>();
      for (const e of a.gear) {
        if (e.role !== "equipped") continue;
        for (const k of a.gear) {
          if (k.role !== "packed" || seenSwap.has(e.cardId + "|" + k.cardId)) continue;
          seenSwap.add(e.cardId + "|" + k.cardId);
          acts.push({ type: "swap", instId: a.id, cardId: e.cardId, with: k.cardId });
        }
      }
    }
    const seen = new Set<string>();
    // Stun turns off card actions, Activate included (rulebook p.vii; owner ruling 2026-11-29).
    const acts_ = cardActions ? lines(s, a, "activate") : [];
    for (const { cardId, a: line } of acts_) {
      // The action names the line only where one card prints two Activates (Cathulhu, Belmonti's Scepter).
      const two = acts_.filter((x) => x.cardId === cardId).length > 1;
      const key = `${cardId}:${two ? line.name : ""}`;
      if (a.ap < line.cost.ap || seen.has(key)) continue;
      seen.add(key);
      acts.push({ type: "activate", instId: a.id, cardId, ...(two && line.name ? { name: line.name } : {}) });
    }
    // Döka the Wild: once per game in the Party phase, a Dino in its Sector, for XP equal to its Calling Cost.
    if (s.phase === "party") {
      for (const { a: line } of lines(s, a, "tame")) {
        if (count(s, `game:tame:${a.id}`) > 0) continue;
        for (const t of s.inst) {
          if (t === a || (t.loc !== "party" && t.loc !== "nomster") || currentHearts(s, t) <= 0 || !isType(defOf(t), line.type) || !sameSector(s, a, t)) continue;
          if ((defOf(t).callingCost ?? 99) <= p.xp && !defOf(t).virtual) acts.push({ type: "tame", instId: a.id, targetId: t.id });
        }
      }
    }
  }
  // Level-Up is an explorer ability, not a card action (rulebook p.15): a Resting Champion can be leveled up (owner
  // ruling, 2026-12-04), and the lock onto one Ally (p.14, card actions) does not stop it.
  for (const a of allies) {
    if (a.loc !== "party") continue;
    const c = defOf(a);
    // Level-Up is for Party Members (rulebook p.11; owner ruling 2026-12-05). Only a card that prints level lines levels up (owner ruling 2026-12-05: "Peanut has no level up; the only
    // Champions that can level up are ones with level text").
    if (c.type === "champion" && a.level < MAX_LEVEL && (c.callingCost ?? 99) <= p.xp && (c.abilities ?? []).some((l) => l.level != null)) {
      acts.push({ type: "level_up", instId: a.id });
    }
  }
  if (s.phase === "party" || s.phase === "nomster") releases(s, me, acts);
  return acts;
}

/**
 * Release is an Explorer Ability, not an Action (rulebook p.11): in the Party, Nomster and Last Call phases, a card of
 * the phase's own lane, and any Item, Equipped or Packed (owner ruling 2026-12-05). Never the last Party member
 * (owner ruling 2026-12-05).
 */
function releases(s: GameState, me: 0 | 1, acts: GameAction[]) {
  const party = partyOf(s, me);
  for (const body of s.inst) {
    if (body.owner !== me) continue;
    if (body.loc !== "party" && body.loc !== "nomster") continue;
    const ownPhase = (s.phase === "party" && body.loc === "party") || (s.phase === "nomster" && body.loc === "nomster");
    if (ownPhase && !(body.loc === "party" && party.length <= 1)) acts.push({ type: "release", instId: body.id });
    const seenRel = new Set<string>();
    for (const g of releasable(body, me)) {
      if (seenRel.has(g.cardId)) continue;
      seenRel.add(g.cardId);
      acts.push({ type: "release", instId: body.id, cardId: g.cardId });
    }
  }
}

export function mustRestLocked(s: GameState): boolean {
  if (!s.activeAlly) return false;
  const a = s.inst.find((i) => i.id === s.activeAlly);
  if (!a || a.resting) return false;
  if (a.loc === "boss") return true;
  return a.ap <= 0;
}

/**
 * An Item or Event whose printed text is not in the engine yet would be paid for and do nothing,
 * so it is not offered until it is encoded (src/data/abilities.ts).
 */
export function encoded(c: CardDef): boolean {
  return !c.text || (c.abilities ?? []).length > 0;
}

/** The cards a "Target …" line may pick, for the explorer `who`. `at` is where the card that asks stands. */
export function pickPool(s: GameState, who: 0 | 1, e: Extract<Effect, { do: "pick" }>, at?: Inst, sector?: { owner: 0 | 1; index: number }): Inst[] {
  return s.inst.filter((i) => {
    if (i.loc === "relic") return e.who === "local" && !!at && currentHearts(s, i) > 0 && local(s, i, at);
    if (!ON_BOARD.has(i.loc) || currentHearts(s, i) <= 0) return false;
    switch (e.who) {
      case "local":
        return !!at && local(s, i, at);
      case "in-sector": {
        const sec = sectorOf(s, i);
        return !!sector && !!sec && sec.owner === sector.owner && sec.index === sector.index;
      }
      case "local-enemy":
        return !!at && i.owner !== who && local(s, i, at);
      case "local-other":
        return !!at && i.id !== at.id && local(s, i, at);
      case "local-ally":
        return !!at && i.owner === who && local(s, i, at);
      case "adjacent-enemy-party":
        return !!at && i.owner !== who && i.loc === "party" && sectorsApart(s, i, at) === 1;
      case "ally":
        return i.owner === who;
      case "own-body":
        return i.owner === who && i.loc !== "boss";
      case "party-ally":
        return i.owner === who && i.loc === "party";
      case "nomster":
        return i.loc === "nomster" && (defOf(i).dp ?? defOf(i).callingCost ?? 0) >= (e.minCost ?? 0);
    }
  });
}

/** The Champions and Pathfinders in hand that Tag Team could Call once a Party Ally has gone back. */
export function tagCalls(s: GameState, who: 0 | 1): string[] {
  return unique(s.players[who]!.hand).filter((id) => {
    const c = card(id);
    if (!(c.type === "champion" || isPathfinder(c)) || !hasBody(c)) return false;
    return !keyTaken(s, who, c) || partyOf(s, who).some((i) => i.cardId === id);
  });
}

/** An Event may be Called when every card it must target is there to target. */
export function eventReady(s: GameState, who: 0 | 1, c: CardDef): boolean {
  const line = (c.abilities ?? []).find((a) => a.kind === "event");
  if (!line || line.kind !== "event") return false;
  if (!line.do.every((e) => e.do !== "pick" || pickPool(s, who, e).length > 0)) return false;
  // Tag Team Calls a different card from the one it Returns, so one must be in hand.
  const tag = line.do.some((e) => e.do === "pick" && e.then.some((t) => t.do === "tag-team"));
  return !tag || tagCalls(s, who).length > 0;
}

/** A Sector's Activate is offered only when it could do something (no paying for a Search of an empty deck, …). */
function sectorActivateUseful(s: GameState, me: 0 | 1, es: Effect[]): boolean {
  const p = s.players[me]!;
  for (const e of es) {
    if (e.do === "discard-damage" && !p.hand.length) return false;
    if (e.do === "call-from-discard" && !p.discard.some((id) => card(id).type === "item" && e.types.some((t) => isType(card(id), t)))) return false;
  }
  return true;
}

/** Where a card's Move may take it this step: forward or back along its Lane, up to its move. */
export function moveSpaces(s: GameState, a: Inst): number[] {
  const out: number[] = [];
  const maxStep = moveOf(s, a);
  const from = a.space < 0 ? -1 : a.space;
  // Both walk the whole Lane: a Nomster may cross onto the enemy side to Attack their Party
  // (owner ruling 2026-11-29). Nothing walks into the Entrance.
  const hi = laneLength(s, laneOf(a)) - 1;
  for (let step = 1; step <= maxStep; step++) {
    const space = from + step;
    if (space > hi) break;
    if (a.loc === "nomster" && nomsterOn(s, a.owner, space, a.id)) continue;
    if (pathBlocked(s, a, space)) continue;
    out.push(space);
  }
  // Rulebook p.10: a Move goes forward or backward. Nothing moves back to the Entrance.
  for (let step = 1; step <= maxStep && from >= 0; step++) {
    const space = from - step;
    if (space < 0) break;
    if (a.loc === "nomster" && nomsterOn(s, a.owner, space, a.id)) continue;
    if (pathBlocked(s, a, space)) continue;
    out.push(space);
  }
  return out;
}

/** Does a Sector's MOVE line reach this card where it stands (not while Digging: Regional Effects miss it)? */
export function moveLineHere(s: GameState, a: Inst): boolean {
  const sec = sectorOf(s, a);
  if (!sec || a.digging) return false;
  return (card(sectorRules(s, sec.owner, sec.index)).abilities ?? []).some((x) => x.kind === "trigger" && x.on === "MOVE");
}
