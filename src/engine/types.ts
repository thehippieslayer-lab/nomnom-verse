/** Pathfinder is yellow pips + reminder. It is not a CardType. */

export const MAX_XP = 5;
export const MAX_DP_IN_PLAY = 5;
export const PARTY_SLOTS = 3;
export const NOMSTER_SLOTS = 6;
export const STARTING_HAND = 8;
export const SECTORS_PER_PLAYER = 5;

export type CardType =
  | "champion"
  | "nomster"
  | "item"
  | "event"
  | "relic"
  | "transformation"
  | "sector"
  | "boss";

export type GeneticId =
  | "flying"
  | "focus"
  | "hunter"
  | "quick-reflexes"
  | "nimble"
  | "siphon"
  | "defense-mechanism"
  | "boost"
  | "tough-skin"
  | "reach"
  | "long-range"
  | "digger"
  | "genius"
  | "imposing";

export type GemColor = "green" | "red" | "yellow";

/** Stats the layer stack in stats.ts computes (ENGINE_BLUEPRINT §7). */
export type StatKey = "hearts" | "ap" | "move" | "power" | "utility";

/**
 * Who an ability reaches. `local` is the source's Sector; for a Sector card it is the cards in it.
 * `type` matches a class-line type ("critter", "dino"); `synergy` / `notSynergy` the card's own synergy.
 */
export type Scope = {
  who: "self" | "all" | "allies" | "enemies";
  where?: "local" | "local-or-adjacent" | "anywhere";
  type?: string;
  synergy?: string;
  notSynergy?: string;
  other?: boolean;
};

/** Conditions an ability can carry. */
export type AbilityGate = {
  /** A Champion level line: does nothing below this level. */
  level?: number;
  /** "While in City Sectors": the Sector the card stands in has this synergy. */
  inSynergy?: string;
};

/** Card text as data (ENGINE_BLUEPRINT §5). Only the static kinds exist so far. */
export type Ability = AbilityGate &
  (
  | {
      kind: "static";
      scope: Scope;
      mod: Partial<Record<StatKey, number>>;
      /** "(minimum 1)": this modifier never takes the stat below `min`. */
      min?: number;
    }
  | { kind: "genes"; scope: Scope; grant?: GeneticId[]; disable?: GeneticId[] | "all" }
  | { kind: "keyword"; scope: Scope; keyword: Keyword }
  );

export type Keyword =
  | "piercing"
  | "immune-regional"
  /** DEFENSE: Roll a d6; if evens, Cancel the Attack. */
  | "evasive-maneuvers"
  /** This card will not trigger Evasive Maneuvers with Attacks. */
  | "no-evasive"
  | "nullify-attack-damage"
  | "immune-aoe"
  | "cannot-be-healed"
  | "cannot-be-stunned"
  /** Truth Seeker: Local Enemies roll a d6 whenever they declare an Action; if odds, Cancel it. */
  | "truth-seeker";

export type CardDef = {
  id: string;
  setCode: string;
  name: string;
  type: CardType;
  classLine: string;
  classTypes: string[];
  unique: boolean;
  pathfinder: boolean;
  /** Unset until owner or a face lock. Do not invent 3. */
  perDeck?: number;
  art: string;
  /** Green XP / red DP / yellow pathfinder. */
  callingColor?: GemColor;
  callingCost?: number;
  hearts?: number;
  baseAP?: number;
  move?: number;
  power?: number;
  utility?: number;
  synergy?: string;
  /** Sectors only: the Region line on the face. */
  region?: string;
  /** Sectors only: spaces marked along each side. Unset until the face is read. */
  spaces?: number;
  genetics: GeneticId[];
  /** Printed keyword, not a gene. Ignores Tough Skin (owner ruling; the rulebook glossary has no entry). */
  piercing?: boolean;
  /** Printed: this card's attacks do not cause Quick Reflexes or Evasive Maneuvers. */
  quietAttack?: boolean;
  /** +2 Attack Power on this body's first Attack each turn. */
  demolishing?: boolean;
  /** Once attached, Release cannot take it off. Yokey. */
  sticky?: boolean;
  /** While this card is in play, every ally whose name is `match` gains this much attack. */
  aura?: { match: string; power: number };
  /** 1 AP warp onto an adjacent card of this name. Alpha Horned Fly. */
  warpTo?: { match: string; costAP: number };
  xpWhenKilled?: number;
  dp?: number;
  /** Printed effect. Empty until FACE+encode. */
  text: string;
  ops: Op[];
  /** Printed text as data, from src/data/abilities.ts. Replaces `ops`, `mods` and the one-off flags over time. */
  abilities?: Ability[];
  mods?: CardMods;
  ask: string[];
  source: "owner" | "face" | "ask";
};

