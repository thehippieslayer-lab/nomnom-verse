/**
 * S3: the tutorial match. A board made for learning (a scenario, so it is a legal position) and a coach that walks a
 * new player through one turn: Move, Attack, Rest for XP, spend it on a Call, Move the new Champion in, end the turn.
 * Each step ticks when the board shows it done, in any order; then the match simply goes on against the AI.
 */
import { scenario } from "@/engine/scenario";
import type { GameAction, GameState } from "@/engine/types";

export type CoachStep = { text: string; done: (s: GameState, history: GameAction[]) => boolean };
export type Coach = { title: string; intro: string; steps: CoachStep[]; outro: string };

export function tutorialState(): GameState {
  const s = scenario({
    name: "Tutorial",
    about: "A first turn: Ralph Branch next to a Bugadon, Zoe Branch in hand, 1 XP.",
    turn: "A",
    phase: "party",
    A: { xp: 1, hand: ["Zoe Branch", "Med-kit", "Canoppi"], party: [{ card: "Ralph Branch", id: "ralph", at: "A S1" }] },
    B: { party: [{ card: "Amos Saurus", id: "amos" }], nomsters: [{ card: "Bugadon", id: "bug", at: "B S1" }] },
  });
  s.players[0]!.name = "Ralph";
  s.players[1]!.name = "Amos";
  return s;
}

const ralph = (s: GameState) => s.inst.find((i) => i.id === "ralph");
/** Where Ralph starts on his Lane. */
const START = ralph(tutorialState())!.space;
const zoe = (s: GameState) => s.inst.find((i) => i.owner === 0 && i.loc === "party" && i.cardId.startsWith("ks-bs-6"));

export const TUTORIAL: Coach = {
  title: "Your first turn",
  intro: "Your Party walks your Lane toward Amos's Boss at its far end. Amos's Nomsters stand in the way. You win by KOing his Boss or his whole Party.",
  steps: [
    {
      text: "Tap Ralph Branch (he glows: he can act). Gold spaces show where he can Move. Move him forward into Amos's first Sector.",
      // Forward: past where he starts, toward the Bugadon.
      done: (s) => (ralph(s)?.space ?? -1) > START,
    },
    {
      text: "Tap Ralph again and Attack the Bugadon: the arrow turns red on a target. Watch the damage, and the Bugadon's blast when it's KO'd.",
      done: (_s, h) => h.some((a) => a.type === "attack" && a.instId === "ralph"),
    },
    {
      text: "Rest Ralph (in his pop-up). A Champion that Rests earns XP equal to its cost: watch your XP counter go up.",
      done: (s) => !!ralph(s)?.resting,
    },
    {
      text: "Spend that XP: tap Zoe Branch in your hand and Call her into an empty Party slot.",
      done: (s) => !!zoe(s),
    },
    {
      text: "A Champion Called this turn waits on the Entrance: tap Zoe and Move her into the Dungeon.",
      done: (s) => (zoe(s)?.space ?? -1) >= 0,
    },
    {
      text: "End your turn: tap Next phase until it's Amos's turn, and watch him play.",
      done: (s) => s.turn > 1 || s.active === 1,
    },
  ],
  outro: "That's a turn. Keep playing: tap any card to read it, any underlined word for its rule, and use the Log for what happened.",
};
