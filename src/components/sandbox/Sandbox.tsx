import { FaceText } from "@/components/game/FaceText";
import { CARDS, CARD_BY_ID, card, cardImage } from "@/data/cards";
import { pickAi } from "@/engine/ai";
import { describeSpace, laneSectors, type LaneSector } from "@/engine/board";
import { describeAction } from "@/engine/debug";
import { heartsLeft } from "@/engine/engine";
import { Kernel } from "@/engine/kernel";
import { logFor } from "@/engine/view";
import {
  attach,
  bodiesAt,
  emptyBoard,
  fromScene,
  pinDice,
  place,
  settleBoard,
  toScene,
  toTest,
  TEST_IMPORTS,
  type Zone,
} from "@/engine/sandbox";
import { buildScenario, checkBoard, type Scenario } from "@/engine/scenario";
import { SCENARIOS } from "@/engine/scenarios";
import { explain, stat, total } from "@/engine/stats";
import type { GameAction, GameState, GearRole, Inst, Phase, StatKey } from "@/engine/types";
import { useEffect, useMemo, useState } from "react";

/** The board as it was set up, the actions played on it since, and where play stands now. */
type Run = { start: GameState; actions: GameAction[]; state: GameState };

const KEY = "nomnom.sandbox.v1";
const PHASES: Phase[] = ["start", "waking", "party", "nomster", "last_call", "end"];
const TYPES = ["all", "champion", "nomster", "item", "event", "relic", "transformation", "sector", "boss"] as const;
const STATS: StatKey[] = ["hearts", "ap", "move", "power", "utility"];
const ROLES: GearRole[] = ["equipped", "packed", "companion", "hex"];
const BODY = (i: Inst) => i.loc === "party" || i.loc === "nomster" || i.loc === "boss";

function fresh(): Run {
  const s = emptyBoard();
  return { start: s, actions: [], state: s };
}

function load(): Run {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const r = JSON.parse(raw) as { start: object; actions: GameAction[] };
      const start = fromScene(r.start);
      let state = start;
      for (const a of r.actions) state = Kernel.apply(state, a);
      return { start, actions: r.actions, state };
    }
  } catch {
    // A saved board from an older engine may not load; start clean.
  }
  return fresh();
}

function Thumb({ id, className = "" }: { id: string; className?: string }) {
  const c = CARD_BY_ID[id];
  if (!c) return null;
  // A Token (The Poji King's) has no card face: a plain tile with its name.
  if (!c.art)
    return (
      <span className={`flex aspect-[5/7] items-center justify-center rounded-[4px] bg-raised p-0.5 text-center text-[8px] leading-tight ${className}`}>{c.name}</span>
    );
  return <img src={cardImage(c, "sm")} alt={c.label ?? c.name} loading="lazy" draggable={false} className={`aspect-[5/7] rounded-[4px] object-cover ${className}`} />;
}

const nameOf = (id: string) => card(id).label ?? card(id).name;

function Num({ label, value, onChange, min = 0, max = 99 }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <label className="flex items-center justify-between gap-2 text-xs">
      <span className="text-muted">{label}</span>
      <input
        type="number"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-16 rounded-[6px] border border-line bg-bg px-1.5 py-1 text-right font-mono"
      />
    </label>
  );
}

function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (b: boolean) => void }) {
  return (
    <label className="flex items-center gap-1.5 text-xs">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function Small({ children, onClick, active = false, disabled = false, title }: { children: React.ReactNode; onClick: () => void; active?: boolean; disabled?: boolean; title?: string }) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`rounded-[6px] border px-2 py-1 text-xs disabled:opacity-40 ${active ? "border-fg bg-fg text-bg" : "border-line bg-raised hover:border-muted"}`}
    >
      {children}
    </button>
  );
}

