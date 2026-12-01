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

/** "(1 AP) If There's a Will!: Roll d6 heal on self." Ralph Branch Lvl.3, and Medkit while equipped. */
const ifTheresAWill = (level?: number): Ability => ({
  kind: "activate",
  cost: { ap: 1 },
  name: "If There's a Will!",
  do: [{ do: "heal", who: "self", amount: "roll" }],
  ...(level == null ? {} : { level }),
});
/** "Demolishing Strike": +2 Attack Power on the first Attack each turn. */
const demolishing: Ability = { kind: "static", scope: SELF, mod: { power: 2 }, attack: { first: true }, label: "Demolishing Strike" };
const wall: Ability[] = [key("cannot-be-passed"), key("must-be-targeted")];

export const ABILITIES: Record<number, Ability[]> = {
  // ---- Triggers, activates and the rest of the printed text the engine ran by hand before K6
  1: [
    // Ralph Branch
    { level: 1, kind: "trigger", on: "LEVEL", do: [{ do: "search-call", named: "Ralph's Arm" }] },
    { level: 2, kind: "static", scope: SELF, mod: { hearts: 4 } },
    ifTheresAWill(3),
  ],
  18: [immune, demolishing], // Big Daddy Battleship
  21: [
    // Alpha Horned Fly: "Horned Fly" have +1 power. If a Horned Fly Ally is located in an Adjacent Sector,
    // this card may Warp to that Sector for 1AP.
    immune,
    { kind: "static", scope: { who: "allies", where: "anywhere", named: "Horned Fly" }, mod: { power: 1 } },
    { kind: "warp", to: { who: "allies", where: "adjacent", named: "Horned Fly" }, cost: { ap: 1 } },
  ],
  // Peanut the Runt: Cannot equip Mutations. +1 Attack Power (vs) Kaiju.
  // ATTACK: Roll a d6; if evens, Destroy an Item equipped to the target.
  23: [
    key("cannot-equip-mutations"),
    { kind: "static", scope: SELF, mod: { power: 1 }, attack: { vsType: "kaiju" }, label: "Peanut (vs Kaiju)" },
    { kind: "trigger", on: "ATTACK", do: [{ do: "roll", parity: "even", then: [{ do: "destroy-item", who: "target" }] }] },
  ],
  24: [key("quiet-attack")], // Sabregryph
  // Gamma Bat, ATTACK: Roll a d6; on 5-6 the target is Stunned.
  33: [{ kind: "trigger", on: "ATTACK", do: [{ do: "roll", atLeast: 5, then: [{ do: "stun", who: "target" }], label: "stun roll" }] }],
  35: [piercing], // Power Porpoise
  // Bugadon, KO'd: Deal 2 AOE Damage to all Locals.
  40: [{ kind: "trigger", on: "KO", do: [{ do: "damage", who: "other-locals", amount: 2, aoe: true }] }],
  42: wall, // Cactuarnasaur
  // Bubble Crab, KO'd or Released: Heal 2 hearts on any Ally.
  47: [
    { kind: "trigger", on: "KO", do: [{ do: "heal", who: "any-ally", amount: 2 }] },
    { kind: "trigger", on: "RELEASE", do: [{ do: "heal", who: "any-ally", amount: 2 }] },
  ],
  // Yokey: "If an Enemy enters this Sector, you may Release this card and Attach it to that Enemy;
  // deal 1 Damage to that Enemy at each Rest. This card cannot be unattached."
  70: [
    { as: "body", kind: "trigger", on: "ENEMY_ENTERS", may: true, prompt: "Release Yokey and Attach it", do: [{ do: "attach-self", to: "target" }] },
    { as: "attached", kind: "trigger", on: "REST", do: [{ do: "damage", who: "self", amount: 1 }] },
    { as: "attached", ...key("cannot-unattach") },
    { as: "attached", ...key("attaches-to-enemy") },
  ],
  // Ralph's Arm: +1 power, +1 more against Kaiju.
  87: [
    { kind: "static", scope: SELF, mod: { power: 1 } },
    { kind: "static", scope: SELF, mod: { power: 1 }, attack: { vsType: "kaiju" }, label: "Ralph's Arm (vs Kaiju)" },
  ],
  88: [ifTheresAWill()], // Medkit
  89: wall, // Megaphone: Gain "Cannot be Passed and must be the target of Local Enemy Attacks" while Equipped.
  // Dragon Scale: +2 hearts and Tough Skin.
  91: [{ kind: "static", scope: SELF, mod: { hearts: 2 } }, { kind: "genes", scope: SELF, grant: ["tough-skin"] }],
  // Feather Wings: +2 move and Flying.
  94: [{ kind: "static", scope: SELF, mod: { move: 2 } }, { kind: "genes", scope: SELF, grant: ["flying"] }],
  98: [{ kind: "static", scope: SELF, mod: { power: 2 } }, demolishing], // Dino Gauntlets
  // Saw Blade: +2 power; +1 additional power while located in Jungle Sectors.
  100: [
    { kind: "static", scope: SELF, mod: { power: 2 } },
    { kind: "static", scope: SELF, mod: { power: 1 }, inSynergy: "Jungle", label: "Saw Blade (Jungle)" },
  ],
  138: wall, // Rocksnout
  // Shrompy, Released or KO'd: you may Heal 3 hearts on any Ally and gain 1 XP.
  139: [
    { kind: "trigger", on: "RELEASE", may: true, do: [{ do: "heal", who: "any-ally", amount: 3 }, { do: "gain-xp", n: 1 }] },
    { kind: "trigger", on: "KO", may: true, do: [{ do: "heal", who: "any-ally", amount: 3 }, { do: "gain-xp", n: 1 }] },
  ],
  141: [key("cannot-be-passed")], // Nomkey Lord (its Move roll waits for the trigger wave)
  // Sir Nameless: CALL: you may Return a Party Ally to your hand to Warp this card to their location. REST: Release this card.
  165: [key("call-return-ally"), { kind: "trigger", on: "REST", do: [{ do: "release-self" }] }],

  // ---- Attachments (K7)
  // Leroy: Lvl.2 Gain +1 move. Lvl.3 Search and Call "Lenny" from your deck and Attach.
  5: [
    { level: 2, kind: "static", scope: SELF, mod: { move: 1 } },
    { level: 3, kind: "trigger", on: "LEVEL", do: [{ do: "search-call", named: "Lenny", from: "deck" }] },
  ],
  // Waggz: Piercing. Companion: Draw 1, Gain +1 power and Piercing.
  14: [
    { ...piercing, as: "body" },
    key("companion"),
    { as: "attached", kind: "trigger", on: "CALL", do: [{ do: "draw", n: 1 }] },
    { as: "attached", kind: "static", scope: SELF, mod: { power: 1 }, label: "Waggz (Companion)" },
    { ...piercing, as: "attached" },
  ],
  // Lenny: Demolishing Strike. Companion: +1 move / +2 power / + Tough Skin.
  15: [
    { ...demolishing, as: "body" },
    key("companion"),
    { as: "attached", kind: "static", scope: SELF, mod: { move: 1, power: 2 }, label: "Lenny (Companion)" },
    { as: "attached", kind: "genes", scope: SELF, grant: ["tough-skin"] },
  ],
  // Big Red: Only for cards named "Mugi". CALL: Release all Items and other attachments from the target.
  // Cards cannot be equipped or attached to this card. This card cannot be Stunned.
  79: [
    { kind: "transform", onto: { who: "self", named: "Mugi" } },
    { kind: "trigger", on: "CALL", do: [{ do: "release-gear" }] },
    key("no-attachments"),
    key("cannot-be-stunned"),
  ],
  // Foods resolve when Released (p.11); `self` is the card they were equipped to.
  80: [{ kind: "trigger", on: "RELEASE", do: [{ do: "heal", who: "self", amount: 5 }] }], // Kaiju Cookies
  // Bubble Crab Chips: Heal 2 hearts and gain Water Synergy until the end of turn.
  81: [{ kind: "trigger", on: "RELEASE", do: [{ do: "heal", who: "self", amount: 2 }, { do: "boost", who: "self", synergy: "Water" }] }],
  // Howler Bar: Heal 2 hearts and Gain +2 move until the end of turn.
  82: [{ kind: "trigger", on: "RELEASE", do: [{ do: "heal", who: "self", amount: 2 }, { do: "boost", who: "self", mod: { move: 2 } }] }],
  // Spicy Swoodlez: Target Local Heals 3 hearts and gains +1 power until the end of turn.
  83: [
    {
      kind: "trigger",
      on: "RELEASE",
      do: [{ do: "pick", who: "local", then: [{ do: "heal", who: "target", amount: 3 }, { do: "boost", who: "target", mod: { power: 1 } }] }],
    },
  ],
  // Shroom Burger: Heal 3 hearts and gain +3 power until the end of turn.
  84: [{ kind: "trigger", on: "RELEASE", do: [{ do: "heal", who: "self", amount: 3 }, { do: "boost", who: "self", mod: { power: 3 } }] }],
  // Clown Shark Taiyaki: Heal 3 hearts and gain +1AP until the end of turn.
  85: [{ kind: "trigger", on: "RELEASE", do: [{ do: "heal", who: "self", amount: 3 }, { do: "gain-ap", n: 1 }] }],
  // Fried Bubble Crab: Full Heal; Gain +2 power and +1 move until the end of turn.
  86: [{ kind: "trigger", on: "RELEASE", do: [{ do: "heal", who: "self", amount: "full" }, { do: "boost", who: "self", mod: { power: 2, move: 1 } }] }],

  // ---- Evasive Maneuvers and other replacements (K5)
  // Mugi: Lvl.1 Evasive Maneuvers. Lvl.3 Search your deck for "Big Red".
  2: [evasive(1), { level: 3, kind: "trigger", on: "LEVEL", do: [{ do: "search", named: "Big Red" }] }],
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
  136: [key("cannot-be-stunned")], // Roland 1: "Cannot be Stunned."
  // Voltaraptor Amos: "This card will not trigger Evasive Maneuvers with Attacks."
  142: [key("no-evasive")],

  // Bosses: "Immune to Regional Effects."
  16: [immune],
  17: [immune],
  // King Regulos: "[Quick Reflex] will trigger on Long Range Attacks targeting this card."
  19: [immune, key("reflex-any-range")],
  20: [immune],
  // Mako: "Immune to Regional Effects." Lvl.2: Evasive Maneuvers.
  137: [immune, evasive(2)],
  // Strong Heart: Gain "Ignore Regional Effects" while this card is equipped.
  93: [immune, { kind: "static", scope: SELF, mod: { hearts: 1, move: 1 } }],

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