export type CardMods = {
  power?: number;
  powerVsKaiju?: number;
  move?: number;
  hearts?: number;
  genetics?: GeneticId[];
  ignoreRegional?: boolean;
  /** Extra attack power while the bearer is in a Jungle sector. */
  powerJungle?: number;
  /** +2 Attack Power on this card's first Attack each turn. */
  demolishing?: boolean;
};

export const OP_WHENS = [
  "ATTACK",
  "DEFENSE",
  "CALL",
  "RELEASE",
  "ENTER",
  "MOVE",
  "DIG",
  "SLAYER",
  "KO",
  "REST",
  "START",
  "activate",
  "level",
] as const;

export type OpWhen = (typeof OP_WHENS)[number];

export const OP_KINDS = [
  "destroy-attach",
  "stun-d6",
  "heal-d6",
  "heal",
  "damage",
  "gain-power",
  "gain-hearts",
  "search-call",
  "release-self",
  "warp-call",
] as const;

export type OpWho = "self" | "target" | "attacker" | "ally" | "any-ally" | "aoe-locals";

/** A printed effect. `when` is a book trigger or an activate. `filter` is a type or synergy, never a card id. */
export type Op = {
  op: (typeof OP_KINDS)[number];
  when: OpWhen;
  costAP?: number;
  /** Does not fire until the bearer is at least this level. Level-up is not a card action. */
  level?: number;
  /** Search-and-Call and Release. Must not be offered as Call. */
  notAnAction?: boolean;
  who?: OpWho;
  n?: number;
  min?: number;
  filter?: string;
  /** Named card for Search-and-Call. Not a type filter. */
  cardId?: string;
  /** "You may": the explorer is asked and can decline. */
  may?: boolean;
  /** XP generated when this op fires. Shrompy's leave is 1. */
  xp?: number;
};

export function acceptOp(raw: unknown): raw is Op {
  if (raw == null || typeof raw !== "object") return false;
  const o = raw as Op;
  if (!OP_KINDS.includes(o.op)) return false;
  if (!OP_WHENS.includes(o.when)) return false;
  if (o.op === "stun-d6" && typeof o.min !== "number") return false;
  if (o.op === "heal-d6" && typeof o.costAP !== "number") return false;
  if (o.op === "search-call" && (typeof o.cardId !== "string" || o.notAnAction !== true)) return false;
  if (o.op === "gain-hearts" && typeof o.n !== "number") return false;
  if (o.op === "heal" && (typeof o.n !== "number" || o.who == null)) return false;
  if (o.op === "release-self" && o.when !== "REST") return false;
  if (o.op === "warp-call" && (o.when !== "CALL" || o.notAnAction !== true)) return false;
  if (o.op === "damage" && o.who === "aoe-locals" && typeof o.n !== "number") return false;
  if (o.level != null && (typeof o.level !== "number" || o.level < 1)) return false;
  return true;
}

/** A legal op that is allowed to fire at this level. */
export function opReady(op: Op, level: number): boolean {
  if (!acceptOp(op)) return false;
  if (op.level != null && level < op.level) return false;
  return true;
}

export type Phase =
  | "roll_order"
  | "choose_first"
  | "mulligan"
  | "starter"
  | "reveal"
  | "start"
  | "waking"
  | "party"
  | "nomster"
  | "last_call"
  | "end"
  | "game_over";

export type Inst = {
  id: string;
  cardId: string;
  owner: 0 | 1;
  loc: "party" | "nomster" | "boss" | "attached" | "hand" | "deck" | "discard";
  slot: number;
  /** Spaces along this card's Lane in walking order (see board.ts). -1 is the Entrance. */
  space: number;
  hearts: number;
  damage: number;
  ap: number;
  resting: boolean;
  level: number;
  stunned: boolean;
  attached: string[];
  /** Equipped cards that are not in use. Caps at Utility, same as attached. */
  packed: string[];
  attackedThisTurn: boolean;
  /** Attacks this body has resolved this turn. Demolishing Strike reads 0. */
  attacksDeclared: number;
  /** Called champion still on Entrance (-1). Must Move into play this turn. */
  enteredThisTurn: boolean;
};

