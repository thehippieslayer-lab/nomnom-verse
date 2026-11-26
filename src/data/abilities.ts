/**
 * Card text as data (docs/nomnom/ENGINE_BLUEPRINT.md §5), keyed by card number.
 * Every entry is written from the card face (docs/nomnom/FACE_READS.md), never from a Grok record.
 * Alt arts share their base card's entry through ALT_OF.
 *
 * For a Sector, `where: "local"` means the cards standing in that Sector (its Regional Effects).
 * For an Item, `who: "self"` means the card it is equipped to.
 */
import type { Ability, Keyword, Scope } from "@/engine/types";

const SELF: Scope = { who: "self" };
const immune: Ability = { kind: "keyword", scope: SELF, keyword: "immune-regional" };

// The first line of each Sector by synergy (faces 115–130).
const jungle: Ability = { kind: "static", scope: { who: "all", where: "local", type: "critter" }, mod: { power: 1 } };
const water: Ability = { kind: "static", scope: { who: "all", where: "local", notSynergy: "Water" }, mod: { move: -2 }, min: 1 };
const mountain: Ability = { kind: "static", scope: { who: "all", where: "local", notSynergy: "Mountain" }, mod: { power: -1 } };
const desert: Ability = { kind: "keyword", scope: { who: "all", where: "local", synergy: "Desert" }, keyword: "piercing" };

/** "Evasive Maneuvers (DEFENSE: Roll a d6; if evens, Cancel the Attack)." */
const evasive = (level?: number): Ability =>
  level == null
    ? { kind: "keyword", scope: SELF, keyword: "evasive-maneuvers" }
    : { kind: "keyword", scope: SELF, keyword: "evasive-maneuvers", level };
const piercing: Ability = { kind: "keyword", scope: SELF, keyword: "piercing" };
const key = (keyword: Keyword): Ability => ({ kind: "keyword", scope: SELF, keyword });

export const ABILITIES: Record<number, Ability[]> = {
  // ---- Evasive Maneuvers and other replacements (K5)
  2: [evasive(1)], // Mugi Lvl.1
  4: [evasive(3)], // Vincen Lvl.3
  7: [evasive(2)], // Kaya Lvl.2
  11: [evasive(3)], // Udoni Lvl.3
  12: [evasive(1)], // Ziegler Lvl.1
  25: [evasive()], // Bell Dragon
  26: [key("truth-seeker")], // Truth Seeker
  28: [evasive()], // Rain Master
  36: [key("cannot-be-healed")], // Kangoroh: "Cannot be Healed."
  50: [key("immune-aoe")], // Kuku Goblin: "Immune to AOE damage."
  53: [key("nullify-attack-damage")], // Pohm: "Nullify Attack Damage dealt to this card."
  // Prowlumbra: Piercing; "While in City Sectors, this card has Evasive Maneuvers."
  55: [piercing, { ...evasive(), inSynergy: "City" }],
  60: [evasive()], // Misthowler
  63: [evasive(), piercing], // Vox
  65: [evasive()], // Blitzen
  79: [key("cannot-be-stunned")], // Big Red: "This card cannot be Stunned."
  136: [key("cannot-be-stunned")], // Roland 1: "Cannot be Stunned."
  // Voltaraptor Amos: "This card will not trigger Evasive Maneuvers with Attacks."
  142: [key("no-evasive")],

  // Bosses: "Immune to Regional Effects."
  16: [immune],
  17: [immune],
  18: [immune],
  19: [immune],
  20: [immune],
  21: [immune],
  // Mako: "Immune to Regional Effects." Lvl.2: Evasive Maneuvers.
  137: [immune, evasive(2)],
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
