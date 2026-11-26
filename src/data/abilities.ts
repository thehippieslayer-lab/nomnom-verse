/**
 * Card text as data (docs/nomnom/ENGINE_BLUEPRINT.md §5), keyed by card number.
 * Every entry is written from the card face (docs/nomnom/FACE_READS.md), never from a Grok record.
 * Alt arts share their base card's entry through ALT_OF.
 *
 * For a Sector, `where: "local"` means the cards standing in that Sector (its Regional Effects).
 * For an Item, `who: "self"` means the card it is equipped to.
 */
import type { Ability, Scope } from "@/engine/types";

const SELF: Scope = { who: "self" };
const immune: Ability = { kind: "keyword", scope: SELF, keyword: "immune-regional" };

// The first line of each Sector by synergy (faces 115–130).
const jungle: Ability = { kind: "static", scope: { who: "all", where: "local", type: "critter" }, mod: { power: 1 } };
const water: Ability = { kind: "static", scope: { who: "all", where: "local", notSynergy: "Water" }, mod: { move: -2 }, min: 1 };
const mountain: Ability = { kind: "static", scope: { who: "all", where: "local", notSynergy: "Mountain" }, mod: { power: -1 } };
const desert: Ability = { kind: "keyword", scope: { who: "all", where: "local", synergy: "Desert" }, keyword: "piercing" };

export const ABILITIES: Record<number, Ability[]> = {
  // Bosses: "Immune to Regional Effects."
  16: [immune],
  17: [immune],
  18: [immune],
  19: [immune],
  20: [immune],
  21: [immune],
  // Mako: "Immune to Regional Effects."
  137: [immune],
  // Strong Heart: Gain "Ignore Regional Effects" while this card is equipped.
  93: [immune],

  // Dino Mart: "Dinos have +1 heart while Local."
  110: [{ kind: "static", scope: { who: "all", where: "local", type: "dino" }, mod: { hearts: 1 } }],
  115: [jungle],
  116: [jungle],
  117: [jungle],
  118: [jungle],
  119: [jungle],
  120: [water],
  // Dark and Deep: "Disable [Quick Reflex] and [Digger] while Local."
  121: [water, { kind: "genes", scope: { who: "all", where: "local" }, disable: ["quick-reflexes", "digger"] }],
  122: [water],
  // Northstar Barrier: "Disable [Digger] while Local."
  124: [{ kind: "genes", scope: { who: "all", where: "local" }, disable: ["digger"] }],
  125: [mountain],
  126: [mountain],
  // Drakkenspear Peak: "Disable Genetics while Local."
  127: [mountain, { kind: "genes", scope: { who: "all", where: "local" }, disable: "all" }],
  128: [desert],
  129: [desert],
  // Serpent's Ruins: "Locals have [Defense Mechanism]." (its 2 damage comes with the trigger work)
  130: [desert, { kind: "genes", scope: { who: "all", where: "local" }, grant: ["defense-mechanism"] }],
};

/** Alt art → base card number, where the face says "Same text as N". */
export const ALT_OF: Record<number, number> = {
  150: 40, 151: 31, 152: 33, 153: 3, 154: 36, 155: 23, 156: 37, 157: 18, 158: 26, 159: 45, 161: 28, 162: 1, 163: 64, 164: 42,
};

export function abilitiesFor(num: number): Ability[] {
  return ABILITIES[num] ?? ABILITIES[ALT_OF[num] ?? -1] ?? [];
}
