// Attached cards (ENGINE_BLUEPRINT §4.2): equipping, packing, Companions, Transformations, Releasing and leaving the board.
// Split out of engine.ts in K10 with no change in behaviour.
import { card } from "../data/cards.ts";
import { leftPlay } from "./effects.ts";
import { fits, genes, hasKeyword, isType, printsKeyword } from "./stats.ts";
import { MAX_DP_IN_PLAY, type CardDef, type Gear, type GearRole, type GameState, type Inst, type Job } from "./types.ts";
import { collect, collectGear, pushJobs } from "./events.ts";
import { currentHearts, defOf, log, partyOf } from "./query.ts";

/** Attach a card to `body` (ENGINE_BLUEPRINT §4.2). */
export function addGear(s: GameState, body: Inst, cardId: string, owner: 0 | 1, role: GearRole): Gear {
  const g: Gear = { id: `g${s.nextInst++}`, cardId, owner, role };
  body.gear.push(g);
  return g;
}

/** Attached cards leaving go to their controller's Discard. */
export function discardGear(s: GameState, gear: Gear[]) {
  for (const g of gear) s.players[g.owner]!.discard.push(g.cardId);
}

/** Can this card take a card attached to it at all? */
export function takesGear(s: GameState, body: Inst): boolean {
  return !hasKeyword(s, body, "no-attachments");
}

/** "Companion: … Attached to a Party Ally": one per Ally, and it uses a Utility slot (owner rulings 2026-11-29). */
export function roomForCompanion(s: GameState, body: Inst): boolean {
  return body.loc === "party" && roomToEquip(s, body) && !body.gear.some((g) => g.role === "companion");
}

/** The cards a Transformation may be Called on top of. */
export function transformOnto(s: GameState, me: 0 | 1, c: CardDef): Inst[] {
  const line = (c.abilities ?? []).find((a) => a.kind === "transform");
  if (!line || line.kind !== "transform") return [];
  return partyOf(s, me).filter((t) => fits(line.onto, t, s) && currentHearts(s, t) > 0);
}

export function utilityOf(inst: Inst): number | null {
  if (inst.loc !== "party") return null;
  const u = defOf(inst).utility;
  return u == null ? null : u;
}

/** Equip and pack each cap at Utility (p.11). Items, a Companion and a hex (Yokey) all use a slot (owner rulings 2026-11-29). */
export function roomToEquip(s: GameState, inst: Inst): boolean {
  const u = utilityOf(inst);
  return u != null && takesGear(s, inst) && inst.gear.filter((g) => g.role !== "packed").length < u;
}

export function roomToPack(inst: Inst): boolean {
  const u = utilityOf(inst);
  return u != null && inst.gear.filter((g) => g.role === "packed").length < u;
}

/** Room for this Item on this card, and nothing on the card forbids it ("Cannot equip Mutations"). */
export function mayEquip(s: GameState, t: Inst, c: CardDef): boolean {
  if (!roomToEquip(s, t)) return false;
  return !(isType(c, "mutation") && hasKeyword(s, t, "cannot-equip-mutations"));
}

/** A Party member goes back to its owner's hand; what it carried is Discarded. Returns where it stood. */
export function returnToHand(s: GameState, ally: Inst): { slot: number; space: number } {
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
export function releasable(body: Inst, who: 0 | 1): Gear[] {
  return body.gear.filter((g) => g.owner === who && g.role !== "packed" && !printsKeyword(g.cardId, "cannot-unattach"));
}

/** Take a card off the board to its owner's Discard (or onto `attachTo`), with its gear. */
export function leaveBoard(s: GameState, t: Inst, attachTo?: Inst) {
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
export function releaseGear(s: GameState, body: Inst, g: Gear, hold = false): Job[] {
  const jobs = collectGear(s, "RELEASE", body, g);
  body.gear = body.gear.filter((x) => x !== g);
  discardGear(s, [g]);
  log(s, `${card(g.cardId).name} is released${hold ? " as a Response" : ""}.`);
  if (!hold) pushJobs(s, jobs);
  return jobs;
}

export function releaseBody(s: GameState, t: Inst, attachTo?: Inst) {
  const jobs = collect(s, "RELEASE", t);
  leaveBoard(s, t, attachTo);
  log(s, `${defOf(t).name} is released.`);
  pushJobs(s, jobs);
}

/**
 * What it costs to Attach card `c` to `t`: its Calling Cost, 1 XP less for an Item Called targeting a card
 * with Genius (p.23), and 1 XP less for a Companion Attaching to a card that says so (Tamer T). Never below 0.
 */
export function attachCost(s: GameState, c: CardDef, t: Inst): number {
  let cost = c.callingCost ?? 0;
  if (c.type === "item" && genes(s, t).includes("genius")) cost -= 1;
  if (printsKeyword(c.id, "companion") && hasKeyword(s, t, "companion-discount")) cost -= 1;
  return Math.max(0, cost);
}
