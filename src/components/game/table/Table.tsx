/**
 * The table (phase T): two playmats facing each other, the human's hand along the bottom, the other explorer's hand
 * face down along the top, and a side panel with the phase, the selected card's actions, decisions and the play.
 *
 * A turn is played by touch: tap a card that glows (it can act), then a place that pulses (where the action lands),
 * or one of its buttons. Decisions the kernel asks come up as prompts with the cards shown. The table reads the
 * human's view (K12) and each action's events (K13); the other seat is the AI (A1).
 */
import { FaceText } from "@/components/game/FaceText";
import { DebugConsole } from "@/components/game/DebugConsole";
import { HoverCard, Playmat } from "@/components/game/Playmat";
import { Button } from "@/components/ui/button";
import { CARD_BY_ID, card } from "@/data/cards";
import { decider } from "@/engine/ai";
import { heartsLeft } from "@/engine/engine";
import { logFor } from "@/engine/view";
import type { GameState } from "@/engine/types";
import { useEffect, useMemo, useRef, useState } from "react";
import { CardBack } from "./CardBack";
import { Hand } from "./Hand";
import { intents, targetsOf, type Intent } from "./intents";
import { useMatch } from "./useMatch";

const HUMAN = 0 as const;

const PHASES: { id: GameState["phase"]; label: string }[] = [
  { id: "start", label: "Start" },
  { id: "waking", label: "Waking" },
  { id: "party", label: "Party" },
  { id: "nomster", label: "Nomster" },
  { id: "last_call", label: "Last Call" },
  { id: "end", label: "End" },
];

const HINT: Partial<Record<GameState["phase"], string>> = {
  party: "Act with your Party: Move, Attack, Call Champions and Items. Rest a Champion to gain XP.",
  nomster: "Call one Nomster and act with your Nomsters.",
  last_call: "Last chance to Call cards this turn.",
};

