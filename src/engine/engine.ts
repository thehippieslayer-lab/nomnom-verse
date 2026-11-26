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
import { endOfTurn, hasFlag, leftPlay, rested } from "./effects.ts";
import { canBeStunned, damageTaken, evasiveApplies, healTaken, type DamageKind } from "./replace.ts";
import { genes as statGenes, hasKeyword, hearts as statHearts, stat } from "./stats.ts";
import {
  MAX_DP_IN_PLAY,
  MAX_XP,
  NOMSTER_SLOTS,
  PARTY_SLOTS,
  STARTING_HAND,
  opReady,
  type CardDef,
  type ChoiceOption,
  type GameAction,
  type GameState,
  type Inst,
  type MatchSetup,
  type Pending,
  type Phase,
  type Player,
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

function warpSpaces(s: GameState, inst: Inst): number[] {
  const spec = defOf(inst).warpTo;
  if (!spec || inst.ap < spec.costAP) return [];
  const spaces = new Set<number>();
  for (const other of s.inst) {
    if (other.id === inst.id || currentHearts(s, other) <= 0) continue;
    if (card(other.cardId).name !== spec.match) continue;
    if (sectorsApart(s, inst, other) !== 1) continue;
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
  return c.hearts != null && c.hearts > 0;
}

function freeNomsterSpaces(s: GameState, who: 0 | 1): number[] {
  return homeSpaces(s, who).filter((sp) => !nomsterOn(s, who, sp));
}

/** Key cards (rulebook p.vi): only one copy under your control at a time. */
function keyTaken(s: GameState, who: 0 | 1, c: CardDef): boolean {
  if (!c.unique) return false;
  return s.inst.some(
    (i) => i.owner === who && (i.cardId === c.id || i.attached.includes(c.id) || i.packed.includes(c.id)),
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

/** Gear leaving a body goes to its owner's discard. A sticky card belongs to the other explorer. */
function discardGear(s: GameState, body: Inst, ids: string[]) {
  const other = (body.owner ^ 1) as 0 | 1;
  for (const id of ids) {
    s.players[card(id).sticky ? other : body.owner]!.discard.push(id);
  }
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

function neverPassed(i: Inst): boolean {
  const id = i.cardId;
  if (id === "ks-bs-42" || id === "ks-bs-164") return true;
  const t = (defOf(i).text || "").toLowerCase();
  return t.includes("can't be passed") || t.includes("cannot be passed") || t.includes("can’t be passed");
}

function mayPass(s: GameState, mover: Inst, blocker: Inst): boolean {
  if (neverPassed(blocker)) return false;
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

function entranceStuck(s: GameState): boolean {
  return partyOf(s, s.active).some((i) => i.space < 0 && defOf(i).type === "champion");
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
    space: loc === "party" ? -1 : 0,
    hearts: c.hearts ?? 0,
    damage: 0,
    ap: 0,
    resting: loc === "party",
    level: 0,
    stunned: false,
    attached: [],
    packed: [],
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
    queue: [],
    queueResume: null,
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
  if (s.combat) return [{ type: "pass_combat" }];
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
      if (c.type === "item" && (c.callingCost ?? 99) <= p.xp && !keyTaken(s, me, c)) {
        for (const t of partyOf(s, me)) {
          if (!roomToEquip(t)) continue;
          acts.push({ type: "attach", cardId: id, targetId: t.id });
        }
      }
      if (c.type === "event" && (c.callingCost ?? 99) <= p.xp) {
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
            const warpCall = c.ops.some((op) => op.op === "warp-call" && op.when === "CALL");
            if (warpCall && sitting) {
              acts.push({ type: "call", cardId: id, dest: "party", slot, returnAlly: sitting.id });
            }
          }
        }
        if (c.type === "item" && (c.callingCost ?? 99) <= p.xp && !keyTaken(s, me, c)) {
          for (const t of partyOf(s, me)) {
            if (!roomToEquip(t)) continue;
            acts.push({ type: "attach", cardId: id, targetId: t.id });
          }
        }
      }
      // Rulebook p.7: Events may be Called in the Party, Nomster or Last Call phase.
      if (c.type === "event" && (c.callingCost ?? 99) <= p.xp) {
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
      // A Party walks the whole Lane. A Nomster keeps to its own five Sectors (rulebook p.5).
      const home = a.loc === "nomster" ? homeSpaces(s, me) : null;
      const lo = home ? home[0]! : 0;
      const hi = home ? home[home.length - 1]! : laneLength(s, laneOf(a)) - 1;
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
      for (const cid of a.attached) {
        if (roomToPack(a)) acts.push({ type: "swap", instId: a.id, cardId: cid, to: "packed" });
      }
      for (const cid of a.packed) {
        if (roomToEquip(a)) acts.push({ type: "swap", instId: a.id, cardId: cid, to: "equipped" });
      }
    }
    if (!(defOf(a).type === "champion" && a.space < 0)) {
      acts.push({ type: "rest", instId: a.id });
    }
    for (const cid of a.attached) {
      for (const op of card(cid).ops) {
        if (op.op === "heal-d6" && op.when === "activate" && opReady(op, a.level) && a.ap >= (op.costAP ?? 99)) {
          acts.push({ type: "activate", instId: a.id, cardId: cid });
        }
      }
    }
    for (const op of defOf(a).ops) {
      if (op.op === "heal-d6" && op.when === "activate" && a.ap >= (op.costAP ?? 99)) {
        acts.push({ type: "activate", instId: a.id, cardId: a.cardId });
      }
    }
    const c = defOf(a);
    if (c.type === "champion" && (c.callingCost ?? 99) <= p.xp) {
      acts.push({ type: "level_up", instId: a.id });
    }
  }
  if (s.phase === "party" || s.phase === "nomster") {
    for (const body of s.inst) {
      if (body.owner !== me) continue;
      if (body.loc !== "party" && body.loc !== "nomster") continue;
      const ownPhase = (s.phase === "party" && body.loc === "party") || (s.phase === "nomster" && body.loc === "nomster");
      if (ownPhase) acts.push({ type: "release", instId: body.id });
      for (const cid of body.attached) {
        if (card(cid).sticky) continue;
        acts.push({ type: "release", instId: body.id, cardId: cid });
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

function mustBeAttacked(i: Inst): boolean {
  return (defOf(i).text || "").toLowerCase().includes("must be the target");
}

function roomToEquip(inst: Inst): boolean {
  const u = utilityOf(inst);
  return u != null && inst.attached.length < u;
}

function roomToPack(inst: Inst): boolean {
  const u = utilityOf(inst);
  return u != null && inst.packed.length < u;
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
    if (t.owner !== enemy) return false;
    if (t.loc !== "party" && t.loc !== "nomster" && t.loc !== "boss") return false;
    if (currentHearts(s, t) <= 0) return false;
    const apart = sectorsApart(s, a, t);
    if (apart == null) return false;
    return apart === 0 || longRange(mine, apart);
  }).filter((t) => canHit(s, a, t));
  const taunt = pool.filter((t) => local(s, a, t) && mustBeAttacked(t));
  return taunt.length ? taunt : pool;
}

export function applyAction(s: GameState, a: GameAction): GameState {
  const legal = getLegalActions(s);
  if (!legal.some((x) => sameAction(x, a))) return s;
  const n = clone(s);
  run(n, a);
  checkWin(n);
  return n;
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
      const bottom = Math.min(p.mulligans, p.hand.length);
      for (let i = 0; i < bottom; i++) {
        const c = p.hand.pop();
        if (c) p.deck.push(c);
      }
      log(s, `${p.name} mulligans (${p.mulligans}).`);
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
      const inst = spawn(s, a.cardId, p.id, "party", 0, {
        resting: true,
        ap: 0,
        space: 0,
        enteredThisTurn: false,
      });
      p.starter = a.cardId;
      log(s, `${p.name} starts ${card(a.cardId).name} resting in party 1.`);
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
          const ally = mustInst(s, a.returnAlly);
          space = ally.space;
          entered = false;
          p.hand.push(ally.cardId);
          p.discard.push(...ally.attached, ...ally.packed);
          s.inst = s.inst.filter((x) => x.id !== ally.id);
          if (s.activeAlly === ally.id) s.activeAlly = null;
        }
        p.xp -= c.callingCost ?? 0;
        spawn(s, a.cardId, p.id, "party", a.slot, {
          resting: false,
          ap: c.baseAP ?? 0,
          space,
          level: 0,
          enteredThisTurn: entered,
        });
      } else {
        const cost = c.dp ?? c.callingCost ?? 0;
        p.dpFree -= cost;
        const space = a.space ?? freeNomsterSpaces(s, p.id)[0];
        if (space == null) return;
        s.nomsterCalled = true;
        spawn(s, a.cardId, p.id, "nomster", a.slot, {
          resting: false,
          ap: c.baseAP!,
          space,
        });
      }
      log(s, `${p.name} calls ${c.name}.`);
      return;
    }
    case "attach": {
      const c = card(a.cardId);
      takeFromHand(p, a.cardId);
      p.xp -= c.callingCost ?? 0;
      const t = s.inst.find((i) => i.id === a.targetId);
      if (t) t.attached.push(a.cardId);
      log(s, `${c.name} attaches to ${t ? card(t.cardId).name : "?"}.`);
      return;
    }
    case "call_event": {
      const c = card(a.cardId);
      takeFromHand(p, a.cardId);
      p.xp -= c.callingCost ?? 0;
      p.discard.push(a.cardId);
      log(s, `${p.name} plays ${c.name}.`);
      return;
    }
    case "move": {
      const i = mustInst(s, a.instId);
      const from = sectorOf(s, i)?.k;
      i.ap -= 1;
      i.space = a.space;
      s.activeAlly = i.id;
      log(s, `${card(i.cardId).name} moves to ${describeSpace(s, laneOf(i), a.space)}.`);
      if (sectorOf(s, i)?.k !== from) noticeEnter(s, i);
      return;
    }
    case "warp": {
      const i = mustInst(s, a.instId);
      i.ap -= defOf(i).warpTo?.costAP ?? 1;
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
      s.combat = { attackerId: i.id, targetId: t.id, step: "response", qrAfter: false };
      t.attackedThisTurn = true;
      // Rulebook p.13: the Response Window starts with the Defender.
      s.active = t.owner;
      log(s, `${card(i.cardId).name} declares Attack on ${card(t.cardId).name}.`);
      return;
    }
    case "pass_combat": {
      advanceCombat(s);
      return;
    }
    case "activate": {
      const i = mustInst(s, a.instId);
      const c = card(a.cardId);
      const op = c.ops.find((o) => o.op === "heal-d6" && o.when === "activate" && opReady(o, i.level));
      if (!op || op.op !== "heal-d6" || op.costAP == null) return;
      i.ap -= op.costAP;
      s.activeAlly = i.id;
      const healed = roll(s);
      i.damage -= healTaken(s, i, healed);
      log(s, `${card(i.cardId).name} uses ${c.name}: heal ${healed}.`);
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
      if (c.type === "champion" || (isPathfinder(c) && i.loc === "party")) {
        const gain = c.callingCost ?? 0;
        p.xp = Math.min(MAX_XP, p.xp + gain);
        log(s, `${c.name} rests. +${gain} XP (pool ${p.xp}).`);
      } else {
        log(s, `${c.name} rests.`);
      }
      for (const cid of [...i.attached]) {
        if (!card(cid).sticky) continue;
        applyDamage(s, i, 1, false, null);
      }
      if (currentHearts(s, i) <= 0) {
        ko(s, i, i.owner === 0 ? 1 : 0);
        return;
      }
      if (c.ops.some((op) => op.op === "release-self" && op.when === "REST")) releaseBody(s, i);
      return;
    }
    case "level_up": {
      const i = mustInst(s, a.instId);
      const c = defOf(i);
      p.xp -= c.callingCost ?? 0;
      i.level += 1;
      for (const op of c.ops) {
        if (op.when !== "level" || op.level !== i.level || !opReady(op, i.level)) continue;
        if (op.op === "gain-hearts" && op.n != null) i.hearts += op.n;
        if (op.op === "search-call" && op.cardId) searchCall(s, p, i, op.cardId);
      }
      log(s, `${c.name} levels to ${i.level}.`);
      return;
    }
    case "swap": {
      const i = mustInst(s, a.instId);
      i.ap -= 1;
      s.activeAlly = i.id;
      if (a.to === "packed") {
        i.attached = i.attached.filter((id) => id !== a.cardId);
        i.packed.push(a.cardId);
      } else {
        i.packed = i.packed.filter((id) => id !== a.cardId);
        i.attached.push(a.cardId);
      }
      log(s, `${card(i.cardId).name} swaps ${card(a.cardId).name} to ${a.to}.`);
      return;
    }
    case "release": {
      const i = mustInst(s, a.instId);
      if (a.cardId) {
        i.attached = i.attached.filter((id) => id !== a.cardId);
        i.packed = i.packed.filter((id) => id !== a.cardId);
        p.discard.push(a.cardId);
        log(s, `${card(a.cardId).name} is released.`);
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
  if (!s.queue.length) s.queueResume = s.active;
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
    case "yokey": {
      if (value === null) return;
      const y = s.inst.find((i) => i.id === ctx.yokeyId);
      const enemy = s.inst.find((i) => i.id === ctx.enemyId);
      if (y && enemy) releaseBody(s, y, enemy);
      return;
    }
    case "heal-ally": {
      if (value === null) return;
      const t = s.inst.find((i) => i.id === value);
      if (t) heal(s, t, Number(ctx.n));
      const xp = Number(ctx.xp ?? 0);
      if (xp) {
        const pl = s.players[Number(ctx.owner) as 0 | 1]!;
        pl.xp = Math.min(MAX_XP, pl.xp + xp);
      }
      return;
    }
    case "destroy-item": {
      const t = s.inst.find((i) => i.id === ctx.targetId);
      if (!t || value === null) return;
      const ix = t.attached.indexOf(value);
      if (ix < 0) return;
      t.attached.splice(ix, 1);
      discardGear(s, t, [value]);
      log(s, `${card(String(ctx.by))?.name ?? "?"} destroys ${card(value).name}.`);
      return;
    }
    default:
      throw new Error("no handler for decision " + then.do);
  }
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
          ? (card(a.cardId).ops.find((o) => o.when === "activate")?.costAP ?? 1)
          : a.type === "warp"
            ? (defOf(i).warpTo?.costAP ?? 1)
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

function advanceCombat(s: GameState) {
  const cbt = s.combat;
  if (!cbt) return;
  const atk = s.inst.find((x) => x.id === cbt.attackerId);
  const def = s.inst.find((x) => x.id === cbt.targetId);
  if (!atk || !def) {
    s.combat = null;
    return;
  }
  if (cbt.step === "response") {
    s.active = atk.owner;
    cbt.step = "defense";
    log(s, "Defense trigger window.");
    // Evasive Maneuvers resolves first: if it cancels, no later DEFENSE trigger or step happens (p.17).
    if (evasiveApplies(s, atk, def)) {
      const r = roll(s);
      log(s, `${card(def.cardId).name}: Evasive Maneuvers rolls ${r}.`);
      if (r % 2 === 0) {
        log(s, "The Attack is cancelled.");
        s.combat = null;
        return;
      }
    }
    if (genesOf(s, def).includes("defense-mechanism")) {
      applyDamage(s, atk, defenseMechanismDamage(genesOf(s, def)), false, def);
    }
    const quiet = defOf(atk).quietAttack === true;
    const qr = !quiet && genesOf(s, def).includes("quick-reflexes") ? roll(s) : 0;
    const reflex = quickReflexTiming(genesOf(s, def), qr, quiet);
    if (reflex) {
      log(s, `Quick Reflex rolls ${qr}.`);
      if (reflex === "before") applyDamage(s, atk, powerOf(s, def), false, def);
      else cbt.qrAfter = true;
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
      const gained = hunterXp(genesOf(s, atk));
      if (gained) {
        k.xp = Math.min(MAX_XP, k.xp + gained);
        log(s, "Hunter: +1 XP.");
      }
      atk.ap += boostAp(genesOf(s, atk));
      ko(s, def, atk.owner);
    }
    if (currentHearts(s, atk) <= 0) ko(s, atk, def.owner);
    return;
  }
  if (cbt.step === "resolve") {
    cbt.step = "attack_trig";
    log(s, "ATTACK trigger window.");
    if (currentHearts(s, atk) > 0 && s.inst.some((x) => x.id === def.id)) {
      runAttackTrig(s, atk, def);
    }
    return;
  }
  s.combat = null;
  log(s, "Combat ends.");
}

function runAttackTrig(s: GameState, atk: Inst, def: Inst) {
  for (const op of defOf(atk).ops) {
    if (!opReady(op, atk.level) || op.when !== "ATTACK") continue;
    if (op.op === "destroy-attach" && def.attached.length) {
      ask(
        s,
        atk.owner,
        `${card(atk.cardId).name}: destroy which Item on ${card(def.cardId).name}?`,
        def.attached.map((id) => ({ label: `Destroy ${card(id).name}`, value: id })),
        { do: "destroy-item", ctx: { targetId: def.id, by: atk.cardId } },
      );
    }
    if (op.op === "stun-d6") {
      const stun = roll(s);
      log(s, `${card(atk.cardId).name} stun roll ${stun}.`);
      if (op.min != null && stun >= op.min && canBeStunned(s, def)) {
        def.stunned = true;
        log(s, `${card(def.cardId).name} is stunned.`);
      }
    }
  }
}

function searchCall(s: GameState, p: Player, bearer: Inst, cardId: string): void {
  const zones: string[][] = [p.deck, p.hand, p.discard];
  for (const zone of zones) {
    const ix = zone.indexOf(cardId);
    if (ix < 0) continue;
    zone.splice(ix, 1);
    // Rulebook p.viii: a deck that was searched is shuffled after.
    if (zone === p.deck) p.deck = shuffle(p.deck, s.seed + 700 + s.dice);
    bearer.attached.push(cardId);
    log(s, `${card(bearer.cardId).name} searches ${card(cardId).name}.`);
    return;
  }
}

function noticeEnter(s: GameState, i: Inst) {
  const trap = s.inst.find(
    (y) =>
      y.loc === "nomster" &&
      y.owner !== i.owner &&
      local(s, y, i) &&
      card(y.cardId).sticky === true &&
      currentHearts(s, y) > 0,
  );
  if (!trap) return;
  ask(
    s,
    trap.owner,
    `Yokey: an Enemy entered. Release Yokey and Attach it to ${card(i.cardId).name}?`,
    [
      { label: `Attach Yokey to ${card(i.cardId).name}`, value: "yes" },
      { label: "Decline", value: null },
    ],
    { do: "yokey", ctx: { yokeyId: trap.id, enemyId: i.id } },
  );
}

function otherLocals(s: GameState, t: Inst): Inst[] {
  return s.inst.filter(
    (i) =>
      i.id !== t.id &&
      local(s, i, t) &&
      (i.loc === "party" || i.loc === "nomster" || i.loc === "boss") &&
      currentHearts(s, i) > 0,
  );
}

function fireLeave(s: GameState, t: Inst, when: "RELEASE" | "KO") {
  for (const op of defOf(t).ops) {
    if (op.when !== when) continue;
    if (op.op === "heal" && op.n != null) {
      // "Heal N hearts on any Ally": the owner picks one of their cards in play.
      const allies = s.inst.filter(
        (i) =>
          i.owner === t.owner &&
          i.id !== t.id &&
          currentHearts(s, i) > 0 &&
          (i.loc === "party" || i.loc === "nomster" || i.loc === "boss"),
      );
      const options: ChoiceOption[] = allies.map((i) => ({ label: `Heal ${card(i.cardId).name} by ${op.n}`, value: i.id }));
      if (op.may) options.push({ label: "Decline", value: null });
      ask(s, t.owner, `${defOf(t).name} leaves play: heal any Ally by ${op.n}`, options, {
        do: "heal-ally",
        ctx: { n: op.n, xp: op.xp ?? 0, owner: t.owner },
      });
      continue;
    }
    if (op.op === "damage" && op.who === "aoe-locals" && op.n != null) {
      for (const id of otherLocals(s, t).map((i) => i.id)) {
        const loc = s.inst.find((i) => i.id === id);
        if (!loc) continue;
        applyDamage(s, loc, op.n, false, null, "aoe");
        if (currentHearts(s, loc) <= 0) ko(s, loc, t.owner);
      }
    }
    if (op.xp) {
      const pl = s.players[t.owner]!;
      pl.xp = Math.min(MAX_XP, pl.xp + op.xp);
    }
  }
}

function releaseBody(s: GameState, t: Inst, attachTo?: Inst) {
  const c = defOf(t);
  fireLeave(s, t, "RELEASE");
  const owner = s.players[t.owner]!;
  if (t.loc === "nomster") {
    const cost = c.dp ?? c.callingCost ?? 0;
    owner.dpFree = Math.min(MAX_DP_IN_PLAY, owner.dpFree + cost);
  }
  if (attachTo) attachTo.attached.push(t.cardId);
  else owner.discard.push(t.cardId);
  discardGear(s, t, [...t.attached, ...t.packed]);
  s.inst = s.inst.filter((x) => x.id !== t.id);
  leftPlay(s, t.id);
  if (s.activeAlly === t.id) s.activeAlly = null;
  log(s, `${c.name} is released.`);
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

function ko(s: GameState, t: Inst, killer: 0 | 1) {
  const c = defOf(t);
  log(s, `${c.name} is KO'd.`);
  fireLeave(s, t, "KO");
  if (t.loc === "boss") {
    s.winner = killer;
    s.phase = "game_over";
    return;
  }
  // Rulebook p.14: the XP Prize is only live in the Nomster Lane.
  if (c.xpWhenKilled && t.loc === "nomster") {
    const k = s.players[killer]!;
    k.xp = Math.min(MAX_XP, k.xp + c.xpWhenKilled);
  }
  if (t.loc === "nomster") {
    const cost = c.dp ?? c.callingCost ?? 0;
    s.players[t.owner]!.dpFree = Math.min(MAX_DP_IN_PLAY, s.players[t.owner]!.dpFree + cost);
  }
  s.players[t.owner]!.discard.push(t.cardId);
  // Rulebook p.vi: a KO'd card goes to discard with its Equipped and Packed Items.
  discardGear(s, t, [...t.attached, ...t.packed]);
  s.inst = s.inst.filter((x) => x.id !== t.id);
  leftPlay(s, t.id);
  // A card that has left play no longer holds your other Allies back.
  if (s.activeAlly === t.id) s.activeAlly = null;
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
  if (s.firstTurnDrawSkip[who]) {
    s.firstTurnDrawSkip[who] = false;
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
    if (s.revealed && partyOf(s, who).length === 0 && s.phase !== "starter" && s.phase !== "mulligan") {
      const other = (who ^ 1) as 0 | 1;
      s.winner = other;
      s.phase = "game_over";
      log(s, `${s.players[other]!.name} wipes the enemy party.`);
    }
  }
}
