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
  /** `adjacent`: one Sector away along the Lane. */
  where?: "local" | "adjacent" | "local-or-adjacent" | "anywhere";
  type?: string;
  synergy?: string;
  notSynergy?: string;
  /** A card name, exactly as printed in quotes ("Horned Fly"). */
  named?: string;
  other?: boolean;
};

/** Conditions an ability can carry. */
export type AbilityGate = {
  /** A Champion level line: does nothing below this level. A LEVEL trigger fires on reaching it. */
  level?: number;
  /** "While in City Sectors": the Sector the card stands in has this synergy. */
  inSynergy?: string;
  /**
   * Where the card must be for the line to work. `body`: in play as a card of its own.
   * `attached`: equipped to another card (for which `who: "self"` then means the bearer).
   * Unset: either (an Item is only ever attached, a Nomster only ever a body).
   */
  as?: "body" | "attached";
  /** Attack Power only: counts when the stat is asked for an Attack. */
  attack?: { first?: boolean; vsType?: string };
  /** The name the explain view and the log give this line. Defaults to the card's name. */
  label?: string;
};

/** The book's trigger words (ENGINE_BLUEPRINT §6.1). */
export type TriggerOn =
  /** Reaching the level the ability carries. */
  | "LEVEL"
  /** After this card's Attack resolves; `target` is the defender. */
  | "ATTACK"
  /** This card is KO'd. */
  | "KO"
  /** This card is Released. */
  | "RELEASE"
  /** This card (or, attached, its bearer) Rests. */
  | "REST"
  /** An Enemy enters this card's Sector; `target` is that Enemy. */
  | "ENEMY_ENTERS";

/**
 * What a trigger or activate does (ENGINE_BLUEPRINT §5.3). `self` is the card, or its bearer when attached.
 * `target` is the other card of the event: the defender, the Enemy that entered.
 */
export type Effect =
  | { do: "heal"; who: "self" | "any-ally"; amount: number | "roll" }
  /** `other-locals`: every other card in play in this card's Sector, either side. */
  | { do: "damage"; who: "self" | "other-locals"; amount: number; aoe?: boolean }
  | { do: "stun"; who: "target" }
  /** Destroy one Item equipped to the target; the card's controller picks which. */
  | { do: "destroy-item"; who: "target" }
  /** Search and Call a card by name from deck, hand or discard, attached to self. Not an action (p.27). */
  | { do: "search-call"; named: string }
  | { do: "release-self" }
  /** Release this card and Attach it to the target. */
  | { do: "attach-self"; to: "target" }
  | { do: "gain-xp"; n: number }
  /** Roll a d6; run `then` when it shows at least `atLeast`, or the named parity. */
  | { do: "roll"; atLeast?: number; parity?: "even" | "odd"; then: Effect[]; label?: string };

/**
 * A trigger or activate waiting to resolve (ENGINE_BLUEPRINT §6.2). `self` is the instance the text
 * speaks for (the card, or its bearer), `at` where it stood when the event happened (it may be gone).
 */
export type Job = {
  id: string;
  owner: 0 | 1;
  cardId: string;
  event: TriggerOn | "ACTIVATE";
  self: string;
  at: Inst;
  target?: string;
  effects: Effect[];
  may?: boolean;
  prompt?: string;
  /** Triggers of one event share a batch; one explorer with two from different cards picks the order. */
  batch: number;
  ordered?: boolean;
};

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
  /** "KO'd: …", "ATTACK: …". `may`: the controller is asked and can decline. */
  | { kind: "trigger"; on: TriggerOn; may?: boolean; prompt?: string; do: Effect[] }
  /** "(1 AP) Name: …": an Action the card (or its bearer) takes. */
  | { kind: "activate"; cost: { ap: number }; name?: string; do: Effect[] }
  /** "May Warp to a [scope] card's Sector for N AP." */
  | { kind: "warp"; to: Scope; cost: { ap: number } }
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
  | "truth-seeker"
  /** "This card will not trigger Evasive Maneuvers or [Quick Reflex] with Attacks." */
  | "quiet-attack"
  | "cannot-be-passed"
  /** "Must be the target of Local Enemy Attacks." */
  | "must-be-targeted"
  /** On an attached card: Release cannot take it off ("This card cannot be unattached"). */
  | "cannot-unattach"
  /** On an attached card: it sits on an Enemy, so it leaves to the other explorer's Discard. */
  | "attaches-to-enemy"
  /** "CALL: You may Return a Party Ally to your hand to Warp this card to their location." */
  | "call-return-ally";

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
  xpWhenKilled?: number;
  dp?: number;
  /** Printed effect. Empty until FACE+encode. */
  text: string;
  /** Printed text as data, from src/data/abilities.ts (filled in when cards.ts loads). */
  abilities?: Ability[];
  ask: string[];
  source: "owner" | "face" | "ask";
};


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
  /** Triggers and activates waiting to resolve, front first. */
  stack: Job[];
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