export function Table({ initial, onNewGame }: { initial: () => GameState; onNewGame: () => void }) {
  const m = useMatch(initial, HUMAN);
  const { state, view, legal, act } = m;
  const [selected, setSelected] = useState<string | null>(null);
  const [menu, setMenu] = useState<Intent[] | null>(null);
  const [inspect, setInspect] = useState<string | null>(null);
  const [debug, setDebug] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [hover, setHover] = useState<string | null>(null);

  const mine = m.turnOf === HUMAN;
  const all = useMemo(() => intents(state, mine ? legal : []), [state, legal, mine]);

  // A Move declared: its spaces are the only choice, so the card is selected for the player.
  const forced = all.general.length === 0 && all.sources.size === 1 ? [...all.sources][0]! : null;
  const sel = selected && all.sources.has(selected) ? selected : forced;
  const selIntents = sel ? (all.bySource.get(sel) ?? []) : [];
  const targets = useMemo(() => targetsOf(selIntents), [selIntents]);

  useEffect(() => {
    if (selected && !all.sources.has(selected)) setSelected(null);
    setMenu(null);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  function onKey(key: string) {
    if (sel && targets.has(key)) {
      const list = targets.get(key)!;
      if (list.length === 1) {
        act(list[0]!.action);
        setSelected(null);
      } else setMenu(list);
      return;
    }
    if (all.sources.has(key)) setSelected(key === selected ? null : key);
  }

  const pick = { sources: all.sources, targets: new Set(targets.keys()), selected: sel, onKey };

  // The last Attack's two cards wear a red ring for a moment.
  const focus = useMemo(() => {
    const f = new Set<string>();
    for (const x of m.fx) if (x.kind === "attack") {
      if (x.target) f.add(`inst:${x.target}`);
      if (x.by) f.add(`inst:${x.by}`);
    }
    return f;
  }, [m.fx]);
  const rolls = m.fx.filter((x) => x.kind === "roll");

  // "Your turn" / "Amos's turn", shown as a turn begins.
  const [banner, setBanner] = useState<string | null>(null);
  const lastTurn = useRef(state.turn);
  useEffect(() => {
    if (state.turn !== lastTurn.current && state.turn > 0) {
      lastTurn.current = state.turn;
      setBanner(state.active === HUMAN ? "Your turn" : `${state.players[state.active]!.name}'s turn`);
      const t = setTimeout(() => setBanner(null), 1300);
      return () => clearTimeout(t);
    }
  }, [state.turn, state.active, state.players]);

  const me = view.players[HUMAN]!;
  const foe = view.players[HUMAN ^ 1]!;
  const myBoss = view.inst.find((i) => i.loc === "boss" && i.owner === HUMAN);
  const foeBoss = view.inst.find((i) => i.loc === "boss" && i.owner !== HUMAN);
  const pass = all.general.find((i) => i.action.type === "pass_phase");
  // Why the phase cannot end yet: a Champion Called this turn still waits on the Entrance.
  const waiting = view.inst.find((i) => i.owner === HUMAN && i.loc === "party" && i.space === -1 && i.enteredThisTurn);
  const blocker = waiting ? `Move ${card(waiting.cardId).name} off the Entrance first.` : state.moving ? "Finish the Move first." : null;
  const generals = all.general.filter((i) => i.action.type !== "pass_phase");
  const front = view.queue[0]?.who === HUMAN ? view.queue[0] : null;
  const selCard = sel?.startsWith("hand:")
    ? sel.slice(5)
    : sel?.startsWith("inst:")
      ? view.inst.find((i) => i.id === sel.slice(5))?.cardId
      : sel?.startsWith("sector:")
        ? view.players[Number(sel.split(":")[1]) as 0 | 1]!.sectors[Number(sel.split(":")[2])]
        : undefined;

  return (
    <HoverCard.Provider value={setHover}>
    <div className="flex h-dvh flex-col overflow-hidden bg-[radial-gradient(ellipse_at_center,#2a2418_0%,#12110e_70%)] text-fg">
      {/* The other explorer: name, counts, hand face down. */}
      <header className="flex items-center gap-3 border-b border-line bg-black/30 px-3 py-1.5">
        <Seat name={foe.name} xp={foe.xp} dp={foe.dpFree} deck={foe.deck.length} discard={foe.discard.length} boss={foeBoss ? heartsLeft(view, foeBoss) : null} active={state.active !== HUMAN && state.winner === null} />
        <div className="flex h-12 flex-1 items-center justify-center" aria-label="The other hand, face down">
          {foe.hand.map((_, k) => (
            <span key={k} className="-ml-2 aspect-[5/7] h-11 overflow-hidden rounded-[4px] shadow-md ring-1 ring-black/60 first:ml-0">
              <CardBack />
            </span>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" onClick={() => m.setPaused(!m.paused)} title="Pause the opponent">
            {m.paused ? "Resume" : "Pause"}
          </Button>
          <Button variant="ghost" onClick={() => m.setSpeed(m.speed === 1 ? 2 : m.speed === 2 ? 0.5 : 1)} title="Opponent's speed">
            {m.speed === 0.5 ? "½×" : `${m.speed}×`}
          </Button>
          <Button variant="ghost" onClick={() => setDebug((v) => !v)}>
            Debug
          </Button>
          <Button variant="ghost" onClick={onNewGame}>
            New game
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 p-2 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* The board: the other explorer's mat turned to face them, then the human's. */}
        <div className="relative flex min-h-0 items-center justify-center overflow-auto">
          <div className="flex flex-col gap-1" style={{ width: "min(100%, calc((100dvh - 250px) * 0.845))" }}>
            <Playmat state={view} owner={(HUMAN ^ 1) as 0 | 1} flipped onInspect={setInspect} pick={pick} fx={m.fx} focus={focus} />
            <Playmat state={view} owner={HUMAN} flipped={false} onInspect={setInspect} pick={pick} fx={m.fx} focus={focus} />
          </div>
          {rolls.length > 0 && (
            <div className="pointer-events-none absolute right-4 top-1/2 flex -translate-y-1/2 flex-col gap-2">
              {rolls.map((r) => (
                <span key={r.key} className="flex h-14 w-14 animate-[nn-roll_0.5s_ease-out] items-center justify-center rounded-[10px] border-2 border-black bg-white text-3xl font-bold text-black shadow-2xl">
                  {r.amount}
                </span>
              ))}
            </div>
          )}
          {hover && CARD_BY_ID[hover]?.art && (
            <img src={CARD_BY_ID[hover]!.art} alt="" className="pointer-events-none absolute left-2 top-2 z-30 hidden w-[clamp(160px,17vw,260px)] rounded-[12px] shadow-2xl ring-1 ring-black lg:block" />
          )}
          {banner && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center">
              <span className="animate-[nn-float_1.3s_ease-out_forwards] rounded-[14px] bg-black/80 px-8 py-3 text-2xl font-semibold tracking-wide text-amber-200 shadow-2xl">
                {banner}
              </span>
            </div>
          )}
        </div>

        {/* The side panel: phase, what the selected card can do, decisions, the play. */}
        <aside className="flex min-h-0 flex-col gap-2 overflow-hidden rounded-[16px] border border-line bg-surface/90 p-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted">
              Turn {state.turn || "–"} · {state.winner !== null ? "game over" : state.active === HUMAN ? "your turn" : `${state.players[state.active]!.name}'s turn`}
            </p>
            <div className="mt-1 flex gap-1">
              {PHASES.map((p) => (
                <span
                  key={p.id}
                  className={`flex-1 rounded-[6px] px-1 py-0.5 text-center text-[11px] ${state.phase === p.id ? "bg-amber-300 font-semibold text-black" : "bg-raised text-muted"}`}
                >
                  {p.label}
                </span>
              ))}
            </div>
            {mine && HINT[state.phase] && !front && <p className="mt-1 text-xs text-muted">{HINT[state.phase]}</p>}
          </div>

          {state.winner !== null && (
            <div className="rounded-[12px] border border-amber-300/50 bg-amber-300/10 p-3 text-center">
              <p className="text-xl font-semibold">{state.winner === HUMAN ? "You win!" : `${state.players[state.winner]!.name} wins.`}</p>
              <p className="mt-1 text-xs text-muted">{logFor(state, HUMAN).slice(-1)[0]}</p>
              <Button className="mt-2 w-full" onClick={onNewGame}>
                Play again
              </Button>
            </div>
          )}

          {/* A decision the kernel is asking the human: the cards it names shown with it. */}
          {front && (
            <div className="rounded-[12px] border border-sky-300/50 bg-sky-300/10 p-2">
              <p className="text-sm font-medium">{front.prompt}</p>
              <div className="mt-2 grid max-h-[40dvh] grid-cols-2 gap-1.5 overflow-auto">
                {front.options.map((o, k) => {
                  const v = typeof o.value === "string" ? o.value : null;
                  const face = v && CARD_BY_ID[v] ? v : v ? view.inst.find((i) => i.id === v)?.cardId : undefined;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => act({ type: "choose", index: k })}
                      className="flex items-center gap-2 rounded-[8px] border border-line bg-raised p-1.5 text-left text-xs hover:border-sky-300"
                    >
                      {face && CARD_BY_ID[face]?.art ? <img src={CARD_BY_ID[face]!.art} alt="" className="aspect-[5/7] w-10 rounded-[4px] object-cover" /> : null}
                      <span>{o.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Setup steps, Responses and other moments with no card to start from. */}
          {!front && generals.length > 0 && (
            <div className="rounded-[12px] border border-sky-300/50 bg-sky-300/10 p-2">
              <p className="text-sm font-medium">{generalPrompt(state)}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {generals.map((g, k) => (
                  <Button key={k} variant={/^Pass/.test(g.label) ? "ghost" : "primary"} onClick={() => act(g.action)}>
                    {g.action.type === "pass_combat" ? "Pass (no Response)" : g.label}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {mine && state.phase === "starter" && <p className="text-xs text-sky-200">Tap a glowing card in your hand to start with it.</p>}

          {/* The selected card: its face, its actions that land nowhere, and where the others land. */}
          {sel && selCard && (
            <div className="flex gap-2 rounded-[12px] border border-line bg-raised p-2">
              <button type="button" onClick={() => setInspect(selCard)} className="shrink-0">
                {CARD_BY_ID[selCard]?.art ? <img src={CARD_BY_ID[selCard]!.art} alt="" className="aspect-[5/7] w-20 rounded-[6px] object-cover" /> : null}
              </button>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="truncate text-sm font-medium">{card(selCard).label ?? card(selCard).name}</p>
                {selIntents
                  .filter((i) => !i.target)
                  .map((i, k) => (
                    <Button key={k} variant={i.action.type === "release" ? "ghost" : "primary"} onClick={() => act(i.action)} title={i.label}>
                      {i.verb === "Pack item" || i.verb === "Equip item" || i.verb === "Release item" ? i.label.replace(/ on .*| from .*/, "") : i.verb}
                    </Button>
                  ))}
                {targets.size > 0 && (
                  <p className="text-xs text-amber-200">
                    Tap a pulsing {[...new Set(selIntents.filter((i) => i.target).map((i) => i.verb))].join(" / ").toLowerCase()} target.
                  </p>
                )}
                <button type="button" onClick={() => setSelected(null)} className="self-start text-xs text-muted underline">
                  Cancel
                </button>
              </div>
            </div>
          )}

          {menu && (
            <div className="rounded-[12px] border border-amber-300/50 bg-black/40 p-2">
              <p className="mb-1 text-xs text-muted">Which one?</p>
              {menu.map((i, k) => (
                <Button key={k} className="mb-1 w-full" onClick={() => (act(i.action), setSelected(null))}>
                  {i.label}
                </Button>
              ))}
            </div>
          )}

          {/* The play so far, newest first. */}
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="mb-1 flex items-center justify-between">
              <p className="text-xs uppercase tracking-wide text-muted">Play</p>
              <button type="button" className="text-xs text-muted underline" onClick={() => setShowLog((v) => !v)}>
                {showLog ? "Hide full log" : "Full log"}
              </button>
            </div>
            <ul className="min-h-0 flex-1 overflow-auto text-xs">
              {(showLog ? logFor(state, HUMAN).slice(-80).reverse().map((t, k) => ({ key: k, who: null as 0 | 1 | null, text: t })) : [...m.beats].reverse()).map((b) => (
                <li key={b.key} className={`border-b border-line/50 py-0.5 ${b.who === HUMAN ? "text-sky-200" : b.who === null ? "text-muted" : "text-red-200"}`}>
                  {b.who !== null && <span className="font-semibold">{state.players[b.who]!.name}: </span>}
                  {b.text}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>

      {/* The human: counts, hand, and moving on. */}
      <footer className="flex h-[clamp(120px,20dvh,190px)] items-end gap-3 border-t border-line bg-black/30 px-3 pb-2">
        <Seat name={me.name} xp={me.xp} dp={me.dpFree} deck={me.deck.length} discard={me.discard.length} boss={myBoss ? heartsLeft(view, myBoss) : null} active={state.active === HUMAN && state.winner === null} />
        <div className="h-full min-w-0 flex-1">
          <Hand cards={me.hand} sources={all.sources} selected={sel} onKey={onKey} onInspect={setInspect} />
        </div>
        <div className="flex w-36 flex-col gap-1 pb-2">
          {pass && (
            <Button onClick={() => (act(pass.action), setSelected(null))} title="Pass the phase">
              {state.phase === "last_call" || state.phase === "end" ? "End turn" : "Next phase"} →
            </Button>
          )}
          {!mine && state.winner === null && <p className="text-center text-xs text-muted">{state.players[decider(state)]!.name} is playing…</p>}
          {mine && !pass && !front && !state.window && !state.combat && blocker && <p className="text-center text-xs text-amber-200">{blocker}</p>}
        </div>
      </footer>

      {debug && <DebugConsole state={state} history={m.history} onApply={act} onAi={() => undefined} />}

      {inspect && CARD_BY_ID[inspect] && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-6" onClick={() => setInspect(null)}>
          <div className="flex max-h-[90dvh] max-w-3xl flex-col gap-4 overflow-auto rounded-[20px] border border-line bg-surface p-4 sm:flex-row" onClick={(e) => e.stopPropagation()}>
            {CARD_BY_ID[inspect]!.art ? (
              <img src={CARD_BY_ID[inspect]!.art} alt="" className="w-full max-w-xs rounded-[12px]" />
            ) : (
              <span className="aspect-[5/7] w-48">
                <CardBack />
              </span>
            )}
            <div className="min-w-0 sm:w-72">
              <p className="text-lg font-medium">{card(inspect).label ?? card(inspect).name}</p>
              <p className="text-sm text-muted">
                {card(inspect).type}
                {card(inspect).pathfinder ? " · Pathfinder" : ""}
              </p>
              <FaceText cardId={inspect} fallback={card(inspect).text} />
              <Button className="mt-4 w-full" variant="ghost" onClick={() => setInspect(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
    </HoverCard.Provider>
  );
}

/** One explorer's counts: XP, free DP, deck, Discard, and their Boss's hearts. */
function Seat({ name, xp, dp, deck, discard, boss, active }: { name: string; xp: number; dp: number; deck: number; discard: number; boss: number | null; active: boolean }) {
  return (
    <div className={`flex shrink-0 flex-col rounded-[10px] px-2 py-1 ${active ? "bg-amber-300/15 ring-1 ring-amber-300/60" : ""}`}>
      <p className="text-sm font-semibold">{name}</p>
      <p className="flex gap-2 text-xs tabular-nums text-muted">
        <span className="text-emerald-300" title="XP (maximum 5)">
          {xp}/5 XP
        </span>
        <span className="text-red-300" title="Free DP">
          {dp} DP
        </span>
        {boss !== null && <span title="Boss hearts">Boss {boss}♥</span>}
      </p>
      <p className="text-[11px] tabular-nums text-subtle">
        Deck {deck} · Discard {discard}
      </p>
    </div>
  );
}

/** What a phase-level decision is about. */
function generalPrompt(s: GameState): string {
  if (s.phase === "roll_order") return "Roll to see who chooses the turn order.";
  if (s.phase === "choose_first") return "You won the roll. Who goes first?";
  if (s.phase === "mulligan") return "Keep this hand, or shuffle it back and draw again?";
  if (s.phase === "reveal") return "Both sides are ready. Reveal the Dungeon.";
  if (s.combat) {
    const a = s.inst.find((i) => i.id === s.combat!.attackerId);
    const t = s.inst.find((i) => i.id === s.combat!.targetId);
    return `${a ? card(a.cardId).name : "A card"} Attacks ${t ? card(t.cardId).name : "a card"}. Respond? Tap a glowing card, or pass.`;
  }
  if (s.window) return "A Response window is open. Tap a glowing card to respond, or pass.";
  return "Your move.";
}
