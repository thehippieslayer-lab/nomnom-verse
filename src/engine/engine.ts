import { card } from "../data/cards.ts";
import { bossSpace, describeSpace, homeSpaces, laneLength, laneOf, local, sectorOf, sectorsApart } from "./board.ts";
import {
  boostAp,
  defenseMechanismDamage,
  focusPower,
  hunterXp,
  longRange,
  mayHitFlying,
  quickReflexTiming,
  siphonHeal,
} from "./genes.ts";
import { d6, shuffle } from "./rng.ts";
import { addEffect, endOfTurn, hasFlag, leftPlay, rested } from "./effects.ts";
import { canBeStunned, damageTaken, evasiveApplies, healTaken, type DamageKind } from "./replace.ts";
import {
  carried,
  fits,
  gateOpen,
  genes as statGenes,
  hasKeyword,
  hearts as statHearts,
  inReach,
  isType,
  printsKeyword,
  stat,
} from "./stats.ts";
import {
  MAX_DP_IN_PLAY,
  MAX_LEVEL,
  MAX_XP,
  NOMSTER_SLOTS,
  PARTY_SLOTS,
  STARTING_HAND,
  type Ability,
  type CardDef,
  type ChoiceOption,
  type Effect,
  type GameAction,
  type Gear,
  type GearRole,
  type GameState,
  type Inst,
  type Job,
  type MatchSetup,
  type Pending,
  type Phase,
  type Player,
  type Respond,
  type TriggerOn,
} from "./types.ts";

function clone<T>(x: T): T {
  return structuredClone(x);
}

function defOf(inst: Inst): CardDef {
  return card(inst.cardId);
}

function genesOf(s: GameState, inst: Inst): string[] {
  return statGenes(s, inst);
}

/** Attack Power when `vs` is given; plain power otherwise. */
function powerOf(s: GameState, inst: Inst, vs?: Inst): number {
  return stat(s, inst, "power", vs);
}

type Ab<K extends Ability["kind"]> = Extract<Ability, { kind: K }>;

/** The open lines of one kind this card (and what it has equipped) carries. */
function lines<K extends Ability["kind"]>(
  s: GameState,
  i: Inst,
  kind: K,
): { cardId: string; a: Ab<K>; attached: boolean; gear?: Gear }[] {
  return carried(i)
    .filter((x) => x.a.kind === kind && gateOpen(s, i, x))
    .map((x) => ({ cardId: x.from.id, a: x.a as Ab<K>, attached: x.attached, ...(x.gear ? { gear: x.gear } : {}) }));
}

function warpLine(s: GameState, i: Inst): Ab<"warp"> | undefined {
  return lines(s, i, "warp")[0]?.a;
}

/** Spaces a "may Warp to that Sector" line reaches: the Sector of each card its scope names. */
function warpSpaces(s: GameState, inst: Inst): number[] {
  const w = warpLine(s, inst);
  if (!w || inst.ap < w.cost.ap) return [];
  const spaces = new Set<number>();
  for (const other of s.inst) {
    if (other.id === inst.id || currentHearts(s, other) <= 0) continue;
    if (other.loc !== "party" && other.loc !== "nomster" && other.loc !== "boss") continue;
    if (w.to.who === "allies" && other.owner !== inst.owner) continue;
    if (w.to.who === "enemies" && other.owner === inst.owner) continue;
    if (!fits(w.to, other) || !inReach(s, inst, other, w.to.where)) continue;
    spaces.add(other.space);
  }
  return [...spaces];
}

function moveOf(s: GameState, inst: Inst): number {
  return stat(s, inst, "move");
}

function partyOf(s: GameState, p: 0 | 1): Inst[] {
  return s.inst.filter((i) => i.owner === p && i.loc === "party");
}
function nomsOf(s: GameState, p: 0 | 1): Inst[] {
  return s.inst.filter((i) => i.owner === p && i.loc === "nomster");
}
function bossOf(s: GameState, p: 0 | 1): Inst | undefined {
  return s.inst.find((i) => i.owner === p && i.loc === "boss");
}

/** A Champion, or a Transformation whose class line makes it one ("Transform: Champion"). */
function isChampion(c: CardDef): boolean {
  return c.type === "champion" || (c.type === "transformation" && c.classTypes.includes("champion"));
}

function isPathfinder(c: CardDef): boolean {
  return c.pathfinder === true;
}

function canStart(c: CardDef): boolean {
  return (c.type === "champion" || isPathfinder(c)) && hasBody(c);
}

function needsBody(c: CardDef): boolean {
  return c.type === "champion" || c.type === "nomster" || c.type === "boss";
}

function hasBody(c: CardDef): boolean {
  return (c.hearts != null && c.hearts > 0) || (c.xStats?.includes("hearts") ?? false);
}

function freeNomsterSpaces(s: GameState, who: 0 | 1): number[] {
  return homeSpaces(s, who).filter((sp) => !nomsterOn(s, who, sp));
}

/** Key cards (rulebook p.vi): only one copy under your control at a time. */
function keyTaken(s: GameState, who: 0 | 1, c: CardDef): boolean {
  // "You may only have 1 card named 'Game Ghost' under your control."
  const lim = (c.abilities ?? []).find((a) => a.kind === "limit");
  if (lim?.kind === "limit" && s.inst.some((i) => i.owner === who && card(i.cardId).name.includes(lim.named))) return true;
  if (!c.unique) return false;
  return s.inst.some(
    (i) =>
      (i.owner === who && (i.cardId === c.id || (i.under ?? []).includes(c.id))) ||
      i.gear.some((g) => g.owner === who && g.cardId === c.id),
  );
}

/**
 * One d6 from the match's single dice stream (ENGINE_BLUEPRINT §8): roll number `s.dice` of this seed.
 * Nothing else salts it, so a replay reproduces every roll.
 */
function roll(s: GameState): number {
  const r = d6(s.seed, s.dice);
  s.dice += 1;
  return r;
}

/** Attach a card to `body` (ENGINE_BLUEPRINT §4.2). */
function addGear(s: GameState, body: Inst, cardId: string, owner: 0 | 1, role: GearRole): Gear {
  const g: Gear = { id: `g${s.nextInst++}`, cardId, owner, role };
  body.gear.push(g);
  return g;
}

/** Attached cards leaving go to their controller's Discard. */
function discardGear(s: GameState, gear: Gear[]) {
  for (const g of gear) s.players[g.owner]!.discard.push(g.cardId);
}

/** Can this card take a card attached to it at all? */
function takesGear(s: GameState, body: Inst): boolean {
  return !hasKeyword(s, body, "no-attachments");
}

/** "Companion: … Attached to a Party Ally": one per Ally, and it uses a Utility slot (owner rulings 2026-11-29). */
function roomForCompanion(s: GameState, body: Inst): boolean {
  return body.loc === "party" && roomToEquip(s, body) && !body.gear.some((g) => g.role === "companion");
}

/** The cards a Transformation may be Called on top of. */
function transformOnto(s: GameState, me: 0 | 1, c: CardDef): Inst[] {
  const line = (c.abilities ?? []).find((a) => a.kind === "transform");
  if (!line || line.kind !== "transform") return [];
  return partyOf(s, me).filter((t) => fits(line.onto, t, s) && currentHearts(s, t) > 0);
}

export function heartsLeft(s: GameState, i: Inst): number {
  return currentHearts(s, i);
}

function nomsterOn(s: GameState, owner: 0 | 1, space: number, ignoreId?: string): boolean {
  return s.inst.some(
    (i) =>
      i.loc === "nomster" &&
      i.owner === owner &&
      i.space === space &&
      i.id !== ignoreId &&
      currentHearts(s, i) > 0,
  );
}

function mayPass(s: GameState, mover: Inst, blocker: Inst): boolean {
  if (hasKeyword(s, blocker, "cannot-be-passed")) return false;
  if (blocker.attackedThisTurn) return true;
  // "Out of range": the mover could not Attack it even as a Local (Flying, without a way to reach it).
  return !canHit(s, mover, blocker);
}

function pathBlocked(s: GameState, mover: Inst, dest: number): boolean {
  const from = mover.space < 0 ? -1 : mover.space;
  for (const b of s.inst) {
    if (b.loc !== "nomster" || b.owner === mover.owner) continue;
    if (laneOf(b) !== laneOf(mover)) continue;
    if (currentHearts(s, b) <= 0) continue;
    const inWay = dest > from ? from <= b.space && dest > b.space : b.space < from && b.space > dest;
    if (!inWay) continue;
    if (!mayPass(s, mover, b)) return true;
  }
  return false;
}

/** In the Party phase a Party member that can act must leave the Entrance before the phase ends (a Pathfinder Called as one too). */
function entranceStuck(s: GameState): boolean {
  if (s.phase !== "party") return false;
  return partyOf(s, s.active).some((i) => i.space < 0 && i.ap > 0 && !i.stunned && !i.resting);
}

function currentHearts(s: GameState, i: Inst): number {
  return statHearts(s, i);
}

function log(s: GameState, msg: string) {
  s.log = [...s.log, msg].slice(-80);
}