function Panel({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <section className="rounded-[12px] border border-line bg-surface p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs uppercase tracking-wide text-muted">{title}</p>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Sandbox() {
  const [run, setRun] = useState<Run>(fresh);
  const [undo, setUndo] = useState<Run[]>([]);
  const [pick, setPick] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [who, setWho] = useState<0 | 1>(0);
  const [mode, setMode] = useState<"auto" | "party" | "nomster">("auto");
  const [query, setQuery] = useState("");
  const [type, setType] = useState<(typeof TYPES)[number]>("all");
  const [note, setNote] = useState("");
  const [dice, setDice] = useState("");
  const [out, setOut] = useState<{ title: string; text: string } | null>(null);
  const [testName, setTestName] = useState("");
  const s = run.state;

  useEffect(() => setRun(load()), []);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ start: toScene(run.start), actions: run.actions }));
    } catch {
      // Storage may be full or blocked; the board still works.
    }
  }, [run]);

  const legal = useMemo(() => Kernel.legal(s), [s]);
  const problems = useMemo(() => checkBoard(s), [s]);
  const [about, setAbout] = useState("");

  /** Load a scenario (scenarios.ts, or one pasted as JSON) as the new setup. */
  function loadScenario(sc: Scenario) {
    try {
      const st = buildScenario(sc);
      push({ start: st, actions: [], state: st });
      setSel(null);
      setAbout(sc.about ?? "");
      setNote(`loaded: ${sc.name}`);
    } catch (e) {
      setNote((e as Error).message);
    }
  }
  const inst = sel ? s.inst.find((i) => i.id === sel) : undefined;
  const cols = laneSectors(s, 0);
  const pool = useMemo(
    () =>
      CARDS.filter((c) => (type === "all" || c.type === type) && `${c.name} ${c.label ?? ""} ${c.id} ${c.classLine}`.toLowerCase().includes(query.toLowerCase())),
    [query, type],
  );

  function push(next: Run) {
    setUndo((u) => [...u.slice(-49), run]);
    setRun(next);
  }

  /** Change the board by hand. The edited board becomes the new start: actions played before it are folded in. */
  function edit(fn: (s: GameState) => string | void) {
    const next = structuredClone(s);
    const msg = fn(next);
    if (typeof msg === "string" && msg) {
      setNote(msg);
      return;
    }
    settleBoard(next);
    setNote("");
    push({ start: next, actions: [], state: next });
  }

  function play(a: GameAction) {
    const next = Kernel.apply(s, a);
    if (next === s) return setNote("rejected: " + JSON.stringify(a));
    setNote(describeAction(s, a));
    push({ ...run, actions: [...run.actions, a], state: next });
  }

  function putAt(lane: 0 | 1, space: number) {
    if (!pick) return setNote("pick a card on the left first");
    const c = card(pick);
    const zone: Zone = mode === "auto" ? (c.type === "nomster" ? "nomster" : "party") : mode;
    const owner = (zone === "party" ? lane : lane ^ 1) as 0 | 1;
    edit((n) => {
      const r = place(n, pick, owner, zone, { space });
      if (r.error) return r.error;
      if (r.id) setSel(r.id);
    });
  }

  /** The next dice show these faces (the seed's dice counter moves to a run that rolls them). */
  function pin() {
    const faces = dice.split(/[\s,]+/).filter(Boolean).map(Number);
    if (faces.some((f) => !Number.isInteger(f) || f < 1 || f > 6)) return setNote("dice are 1 to 6");
    edit((x) => (pinDice(x, faces) ? undefined : "this seed has no such run of dice"));
  }

  function setInst(fn: (i: Inst) => void) {
    if (!sel) return;
    edit((n) => {
      const i = n.inst.find((x) => x.id === sel);
      if (i) fn(i);
    });
  }

  const laneOfSector = (lane: 0 | 1, col: LaneSector) => laneSectors(s, lane).find((x) => x.owner === col.owner && x.index === col.index)!;

  function cell(lane: 0 | 1, space: number) {
    const here = bodiesAt(s, lane, space);
    return (
      <div
        key={space}
        role="button"
        tabIndex={0}
        title={`Lane ${lane === 0 ? "A" : "B"}: ${space < 0 ? "Entrance" : describeSpace(s, lane, space)} (space ${space})`}
        onClick={() => putAt(lane, space)}
        onKeyDown={(e) => e.key === "Enter" && putAt(lane, space)}
        className="flex min-h-[74px] min-w-[38px] flex-1 flex-wrap content-start gap-1 rounded-[6px] border border-dashed border-line p-1 hover:border-muted"
      >
        {here.map((i) => (
          <button
            key={i.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSel(i.id);
            }}
            className={`relative w-9 overflow-hidden rounded-[5px] border-2 ${sel === i.id ? "border-fg" : i.owner === 0 ? "border-sky-500/70" : "border-rose-500/70"} ${i.resting ? "opacity-60" : ""}`}
          >
            <Thumb id={i.cardId} className="w-full" />
            <span className="absolute inset-x-0 bottom-0 bg-black/75 px-0.5 font-mono text-[9px] leading-3 text-white">
              ♥{heartsLeft(s, i)} ⚡{i.ap}
              {i.stunned ? " S" : ""}
              {i.digging ? " D" : ""}
              {i.gear.length ? ` +${i.gear.length}` : ""}
            </span>
          </button>
        ))}
        {pick && <span className="mt-auto w-full rounded-[4px] bg-raised text-center text-[10px] leading-4 text-muted">+ place</span>}
      </div>
    );
  }

  function laneRow(lane: 0 | 1) {
    const entrance = (
      <div className="flex w-12 shrink-0 flex-col">
        <p className="text-center text-[10px] text-muted">{lane === 0 ? "A" : "B"} enters</p>
        {cell(lane, -1)}
      </div>
    );
    return (
      <div className="flex gap-1">
        {lane === 0 && entrance}
        {cols.map((col) => {
          const sec = laneOfSector(lane, col);
          const spaces = Array.from({ length: sec.spaces }, (_, n) => sec.first + n);
          if (lane === 1) spaces.reverse(); // Lane B walks right to left.
          return (
            <div key={col.k} className="flex gap-0.5" style={grow(col)}>
              {spaces.map((sp) => cell(lane, sp))}
            </div>
          );
        })}
        {lane === 1 && entrance}
      </div>
    );
  }

  /** A Sector's column is as wide as its spaces. */
  const grow = (col: LaneSector) => ({ flex: `${col.spaces} 1 0`, minWidth: col.spaces * 40 });
  const relics = s.inst.filter((i) => i.loc === "relic");

  return (
    <div className="grid gap-3 p-3 xl:grid-cols-[250px_minmax(0,1fr)_300px]">
      {/* The card picker. */}
      <aside className="flex max-h-[calc(100dvh-80px)] flex-col gap-2 rounded-[12px] border border-line bg-surface p-3 xl:sticky xl:top-3">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search 167 cards"
          className="rounded-[8px] border border-line bg-bg px-2 py-1.5 text-sm"
        />
        <div className="flex flex-wrap gap-1">
          {TYPES.map((t) => (
            <Small key={t} active={type === t} onClick={() => setType(t)}>
              {t}
            </Small>
          ))}
        </div>
        {pick && (
          <div className="flex gap-2 rounded-[8px] border border-line p-2">
            <Thumb id={pick} className="w-24 shrink-0" />
            <div className="min-w-0 text-xs">
              <p className="font-medium">{nameOf(pick)}</p>
              <p className="text-muted">
                {card(pick).type} · {pick}
              </p>
              <p className="text-muted">
                {[
                  card(pick).callingCost != null && `cost ${card(pick).callingCost}`,
                  card(pick).hearts != null && `♥${card(pick).hearts}`,
                  card(pick).baseAP != null && `AP ${card(pick).baseAP}`,
                  card(pick).power != null && `pow ${card(pick).power}`,
                  card(pick).move != null && `mv ${card(pick).move}`,
                  card(pick).utility != null && `ut ${card(pick).utility}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>
        )}
        {pick && (
          <div className="max-h-40 overflow-auto rounded-[8px] border border-line px-2 pb-2">
            <FaceText cardId={pick} fallback={card(pick).text} />
          </div>
        )}
        <div className="grid min-h-0 flex-1 grid-cols-4 gap-1 overflow-auto">
          {pool.map((c) => (
            <button key={c.id} type="button" title={`${c.label ?? c.name} (${c.id})`} onClick={() => setPick(c.id)} className={`rounded-[5px] border-2 ${pick === c.id ? "border-fg" : "border-transparent"}`}>
              <Thumb id={c.id} className="w-full" />
            </button>
          ))}
        </div>
      </aside>

      {/* The board, the piles, and play. */}
      <main className="flex min-w-0 flex-col gap-3">
        <Panel
          title="Board"
          right={
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-xs text-muted">click a space to place as</span>
              {(["auto", "party", "nomster"] as const).map((m) => (
                <Small key={m} active={mode === m} onClick={() => setMode(m)}>
                  {m}
                </Small>
              ))}
            </div>
          }
        >
          <div className="overflow-x-auto">
            <div className="flex min-w-[980px] flex-col gap-1">
              <p className="text-[10px] text-muted">Lane B: B's Party walks ← here, A's Nomsters stand in A's Sectors</p>
              {laneRow(1)}
              <div className="flex gap-1">
                <div className="w-12 shrink-0" />
                {cols.map((col) => {
                  const here = relics.filter((r) => r.sector?.owner === col.owner && r.sector.index === col.index);
                  return (
                    <div key={col.k} style={grow(col)} className={`min-w-0 rounded-[6px] border p-1 text-center ${col.owner === 0 ? "border-sky-500/40" : "border-rose-500/40"}`}>
                      <Thumb id={col.cardId} className="mx-auto w-10" />
                      <p className="truncate text-[10px]" title={nameOf(col.cardId)}>
                        {col.owner === 0 ? "A" : "B"} S{col.index + 1} {nameOf(col.cardId)}
                      </p>
                      <p className="text-[10px] text-muted">{col.spaces} sp</p>
                      <div className="mt-0.5 flex flex-wrap justify-center gap-0.5">
                        {pick && card(pick).type === "sector" && (
                          <Small onClick={() => edit((n) => void (n.players[col.owner]!.sectors[col.index] = pick))} title="Put the picked Sector here">
                            set
                          </Small>
                        )}
                        {pick && card(pick).type === "relic" && (
                          <Small
                            title={`Call the picked Relic here for ${who === 0 ? "A" : "B"}`}
                            onClick={() =>
                              edit((n) => {
                                const r = place(n, pick, who, "relic", { sector: { owner: col.owner, index: col.index } });
                                if (r.error) return r.error;
                                if (r.id) setSel(r.id);
                              })
                            }
                          >
                            relic
                          </Small>
                        )}
                        {here.map((r) => (
                          <button key={r.id} type="button" onClick={() => setSel(r.id)} className={`w-7 rounded-[3px] border ${sel === r.id ? "border-fg" : "border-line"}`} title={nameOf(r.cardId)}>
                            <Thumb id={r.cardId} className="w-full" />
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <div className="w-12 shrink-0" />
              </div>
              {laneRow(0)}
              <p className="text-[10px] text-muted">Lane A: A's Party walks → here, B's Nomsters stand in B's Sectors</p>
            </div>
          </div>
        </Panel>

        <div className="grid gap-3 lg:grid-cols-2">
          {s.players.map((p, n) => (
            <Panel
              key={n}
              title={`${p.name}${s.active === n ? " · active" : ""}`}
              right={
                <Small active={who === n} onClick={() => setWho(n as 0 | 1)} title="Relics and Bosses placed from the Sector row go to this explorer">
                  acting as
                </Small>
              }
            >
              <div className="grid grid-cols-3 gap-2">
                <Num label="XP" value={p.xp} max={5} onChange={(v) => edit((x) => void (x.players[n]!.xp = v))} />
                <Num label="DP free" value={p.dpFree} max={6} onChange={(v) => edit((x) => void (x.players[n]!.dpFree = v))} />
                <Num label="DP max" value={p.dpMax ?? 5} max={6} onChange={(v) => edit((x) => void (x.players[n]!.dpMax = v))} />
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {(["hand", "deck", "discard", "boss"] as const).map((z) => (
                  <Small
                    key={z}
                    disabled={!pick || (z === "boss" && card(pick).type !== "boss")}
                    onClick={() =>
                      edit((x) => {
                        const r = place(x, pick!, n as 0 | 1, z);
                        if (r.error) return r.error;
                      })
                    }
                  >
                    picked → {z === "deck" ? "deck top" : z}
                  </Small>
                ))}
                <Small onClick={() => edit((x) => void (x.players[n]!.hand = []))}>clear hand</Small>
              </div>
              {(["hand", "discard"] as const).map((z) => (
                <div key={z} className="mt-2">
                  <p className="text-[10px] uppercase text-muted">
                    {z} {p[z].length}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {p[z].map((id, k) => (
                      <button
                        key={id + k}
                        type="button"
                        title={`${nameOf(id)}: click to remove`}
                        onClick={() => edit((x) => void x.players[n]![z].splice(k, 1))}
                        className="w-9"
                      >
                        <Thumb id={id} className="w-full" />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <p className="mt-2 text-[10px] text-muted">
                deck {p.deck.length}: top {p.deck.slice(0, 3).map(nameOf).join(", ") || "-"}
              </p>
            </Panel>
          ))}
        </div>

        <Panel
          title={`Play · ${run.actions.length} action${run.actions.length === 1 ? "" : "s"} since setup`}
          right={
            <div className="flex flex-wrap gap-1">
              <Small disabled={!undo.length} onClick={() => (setRun(undo[undo.length - 1]!), setUndo((u) => u.slice(0, -1)))}>
                undo
              </Small>
              <Small disabled={!run.actions.length} onClick={() => push({ ...run, actions: [], state: run.start })}>
                back to setup
              </Small>
              <Small
                onClick={() => {
                  const a = pickAi(s);
                  if (a) play(a);
                }}
              >
                AI step
              </Small>
            </div>
          }
        >
          {s.queue[0] && (
            <p className="mb-2 rounded-[6px] bg-raised px-2 py-1 text-xs">
              {s.players[s.queue[0].who]!.name} decides: {s.queue[0].prompt}
            </p>
          )}
          {s.winner !== null && <p className="mb-2 text-sm font-medium">{s.players[s.winner]!.name} wins.</p>}
          {s.winner === null &&
            s.players
              .filter((p) => !s.inst.some((i) => i.owner === p.id && i.loc === "party"))
              .map((p) => (
                <p key={p.id} className="mb-2 text-xs text-[#d7b56d]">
                  {p.name} has no Party: the next check ends the game as a Party wipe.
                </p>
              ))}
          <ol className="grid max-h-64 gap-1 overflow-auto sm:grid-cols-2">
            {legal.map((a, k) => (
              <li key={k}>
                <button type="button" onClick={() => play(a)} className="w-full rounded-[6px] border border-line bg-raised px-2 py-1 text-left text-xs hover:border-muted">
                  {describeAction(s, a)}
                </button>
              </li>
            ))}
            {!legal.length && <li className="text-xs text-muted">No legal actions.</li>}
          </ol>
          {note && <p className="mt-2 font-mono text-xs text-[#d7b56d]">{note}</p>}
          <ul className="mt-2 max-h-36 overflow-auto border-t border-line pt-2 font-mono text-[11px] text-muted">
            {logFor(s, null).slice(-14).map((l, k) => (
              <li key={k}>{l}</li>
            ))}
          </ul>
        </Panel>
      </main>

      {/* The turn, the dice, the selected card, and export. */}
      <aside className="flex flex-col gap-3">
        <Panel title="Scenario">
          <select
            value=""
            onChange={(e) => {
              const sc = SCENARIOS.find((x) => x.name === e.target.value);
              if (sc) loadScenario(sc);
            }}
            className="w-full rounded-[6px] border border-line bg-bg px-2 py-1.5 text-xs"
          >
            <option value="">Load a scenario ({SCENARIOS.length})</option>
            {SCENARIOS.map((sc) => (
              <option key={sc.name} value={sc.name}>
                {sc.name}
              </option>
            ))}
          </select>
          {about && <p className="mt-2 text-xs text-muted">{about}</p>}
          <div className="mt-2 flex flex-wrap gap-1">
            <Small
              onClick={() => {
                const text = prompt('Paste a scenario: {"name": "...", "A": {"party": [{"card": "Ralph Branch", "at": "B S1"}]}, "B": {...}}');
                if (!text) return;
                try {
                  loadScenario(JSON.parse(text) as Scenario);
                } catch {
                  setNote("that is not JSON");
                }
              }}
            >
              paste scenario
            </Small>
          </div>
          <p className="mt-2 text-[10px] uppercase text-muted">board check</p>
          {problems.length === 0 && <p className="text-xs text-emerald-400">Legal board.</p>}
          <ul className="space-y-0.5">
            {problems.map((p, k) => (
              <li key={k} className={`text-xs ${p.startsWith("note:") ? "text-muted" : "text-[#e08a7a]"}`}>
                {p}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Turn">
          <div className="flex flex-wrap gap-1">
            {[0, 1].map((n) => (
              <Small key={n} active={s.active === n} onClick={() => edit((x) => void ((x.active = n as 0 | 1), (x.activeAlly = null)))}>
                {s.players[n]!.name}'s turn
              </Small>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {PHASES.map((ph) => (
              <Small key={ph} active={s.phase === ph} onClick={() => edit((x) => void (x.phase = ph))}>
                {ph}
              </Small>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Num label="Turn" value={s.turn} onChange={(v) => edit((x) => void (x.turn = v))} />
            <Check label="Nomster Called" value={s.nomsterCalled} onChange={(b) => edit((x) => void (x.nomsterCalled = b))} />
          </div>
          {s.activeAlly && (
            <p className="mt-2 text-xs">
              Acting Ally: {nameOf(s.inst.find((i) => i.id === s.activeAlly)?.cardId ?? "")} <Small onClick={() => edit((x) => void (x.activeAlly = null))}>clear</Small>
            </p>
          )}
          <form
            className="mt-2 flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              pin();
            }}
          >
            <input value={dice} onChange={(e) => setDice(e.target.value)} placeholder="next dice, e.g. 6 2" className="min-w-0 flex-1 rounded-[6px] border border-line bg-bg px-2 py-1 font-mono text-xs" />
            <Small onClick={pin}>pin</Small>
          </form>
        </Panel>

        <Panel
          title={inst ? `${nameOf(inst.cardId)} · ${inst.id}` : "Selected card"}
          right={
            inst && (
              <Small onClick={() => (edit((x) => void (x.inst = x.inst.filter((i) => i.id !== inst.id))), setSel(null))} title="Take it off the board">
                remove
              </Small>
            )
          }
        >
          {!inst && <p className="text-xs text-muted">Click a card on the board.</p>}
          {inst && (
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <Thumb id={inst.cardId} className="w-24 shrink-0" />
                <div className="text-xs">
                  <p>
                    {s.players[inst.owner]!.name}'s {inst.loc}
                    {BODY(inst) && ` · ${inst.space < 0 ? "Entrance" : describeSpace(s, inst.loc === "party" ? inst.owner : ((inst.owner ^ 1) as 0 | 1), inst.space)}`}
                  </p>
                  {BODY(inst) && <p className="text-muted">♥ {heartsLeft(s, inst)} left</p>}
                  <table className="mt-1 font-mono">
                    <tbody>
                      {STATS.map((k) => {
                        const parts = explain(s, inst, k);
                        return (
                          <tr key={k} title={parts.map((p) => `${p.source} ${p.amount >= 0 ? "+" : ""}${p.amount}`).join("\n")}>
                            <td className="pr-2 text-muted">{k}</td>
                            <td>{stat(s, inst, k)}</td>
                            <td className="pl-2 text-[10px] text-muted">{parts.length > 1 ? `= ${parts.map((p) => p.amount).join(" + ")}` : ""}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="text-[10px] text-muted">sum {total(explain(s, inst, "power"))} power, hover a row for its parts</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                <Num label="damage" value={inst.damage} onChange={(v) => setInst((i) => void (i.damage = v))} />
                <Num label="AP" value={inst.ap} onChange={(v) => setInst((i) => void (i.ap = v))} />
                <Num label="level" value={inst.level} max={3} onChange={(v) => setInst((i) => void (i.level = v))} />
                <Num label="space" value={inst.space} min={-1} onChange={(v) => setInst((i) => void (i.space = v))} />
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                <Check label="resting" value={inst.resting} onChange={(b) => setInst((i) => void (i.resting = b))} />
                <Check label="stunned" value={inst.stunned} onChange={(b) => setInst((i) => void (i.stunned = b))} />
                <Check label="digging" value={!!inst.digging} onChange={(b) => setInst((i) => void (i.digging = b))} />
                <Check label="entered this turn" value={inst.enteredThisTurn} onChange={(b) => setInst((i) => void (i.enteredThisTurn = b))} />
                <Check label="attacked this turn" value={inst.attackedThisTurn} onChange={(b) => setInst((i) => void (i.attackedThisTurn = b))} />
                <Check label="acted this turn" value={!!inst.actedThisTurn} onChange={(b) => setInst((i) => void (i.actedThisTurn = b))} />
              </div>
              <div>
                <p className="text-[10px] uppercase text-muted">attached</p>
                <div className="flex flex-wrap gap-1">
                  {inst.gear.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      title={`${nameOf(g.cardId)} (${g.role}): click to remove`}
                      onClick={() => setInst((i) => void (i.gear = i.gear.filter((x) => x.id !== g.id)))}
                      className="w-10 text-center text-[9px]"
                    >
                      <Thumb id={g.cardId} className="w-full" />
                      {g.role}
                    </button>
                  ))}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {ROLES.map((r) => (
                    <Small key={r} disabled={!pick} onClick={() => edit((x) => void attach(x, inst.id, pick!, r))}>
                      + picked as {r}
                    </Small>
                  ))}
                </div>
              </div>
              {s.effects.some((e) => e.target === inst.id) && (
                <div>
                  <p className="text-[10px] uppercase text-muted">timed effects</p>
                  {s.effects
                    .filter((e) => e.target === inst.id)
                    .map((e) => (
                      <p key={e.id} className="text-xs">
                        {e.label ?? e.flag ?? JSON.stringify(e.mod)} · {e.until}{" "}
                        <Small onClick={() => edit((x) => void (x.effects = x.effects.filter((y) => y.id !== e.id)))}>drop</Small>
                      </p>
                    ))}
                </div>
              )}
              <div className="max-h-48 overflow-auto rounded-[8px] border border-line px-2 pb-2">
                <FaceText cardId={inst.cardId} fallback={card(inst.cardId).text} />
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Save and share">
          <div className="flex flex-wrap gap-1">
            <Small onClick={() => setOut({ title: "Scene (JSON)", text: JSON.stringify(toScene(run.start), null, 1) })}>export setup</Small>
            <Small
              onClick={() => {
                const text = prompt("Paste a scene");
                if (!text) return;
                try {
                  const st = fromScene(JSON.parse(text));
                  push({ start: st, actions: [], state: st });
                } catch {
                  setNote("that is not a scene");
                }
              }}
            >
              import
            </Small>
            <Small onClick={() => (push(fresh()), setSel(null))}>empty board</Small>
          </div>
          <div className="mt-2 flex gap-1">
            <input value={testName} onChange={(e) => setTestName(e.target.value)} placeholder="test name: the face line it proves" className="min-w-0 flex-1 rounded-[6px] border border-line bg-bg px-2 py-1 text-xs" />
            <Small onClick={() => setOut({ title: "Test (src/engine/*.test.ts)", text: `${TEST_IMPORTS}\n\n${toTest(run.start, run.actions, testName || undefined)}\n` })}>as test</Small>
          </div>
        </Panel>

        {out && (
          <Panel
            title={out.title}
            right={
              <div className="flex gap-1">
                <Small onClick={() => void navigator.clipboard?.writeText(out.text).then(() => setNote("copied"), () => setNote("copy blocked: select the text"))}>copy</Small>
                <Small onClick={() => setOut(null)}>close</Small>
              </div>
            }
          >
            <textarea readOnly value={out.text} className="h-64 w-full rounded-[6px] border border-line bg-bg p-2 font-mono text-[11px]" />
          </Panel>
        )}
      </aside>
    </div>
  );
}