export type Player = {
  id: 0 | 1;
  name: string;
  deck: string[];
  hand: string[];
  discard: string[];
  sectors: string[];
  bossId: string;
  xp: number;
  dpFree: number;
  mulligans: number;
  kept: boolean;
  starter?: string;
};

export type GameState = {
  seed: number;
  turn: number;
  active: 0 | 1;
  first: 0 | 1 | null;
  rolls: [number, number];
  phase: Phase;
  players: [Player, Player];
  inst: Inst[];
  nextInst: number;
  /** Ally you must Rest before acting with another. */
  activeAlly: string | null;
  log: string[];
  winner: 0 | 1 | null;
  revealed: boolean;
  firstTurnDrawSkip: [boolean, boolean];
  combat: Combat | null;
  /**
   * Decisions waiting on an explorer (ENGINE_BLUEPRINT §6.2): every "may", "choose" and "any Ally".
   * While it is not empty, `legal()` offers only the front one's options, to its explorer.
   */
  queue: Pending[];
  /** Whose turn it was when the queue started; play returns to them when it empties. */
  queueResume: 0 | 1 | null;
  /** Dice rolled so far this match. Keeps two rolls in one turn from repeating. */
  dice: number;
  /** Rulebook p.9: one Nomster Call per turn. */
  nomsterCalled: boolean;
  /** Timed modifiers and flags (effects.ts). */
  effects: TimedEffect[];
  /** Once-per-turn ("turn:…") and once-per-game ("game:…") counters. */
  counters: Record<string, number>;
};

/** Flags a timed effect can put on a card. */
export type EffectFlag = "no-attack" | "no-move" | "shield" | "disabled-items" | "disabled-genes";

/** A modifier or flag with a lifetime (ENGINE_BLUEPRINT §4.3). */
export type TimedEffect = {
  id: string;
  /** The instance or card that made it. */
  source?: string;
  /** The instance it applies to. */
  target: string;
  label?: string;
  mod?: Partial<Record<StatKey, number>>;
  flag?: EffectFlag;
  until: "end-of-turn" | "target-next-rest" | "source-leaves" | "used" | "permanent";
};

/** One option of a decision. `value` is what the handler gets: an instance id, a card id, "yes", or null. */
export type ChoiceOption = { label: string; value: string | null };

/** A decision waiting on an explorer, and what to do with the answer (by handler name, so state stays data). */
export type Pending = {
  who: 0 | 1;
  prompt: string;
  options: ChoiceOption[];
  then: { do: string; ctx: Record<string, string | number | null> };
};

export type CombatStep = "response" | "defense" | "resolve" | "attack_trig";

export type Combat = {
  attackerId: string;
  targetId: string;
  step: CombatStep;
  qrAfter: boolean;
};

export type GameAction =
  | { type: "roll_order" }
  | { type: "choose_first"; player: 0 | 1 }
  | { type: "mulligan" }
  | { type: "keep_hand" }
  | { type: "choose_starter"; cardId: string }
  | { type: "ack_reveal" }
  | { type: "pass_phase" }
  | {
      type: "call";
      cardId: string;
      dest: "party" | "nomster";
      slot: number;
      returnAlly?: string;
      /** Nomster Calls only: the space of your Nomster Lane the marker is placed on (rulebook p.5). */
      space?: number;
    }
  | { type: "attach"; cardId: string; targetId: string }
  | { type: "call_event"; cardId: string }
  | { type: "move"; instId: string; space: number }
  | { type: "warp"; instId: string; space: number }
  | { type: "attack"; instId: string; targetId: string }
  | { type: "pass_combat" }
  | { type: "activate"; instId: string; cardId: string }
  | { type: "rest"; instId: string }
  | { type: "level_up"; instId: string }
  | { type: "swap"; instId: string; cardId: string; to: "equipped" | "packed" }
  | { type: "release"; instId: string; cardId?: string }
  /** Answer the decision at the front of the queue with option `index`. */
  | { type: "choose"; index: number };

export type MatchSetup = {
  seed: number;
  names: [string, string];
  decks: [string[], string[]];
  sectors: [string[], string[]];
  bosses: [string, string];
};