function spawn(
  s: GameState,
  cardId: string,
  owner: 0 | 1,
  loc: Inst["loc"],
  slot: number,
  extra: Partial<Inst> = {},
): Inst {
  const c = card(cardId);
  if (needsBody(c) && !hasBody(c)) {
    throw new Error(`ASK hearts on ${cardId}; will not invent a body`);
  }
  const inst: Inst = {
    id: `i${s.nextInst++}`,
    cardId,
    owner,
    loc,
    slot,
    space: loc === "party" || loc === "relic" ? -1 : 0,
    hearts: c.hearts ?? 0,
    damage: 0,
    ap: 0,
    resting: loc === "party",
    level: 0,
    stunned: false,
    gear: [],
    attackedThisTurn: false,
    attacksDeclared: 0,
    enteredThisTurn: false,
    ...extra,
  };
  if (loc === "boss") inst.space = bossSpace(s, owner);
  s.inst.push(inst);
  return inst;
}

export function createGame(setup: MatchSetup): GameState {
  const s: GameState = {
    seed: setup.seed,
    turn: 0,
    active: 0,
    first: null,
    rolls: [0, 0],
    phase: "roll_order",
    players: [
      makePlayer(0, setup.names[0], setup.decks[0], setup.sectors[0], setup.bosses[0], setup.seed + 1),
      makePlayer(1, setup.names[1], setup.decks[1], setup.sectors[1], setup.bosses[1], setup.seed + 2),
    ],
    inst: [],
    nextInst: 1,
    activeAlly: null,
    log: ["Match created."],
    winner: null,
    revealed: false,
    firstTurnDrawSkip: [true, true],
    combat: null,
    window: null,
    queue: [],
    queueResume: null,
    stack: [],
    dice: 0,
    nomsterCalled: false,
    effects: [],
    counters: {},
  };
  spawnBoss(s, setup.bosses[0], 0);
  spawnBoss(s, setup.bosses[1], 1);
  return s;
}

function spawnBoss(s: GameState, cardId: string, owner: 0 | 1) {
  const c = card(cardId);
  if (!hasBody(c) || c.baseAP == null) {
    log(s, `ASK plate on ${c.name}; boss not spawned.`);
    return;
  }
  spawn(s, cardId, owner, "boss", 0, { resting: false, ap: c.baseAP });
}

function makePlayer(
  id: 0 | 1,
  name: string,
  deckIds: string[],
  sectors: string[],
  bossId: string,
  seed: number,
): Player {
  const shuffled = shuffle(deckIds.slice(), seed);
  return {
    id,
    name,
    deck: shuffled,
    hand: [],
    discard: [],
    sectors: sectors.slice(0, 5),
    bossId,
    xp: 0,
    dpFree: MAX_DP_IN_PLAY,
    mulligans: 0,
    kept: false,
  };
}

function draw(p: Player, n: number) {
  for (let i = 0; i < n; i++) {
    const top = p.deck.shift();
    if (!top) break;
    p.hand.push(top);
  }
}

export function getLegalActions(s: GameState): GameAction[] {
  if (s.winner !== null || s.phase === "game_over") return [];
  if (s.queue.length) return s.queue[0]!.options.map((_, index) => ({ type: "choose" as const, index }));
  if (s.window) return [{ type: "pass_response" }, ...responses(s, s.active)];
  if (s.combat) {
    const open = s.combat.step === "response" && !s.combat.closed;
    return [{ type: "pass_combat" }, ...(open ? responses(s, s.active) : [])];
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

function turnActions(s: GameState): GameAction[] {
  const acts: GameAction[] = [];
  if (!entranceStuck(s) && !mustRestLocked(s)) acts.push({ type: "pass_phase" });
  const p = s.players[s.active]!;
  const me = s.active;

  if (s.phase === "start" || s.phase === "waking" || s.phase === "end") {
    return acts;
  }

  if (s.phase === "last_call") {
    for (const id of unique(p.hand)) {
      const c = card(id);
      if (c.type === "item" && encoded(c) && (c.callingCost ?? 99) <= p.xp && !keyTaken(s, me, c)) {
        for (const t of partyOf(s, me)) {
          if (!mayEquip(s, t, c)) continue;
          acts.push({ type: "attach", cardId: id, targetId: t.id });
        }
      }
      if (c.type === "event" && eventReady(s, me, c) && (c.callingCost ?? 99) <= p.xp) {
        acts.push({ type: "call_event", cardId: id });
      }
    }
    return acts;
  }

  const bosses = s.inst.filter((i) => i.owner === me && i.loc === "boss" && currentHearts(s, i) > 0);
  const allies =
    s.phase === "party"
      ? [...partyOf(s, me), ...bosses]
      : s.phase === "nomster"
        ? [...nomsOf(s, me), ...bosses]
        : [];

  if (s.phase === "party" || s.phase === "nomster") {
    for (const id of unique(p.hand)) {
      const c = card(id);
      if (s.phase === "party") {
        if (
          (c.type === "champion" || isPathfinder(c)) &&
          hasBody(c) &&
          c.callingCost != null &&
          c.callingCost <= p.xp &&
          !keyTaken(s, me, c)
        ) {
          for (let slot = 0; slot < PARTY_SLOTS; slot++) {
            const sitting = partyOf(s, me).find((i) => i.slot === slot);
            if (!sitting) acts.push({ type: "call", cardId: id, dest: "party", slot });
            if (sitting && printsKeyword(id, "call-return-ally")) {
              acts.push({ type: "call", cardId: id, dest: "party", slot, returnAlly: sitting.id });
            }
          }
        }
        if (c.type === "item" && encoded(c) && (c.callingCost ?? 99) <= p.xp && !keyTaken(s, me, c)) {
          for (const t of partyOf(s, me)) {
            if (!mayEquip(s, t, c)) continue;
            acts.push({ type: "attach", cardId: id, targetId: t.id });
          }
        }
        // "You may Call this card into play Attached to a Party Ally."
        if (printsKeyword(id, "companion") && c.callingCost != null && c.callingCost <= p.xp && !keyTaken(s, me, c)) {
          for (const t of partyOf(s, me)) {
            if (roomForCompanion(s, t)) acts.push({ type: "attach", cardId: id, targetId: t.id });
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
        if (c.type === "transformation" && c.callingCost != null && c.callingCost <= p.xp && !keyTaken(s, me, c)) {
          for (const t of transformOnto(s, me, c)) acts.push({ type: "transform", cardId: id, targetId: t.id });
        }
      }
      // Rulebook p.7: Events may be Called in the Party, Nomster or Last Call phase.
      if (c.type === "event" && eventReady(s, me, c) && (c.callingCost ?? 99) <= p.xp) {
        acts.push({ type: "call_event", cardId: id });
      }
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
            for (const space of freeNomsterSpaces(s, me)) {
              acts.push({ type: "call", cardId: id, dest: "nomster", slot, space });
            }
          }
        }
      }
    }
  }

  for (const a of allies) {
    if (s.activeAlly && s.activeAlly !== a.id && !a.resting) continue;
    if (a.resting) continue;
    const cardActions = !a.stunned;
    // Rulebook p.8: a Boss remains in its Final Sector.
    if (cardActions && a.ap > 0 && moveOf(s, a) > 0 && a.loc !== "boss" && !hasFlag(s, a, "no-move")) {
      const maxStep = moveOf(s, a);
      const from = a.space < 0 ? -1 : a.space;
      // Both walk the whole Lane: a Nomster may cross onto the enemy side to Attack their Party
      // (owner ruling 2026-11-29). Nothing walks into the Entrance.
      const lo = 0;
      const hi = laneLength(s, laneOf(a)) - 1;
      for (let step = 1; step <= maxStep; step++) {
        const space = from + step;
        if (space > hi) break;
        if (a.loc === "nomster" && nomsterOn(s, me, space, a.id)) continue;
        if (pathBlocked(s, a, space)) continue;
        acts.push({ type: "move", instId: a.id, space });
      }
      // Rulebook p.10: a Move goes forward or backward. Nothing moves back to the Entrance.
      for (let step = 1; step <= maxStep && from >= 0; step++) {
        const space = from - step;
        if (space < lo) break;
        if (a.loc === "nomster" && nomsterOn(s, me, space, a.id)) continue;
        if (pathBlocked(s, a, space)) continue;
        acts.push({ type: "move", instId: a.id, space });
      }
    }
    if (cardActions && a.ap > 0) {
      if (!hasFlag(s, a, "no-attack")) {
        for (const t of targets(s, a)) acts.push({ type: "attack", instId: a.id, targetId: t.id });
      }
      for (const space of warpSpaces(s, a)) {
        acts.push({ type: "warp", instId: a.id, space });
      }
    }
    if (cardActions && a.ap > 0 && a.loc === "party") {
      const seenSwap = new Set<string>();
      for (const g of a.gear) {
        const to = g.role === "equipped" ? "packed" : g.role === "packed" ? "equipped" : null;
        if (!to || seenSwap.has(g.cardId + to)) continue;
        if (to === "packed" ? !roomToPack(a) : !roomToEquip(s, a)) continue;
        seenSwap.add(g.cardId + to);
        acts.push({ type: "swap", instId: a.id, cardId: g.cardId, to });
      }
    }
    if (!(a.loc === "party" && a.space < 0)) {
      acts.push({ type: "rest", instId: a.id });
    }
    const seen = new Set<string>();
    // Stun turns off card actions, Activate included (rulebook p.vii; owner ruling 2026-11-29).
    for (const { cardId, a: line } of cardActions ? lines(s, a, "activate") : []) {
      if (a.ap < line.cost.ap || seen.has(cardId)) continue;
      seen.add(cardId);
      acts.push({ type: "activate", instId: a.id, cardId });
    }
    const c = defOf(a);
    if (c.type === "champion" && a.level < MAX_LEVEL && (c.callingCost ?? 99) <= p.xp) {
      acts.push({ type: "level_up", instId: a.id });
    }
  }
  if (s.phase === "party" || s.phase === "nomster") {
    for (const body of s.inst) {
      if (body.owner !== me) continue;
      if (body.loc !== "party" && body.loc !== "nomster") continue;
      const ownPhase = (s.phase === "party" && body.loc === "party") || (s.phase === "nomster" && body.loc === "nomster");
      if (ownPhase) acts.push({ type: "release", instId: body.id });
      const seenRel = new Set<string>();
      for (const g of releasable(body, me)) {
        if (seenRel.has(g.cardId)) continue;
        seenRel.add(g.cardId);
        acts.push({ type: "release", instId: body.id, cardId: g.cardId });
      }
    }
  }
  return acts;
}

function mustRestLocked(s: GameState): boolean {
  if (!s.activeAlly) return false;
  const a = s.inst.find((i) => i.id === s.activeAlly);
  if (!a || a.resting) return false;
  if (a.loc === "boss") return true;
  return a.ap <= 0;
}

function utilityOf(inst: Inst): number | null {
  if (inst.loc !== "party") return null;
  const u = defOf(inst).utility;
  return u == null ? null : u;
}


/** Equip and pack each cap at Utility (p.11). Items, a Companion and a hex (Yokey) all use a slot (owner rulings 2026-11-29). */
function roomToEquip(s: GameState, inst: Inst): boolean {
  const u = utilityOf(inst);
  return u != null && takesGear(s, inst) && inst.gear.filter((g) => g.role !== "packed").length < u;
}

function roomToPack(inst: Inst): boolean {
  const u = utilityOf(inst);
  return u != null && inst.gear.filter((g) => g.role === "packed").length < u;
}

/** Room for this Item on this card, and nothing on the card forbids it ("Cannot equip Mutations"). */
function mayEquip(s: GameState, t: Inst, c: CardDef): boolean {
  if (!roomToEquip(s, t)) return false;
  return !(isType(c, "mutation") && hasKeyword(s, t, "cannot-equip-mutations"));
}

/**
 * An Item or Event whose printed text is not in the engine yet would be paid for and do nothing,
 * so it is not offered until it is encoded (src/data/abilities.ts).
 */
function encoded(c: CardDef): boolean {
  return !c.text || (c.abilities ?? []).length > 0;
}

/** The cards a "Target …" line may pick, for the explorer `who`. `at` is where the card that asks stands. */
function pickPool(s: GameState, who: 0 | 1, e: Extract<Effect, { do: "pick" }>, at?: Inst): Inst[] {
  return s.inst.filter((i) => {
    if (i.loc === "relic") return e.who === "local" && !!at && currentHearts(s, i) > 0 && local(s, i, at);
    if (!ON_BOARD.has(i.loc) || currentHearts(s, i) <= 0) return false;
    switch (e.who) {
      case "local":
        return !!at && local(s, i, at);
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

/**
 * "Foods will Heal 2X hearts": 2 for the Sector that says so, times 2 for each Relic within reach that does.
 * Owner ruling 2026-12-01: the effects multiply (Golden Boar with Dockside Kraken heals 4X).
 */
function foodMultiple(s: GameState, at: Inst): number {
  const relics = s.inst.filter(
    (o) =>
      o.loc === "relic" &&
      currentHearts(s, o) > 0 &&
      carried(o).some((x) => x.a.kind === "keyword" && x.a.keyword === "foods-heal-double" && inReach(s, o, at, x.a.scope.where)),
  ).length;
  return 2 ** (relics + (hasKeyword(s, at, "foods-heal-double") ? 1 : 0));
}

/** The Champions and Pathfinders in hand that Tag Team could Call once a Party Ally has gone back. */
function tagCalls(s: GameState, who: 0 | 1): string[] {
  return unique(s.players[who]!.hand).filter((id) => {
    const c = card(id);
    if (!(c.type === "champion" || isPathfinder(c)) || !hasBody(c)) return false;
    return !keyTaken(s, who, c) || partyOf(s, who).some((i) => i.cardId === id);
  });
}

/** An Event may be Called when every card it must target is there to target. */
function eventReady(s: GameState, who: 0 | 1, c: CardDef): boolean {
  const line = (c.abilities ?? []).find((a) => a.kind === "event");
  if (!line || line.kind !== "event") return false;
  if (!line.do.every((e) => e.do !== "pick" || pickPool(s, who, e).length > 0)) return false;
  // Tag Team Calls a different card from the one it Returns, so one must be in hand.
  const tag = line.do.some((e) => e.do === "pick" && e.then.some((t) => t.do === "tag-team"));
  return !tag || tagCalls(s, who).length > 0;
}

/** A Party member goes back to its owner's hand; what it carried is Discarded. Returns where it stood. */
function returnToHand(s: GameState, ally: Inst): { slot: number; space: number } {
  const owner = s.players[ally.owner]!;
  owner.hand.push(ally.cardId);
  discardGear(s, ally.gear);
  owner.discard.push(...(ally.under ?? []));
  s.inst = s.inst.filter((x) => x.id !== ally.id);
  leftPlay(s, ally.id);
  if (s.activeAlly === ally.id) s.activeAlly = null;
  return { slot: ally.slot, space: ally.space };
}

/** Attached cards an explorer may Release: their own, in use, and not "cannot be unattached". */
function releasable(body: Inst, who: 0 | 1): Gear[] {
  return body.gear.filter((g) => g.owner === who && g.role !== "packed" && !printsKeyword(g.cardId, "cannot-unattach"));
}

function unique(ids: string[]): string[] {
  return [...new Set(ids)];
}

/** Could `a` Attack `t` if it were in range? Flying needs Flying, Reach or Long Range. */
function canHit(s: GameState, a: Inst, t: Inst): boolean {
  if (!genesOf(s, t).includes("flying")) return true;
  return mayHitFlying(genesOf(s, a));
}

/**
 * Range is the attacker's own Sector on its Lane (a Local, rulebook p.vi). Long Range adds the
 * adjacent Sectors of that Lane (p.iv). Nothing reaches across to the other Lane.
 */
function targets(s: GameState, a: Inst): Inst[] {
  const enemy: 0 | 1 = a.owner === 0 ? 1 : 0;
  const mine = genesOf(s, a);
  const pool = s.inst.filter((t) => {
    // A Relic is neither Ally nor Enemy: either side may Attack it (p.11).
    if (t.loc === "relic") {
      const apart = sectorsApart(s, a, t);
      return currentHearts(s, t) > 0 && apart != null && (apart === 0 || longRange(mine, apart));
    }
    if (t.owner !== enemy) return false;
    if (t.loc !== "party" && t.loc !== "nomster" && t.loc !== "boss") return false;
    // Owner ruling 2026-11-29: Nomsters cannot Attack the enemy Boss.
    if (a.loc === "nomster" && t.loc === "boss") return false;
    if (currentHearts(s, t) <= 0) return false;
    const apart = sectorsApart(s, a, t);
    if (apart == null) return false;
    return apart === 0 || longRange(mine, apart);
  }).filter((t) => canHit(s, a, t));
  const taunt = pool.filter((t) => local(s, a, t) && hasKeyword(s, t, "must-be-targeted"));
  return taunt.length ? taunt : pool;
}

// ---- Responses (rulebook p.16; ENGINE_BLUEPRINT §6.4 step 2) -----------------------------------

function rival(p: 0 | 1): 0 | 1 {
  return (p ^ 1) as 0 | 1;
}

/** Give the turn to `who`, now or once the waiting decisions are answered. */
function handTo(s: GameState, who: 0 | 1): void {
  if (s.queue.length) s.queueResume = who;
  else s.active = who;
}

/**
 * What `who` may do as a Response right now: Release an attached card that prints "as a Response".
 * A card that answers a Local Attack needs the Attacker in its bearer's Sector (owner ruling 2026-12-01).
 * The card leaves its bearer when the Response is made; what it does waits on the window's stack.
 */
function responses(s: GameState, who: 0 | 1): GameAction[] {
  const cbt = s.combat;
  const atk = cbt ? s.inst.find((x) => x.id === cbt.attackerId) : undefined;
  const out: GameAction[] = [];
  for (const body of s.inst) {
    if (!ON_BOARD.has(body.loc)) continue;
    const seen = new Set<string>();
    for (const g of releasable(body, who)) {
      if (seen.has(g.cardId)) continue;
      const near = (x: Inst | undefined) => !!x && (x.id === body.id || local(s, body, x));
      const fits =
        printsKeyword(g.cardId, "response") || (printsKeyword(g.cardId, "response-local-attack") && near(atk));
      if (!fits) continue;
      seen.add(g.cardId);
      out.push({ type: "release", instId: body.id, cardId: g.cardId });
    }
  }
  return out;
}

/** The open Response window, whichever kind it is. */
function openWindow(s: GameState): { priority?: 0 | 1; passes?: number; pending?: Job[][] } | null {
  if (s.window) return s.window;
  return s.combat && s.combat.step === "response" && !s.combat.closed ? s.combat : null;
}

/** A Response was made: the passes start over and the other explorer may answer it, if they can. */
function afterResponse(s: GameState, by: 0 | 1): void {
  const w = openWindow(s);
  if (!w) return;
  w.passes = 0;
  const next = responses(s, rival(by)).length ? rival(by) : by;
  w.priority = next;
  handTo(s, next);
}

/**
 * Both explorers passed: the newest Response resolves (first in, last out: p.16; owner ruling 2026-12-01).
 * If older Responses still wait, the window opens again before the next one resolves (owner ruling
 * 2026-12-01), first for the explorer who did not make the Response that just resolved. With nobody
 * able to respond, the next one resolves at once. True when every Response has resolved.
 */
function resolveResponses(s: GameState, w: { priority?: 0 | 1; passes?: number; pending?: Job[][] }): boolean {
  for (;;) {
    const jobs = w.pending?.pop();
    if (!jobs) return true;
    const by = jobs[0]?.owner ?? s.active;
    pushJobs(s, jobs);
    if (!w.pending?.length) return true;
    // A cancelled Attack has no window left to reopen; what was already made still resolves.
    if (s.window !== w && s.combat !== w) continue;
    const next = responses(s, rival(by)).length ? rival(by) : responses(s, by).length ? by : null;
    if (next === null && !s.queue.length) continue;
    w.passes = 0;
    w.priority = next ?? by;
    handTo(s, w.priority);
    return false;
  }
}

/**
 * A pass in a Response window. True when the window closes: both passed in a row, or the other
 * explorer has nothing to respond with.
 */
function passWindow(s: GameState, w: { priority?: 0 | 1; passes?: number }): boolean {
  w.passes = (w.passes ?? 0) + 1;
  const other = rival(w.priority ?? s.active);
  if (w.passes < 2 && responses(s, other).length) {
    w.priority = other;
    s.active = other;
    return false;
  }
  return true;
}

/**
 * A Move or Activate was declared and paid for. If the other explorer can respond, it waits in a
 * window; otherwise it resolves now. (The acting explorer needs no window of their own: they may
 * Release a card before or after the action anyway.)
 */
function declare(s: GameState, a: Respond["action"], actor: 0 | 1): void {
  if (!responses(s, rival(actor)).length) {
    resolveDeclared(s, a);
    return;
  }
  s.window = { action: a, actor, priority: rival(actor), passes: 0 };
  s.active = rival(actor);
  log(s, "Response window.");
}

function resolveDeclared(s: GameState, a: Respond["action"]): void {
  const i = s.inst.find((x) => x.id === a.instId);
  if (!i) return;
  if (a.type === "move") {
    const from = sectorOf(s, i)?.k;
    i.space = a.space;
    log(s, `${card(i.cardId).name} moves to ${describeSpace(s, laneOf(i), a.space)}.`);
    if (sectorOf(s, i)?.k !== from) noticeEnter(s, i);
    return;
  }
  const line = lines(s, i, "activate").find((x) => x.cardId === a.cardId);
  if (!line) return;
  log(s, `${card(i.cardId).name} uses ${line.a.name ?? card(a.cardId).name}.`);
  pushJobs(s, [job(s, i.owner, a.cardId, "ACTIVATE", i, line.a.do)]);
}

export function applyAction(s: GameState, a: GameAction): GameState {
  const legal = getLegalActions(s);
  if (!legal.some((x) => sameAction(x, a))) return s;
  const n = clone(s);
  run(n, a);
  shrinkKO(n);
  checkWin(n);
  return n;
}

/**
 * A card whose hearts drop to the damage it has taken is KO'd at once: an "X" total shrinking (owner ruling
 * 2026-11-29), or a heart bonus ending (leaving Dino Mart, an Item coming off). Nobody gains its XP Prize.
 * A Boss at 0 hearts is the win check's.
 */
function shrinkKO(s: GameState) {
  const gone = s.inst.filter((i) => (i.loc === "party" || i.loc === "nomster") && currentHearts(s, i) <= 0);
  if (gone.length) koMany(s, gone, null);
}

function sameAction(a: GameAction, b: GameAction): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function run(s: GameState, a: GameAction) {
  const p = s.players[s.active]!;
  if (cancelledOnDeclare(s, a)) return;
  switch (a.type) {
    case "roll_order": {
      // Rulebook p.06: roll; the higher roll chooses. A tie rolls again.
      do s.rolls = [roll(s), roll(s)];
      while (s.rolls[0] === s.rolls[1]);
      s.phase = "choose_first";
      const hi = s.rolls[0] > s.rolls[1] ? 0 : 1;
      s.active = hi as 0 | 1;
      log(s, `${s.players[0]!.name} rolled ${s.rolls[0]}, ${s.players[1]!.name} rolled ${s.rolls[1]}.`);
      return;
    }
    case "choose_first": {
      s.first = a.player;
      s.active = a.player;
      for (const pl of s.players) draw(pl, STARTING_HAND);
      s.phase = "mulligan";
      log(s, `${s.players[a.player]!.name} goes first. Draw ${STARTING_HAND}.`);
      return;
    }
    case "mulligan": {
      p.mulligans += 1;
      p.deck.push(...p.hand);
      p.hand = [];
      p.deck = shuffle(p.deck, s.seed + 100 + p.id * 9 + p.mulligans);
      draw(p, STARTING_HAND);
      log(s, `${p.name} mulligans (${p.mulligans}).`);
      // Rulebook p.06: bottom 1 card per mulligan this game. The explorer picks which.
      askBottom(s, p.id, Math.min(p.mulligans, p.hand.length));
      return;
    }
    case "keep_hand": {
      p.kept = true;
      s.phase = "starter";
      log(s, `${p.name} keeps.`);
      return;
    }
    case "choose_starter": {
      takeFromHand(p, a.cardId);
      // Owner rulings 2026-11-29: the starter does not enter play Resting, and stands at the Entrance.
      const inst = spawn(s, a.cardId, p.id, "party", 0, {
        resting: false,
        ap: card(a.cardId).baseAP ?? 0,
        space: -1,
        enteredThisTurn: false,
      });
      p.starter = a.cardId;
      log(s, `${p.name} starts ${card(a.cardId).name} at the Entrance in party 1.`);
      const other = s.players[(p.id ^ 1) as 0 | 1]!;
      if (!other.kept) {
        s.active = other.id;
        s.phase = "mulligan";
      } else if (!other.starter) {
        s.active = other.id;
        s.phase = "starter";
      } else {
        s.phase = "reveal";
        s.active = s.first ?? 0;
      }
      void inst;
      return;
    }
    case "ack_reveal": {
      s.revealed = true;
      s.turn = 1;
      s.active = s.first ?? 0;
      s.phase = "start";
      log(s, "Sectors and bosses revealed. START OF TURN.");
      return;
    }
    case "pass_phase": {
      advance(s);
      return;
    }
    case "call": {
      const c = card(a.cardId);
      takeFromHand(p, a.cardId);
      if (a.dest === "party") {
        let space = -1;
        let entered = true;
        if (a.returnAlly) {
          space = returnToHand(s, mustInst(s, a.returnAlly)).space;
          entered = false;
        }
        p.xp -= c.callingCost ?? 0;
        const body = spawn(s, a.cardId, p.id, "party", a.slot, {
          resting: false,
          ap: c.baseAP ?? 0,
          space,
          level: 0,
          enteredThisTurn: entered,
        });
        log(s, `${p.name} calls ${c.name}.`);
        emit(s, "CALL", body);
        return;
      } else {
        const cost = c.dp ?? c.callingCost ?? 0;
        p.dpFree -= cost;
        const space = a.space ?? freeNomsterSpaces(s, p.id)[0];
        if (space == null) return;
        s.nomsterCalled = true;
        const body = spawn(s, a.cardId, p.id, "nomster", a.slot, {
          resting: false,
          ap: c.baseAP!,
          space,
        });
        log(s, `${p.name} calls ${c.name}.`);
        emit(s, "CALL", body);
      }
      return;
    }
    case "call_relic": {
      const c = card(a.cardId);
      takeFromHand(p, a.cardId);
      p.xp -= c.callingCost ?? 0;
      const body = spawn(s, a.cardId, p.id, "relic", a.index, { resting: false, sector: { owner: a.sectorOwner, index: a.index } });
      log(s, `${p.name} calls ${c.name} under ${s.players[a.sectorOwner]!.name} S${a.index + 1}.`);
      emit(s, "CALL", body);
      return;
    }
    case "attach": {
      const c = card(a.cardId);
      takeFromHand(p, a.cardId);
      p.xp -= c.callingCost ?? 0;
      const t = mustInst(s, a.targetId);
      const g = addGear(s, t, a.cardId, p.id, c.type === "item" ? "equipped" : "companion");
      log(s, `${c.name} attaches to ${card(t.cardId).name}${g.role === "companion" ? " as a Companion" : ""}.`);
      pushJobs(s, collectGear(s, "CALL", t, g));
      return;
    }
    case "transform": {
      // Rulebook p.11: the form goes on top and replaces the card; damage and Rest stay.
      const c = card(a.cardId);
      takeFromHand(p, a.cardId);
      p.xp -= c.callingCost ?? 0;
      const t = mustInst(s, a.targetId);
      const was = card(t.cardId).name;
      t.under = [...(t.under ?? []), t.cardId];
      t.cardId = a.cardId;
      t.hearts = c.hearts ?? t.hearts;
      // Owner ruling 2026-11-29: AP resets to the form's printed AP, and the level is lost.
      t.ap = c.baseAP ?? 0;
      t.level = 0;
      log(s, `${was} transforms into ${c.name}.`);
      if (currentHearts(s, t) <= 0) {
        ko(s, t, null);
        return;
      }
      emit(s, "CALL", t);
      return;
    }
    case "call_event": {
      const c = card(a.cardId);
      takeFromHand(p, a.cardId);
      p.xp -= c.callingCost ?? 0;
      p.discard.push(a.cardId);
      log(s, `${p.name} plays ${c.name}.`);
      // The Event's text resolves now. It has no body, so its job speaks from a blank card.
      const line = (c.abilities ?? []).find((x) => x.kind === "event");
      if (line?.kind === "event") {
        const nobody: Inst = {
          id: "", cardId: a.cardId, owner: p.id, loc: "discard", slot: -1, space: -1, hearts: 0, damage: 0, ap: 0,
          resting: false, level: 0, stunned: false, gear: [], attackedThisTurn: false, attacksDeclared: 0, enteredThisTurn: false,
        };
        pushJobs(s, [job(s, p.id, a.cardId, "EVENT", nobody, line.do)]);
      }
      return;
    }
    case "move": {
      const i = mustInst(s, a.instId);
      i.ap -= 1;
      s.activeAlly = i.id;
      declare(s, a, i.owner);
      return;
    }
    case "warp": {
      const i = mustInst(s, a.instId);
      i.ap -= warpLine(s, i)?.cost.ap ?? 1;
      i.space = a.space;
      s.activeAlly = i.id;
      log(s, `${card(i.cardId).name} warps to ${describeSpace(s, laneOf(i), a.space)}.`);
      noticeEnter(s, i);
      return;
    }
    case "attack": {
      const i = mustInst(s, a.instId);
      const t = mustInst(s, a.targetId);
      i.ap -= 1;
      s.activeAlly = i.id;
      s.combat = { attackerId: i.id, targetId: t.id, step: "response", qrAfter: false, priority: t.owner, passes: 0 };
      t.attackedThisTurn = true;
      // Rulebook p.13: the Response Window starts with the Defender.
      s.active = t.owner;
      log(s, `${card(i.cardId).name} declares Attack on ${card(t.cardId).name}.`);
      return;
    }
    case "pass_combat": {
      // Rulebook p.16: the window closes when both explorers pass in a row.
      const cbt = s.combat;
      if (cbt && cbt.step === "response" && !cbt.closed) {
        if (!passWindow(s, cbt)) return;
        if (!resolveResponses(s, cbt)) return;
        cbt.closed = true;
        // A Response may have cancelled the Attack, or left a decision to answer first.
        if (!s.combat || s.queue.length) return;
      }
      advanceCombat(s);
      return;
    }
    case "pass_response": {
      const w = s.window;
      if (!w || !passWindow(s, w)) return;
      if (!resolveResponses(s, w)) return;
      s.window = null;
      s.active = w.actor;
      resolveDeclared(s, w.action);
      return;
    }
    case "activate": {
      const i = mustInst(s, a.instId);
      const line = lines(s, i, "activate").find((x) => x.cardId === a.cardId);
      if (!line) return;
      i.ap -= line.a.cost.ap;
      s.activeAlly = i.id;
      declare(s, a, i.owner);
      return;
    }
    case "rest": {
      const i = mustInst(s, a.instId);
      i.resting = true;
      i.ap = 0;
      i.stunned = false;
      rested(s, i.id);
      s.activeAlly = null;
      const c = defOf(i);
      if (isChampion(c) || (isPathfinder(c) && i.loc === "party")) {
        const gain = c.callingCost ?? 0;
        p.xp = Math.min(MAX_XP, p.xp + gain);
        log(s, `${c.name} rests. +${gain} XP (pool ${p.xp}).`);
      } else {
        log(s, `${c.name} rests.`);
      }
      emit(s, "REST", i);
      return;
    }
    case "level_up": {
      const i = mustInst(s, a.instId);
      const c = defOf(i);
      p.xp -= c.callingCost ?? 0;
      i.level += 1;
      log(s, `${c.name} levels to ${i.level}.`);
      emit(s, "LEVEL", i);
      return;
    }
    case "swap": {
      const i = mustInst(s, a.instId);
      i.ap -= 1;
      s.activeAlly = i.id;
      const g = i.gear.find((x) => x.cardId === a.cardId && x.role === (a.to === "packed" ? "equipped" : "packed"));
      if (g) g.role = a.to;
      log(s, `${card(i.cardId).name} swaps ${card(a.cardId).name} to ${a.to}.`);
      return;
    }
    case "release": {
      const i = mustInst(s, a.instId);
      if (a.cardId) {
        const g = releasable(i, p.id).find((x) => x.cardId === a.cardId);
        // Inside a Response window this Release is a Response: its effect waits for the window to close.
        const w = openWindow(s);
        if (g && w) (w.pending ??= []).push(releaseGear(s, i, g, true));
        else if (g) releaseGear(s, i, g);
        afterResponse(s, p.id);
        return;
      }
      releaseBody(s, i);
      return;
    }
    case "choose": {
      answer(s, a.index);
      return;
    }
  }
}

/**
 * Put a decision to an explorer (ENGINE_BLUEPRINT §6.2). Play passes to them until it is answered.
 * A decision with one option and no way to decline is not a decision: it resolves at once.
 */
function ask(s: GameState, who: 0 | 1, prompt: string, options: ChoiceOption[], then: Pending["then"]): void {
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

function answer(s: GameState, index: number): void {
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
function resolveChoice(s: GameState, then: Pending["then"], value: string | null): void {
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
      if (j && value !== null) j.target = value;
      return;
    }
    default:
      throw new Error("no handler for decision " + then.do);
  }
}

function askResearch(s: GameState, who: 0 | 1, n: number): void {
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

function askBottom(s: GameState, who: 0 | 1, left: number): void {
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

const DEFENSE_NAMES: Record<string, string> = {
  evasive: "Evasive Maneuvers",
  "defense-mechanism": "Defense Mechanism",
  "quick-reflexes": "Quick Reflex",
};

function askDefenseOrder(s: GameState, who: 0 | 1, left: string[], all = left.join(",")): void {
  ask(
    s,
    who,
    "Which DEFENSE trigger resolves first?",
    left.map((x) => ({ label: DEFENSE_NAMES[x] ?? x, value: x })),
    { do: "defense-first", ctx: { all, who } },
  );
}

function heal(s: GameState, t: Inst, n: number): void {
  const before = t.damage;
  t.damage -= healTaken(s, t, n);
  log(s, `${card(t.cardId).name} heals ${before - t.damage}.`);
}

/**
 * on-declare (ENGINE_BLUEPRINT §6.3). Truth Seeker: "Local Enemies must roll a d6 whenever they declare
 * an Action; if odds, Cancel that Action." A cancelled card action still costs its AP (p.14).
 */
function cancelledOnDeclare(s: GameState, a: GameAction): boolean {
  if (a.type !== "move" && a.type !== "warp" && a.type !== "attack" && a.type !== "activate" && a.type !== "swap") return false;
  const i = s.inst.find((x) => x.id === a.instId);
  if (!i) return false;
  const seers = s.inst.filter(
    (x) => x.owner !== i.owner && currentHearts(s, x) > 0 && local(s, x, i) && hasKeyword(s, x, "truth-seeker"),
  );
  for (const seer of seers) {
    const r = roll(s);
    log(s, `${card(i.cardId).name} declares an Action by ${card(seer.cardId).name}: rolls ${r}.`);
    if (r % 2 === 1) {
      const cost =
        a.type === "activate"
          ? (lines(s, i, "activate").find((x) => x.cardId === a.cardId)?.a.cost.ap ?? 1)
          : a.type === "warp"
            ? (warpLine(s, i)?.cost.ap ?? 1)
            : 1;
      i.ap = Math.max(0, i.ap - cost);
      s.activeAlly = i.id;
      log(s, "The Action is cancelled.");
      return true;
    }
  }
  return false;
}

function applyDamage(
  s: GameState,
  t: Inst,
  raw: number,
  piercing: boolean,
  source: Inst | null,
  kind: DamageKind = "effect",
): number {
  const { amount: n, why } = damageTaken(s, t, Math.max(0, raw), { kind, piercing });
  t.damage += n;
  if (source && siphonHeal(genesOf(s, source), n) > 0) {
    source.damage -= healTaken(s, source, 1);
  }
  log(s, why ? `${card(t.cardId).name} takes no damage (${why}).` : `${card(t.cardId).name} takes ${n} damage.`);
  return n;
}

/**
 * Owner ruling 2026-11-30: Quick Reflex only triggers when the Attacker is within the defending card's
 * range (its own Sector; the adjacent one too if it has Long Range), unless the card says otherwise.
 * Owner ruling 2026-12-01: "within range" means the defending card could Attack the Attacker, so a
 * Flying Attacker needs a defender with Flying, Reach or Long Range.
 */
function reflexInRange(s: GameState, atk: Inst, def: Inst): boolean {
  if (hasKeyword(s, def, "reflex-any-range")) return true;
  if (!canHit(s, def, atk)) return false;
  const apart = sectorsApart(s, def, atk);
  return apart === 0 || (apart != null && longRange(genesOf(s, def), apart));
}

function advanceCombat(s: GameState) {
  const cbt = s.combat;
  if (!cbt) return;
  const atk = s.inst.find((x) => x.id === cbt.attackerId);
  const def = s.inst.find((x) => x.id === cbt.targetId);
  if (atk && !def && cbt.step === "resolve") {
    // The hit KO'd the target. The Attack resolved, so its ATTACK triggers still happen;
    // a line that needs the target finds none and does nothing.
    cbt.step = "attack_trig";
    log(s, "ATTACK trigger window.");
    if (currentHearts(s, atk) > 0) pushJobs(s, collect(s, "ATTACK", atk));
    return;
  }
  if (!atk || !def) {
    s.combat = null;
    return;
  }
  if (cbt.step === "response") {
    const quiet = hasKeyword(s, atk, "quiet-attack");
    if (!cbt.order) {
      const trig = [
        evasiveApplies(s, atk, def) ? "evasive" : null,
        genesOf(s, def).includes("defense-mechanism") ? "defense-mechanism" : null,
        !quiet && genesOf(s, def).includes("quick-reflexes") && reflexInRange(s, atk, def) ? "quick-reflexes" : null,
      ].filter((x): x is string => x !== null);
      // Owner ruling 2026-11-29: with more than one DEFENSE trigger, the defending explorer orders them.
      if (trig.length > 1) {
        cbt.order = [];
        askDefenseOrder(s, def.owner, trig);
        if (s.queue.length) return;
      } else cbt.order = trig;
    }
    s.active = atk.owner;
    cbt.step = "defense";
    log(s, "Defense trigger window.");
    for (const tr of cbt.order) {
      if (currentHearts(s, atk) <= 0) break;
      if (tr === "evasive") {
        const r = roll(s);
        log(s, `${card(def.cardId).name}: Evasive Maneuvers rolls ${r}.`);
        if (r % 2 === 0) {
          log(s, "The Attack is cancelled.");
          s.combat = null;
          return;
        }
      } else if (tr === "defense-mechanism") {
        applyDamage(s, atk, defenseMechanismDamage(genesOf(s, def)), false, def);
      } else if (tr === "quick-reflexes") {
        const qr = roll(s);
        const reflex = quickReflexTiming(genesOf(s, def), qr, quiet);
        if (reflex) {
          log(s, `Quick Reflex rolls ${qr}.`);
          if (reflex === "before") applyDamage(s, atk, powerOf(s, def), false, def);
          else cbt.qrAfter = true;
        }
      }
    }
    if (currentHearts(s, atk) <= 0) ko(s, atk, def.owner);
    return;
  }
  if (cbt.step === "defense") {
    cbt.step = "resolve";
    if (currentHearts(s, atk) <= 0) {
      log(s, "Attacker is gone; resolve skipped.");
      s.combat = null;
      return;
    }
    const focusRoll = genesOf(s, atk).includes("focus") ? roll(s) : 0;
    const pow = focusPower(powerOf(s, atk, def), genesOf(s, atk), focusRoll);
    atk.attacksDeclared += 1;
    if (focusRoll) log(s, `Focus rolls ${focusRoll}.`);
    const piercing = hasKeyword(s, atk, "piercing");
    applyDamage(s, def, pow, piercing, atk, "attack");
    if (cbt.qrAfter && currentHearts(s, atk) > 0) {
      applyDamage(s, atk, powerOf(s, def), false, def);
    }
    if (currentHearts(s, def) <= 0) {
      const k = s.players[atk.owner]!;
      // Hunter and Boost speak of KOing an Enemy; a Relic is not one.
      const enemyKO = def.loc !== "relic";
      const gained = enemyKO ? hunterXp(genesOf(s, atk)) : 0;
      if (gained) {
        k.xp = Math.min(MAX_XP, k.xp + gained);
        log(s, "Hunter: +1 XP.");
      }
      if (enemyKO) atk.ap += boostAp(genesOf(s, atk));
      ko(s, def, atk.owner);
    }
    if (currentHearts(s, atk) <= 0) ko(s, atk, def.owner);
    return;
  }
  if (cbt.step === "resolve") {
    cbt.step = "attack_trig";
    log(s, "ATTACK trigger window.");
    if (currentHearts(s, atk) > 0) runAttackTrig(s, atk, def);
    return;
  }
  s.combat = null;
  log(s, "Combat ends.");
}

function runAttackTrig(s: GameState, atk: Inst, def: Inst) {
  emit(s, "ATTACK", atk, def);
}

function searchCall(s: GameState, p: Player, bearer: Inst, named: string, from?: "deck"): void {
  const zones: string[][] = from === "deck" ? [p.deck] : [p.deck, p.hand, p.discard];
  for (const zone of zones) {
    const ix = zone.findIndex((id) => card(id).name === named);
    if (ix < 0) continue;
    // Owner ruling 2026-11-30: with no free slot for it, the card is not Called.
    const found = card(zone[ix]!);
    const room = printsKeyword(found.id, "companion") ? roomForCompanion(s, bearer) : mayEquip(s, bearer, found);
    if (!room) {
      log(s, `${card(bearer.cardId).name} has no room for ${found.name}; it is not Called.`);
      return;
    }
    const [cardId] = zone.splice(ix, 1);
    // Rulebook p.viii: a deck that was searched is shuffled after.
    if (zone === p.deck) p.deck = shuffle(p.deck, s.seed + 700 + s.dice);
    const role: GearRole = printsKeyword(cardId!, "companion") ? "companion" : "equipped";
    const g = addGear(s, bearer, cardId!, p.id, role);
    log(s, `${card(bearer.cardId).name} searches ${card(cardId!).name}.`);
    pushJobs(s, collectGear(s, "CALL", bearer, g));
    return;
  }
}

function noticeEnter(s: GameState, i: Inst) {
  emit(s, "ENEMY_ENTERS", i);
}

function otherLocals(s: GameState, at: Inst, exclude: string): Inst[] {
  return s.inst.filter(
    (i) =>
      i.id !== exclude &&
      local(s, i, at) &&
      // A Relic counts as a Local of its Sector for damage (owner ruling 2026-11-30).
      (i.loc === "party" || i.loc === "nomster" || i.loc === "boss" || i.loc === "relic") &&
      currentHearts(s, i) > 0,
  );
}

// ---- Triggers (ENGINE_BLUEPRINT §6.1-6.2) -------------------------------------------------------

function job(s: GameState, owner: 0 | 1, cardId: string, event: Job["event"], self: Inst, effects: Effect[], target?: Inst): Job {
  return {
    id: `j${s.nextInst++}`,
    owner,
    cardId,
    event,
    self: self.id,
    at: clone(self),
    ...(target ? { target: target.id } : {}),
    effects: clone(effects),
    batch: 0,
  };
}

const ON_BOARD = new Set<Inst["loc"]>(["party", "nomster", "boss"]);

/**
 * Every trigger that `on` happening to `subject` sets off: the subject's own lines (and its Items'),
 * and for ENEMY_ENTERS the lines of each Local Enemy of the card that entered.
 */
function collect(s: GameState, on: TriggerOn, subject: Inst, other?: Inst): Job[] {
  const out: Job[] = [];
  const take = (holder: Inst, target?: Inst) => {
    for (const x of lines(s, holder, "trigger")) {
      if (x.a.on !== on) continue;
      if (on === "LEVEL" && x.a.level != null && x.a.level !== holder.level) continue;
      // A body arriving or leaving: the lines of what it carries speak only for their own arrival (collectGear).
      if (x.attached && (on === "RELEASE" || on === "KO" || on === "CALL")) continue;
      const owner = x.gear?.owner ?? holder.owner;
      const j = job(s, owner, x.cardId, on, holder, x.a.do, target);
      if (x.a.may) j.may = true;
      if (x.a.prompt) j.prompt = x.a.prompt;
      out.push(j);
    }
  };
  if (on === "ENEMY_ENTERS") {
    for (const l of s.inst) {
      if (l.owner === subject.owner || !ON_BOARD.has(l.loc) || currentHearts(s, l) <= 0) continue;
      if (local(s, l, subject)) take(l, subject);
    }
  } else take(subject, other);
  return out;
}

/** The triggers of one attached card on its own CALL or RELEASE ("Food resolves on Release", p.11). */
function collectGear(s: GameState, on: TriggerOn, body: Inst, g: Gear): Job[] {
  const out: Job[] = [];
  for (const a of card(g.cardId).abilities ?? []) {
    if (a.kind !== "trigger" || a.on !== on || !gateOpen(s, body, { a, attached: true })) continue;
    const j = job(s, g.owner, g.cardId, on, body, a.do);
    if (a.may) j.may = true;
    if (a.prompt) j.prompt = a.prompt;
    out.push(j);
  }
  return out;
}

/** Put triggers on the stack: the active explorer's first, then the other's (p.08, p.19). */
function pushJobs(s: GameState, jobs: Job[]): void {
  if (!jobs.length) return;
  const batch = s.nextInst++;
  const mine = jobs.filter((j) => j.owner === s.active);
  const theirs = jobs.filter((j) => j.owner !== s.active);
  for (const j of [...mine, ...theirs]) {
    j.batch = batch;
    s.stack.push(j);
  }
  drain(s);
}

function emit(s: GameState, on: TriggerOn, subject: Inst, other?: Inst): void {
  pushJobs(s, collect(s, on, subject, other));
}

let draining = false;

/** Resolve the stack until it is empty, a decision waits, or the match is over. */
function drain(s: GameState): void {
  if (draining) return;
  draining = true;
  try {
    while (!s.queue.length && s.stack.length && s.winner === null) {
      const j = s.stack[0]!;
      if (!j.ordered) {
        // One explorer with triggers from two different cards at once picks the order (p.19).
        const mates = s.stack.filter((x) => x.batch === j.batch && x.owner === j.owner && !x.ordered);
        if (new Set(mates.map((m) => m.cardId)).size > 1) {
          ask(
            s,
            j.owner,
            "Which trigger resolves first?",
            mates.map((m) => ({ label: `${card(m.cardId).name} (${m.event})`, value: m.id })),
            { do: "order", ctx: {} },
          );
          continue;
        }
        j.ordered = true;
      }
      if (j.may && !choiceFirst(j)) {
        const t = j.target ? s.inst.find((x) => x.id === j.target) : undefined;
        const label = describe(j, t);
        ask(s, j.owner, `${card(j.cardId).name}: ${j.prompt ?? label}?`, [{ label, value: "yes" }, { label: "Decline", value: null }], {
          do: "may",
          ctx: { job: j.id },
        });
        continue;
      }
      const eff = j.effects.shift();
      if (!eff) {
        s.stack.shift();
        continue;
      }
      runEffect(s, j, eff);
    }
  } finally {
    draining = false;
  }
}

/** A "may" whose first effect is itself a choice carries its Decline in that choice. */
function choiceFirst(j: Job): boolean {
  const e = j.effects[0];
  return e?.do === "heal" && e.who === "any-ally";
}

function describe(j: Job, t: Inst | undefined): string {
  const e = j.effects[0];
  const name = card(j.cardId).name;
  if (e?.do === "attach-self" && t) return `Attach ${name} to ${card(t.cardId).name}`;
  return `Use ${name}`;
}

/** The effect primitives (ENGINE_BLUEPRINT §5.3): the only code that changes the game for a card. */
function runEffect(s: GameState, j: Job, e: Effect): void {
  const self = s.inst.find((x) => x.id === j.self);
  const target = j.target ? s.inst.find((x) => x.id === j.target) : undefined;
  const name = card(j.cardId).name;
  const pl = s.players[j.owner]!;
  switch (e.do) {
    case "heal": {
      if (e.who !== "any-ally") {
        const t = e.who === "self" ? self : target;
        if (!t) return;
        let n = 0;
        if (e.amount === "roll") {
          n = roll(s);
          log(s, `${name} rolls ${n}.`);
        } else n = e.amount === "full" ? t.damage : e.amount;
        const times = j.event === "RELEASE" && isType(card(j.cardId), "food") ? foodMultiple(s, j.at) : 1;
        if (times > 1) {
          n *= times;
          log(s, `${name} heals ${times}X here.`);
        }
        heal(s, t, n);
        return;
      }
      // "Heal N hearts on any Ally": the controller picks one of their other cards in play.
      const allies = s.inst.filter(
        (i) => i.owner === j.owner && i.id !== j.self && currentHearts(s, i) > 0 && ON_BOARD.has(i.loc),
      );
      const n = e.amount === "roll" ? roll(s) : e.amount === "full" ? 99 : e.amount;
      if (!allies.length) {
        if (j.may) s.stack = s.stack.filter((x) => x !== j);
        return;
      }
      const options: ChoiceOption[] = allies.map((i) => ({ label: `Heal ${card(i.cardId).name} by ${n}`, value: i.id }));
      if (j.may) options.push({ label: "Decline", value: null });
      ask(s, j.owner, `${name}: heal any Ally by ${n}`, options, { do: "heal-ally", ctx: { n, job: j.id } });
      return;
    }
    case "damage": {
      if (e.who === "self") {
        if (!self) return;
        applyDamage(s, self, e.amount, false, null, e.aoe ? "aoe" : "effect");
        if (currentHearts(s, self) <= 0) ko(s, self, j.owner);
        return;
      }
      const hit = otherLocals(s, j.at, j.self);
      for (const t of hit) applyDamage(s, t, e.amount, false, null, e.aoe ? "aoe" : "effect");
      // Owner ruling 2026-11-27: nobody gains the XP Prize of a Nomster KO'd by Bugadon's explosion.
      koMany(s, hit.filter((t) => s.inst.includes(t) && currentHearts(s, t) <= 0), e.aoe ? null : j.owner);
      return;
    }
    case "stun": {
      if (!target) return;
      if (canBeStunned(s, target)) {
        target.stunned = true;
        log(s, `${card(target.cardId).name} is stunned.`);
      }
      return;
    }
    case "destroy-item": {
      const items = target ? target.gear.filter((g) => g.role === "equipped") : [];
      if (!target || !items.length) return;
      ask(
        s,
        j.owner,
        `${name}: destroy which Item on ${card(target.cardId).name}?`,
        items.map((g) => ({ label: `Destroy ${card(g.cardId).name}`, value: g.id })),
        { do: "destroy-item", ctx: { targetId: target.id, by: j.cardId } },
      );
      return;
    }
    case "search-call": {
      if (self) searchCall(s, pl, self, e.named, e.from);
      return;
    }
    case "search": {
      const ix = pl.deck.findIndex((id) => (e.named ? card(id).name === e.named : !!e.type && isType(card(id), e.type)));
      if (ix < 0) {
        log(s, `${name}: nothing found.`);
        return;
      }
      const [found] = pl.deck.splice(ix, 1);
      pl.hand.push(found!);
      pl.deck = shuffle(pl.deck, s.seed + 700 + s.dice);
      log(s, `${pl.name} searches ${card(found!).name} into their hand.`);
      return;
    }
    case "draw": {
      draw(pl, e.n);
      log(s, `${pl.name} draws ${e.n}.`);
      return;
    }
    case "boost": {
      const t = e.who === "self" ? self : target;
      if (!t) return;
      addEffect(s, {
        source: j.self,
        target: t.id,
        label: name,
        ...(e.mod ? { mod: e.mod } : {}),
        ...(e.synergy ? { synergy: e.synergy } : {}),
        until: "end-of-turn",
      });
      const what = [
        ...Object.entries(e.mod ?? {}).map(([k, v]) => `+${v} ${k}`),
        ...(e.synergy ? [`${e.synergy} Synergy`] : []),
      ].join(" and ");
      log(s, `${card(t.cardId).name} gains ${what} until the end of turn.`);
      return;
    }
    case "gain-ap": {
      const t = e.who === "target" ? target : self;
      if (t) t.ap += e.n;
      return;
    }
    case "release-target": {
      if (target && target.owner === j.owner && target.loc !== "boss") releaseBody(s, target);
      return;
    }
    case "ko": {
      if (target) ko(s, target, e.noPrize ? null : j.owner);
      return;
    }
    case "recover": {
      if (!pl.discard.length) return;
      ask(
        s,
        j.owner,
        `${name}: return which card from your Discard to your hand?`,
        unique(pl.discard).map((id) => ({ label: `Return ${card(id).name}`, value: id })),
        { do: "recover", ctx: { who: j.owner } },
      );
      return;
    }
    case "reveal-discard": {
      ask(
        s,
        j.owner,
        `${name}: which Explorer reveals their hand and Discards 1?`,
        ([rival(j.owner), j.owner] as const).map((w) => ({ label: s.players[w]!.name, value: String(w) })),
        { do: "reveal-who", ctx: {} },
      );
      return;
    }
    case "discard-draw": {
      askResearch(s, j.owner, 0);
      return;
    }
    case "tag-team": {
      if (!target || target.owner !== j.owner || target.loc !== "party") return;
      const was = card(target.cardId).name;
      // Owner ruling 2026-12-01: the card Called is a different physical card; another copy of the same name will do.
      const back = target.cardId;
      const spare = pl.hand.includes(back);
      const { slot, space } = returnToHand(s, target);
      log(s, `${was} returns to ${pl.name}'s hand.`);
      const options = unique(pl.hand)
        .filter((id) => id !== back || spare)
        .filter((id) => (card(id).type === "champion" || isPathfinder(card(id))) && hasBody(card(id)) && !keyTaken(s, j.owner, card(id)))
        .map((id) => ({ label: `Call ${card(id).name}`, value: id }));
      ask(s, j.owner, `${name}: Call which Champion or Pathfinder there?`, options, { do: "tag-call", ctx: { who: j.owner, slot, space } });
      return;
    }
    case "pick": {
      const pool = pickPool(s, j.owner, e, j.at);
      if (!pool.length) return;
      j.effects.unshift(...clone(e.then));
      ask(
        s,
        j.owner,
        `${name}: target which ${e.who === "local" ? "Local" : e.who === "nomster" ? "Nomster" : "Ally"}?`,
        pool.map((i) => ({ label: `${card(i.cardId).name}${i.owner !== j.owner ? " (Enemy)" : ""}`, value: i.id })),
        { do: "pick", ctx: { job: j.id } },
      );
      return;
    }
    case "release-gear": {
      // "Release all Items and other attachments": what cannot be unattached stays (see ROADMAP open rulings).
      if (!self) return;
      for (const g of [...self.gear]) if (!printsKeyword(g.cardId, "cannot-unattach")) releaseGear(s, self, g);
      return;
    }
    case "release-self": {
      if (self) releaseBody(s, self);
      return;
    }
    case "attach-self": {
      if (!self || !target) return;
      // Owner ruling 2026-11-29: a hex uses a Utility slot and cannot attach to a card with none free.
      if (target.owner !== self.owner && !roomToEquip(s, target)) {
        log(s, `${defOf(self).name} cannot attach: ${defOf(target).name} has no free Utility slot.`);
        return;
      }
      releaseBody(s, self, target);
      return;
    }
    case "gain-xp": {
      pl.xp = Math.min(MAX_XP, pl.xp + e.n);
      return;
    }
    case "cancel-attack": {
      // Only the Attack whose Response window is open (p.17: later steps do not happen, the AP is not returned).
      const cbt = s.combat;
      if (!cbt || cbt.step !== "response") return;
      const atk = s.inst.find((x) => x.id === cbt.attackerId);
      s.combat = null;
      log(s, `${name} cancels the Attack.`);
      handTo(s, atk?.owner ?? rival(j.owner));
      return;
    }
    case "roll": {
      const r = roll(s);
      log(s, `${name} ${e.label ?? "rolls"} ${r}.`);
      const pass = (e.atLeast == null || r >= e.atLeast) && (e.parity == null || (r % 2 === 0) === (e.parity === "even"));
      if (pass) j.effects.unshift(...clone(e.then));
      return;
    }
  }
}

/** Take a card off the board to its owner's Discard (or onto `attachTo`), with its gear. */
function leaveBoard(s: GameState, t: Inst, attachTo?: Inst) {
  const c = defOf(t);
  const owner = s.players[t.owner]!;
  if (t.loc === "nomster") {
    const cost = c.dp ?? c.callingCost ?? 0;
    owner.dpFree = Math.min(MAX_DP_IN_PLAY, owner.dpFree + cost);
  }
  if (attachTo) {
    const hex = attachTo.owner !== t.owner && printsKeyword(t.cardId, "attaches-to-enemy");
    addGear(s, attachTo, t.cardId, t.owner, hex ? "hex" : "equipped");
  } else owner.discard.push(t.cardId);
  // Rulebook p.11: cards under a Transformation follow it.
  owner.discard.push(...(t.under ?? []));
  // Rulebook p.vi: a card leaving goes with its Equipped and Packed Items.
  discardGear(s, t.gear);
  s.inst = s.inst.filter((x) => x.id !== t.id);
  leftPlay(s, t.id);
  // A card that has left play no longer holds your other Allies back.
  if (s.activeAlly === t.id) s.activeAlly = null;
}

/** An attached card is Released: off its bearer to its controller's Discard; a Food resolves (p.11). */
function releaseGear(s: GameState, body: Inst, g: Gear, hold = false): Job[] {
  const jobs = collectGear(s, "RELEASE", body, g);
  body.gear = body.gear.filter((x) => x !== g);
  discardGear(s, [g]);
  log(s, `${card(g.cardId).name} is released${hold ? " as a Response" : ""}.`);
  if (!hold) pushJobs(s, jobs);
  return jobs;
}

function releaseBody(s: GameState, t: Inst, attachTo?: Inst) {
  const jobs = collect(s, "RELEASE", t);
  leaveBoard(s, t, attachTo);
  log(s, `${defOf(t).name} is released.`);
  pushJobs(s, jobs);
}

function takeFromHand(p: Player, id: string) {
  const ix = p.hand.indexOf(id);
  if (ix >= 0) p.hand.splice(ix, 1);
}

function mustInst(s: GameState, id: string): Inst {
  const i = s.inst.find((x) => x.id === id);
  if (!i) throw new Error("missing inst " + id);
  return i;
}

/** `killer`: the explorer who gains the XP Prize, or null when nobody does. */
function ko(s: GameState, t: Inst, killer: 0 | 1 | null) {
  koMany(s, [t], killer);
}

/** Cards KO'd at the same moment: their KO'd triggers go on the stack as one batch. */
function koMany(s: GameState, ts: Inst[], killer: 0 | 1 | null) {
  const jobs: Job[] = [];
  for (const t of ts) {
    if (!s.inst.includes(t)) continue;
    const c = defOf(t);
    log(s, `${c.name} is KO'd.`);
    jobs.push(...collect(s, "KO", t));
    if (t.loc === "boss") {
      s.winner = (t.owner ^ 1) as 0 | 1;
      s.phase = "game_over";
      return;
    }
    // Rulebook p.14: the XP Prize is only live in the Nomster Lane.
    if (c.xpWhenKilled && t.loc === "nomster" && killer !== null) {
      const k = s.players[killer]!;
      k.xp = Math.min(MAX_XP, k.xp + c.xpWhenKilled);
    }
    leaveBoard(s, t);
  }
  pushJobs(s, jobs);
}

function wake(s: GameState, who: 0 | 1) {
  for (const i of s.inst.filter((x) => x.owner === who && (x.loc === "party" || x.loc === "nomster" || x.loc === "boss"))) {
    i.resting = false;
    i.enteredThisTurn = false;
    i.attackedThisTurn = false;
    i.attacksDeclared = 0;
    if (defOf(i).baseAP != null) i.ap = stat(s, i, "ap");
  }
  s.activeAlly = null;
}

function beginWaking(s: GameState, who: 0 | 1) {
  s.active = who;
  s.phase = "waking";
  wake(s, who);
  // Owner ruling 2026-11-29: only the game's very first turn skips the draw.
  if (s.firstTurnDrawSkip[who]) {
    s.firstTurnDrawSkip = [false, false];
  } else {
    draw(s.players[who]!, 1);
  }
  log(s, `${s.players[who]!.name} — waking.`);
}

function advance(s: GameState) {
  const p = s.players[s.active]!;
  if (s.phase === "start") {
    beginWaking(s, s.active);
    return;
  }
  if (s.phase === "waking") {
    s.phase = "party";
    return;
  }
  if (s.phase === "end") {
    log(s, `${p.name} ends the turn.`);
    endOfTurn(s);
    const next = (s.active ^ 1) as 0 | 1;
    s.turn += 1;
    s.active = next;
    s.nomsterCalled = false;
    s.phase = "start";
    log(s, `${s.players[next]!.name} — START OF TURN.`);
    return;
  }
  const order: Phase[] = ["party", "nomster", "last_call", "end"];
  const ix = order.indexOf(s.phase);
  if (ix >= 0 && ix < order.length - 1) {
    s.phase = order[ix + 1]!;
  }
}

function checkWin(s: GameState) {
  if (s.winner !== null) return;
  for (const who of [0, 1] as const) {
    const b = bossOf(s, who);
    if (b && currentHearts(s, b) <= 0) {
      s.winner = (who ^ 1) as 0 | 1;
      s.phase = "game_over";
      log(s, `${s.players[s.winner]!.name} KOs the boss.`);
    }
    // Not while an effect is still resolving: Tag Team empties the Party for a moment before its Call.
    const settled = !s.queue.length && !s.stack.length;
    if (settled && s.revealed && partyOf(s, who).length === 0 && s.phase !== "starter" && s.phase !== "mulligan") {
      const other = (who ^ 1) as 0 | 1;
      s.winner = other;
      s.phase = "game_over";
      log(s, `${s.players[other]!.name} wipes the enemy party.`);
    }
  }
}
