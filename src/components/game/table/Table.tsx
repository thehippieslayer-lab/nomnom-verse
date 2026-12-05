/**
 * The table (phase T): two playmats facing each other, the human's hand along the bottom, the other explorer's hand
 * face down along the top, and a side panel with the phase, the selected card's actions, decisions and the play.
 *
 * A turn is played by touch: tap a card that glows (it can act), then a place that pulses (where the action lands),
 * or one of its buttons. Decisions the kernel asks come up as prompts with the cards shown. The table reads the
 * human's view (K12) and each action's events (K13); the other seat is the AI (A1).
 */
import { downloadText } from "@/data/aiLog";
import { AttackLayer, rememberPlaces } from "./AttackLayer";
import { attackStyle } from "./attackFx";
import { audioSettings, onAudioSettings, setAudio, setMusic, unlockAudio } from "./audio";
import { PlaylistPanel, useNowPlaying } from "./Playlist";
import { SONGS } from "./songs";
import { fullArt } from "@/data/fullArt";
import { LORE, LoreBook, loreFor } from "@/components/lore/LoreBook";
import { FaceText } from "@/components/game/FaceText";
import { DebugConsole } from "@/components/game/DebugConsole";
import { HoverCard, Playmat } from "@/components/game/Playmat";
import { Button } from "@/components/ui/button";
import { CARD_BY_ID, card, cardImage } from "@/data/cards";
import { decider, type AiNote, type Level } from "@/engine/ai";
import { heartsLeft } from "@/engine/engine";
import { logFor } from "@/engine/view";
import type { GameState } from "@/engine/types";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { CardPopover } from "./CardPopover";
import { GeneStrip } from "./GeneStrip";
import { genes as genesOf, stat } from "@/engine/stats";
import { Arrows, placeOf } from "./Arrows";
import { CardBack } from "./CardBack";
import { chainOf, emptyChain, turnOwner, type Chain } from "./chain";
import { ChainView } from "./ChainView";
import { Hand, HandList } from "./Hand";
import { intents, targetsOf, type Intent } from "./intents";
import { useMatch } from "./useMatch";
import type { RemoteMatch } from "./useRemoteMatch";
import { useFlip } from "./useFlip";
import { downloadMatch, keepMatch, matchRecord } from "@/data/matches";
import { addTrainingGame } from "@/data/training";
import { STAGE_NAME, markLesson, type Coach } from "./tutorial";
import "./retro.css";
import { RegionBackdrop } from "./RegionBackdrop";
import { REGION, regionOfSynergy, type RegionId } from "@/data/regions";
import { laneSectors, sectorOf, sectorRules } from "@/engine/board";
import { whyNotTarget } from "@/engine/reach";


/** How far the board zooms: 1 fits it whole. */
const ZOOM_MIN = 0.6;
const ZOOM_MAX = 4;
/** The two mats together, width over height. */
const MATS_RATIO = 0.845;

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

/**
 * Where the fighting is: the Sector the explorer whose turn it is has pushed furthest into (their lead Party member),
 * read through any rewrite (a Sector Tsunomigator made Water shows the harbor). Before anyone stands in the Dungeon,
 * their first Sector.
 */
function frontline(s: GameState, who: 0 | 1): { region: RegionId; sector: string } | null {
  const lead = s.inst.filter((i) => i.owner === who && i.loc === "party" && i.space >= 0).sort((a, b) => b.space - a.space)[0];
  const at = lead ? sectorOf(s, lead) : laneSectors(s, who)[0];
  if (!at) return null;
  const rules = card(sectorRules(s, at.owner, at.index));
  if (rules.virtual === "hidden") return null;
  const region = regionOfSynergy(rules.synergy);
  return region ? { region, sector: card(at.cardId).name } : null;
}

export function Table({
  initial,
  onNewGame,
  stage,
  seat = 0,
  paused = false,
  hotseat = false,
  watch = false,
  coach,
  remote,
}: {
  initial: () => GameState;
  onNewGame: () => void;
  stage?: RegionId;
  seat?: 0 | 1;
  paused?: boolean;
  /** P1: two people at one screen, no AI; the table shows whoever must decide, behind a curtain between them. */
  hotseat?: boolean;
  /** The AI plays both seats: watch the bots (and soak-test the table). */
  watch?: boolean;
  /** S3: a coach walking a new player through a turn (the tutorial). */
  coach?: Coach;
  /** P3: a match on the online server: the table draws this seat's view and sends its actions there. */
  remote?: RemoteMatch;
}) {
  // The seat the person at the screen plays (the AI the other). Hot-seat: the seat being shown now.
  const [viewer, setViewer] = useState<0 | 1>(seat);
  const HUMAN = remote ? remote.seat : hotseat ? viewer : seat;
  // A3: how well the AI plays (Easy: the first AI; Normal: A1; Hard: A2, looking ahead), kept on this device.
  const [level, setLevel] = useState<Level>(() => {
    try {
      const v = typeof localStorage === "undefined" ? null : localStorage.getItem("nn-level");
      return v === "easy" || v === "hard" ? v : "normal";
    } catch {
      return "normal";
    }
  });
  const chooseLevel = (v: Level) => {
    setLevel(v);
    try {
      localStorage.setItem("nn-level", v);
    } catch {
      /* kept for this visit */
    }
  };
  // Hooks cannot be skipped: online, the local match is made but held still (paused, no AI) and the remote one is used.
  const local = useMatch(initial, HUMAN, paused || !!remote, !hotseat && !remote, level, watch);
  const m = remote ?? local;
  const { state, view, legal, act } = m;
  // A lesson is done when every step of its coach is: remembered on this device for the title screen.
  const lessonDone = !!coach?.lesson && coach.steps.every((st) => st.done(view, m.history));
  // Training (owner, 2026-12-04): a match against the AI is kept to learn from when it ends; the person's seat teaches.
  const [recorded, setRecorded] = useState(false);
  useEffect(() => {
    if (state.winner === null || remote || recorded || coach) return;
    const seats: (0 | 1)[] = hotseat ? [0, 1] : [HUMAN];
    setRecorded(addTrainingGame(m.start, m.history, seats, `${state.players[0]!.name} v ${state.players[1]!.name}, turn ${state.turn}`));
  }, [state.winner]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (lessonDone && coach?.lesson) markLesson(coach.lesson);
  }, [lessonDone, coach]);
  const [selected, setSelected] = useState<string | null>(null);
  const [menu, setMenu] = useState<Intent[] | null>(null);
  const [inspect, setInspect] = useState<string | null>(null);
  const [debug, setDebug] = useState(false);
  // The side panel's list: the play so far, the full log, or the AI's log (each of its decisions and why).
  const [logMode, setLogMode] = useState<"play" | "log" | "ai" | "genes">("play");
  const showLog = logMode === "log";
  const [hover, setHover] = useState<string | null>(null);
  /** On a phone the side panel is a sheet, open or closed. */
  const [panel, setPanel] = useState(false);
  // Animations on or off (remembered on this device); off too for anyone whose system asks for less motion.
  const [anim, setAnim] = useState(() => {
    try {
      if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
      return typeof localStorage === "undefined" || localStorage.getItem("nn-anim") !== "off";
    } catch {
      return true;
    }
  });
  const toggleAnim = () =>
    setAnim((on) => {
      try {
        localStorage.setItem("nn-anim", on ? "off" : "on");
      } catch {
        /* a private window: the choice lasts this visit */
      }
      return !on;
    });
  const matsRef = useRef<HTMLDivElement>(null);
  // Zoom (owner, 2026-12-05: "add a scaling zoom in and out so you can look closely at what is happening; scroll wheel
  // for zoom"): 1 fits the whole board; the wheel zooms about the pointer, a drag on the board pans. Remembered here.
  const boardRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoomState] = useState(1);
  // The first time: as large as the board's column is wide (owner, 2026-12-05: "the board larger, by default"), seen
  // from the middle, where the two sides meet; after that, the zoom last chosen.
  useLayoutEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    let z = NaN;
    try {
      z = Number(localStorage.getItem("nn-zoom") ?? NaN);
    } catch {
      /* none kept */
    }
    if (!(z >= ZOOM_MIN && z <= ZOOM_MAX)) {
      const fit = Math.min(el.clientWidth, el.clientHeight * MATS_RATIO);
      z = fit > 0 ? Math.min(1.6, Math.max(1, Math.floor((el.clientWidth / fit) * 0.97 * 20) / 20)) : 1;
    }
    live.current = z;
    target.current = z;
    setZoomState(z);
    requestAnimationFrame(() => {
      el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
      el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    });
  }, []);
  // Smooth zoom (owner, 2026-12-05: "the scroll for zooming is rough"): the wheel moves a target, and each frame the
  // board eases a third of the way toward it, about the pointer, set on the board directly (no redraw of the table);
  // the table hears of it when it settles.
  const live = useRef(1);
  const target = useRef(1);
  const zoomAnchor = useRef<{ cx: number; cy: number } | null>(null);
  const raf = useRef(0);
  const applyZoom = (z: number) => {
    const el = boardRef.current;
    const m = matsRef.current;
    if (!el || !m) return;
    const a = zoomAnchor.current ?? { cx: el.clientWidth / 2, cy: el.clientHeight / 2 };
    const from = live.current;
    const px = (el.scrollLeft + a.cx) / from;
    const py = (el.scrollTop + a.cy) / from;
    live.current = z;
    m.style.zoom = String(z);
    el.scrollLeft = px * z - a.cx;
    el.scrollTop = py * z - a.cy;
  };
  const tick = () => {
    const d = target.current - live.current;
    if (Math.abs(d) < 0.003) {
      applyZoom(target.current);
      raf.current = 0;
      setZoomState(target.current);
      try {
        localStorage.setItem("nn-zoom", String(Math.round(target.current * 100) / 100));
      } catch {
        /* a private window */
      }
      return;
    }
    applyZoom(live.current + d * 0.3);
    raf.current = requestAnimationFrame(tick);
  };
  const setZoom = (to: number, at?: { clientX: number; clientY: number }) => {
    const el = boardRef.current;
    target.current = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, to));
    if (el && at) {
      const r = el.getBoundingClientRect();
      zoomAnchor.current = { cx: at.clientX - r.left, cy: at.clientY - r.top };
    } else zoomAnchor.current = null;
    if (!raf.current) raf.current = requestAnimationFrame(tick);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // The board's width when it fits whole (zoom 1): as wide as its column, or as tall as it, whichever is less.
  const [fitW, setFitW] = useState(0);
  useLayoutEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const measure = () => setFitW(Math.floor(Math.min(el.clientWidth, el.clientHeight * MATS_RATIO) - 2));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      // Over a list that scrolls (a pop-up), the wheel scrolls it.
      if ((e.target as Element | null)?.closest?.("[data-popover], [role=dialog]")) return;
      e.preventDefault();
      setZoom(target.current * Math.pow(1.0012, -e.deltaY * (e.deltaMode === 1 ? 30 : 1)), e);
    };
    // A drag on the board pans it (past a few pixels, so a click stays a click).
    let drag: { x: number; y: number; l: number; t: number; moved: boolean } | null = null;
    const down = (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 1) return;
      drag = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop, moved: false };
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      if (!drag.moved && el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight) return;
      drag.moved = true;
      el.style.cursor = "grabbing";
      el.scrollLeft = drag.l - dx;
      el.scrollTop = drag.t - dy;
    };
    const up = () => {
      if (drag?.moved) {
        // The click that ends a drag is not a click on what it ended over.
        const eat = (ev: MouseEvent) => (ev.stopPropagation(), ev.preventDefault());
        window.addEventListener("click", eat, { capture: true, once: true });
        setTimeout(() => window.removeEventListener("click", eat, true), 0);
      }
      el.style.cursor = "";
      drag = null;
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /** The decision pop-up set aside to look at the board. */
  const [peek, setPeek] = useState(false);
  // The place the player last pressed: the selected card's pop-up and arrow start there.
  const pressed = useRef<Element | null>(null);
  /** A card being looked at (tapped, not acting): its pop-up shows it large. */
  const [look, setLook] = useState<{ cardId: string; anchor: Element | null; instId?: string } | null>(null);
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const t = e.target as Element | null;
      const el = t?.closest?.("[data-key], button");
      if (el && !el.closest("[data-popover]")) pressed.current = el;
      // A tap on empty table closes the card pop-up.
      if (!t?.closest?.("[data-popover], button, [data-key]")) setLook(null);
    };
    window.addEventListener("pointerdown", down, true);
    return () => window.removeEventListener("pointerdown", down, true);
  }, []);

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
    setPeek(false);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  function onLook(cardId: string) {
    const el = pressed.current;
    const key = el?.getAttribute("data-key") ?? "";
    setLook({ cardId, anchor: el, instId: key.startsWith("inst:") ? key.slice(5) : undefined });
    setSelected(null);
  }

  function onKey(key: string) {
    setLook(null);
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

  // The Enemies near the selected card that it cannot Attack, each with the reason (a Digging Bugadon, say).
  const why = useMemo(() => {
    const out = new Map<string, string>();
    const a = sel?.startsWith("inst:") ? view.inst.find((i) => i.id === sel.slice(5)) : undefined;
    if (!a || a.owner !== HUMAN || (a.loc !== "party" && a.loc !== "nomster" && a.loc !== "boss") || a.space < 0) return out;
    for (const t of view.inst) {
      if (targets.has(`inst:${t.id}`)) continue;
      const r = whyNotTarget(view, a, t);
      if (r) out.set(`inst:${t.id}`, r);
    }
    return out;
  }, [sel, view, targets, HUMAN]);
  const onKeys = (keys: string[]) => {
    setLook(null);
    const list = keys.flatMap((k) => targets.get(k) ?? []);
    if (list.length === 1) {
      act(list[0]!.action);
      setSelected(null);
    } else if (list.length) setMenu(list);
  };
  const pick = { sources: all.sources, targets: new Set(targets.keys()), selected: sel, onKey, onKeys, why };
  const anchor = sel ? (pressed.current?.getAttribute("data-key") === sel && pressed.current.isConnected ? pressed.current : placeOf(sel, "card")) : null;

  // The chain: shown while anything is being responded to or waits; kept a moment after it resolves.
  const chain = useMemo(() => chainOf(view), [view]);
  const [kept, setKept] = useState<Chain | null>(null);
  const lastChain = useRef<Chain | null>(null);
  useEffect(() => {
    if (!emptyChain(chain)) {
      lastChain.current = chain;
      setKept(null);
      return;
    }
    if (lastChain.current) {
      setKept(lastChain.current);
      lastChain.current = null;
      const t = setTimeout(() => setKept(null), 1800);
      return () => clearTimeout(t);
    }
  }, [chain]);
  const respondPass = all.general.find((i) => i.action.type === "pass_combat" || i.action.type === "pass_response");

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

  // Genetics on the board, and the ones to light: the card pointed at, else the one selected or looked at.
  const genesInPlay = useMemo(() => {
    const out = new Set<string>();
    for (const i of view.inst) if ((i.loc === "party" || i.loc === "nomster" || i.loc === "boss") && card(i.cardId).virtual !== "hidden") for (const g of genesOf(view, i)) out.add(g);
    return out;
  }, [view]);

  // "Your turn" / "Amos's turn", shown as a turn begins.
  const [banner, setBanner] = useState<string | null>(null);
  const lastTurn = useRef(state.turn);
  useEffect(() => {
    if (state.turn !== lastTurn.current && state.turn > 0) {
      lastTurn.current = state.turn;
      setBanner(state.turn === 1 ? "Fight!" : state.active === HUMAN ? "Your hunt!" : `${state.players[state.active]!.name}'s hunt!`);
    }
  }, [state.turn, state.active, state.players]);
  // The banner leaves on its own clock: a timer in the effect above was cancelled by every board change, which left
  // the finished banner standing (invisible) and the next turns' banners never animating.
  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 1400);
    return () => clearTimeout(t);
  }, [banner]);

  const owner = turnOwner(state);
  // Hot-seat: the next decision is the other person's, and it is a real choice (a lone pass plays itself).
  const lonePass = legal.length === 1 && (legal[0]!.type === "pass_combat" || legal[0]!.type === "pass_response");
  const curtainFor = hotseat && m.turnOf !== null && m.turnOf !== viewer && !lonePass && state.winner === null ? m.turnOf : null;
  useFlip(matsRef, view, anim);
  // The stage: the region where the fighting is (or the one asked for), kept while the board says nothing new.
  const fighting = useMemo(() => frontline(view, turnOwner(state)), [view, state]);
  const lastPlace = useRef<{ region: RegionId; sector: string | null }>({ region: "jungle", sector: null });
  if (fighting) lastPlace.current = fighting;
  const place = stage ? { region: stage, sector: null } : lastPlace.current;
  // The side panel's card: whatever is pointed at, selected or opened now, else the last one; before any, the Sector
  // where the fighting is.
  const nowId = hover ?? (sel?.startsWith("inst:") ? view.inst.find((x) => x.id === sel.slice(5))?.cardId : sel?.startsWith("hand:") ? sel.slice(5) : undefined) ?? look?.cardId ?? null;
  useEffect(() => {
    if (nowId) setReadId(nowId);
  }, [nowId]);
  const stageSectorId = place.sector ? (Object.values(CARD_BY_ID).find((c) => c.type === "sector" && c.name === place.sector)?.id ?? null) : null;
  // Where each card stood, for the next frame's KO animations; a Boss's attack, or a quake, shakes the board.
  useLayoutEffect(() => {
    rememberPlaces();
  });
  const shaken = useRef(0);
  useEffect(() => {
    if (!anim) return;
    // A Bugadon's bomb shakes the board hardest.
    const bomb = m.fx.find((f) => f.kind === "ko" && f.cardId && f.key > shaken.current && attackStyle(f.cardId).death === "bomb");
    if (bomb) {
      shaken.current = Math.max(...m.fx.map((f) => f.key));
      boardRef.current?.animate([{ transform: "translate(0,0)" }, { transform: "translate(-12px,6px)" }, { transform: "translate(10px,-8px)" }, { transform: "translate(-8px,5px)" }, { transform: "translate(6px,-3px)" }, { transform: "translate(0,0)" }], { duration: 700, delay: 300 });
      return;
    }
    const hit = m.fx.find((f) => f.kind === "attack" && f.by && f.key > shaken.current);
    if (!hit) return;
    shaken.current = Math.max(...m.fx.map((f) => f.key));
    const c = view.inst.find((x) => x.id === hit.by)?.cardId;
    const st = c ? attackStyle(c) : null;
    if (st && (st.boss || st.kind === "quake")) boardRef.current?.animate([{ transform: "translate(0,0)" }, { transform: "translate(-7px,3px)" }, { transform: "translate(6px,-4px)" }, { transform: "translate(-4px,2px)" }, { transform: "translate(0,0)" }], { duration: st.boss ? 600 : 380, delay: st.boss ? 150 : 250 });
  }, [m.fx, anim]); // eslint-disable-line react-hooks/exhaustive-deps
  // The music follows the fighting (owner, 2026-12-05: our own chiptune), from the first touch of the page.
  // The songs play from the playlist through the match; the backdrop shows the Sector of the song playing (owner,
  // 2026-12-05), or before any plays, the Sector where the fighting is.
  const stageNumber = stageSectorId ? Number(/^ks-bs-(\d+)$/.exec(stageSectorId)?.[1] ?? 0) : 0;
  const song = useNowPlaying();
  const backdropSector = song ?? (stageNumber >= 108 && stageNumber <= 130 ? stageNumber : null);
  const backdropRegion = song !== null ? (regionOfSynergy(CARD_BY_ID[`ks-bs-${song}`]?.synergy) ?? place.region) : place.region;
  useEffect(() => {
    setMusic("match");
  }, []);
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [fullView, setFullView] = useState<string | null>(null);
  const [loreOpen, setLoreOpen] = useState<string | null>(null);
  useEffect(() => {
    const go = () => unlockAudio();
    window.addEventListener("pointerdown", go);
    window.addEventListener("keydown", go);
    return () => {
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
      setMusic(null);
    };
  }, []);
  const [sound, setSound] = useState(audioSettings);
  useEffect(() => onAudioSettings(setSound), []);
  const [menuOpen, setMenuOpen] = useState(false);
  // The card the side panel shows: the last one pointed at, selected or opened.
  const [readId, setReadId] = useState<string | null>(null);
  // A click anywhere else closes the menu.
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    const t = setTimeout(() => window.addEventListener("click", close), 0);
    return () => (clearTimeout(t), window.removeEventListener("click", close));
  }, [menuOpen]);
  const litInst = sel?.startsWith("inst:") ? view.inst.find((i) => i.id === sel.slice(5)) : look?.instId ? view.inst.find((i) => i.id === look.instId) : undefined;
  const lit = new Set<string>(hover ? card(hover).genetics : litInst ? genesOf(view, litInst) : look ? card(look.cardId).genetics : []);
  const me = view.players[HUMAN]!;
  const foe = view.players[HUMAN ^ 1]!;
  const myBoss = view.inst.find((i) => i.loc === "boss" && i.owner === HUMAN);
  const foeBoss = view.inst.find((i) => i.loc === "boss" && i.owner !== HUMAN);
  const pass = all.general.find((i) => i.action.type === "pass_phase");
  // Why the phase cannot end yet: a Champion Called this turn still waits on the Entrance.
  const waiting = view.inst.find((i) => i.owner === HUMAN && i.loc === "party" && i.space === -1 && i.enteredThisTurn);
  // Or the Ally acting this turn has spent its AP: it must Rest before play moves on.
  const tired = view.activeAlly ? view.inst.find((i) => i.id === view.activeAlly && !i.resting && (i.ap <= 0 || i.loc === "boss")) : undefined;
  const restIt = tired ? all.bySource.get(`inst:${tired.id}`)?.find((i) => i.action.type === "rest") : undefined;
  const blocker = waiting
    ? `Move ${card(waiting.cardId).name} off the Entrance first.`
    : tired
      ? `${card(tired.cardId).name} has used its AP: Rest it before moving on.`
      : state.moving
        ? "Finish the Move first."
        : null;
  // Setup steps and other moments with no card to start from (Response passes live on the chain).
  const generals = all.general.filter((i) => i.action.type !== "pass_phase" && i !== respondPass);
  const front = view.queue[0]?.who === HUMAN ? view.queue[0] : null;
  const selCard = sel?.startsWith("hand:")
    ? sel.slice(5)
    : sel?.startsWith("inst:")
      ? view.inst.find((i) => i.id === sel.slice(5))?.cardId
      : sel?.startsWith("sector:")
        ? view.players[Number(sel.split(":")[1]) as 0 | 1]!.sectors[Number(sel.split(":")[2])]
        : undefined;

  // Moving on: Next phase, what blocks it, the Rest a spent card needs (beside the board on a wide screen, in the bottom
  // row on a phone).
  const controls = (
    <>
      {pass && (
        <Button onClick={() => (act(pass.action), setSelected(null))} title="Pass the phase">
          {state.phase === "last_call" || state.phase === "end" ? "End turn" : "Next phase"} →
        </Button>
      )}
      {!mine && state.winner === null && <p className="nn-blink nn-neon-pink text-center text-xs">{state.players[decider(state)]!.name.toUpperCase()} IS PLAYING…</p>}
      {mine && !pass && !front && !state.window && !state.combat && blocker && <p className="text-center text-xs text-amber-200">{blocker}</p>}
      {mine && !pass && restIt && (
        <Button onClick={() => (act(restIt.action), setSelected(null))}>Rest {card(tired!.cardId).name}</Button>
      )}
    </>
  );

  return (
    <HoverCard.Provider value={setHover}>
    <div
      className={`nn-retro flex h-dvh flex-col overflow-clip ${anim ? "" : "nn-still"}`}
      onContextMenu={(e) => {
        // Right-click closes what a click opened (owner, 2026-12-05): the card read up close, a card's pop-up, a
        // selection and its menu, the decision pop-up (set aside to see the board), the phone's side panel.
        if ((e.target as Element).closest("input, textarea, select")) return;
        e.preventDefault();
        if ("played" in m && m.played) m.dismissPlayed();
        else if (inspect) setInspect(null);
        else if (look || sel || menu) {
          setLook(null);
          setMenu(null);
          setSelected(null);
        } else if (panel) setPanel(false);
        else setPeek(true);
      }}
    >
      <RegionBackdrop region={backdropRegion} sector={backdropSector} />
      {showPlaylist && <PlaylistPanel onClose={() => setShowPlaylist(false)} />}
      {loreOpen && (
        <div className="fixed inset-0 z-[70] flex bg-black/70 p-3" onClick={() => setLoreOpen(null)} onContextMenu={(e) => (e.preventDefault(), setLoreOpen(null))}>
          <div className="relative mx-auto flex h-full w-full max-w-6xl" onClick={(e) => e.stopPropagation()}>
            <LoreBook initial={loreOpen} onClose={() => setLoreOpen(null)} />
            <button type="button" onClick={() => setLoreOpen(null)} className="nn-pixel absolute right-2 top-2 !text-[10px] hover:text-[#f3973a]" aria-label="Close">
              ✕
            </button>
          </div>
        </div>
      )}
      {fullView && fullArt(CARD_BY_ID[fullView]) && (
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-2 bg-black/80 p-4" onClick={() => setFullView(null)} onContextMenu={(e) => (e.preventDefault(), setFullView(null))}>
          <img src={fullArt(CARD_BY_ID[fullView])!.src} alt={CARD_BY_ID[fullView]!.name} className="max-h-[86dvh] max-w-full rounded-[12px] shadow-[0_0_40px_rgba(243,151,58,0.5)]" />
          <p className="nn-pixel !text-[10px] text-[#f4ead2]">
            {(CARD_BY_ID[fullView]!.label ?? CARD_BY_ID[fullView]!.name).toUpperCase()} · ART BY {fullArt(CARD_BY_ID[fullView])!.artist.toUpperCase()}
          </p>
        </div>
      )}
      <div className="nn-crt" aria-hidden />
      {/* P1: between two people at one screen, a curtain hides the table until the next player is looking. */}
      {curtainFor !== null && (
        <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-6 bg-[#0a1f14] p-6 text-center">
          <p className="nn-pixel nn-neon-acid !text-[14px]">PASS THE DEVICE</p>
          <p className="text-2xl">to {state.players[curtainFor]!.name}</p>
          <Button onClick={() => setViewer(curtainFor)}>I'm {state.players[curtainFor]!.name}: show my hand</Button>
        </div>
      )}
      {/* One slim bar (owner, 2026-12-05: "all of this needs to be condensed so the top area can go to the playmat"): the
          other explorer's counts and Boss on one line, Pause, and everything else under Menu. */}
      <header style={{ zIndex: 60 }} className="nn-layer relative flex h-10 items-center gap-2 border-b-2 border-[#f3973a] bg-[#0f1730]/90 px-2 shadow-[0_2px_0_#06120d] sm:gap-3 sm:px-3">
        {/* KAIJU Corp.'s hazard stripe along the bottom of the bar. */}
        <span aria-hidden className="nn-hazard pointer-events-none absolute inset-x-0 -bottom-[6px] h-[4px] opacity-90" />
        <p className={`flex min-w-0 items-baseline gap-2 truncate text-[13px] tabular-nums ${owner !== HUMAN && state.winner === null ? "nn-hot rounded px-1.5" : ""}`}>
          <span className="nn-pixel nn-neon-cyan !text-[11px]">
            {owner !== HUMAN && state.winner === null ? "▶ " : ""}
            {foe.name.toUpperCase()}
          </span>
          <span className="text-[#8bd448]" title="XP (maximum 5)">{foe.xp}/5 XP</span>
          <span className="text-[#ff5a1f]" title="Free DP">{foe.dpFree} DP</span>
          <span className="hidden text-muted sm:inline" title="Cards in hand · deck · Discard">
            Hand {foe.hand.length} · Deck {foe.deck.length} · Discard {foe.discard.length}
          </span>
        </p>
        {foeBoss && card(foeBoss.cardId).virtual !== "hidden" && <BossBar narrowHide inline name={card(foeBoss.cardId).name} left={heartsLeft(view, foeBoss)} max={stat(view, foeBoss, "hearts")} />}
        <div className="ml-auto flex items-center gap-1">
          {remote ? (
            <span className={`nn-pixel px-1 !text-[8px] ${remote.opponentOnline ? "text-[#8bd448]" : "nn-blink text-[#ff5d8f]"}`} title="Is the other explorer connected?">
              {remote.opponentOnline ? "ONLINE" : "FOE AWAY"}
            </span>
          ) : (
            <Button variant="ghost" className="!py-1" onClick={() => m.setPaused(!m.paused)} title="Pause the opponent">
              {m.paused ? "Resume" : "Pause"}
            </Button>
          )}
          <span className="relative">
            <Button variant="ghost" className="!py-1" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} title="Speed, sound, saving, decks and a new game">
              Menu ▾
            </Button>
            {menuOpen && (
              <div className="nn-panel absolute right-0 top-full z-50 mt-1 flex w-64 flex-col gap-2 p-3 text-[13px]" role="menu" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
                {!hotseat && !remote && (
                  <label className="flex items-center justify-between gap-2">
                    <span>AI</span>
                    <select value={level} onChange={(e) => chooseLevel(e.target.value as Level)} className="nn-pixel border-2 border-[#f3973a] bg-[#17203a] px-1 py-1 !text-[8px] text-[#f4ead2]" aria-label="AI level">
                      <option value="easy">EASY</option>
                      <option value="normal">NORMAL</option>
                      <option value="hard">HARD</option>
                    </select>
                  </label>
                )}
                {!remote && (
                  <button type="button" className="flex justify-between text-left hover:text-[#f3973a]" onClick={() => m.setSpeed(m.speed === 1 ? 2 : m.speed === 2 ? 0.5 : 1)}>
                    <span>Opponent's speed</span>
                    <span>{m.speed === 0.5 ? "½×" : `${m.speed}×`}</span>
                  </button>
                )}
                {(["music", "sfx"] as const).map((k) => (
                  <label key={k} className="flex items-center gap-2">
                    <span className="w-14">{k === "music" ? "Music" : "Effects"}</span>
                    <input type="range" min={0} max={1} step={0.05} value={sound[k]} onChange={(e) => setAudio({ [k]: Number(e.target.value) })} className="flex-1 accent-[#f3973a]" />
                  </label>
                ))}
                <button type="button" className="text-left hover:text-[#f3973a]" onClick={() => (setLoreOpen(LORE[0]!.slug), setMenuOpen(false))} title="The NomNomicon's lore of the world">
                  Lore
                </button>
                <button type="button" className="flex justify-between gap-2 text-left hover:text-[#f3973a]" onClick={() => (setShowPlaylist(true), setMenuOpen(false))} title="Songs on and off, shuffle or your own order">
                  <span>Playlist</span>
                  <span className="truncate text-[11px] text-muted">{song !== null ? `♪ ${SONGS[song]?.name}` : ""}</span>
                </button>
                <button type="button" className="flex justify-between text-left hover:text-[#f3973a]" onClick={toggleAnim}>
                  <span>Animations</span>
                  <span>{anim ? "on" : "off"}</span>
                </button>
                <hr className="border-line" />
                {!remote && (
                  <button
                    type="button"
                    className="text-left hover:text-[#f3973a]"
                    title="Save this match as a file (it replays exactly; also a bug report)"
                    onClick={() => {
                      const r = matchRecord(m.start, m.history, `${state.players[0]!.name} v ${state.players[1]!.name}, turn ${state.turn}`);
                      keepMatch(r);
                      downloadMatch(r);
                      // Also kept to train the AI from (the person's seat teaches; at one screen, both).
                      addTrainingGame(m.start, m.history, hotseat ? [0, 1] : [HUMAN], r.title);
                    }}
                  >
                    Save this match
                  </button>
                )}
                <button type="button" className="text-left hover:text-[#f3973a]" onClick={() => setDebug((v) => !v)}>
                  Debug console
                </button>
                <a href="/decks" className="hover:text-[#f3973a]">Decks</a>
                {!remote && <a href="/online" className="hover:text-[#f3973a]">Online</a>}
                <a href="/" className="hover:text-[#f3973a]">Title screen</a>
                <hr className="border-line" />
                <button type="button" className="text-left font-semibold text-[#f3973a]" onClick={() => (setMenuOpen(false), onNewGame())}>
                  {remote ? "Back to the lobby" : "New game"}
                </button>
              </div>
            )}
          </span>
        </div>
      </header>

      <div className="nn-layer grid min-h-0 flex-1 grid-cols-1 gap-2 p-1 sm:p-2 lg:grid-cols-[200px_minmax(0,1fr)_260px] 2xl:grid-cols-[240px_minmax(0,1fr)_300px]">
        {/* Wide screens (owner, 2026-12-04): the person's side beside the board, so the board can use the full height:
            their Boss and counts, moving on, and the hand as a readable list. */}
        <div className="hidden min-h-0 flex-col gap-2 lg:flex">
          {myBoss && <BossBar name={card(myBoss.cardId).name} left={heartsLeft(view, myBoss)} max={stat(view, myBoss, "hearts")} />}
          <Seat name={me.name} xp={me.xp} dp={me.dpFree} deck={me.deck.length} discard={me.discard.length} boss={myBoss ? heartsLeft(view, myBoss) : null} active={owner === HUMAN && state.winner === null} />
          <div className="flex flex-col gap-1">{controls}</div>
          <div className="nn-panel flex min-h-0 flex-1 flex-col p-2">
            <p className="nn-plate nn-pixel mb-1.5 !text-[10px] text-[#f2c47a]">YOUR HAND · {me.hand.length}</p>
            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
              <HandList cards={me.hand} sources={all.sources} selected={sel} onKey={onKey} onInspect={onLook} />
            </div>
          </div>
        </div>
        {/* The board: the other explorer's mat turned to face them, then the human's. */}
        <div className="relative min-h-0">
        <div ref={boardRef} style={{ scrollbarGutter: "stable both-edges" }} className="nn-board absolute inset-0 flex overflow-auto" aria-label="The board: wheel to zoom, drag to move around">
          <div ref={matsRef} style={{ zoom: live.current, width: fitW || undefined }} className="nn-mats m-auto flex w-full shrink-0 flex-col gap-1">
            <Playmat state={view} owner={(HUMAN ^ 1) as 0 | 1} flipped onInspect={onLook} pick={pick} fx={m.fx} focus={focus} />
            <Playmat state={view} owner={HUMAN} flipped={false} onInspect={onLook} pick={pick} fx={m.fx} focus={focus} />
          </div>
        </div>
          <div className="nn-panel absolute bottom-2 right-2 z-20 flex items-center gap-1 px-1 py-1" aria-label="Zoom">
            <button type="button" className="nn-pixel h-7 w-7 bg-[#17203a] !text-[12px] text-[#f4ead2] hover:bg-[#f3973a] hover:text-black" onClick={() => setZoom(target.current / 1.25)} title="Zoom out (or the mouse wheel)" aria-label="Zoom out">
              −
            </button>
            <button type="button" className="nn-pixel h-7 min-w-[52px] bg-[#17203a] px-1 !text-[9px] text-[#f4ead2] hover:bg-[#f3973a] hover:text-black" onClick={() => setZoom(1)} title="Fit the whole board" aria-label="Fit the board">
              {zoom === 1 ? "FIT" : `${Math.round(zoom * 100)}%`}
            </button>
            <button type="button" className="nn-pixel h-7 w-7 bg-[#17203a] !text-[12px] text-[#f4ead2] hover:bg-[#f3973a] hover:text-black" onClick={() => setZoom(target.current * 1.25)} title="Zoom in (or the mouse wheel)" aria-label="Zoom in">
              +
            </button>
          </div>
          {/* An Event just played: its face, large, over the board for a moment (owner, 2026-12-05). */}
          {"played" in m && m.played && (
            <div key={m.played.key} className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center" role="status" aria-live="polite">
              <div className="nn-played pointer-events-auto flex flex-col items-center gap-2" onClick={m.dismissPlayed} title="Click to close">
                <p className="nn-burst -rotate-3">
                  <span className="nn-shout block text-center text-[clamp(22px,3vw,34px)]">
                    {(state.players[m.played.who]?.name ?? "").toUpperCase()} PLAYS
                    <br />
                    {(card(m.played.cardId).label ?? card(m.played.cardId).name).toUpperCase()}!
                  </span>
                </p>
                <img src={cardImage(card(m.played.cardId), "md")} alt={card(m.played.cardId).label ?? card(m.played.cardId).name} className="w-[min(300px,60vw)] rounded-[12px] shadow-[0_0_40px_rgba(243,151,58,0.7)] ring-4 ring-[#f3973a]" draggable={false} />
              </div>
            </div>
          )}
          {rolls.length > 0 && (
            <div className="pointer-events-none absolute right-4 top-1/2 z-20 flex -translate-y-1/2 flex-col gap-2">
              {rolls.map((r) => (
                <span key={r.key} className="flex h-14 w-14 animate-[nn-roll_0.5s_ease-out] items-center justify-center rounded-[10px] border-2 border-black bg-white text-3xl font-bold text-black shadow-2xl">
                  {r.amount}
                </span>
              ))}
            </div>
          )}
          {/* The stage: the region where the fighting is, named like an arcade level. */}
          {/* Beside the board where there is room (it would cover the far Boss on the mat); on a small screen the backdrop says it. */}
          <div className="nn-panel pointer-events-none absolute left-2 top-2 z-10 hidden max-w-[240px] px-3 py-1">
            <p className="nn-pixel nn-neon-acid !text-[8px]">STAGE ▸ {REGION.get(place.region)!.name.toUpperCase()}</p>
            {place.sector && <p className="text-[11px] leading-none text-muted">{place.sector}</p>}
          </div>
          {/* The lesson's coach, step by step; each step ticks when the board shows it done. */}
          {coach && (() => {
            const done = coach.steps.map((st) => st.done(view, m.history));
            const at = done.findIndex((d) => !d);
            return (
              <div className="nn-panel nn-hot absolute bottom-2 left-2 z-20 w-[min(300px,70vw)] p-3 text-sm" aria-label="Tutorial">
                <div className="flex items-center justify-between gap-2">
                  <p className="nn-pixel nn-neon-acid !text-[9px]">{coach.title}</p>
                  <span className="flex gap-1" aria-label={`${done.filter(Boolean).length} of ${done.length} done`}>
                    {done.map((d, k) => (
                      <span key={k} className={`nn-pixel flex h-4 w-4 items-center justify-center !text-[7px] ${d ? "bg-[#8bd448] text-[#06120d]" : k === at ? "bg-[#f3973a] text-[#06120d]" : "bg-[#17203a] text-muted"}`}>
                        {d ? "✓" : k + 1}
                      </span>
                    ))}
                  </span>
                </div>
                {at === 0 && <p className="mt-1 text-xs text-muted">{coach.intro}</p>}
                {at >= 0 ? <p className="mt-1.5 text-sm leading-snug">{coach.steps[at]!.text}</p> : <p className="mt-1.5 text-sm text-[#f2c47a]">{coach.outro}</p>}
              </div>
            );
          })()}
          {/* The chain: what is being responded to, the Responses on it, the triggers waiting. */}
          {(!emptyChain(chain) || kept) && state.winner === null && (
            <div className="absolute left-2 top-2 z-20 lg:hidden max-sm:bottom-1 max-sm:left-1 max-sm:top-auto max-sm:origin-bottom-left max-sm:scale-[0.62]">
              <ChainView
                chain={emptyChain(chain) ? kept! : chain}
                resolved={emptyChain(chain)}
                names={[state.players[0]!.name, state.players[1]!.name]}
                human={HUMAN}
                myChance={mine && !!respondPass}
                onPass={respondPass ? () => act(respondPass.action) : undefined}
                passLabel="Pass (no Response)"
              />
            </div>
          )}
          {/* A decision: over the board, with the cards it names. It can be set aside to look at the board. */}
          {(front || generals.length > 0) && state.winner === null && !peek && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
              <div className="nn-panel nn-hot flex max-h-full w-[min(640px,100%)] flex-col gap-2 overflow-hidden p-5" role="dialog" aria-label="Decision">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-base font-medium nn-neon-acid">{front ? front.prompt : generalPrompt(state)}</p>
                  <button type="button" onClick={() => setPeek(true)} className="shrink-0 text-xs text-muted underline">
                    Look at the board
                  </button>
                </div>
                {front ? (
                  <div className="grid min-h-0 grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-2 overflow-auto">
                    {front.options.map((o, k) => {
                      const v = typeof o.value === "string" ? o.value : null;
                      const face = v && CARD_BY_ID[v] ? v : v ? view.inst.find((i) => i.id === v)?.cardId : undefined;
                      const art = face ? cardImage(CARD_BY_ID[face], "sm") || undefined : undefined;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => act({ type: "choose", index: k })}
                          className="flex flex-col items-center gap-1 rounded-[10px] border border-line bg-raised p-2 text-center text-xs hover:border-sky-300 hover:bg-sky-300/10"
                        >
                          {art ? <img src={art} alt="" className="aspect-[5/7] w-full max-w-[110px] rounded-[6px] object-cover shadow" /> : null}
                          <span>{o.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <>
                  {/* The hand to keep or not, in the decision itself (owner, 2026-12-05: "I did not get a new hand or the
                      option to keep"), and why Keep is missing when it is (no card that can start). */}
                  {state.phase === "mulligan" && (
                    <div className="flex flex-col gap-2">
                      <p className="text-[13px] text-muted">
                        {me.mulligans ? `Mulligans so far: ${me.mulligans}. ` : ""}Your hand of {me.hand.length}:
                      </p>
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-1.5" aria-label="Your hand">
                        {me.hand.map((id, k) => (
                          <img key={`${id}#${k}`} src={cardImage(CARD_BY_ID[id]!, "sm")} alt={card(id).label ?? card(id).name} title={card(id).label ?? card(id).name} className="aspect-[5/7] w-full rounded-[4px] object-cover shadow" onMouseEnter={() => setHover(id)} onMouseLeave={() => setHover(null)} />
                        ))}
                      </div>
                      {!generals.some((g) => g.action.type === "keep_hand") && (
                        <p className="text-[13px] text-[#ffb08a]">No Champion or Pathfinder in this hand, so it cannot be kept: one must start in your Party. Mulligan to draw again.</p>
                      )}
                      <p className="text-[12px] text-muted">A Mulligan shuffles this hand back, draws 8, then puts {(me.mulligans ?? 0) + 1} card{(me.mulligans ?? 0) ? "s" : ""} of your choice on the bottom of the deck.</p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {generals.map((g, k) => (
                      <Button key={k} variant={/^Pass|Mulligan/.test(g.label) ? "ghost" : "primary"} onClick={() => act(g.action)}>
                        {g.label}
                      </Button>
                    ))}
                  </div>
                  </>
                )}
              </div>
            </div>
          )}
          {(front || generals.length > 0) && peek && (
            <button type="button" onClick={() => setPeek(false)} className="absolute bottom-3 left-1/2 z-30 -translate-x-1/2 rounded-full bg-sky-300 px-4 py-2 text-sm font-semibold text-black shadow-2xl">
              Back to the decision
            </button>
          )}
          {banner && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 z-40 flex -translate-y-1/2 justify-center">
              {/* A comic burst (owner, 2026-12-05: the GUI in NomNom's vibe): the hunters' world, shouted. */}
              <span key={`${state.turn}-${banner}`} className="nn-burst animate-[nn-float_1.3s_ease-out_forwards]">
                <span className="nn-shout block text-[clamp(34px,6vw,72px)]">{banner.toUpperCase()}</span>
              </span>
            </div>
          )}
        </div>

        {/* The side panel: phase, what the selected card can do, decisions, the play. */}
        {/* On a wide screen a column beside the board; on a phone a sheet opened from the hand row ("Log"). */}
        <aside className={`nn-panel min-h-0 flex-col gap-2 overflow-hidden p-3 lg:static lg:z-auto lg:flex ${panel ? "fixed inset-x-2 bottom-[clamp(170px,26dvh,190px)] top-16 z-40 flex" : "hidden"}`}>
          {/* Reading a card (owner, 2026-12-04): the board and hand show the illustration; here, the whole face, for the
              card under the pointer, or the one selected or opened, kept until another takes its place (owner,
              2026-12-05: "this area can be better used"); before any, the Sector where the fighting is. A Sector reads
              turned the right way. Tap it to read it up close. */}
          {(() => {
            const id = readId ?? stageSectorId;
            const c = id ? CARD_BY_ID[id] : undefined;
            if (!c?.art || c.virtual === "hidden") return null;
            const sector = c.type === "sector";
            return (
              <div className="hidden shrink-0 flex-col items-center gap-1 lg:flex">
                <button type="button" onClick={() => setInspect(id!)} className="block w-full" title="Read it up close">
                  {sector ? (
                    <span className="relative block aspect-[7/5] w-full overflow-hidden rounded-[10px] shadow-xl">
                      <img src={cardImage(c, "md")} alt={c.label ?? c.name} className="absolute left-1/2 top-1/2 w-[71.4%] max-w-none -translate-x-1/2 -translate-y-1/2 -rotate-90" />
                    </span>
                  ) : (
                    <img src={cardImage(c, "md")} alt={c.label ?? c.name} className="mx-auto max-h-[46dvh] w-auto max-w-full rounded-[10px] shadow-xl" />
                  )}
                </button>
                {/* Its lore, from the NomNomicon (owner, 2026-12-05: "for more NomNom vibe"). */}
                {loreFor(c.id).map((e) => (
                  <button key={e.slug} type="button" onClick={() => setLoreOpen(e.slug)} className="flex items-center gap-2 text-[11px] text-muted hover:text-[#f3973a]" title="Read its lore">
                    <span>📖 Lore · <b className="text-[#f4ead2]">{e.title}</b></span>
                  </button>
                ))}
                {/* Its full art from the NomNomicon's Full Art Alley, and who drew it (owner, 2026-12-05). */}
                {fullArt(c) && (
                  <button type="button" onClick={() => setFullView(c.id)} className="flex items-center gap-2 text-[11px] text-muted hover:text-[#f3973a]" title="See the full art">
                    <img src={fullArt(c)!.src} alt="" className="h-8 w-6 rounded-[2px] object-cover" />
                    <span>
                      ★ Full art · by <b className="text-[#f4ead2]">{fullArt(c)!.artist}</b>
                    </span>
                  </button>
                )}
                {sector && state.stage === 1 && <span className="text-[11px] text-muted">Sector effects are off in Basics.</span>}
                {/* A Sector's text, large enough to read: its printed face is small turned sideways. */}
                {sector && (
                  <div className="max-h-[22dvh] w-full overflow-y-auto text-left text-[12px] leading-snug">
                    <p className="nn-pixel !text-[9px] text-[#f2c47a]">{(c.label ?? c.name).toUpperCase()}</p>
                    <FaceText cardId={id!} fallback={c.text} />
                  </div>
                )}
              </div>
            );
          })()}
          <div>
            <p className="text-[13px] uppercase tracking-wide text-muted">
              Turn {state.turn || "–"} · {state.winner !== null ? "game over" : owner === HUMAN ? "your turn" : `${state.players[owner]!.name}'s turn`}
            </p>
            <div className="mt-1 grid grid-cols-3 gap-0.5">
              {PHASES.map((p) => (
                <span
                  key={p.id}
                  title={p.label}
                  className={`nn-pixel flex-1 truncate px-0 py-1 text-center !text-[8px] ${state.phase === p.id ? "bg-[#8bd448] text-[#06120d] shadow-[0_0_10px_rgba(139,212,72,0.8)]" : "bg-[#0f1730] text-[#a9b8a3]"}`}
                >
                  {p.label}
                </span>
              ))}
            </div>
            <p className="nn-pixel nn-neon-acid mt-1.5 !text-[9px]">
              STAGE ▸ {REGION.get(place.region)!.name.toUpperCase()}
              {place.sector && <span className="ml-1 font-sans text-[12px] normal-case text-muted">· {place.sector}</span>}
            </p>
            {(!emptyChain(chain) || kept) && state.winner === null && (
              <div className="mt-2 hidden lg:block">
                <ChainView
                  chain={emptyChain(chain) ? kept! : chain}
                  resolved={emptyChain(chain)}
                  names={[state.players[0]!.name, state.players[1]!.name]}
                  human={HUMAN}
                  myChance={mine && !!respondPass}
                  onPass={respondPass ? () => act(respondPass.action) : undefined}
                  passLabel="Pass (no Response)"
                />
              </div>
            )}
            {mine && owner === HUMAN && emptyChain(chain) && HINT[state.phase] && !front && <p className="mt-1 text-[13px] text-muted">{HINT[state.phase]}</p>}
          </div>

          {state.winner !== null && (
            <div className="nn-panel nn-hot p-3 text-center">
              <p className="nn-burst mx-auto inline-block">
                <span className="nn-shout block text-[34px]">{state.winner === HUMAN ? "HUNT COMPLETE!" : "GAME OVER"}</span>
              </p>
              {state.winner === HUMAN && <p className="nn-pixel nn-neon-acid mt-1 !text-[11px]">YOU WIN!</p>}
              {state.winner !== HUMAN && <p className="mt-1 text-sm">{state.players[state.winner]!.name} wins.</p>}
              <p className="mt-1 text-xs text-muted">{logFor(state, HUMAN).slice(-1)[0]}</p>
              {recorded && (
                <p className="mt-1 text-[11px] text-[#8bd448]">
                  Kept for training the AI (<a href="/train" className="underline">Train</a>).
                </p>
              )}
              <p className="nn-pixel mt-2 !text-[9px] text-[#f2c47a]">CONTINUE?</p>
              <Button className="mt-1 w-full" onClick={onNewGame}>
                {remote ? "Back to the lobby" : "New game"}
              </Button>
            </div>
          )}

          {mine && state.phase === "starter" && <p className="text-xs text-sky-200">Tap a glowing card in your hand to start with it.</p>}

          {/* The play so far, newest first. */}
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="mb-1 flex items-center gap-1" role="tablist" aria-label="What the list shows">
              {(
                [
                  ["play", "Play"],
                  ["log", "Full log"],
                  ["genes", view.stage && view.stage < 3 ? "Rules" : "Genes"],
                  ...(!hotseat && !remote ? ([["ai", "AI log"]] as const) : []),
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={logMode === id}
                  onClick={() => setLogMode(id)}
                  className={`nn-pixel px-2 py-1.5 !text-[9px] ${logMode === id ? "bg-[#f3973a] text-[#06120d]" : "bg-[#17203a] text-muted"}`}
                >
                  {label.toUpperCase()}
                </button>
              ))}
              {logMode === "ai" && ("aiLog" in m && m.aiLog.current) && (
                <span className="ml-auto flex gap-2">
                  <button type="button" className="text-[10px] text-muted underline" onClick={() => { const l = "aiLog" in m ? m.aiLog.current : null; if (!l) return; downloadText(`nomnom-ai-log ${l.title}.md`, l.text()); }} title="Save this match's full AI log (every move, why, and the game's lines) as a text file">
                    Save
                  </button>
                  <a href="/ai-logs" target="_blank" rel="noreferrer" className="text-[10px] text-muted underline" title="Every match's AI log, kept on this device">
                    All logs
                  </a>
                </span>
              )}
            </div>
            {logMode === "genes" ? (
              <div className="min-h-0 flex-1 overflow-auto">
                {view.stage && view.stage < 3 ? (
                  <div className="p-1 text-[13px] leading-snug" aria-label="Rules in this match">
                    <p className="nn-pixel nn-neon-acid !text-[10px]">RULES · {STAGE_NAME[view.stage].toUpperCase()}</p>
                    <p className="mt-1.5">Genetics are off: cards have no Genes{view.stage === 1 ? ", and Sectors have no effects (each is just its spaces)" : ""}.</p>
                    <p className="mt-1 text-muted">{view.stage === 1 ? "Move, Attack, Rest, Call, Level up, Items, Events and card text." : "Sector effects are on: tap a Sector to read what it does to its Locals."}</p>
                  </div>
                ) : (
                  <GeneStrip inPlay={genesInPlay} lit={lit} />
                )}
              </div>
            ) : logMode === "ai" ? (
              <ul className="min-h-0 flex-1 overflow-auto text-[13px]" aria-label="The AI's decisions and why">
                {m.notes.length === 0 && <li className="py-1 text-muted">The AI's moves will show here, each with why it made it and what it passed over.</li>}
                {[...m.notes].reverse().map((n, k) => (
                  <li key={m.notes.length - k} className="border-b border-line/50 py-1">
                    <p>
                      <span className="text-muted">T{n.turn} · </span>
                      <span className="font-semibold text-red-200">{n.did}</span>
                    </p>
                    <ul className="ml-2 text-[12px] leading-snug">
                      {n.why.map((w) => (
                        <li key={w}>• {w}</li>
                      ))}
                      {n.next && <li className="text-[#8bd448]">→ Then: {n.next}</li>}
                      {n.passed.length > 0 && <li className="text-muted">Passed over: {n.passed.map((p) => `${p.did} (${p.by > 0.05 ? `−${p.by}` : "as good"})`).join("; ")}</li>}
                    </ul>
                  </li>
                ))}
              </ul>
            ) : (
            <ul className="min-h-0 flex-1 overflow-auto text-[13px] leading-snug">
              {(showLog ? logFor(state, HUMAN).slice(-80).reverse().map((t, k) => ({ key: k, who: null as 0 | 1 | null, text: t })) : [...m.beats].reverse()).map((b) => (
                <li key={b.key} className={`border-b border-line/50 py-0.5 ${b.who === HUMAN ? "text-sky-200" : b.who === null ? "text-muted" : "text-red-200"}`}>
                  {b.who !== null && <span className="font-semibold">{state.players[b.who]!.name}: </span>}
                  {b.text}
                </li>
              ))}
            </ul>
            )}
          </div>
        </aside>
      </div>

      {/* The human: counts, hand, and moving on. */}
      {/* On a phone two rows: the counts and the buttons, then the hand across the width. Wider, one row. */}
      <footer className="nn-layer flex lg:hidden h-[clamp(170px,26dvh,190px)] flex-col gap-1 border-t-[3px] border-[#f3973a] bg-gradient-to-b from-[#0f1730]/40 to-[#0f1730]/85 px-2 pb-2 pt-1 shadow-[0_-3px_0_#06120d] sm:h-[clamp(120px,20dvh,190px)] sm:flex-row sm:items-end sm:gap-3 sm:px-3 sm:pt-0">
        <div className="flex items-start gap-1.5 sm:contents">
        <div className="relative z-20 flex shrink-0 flex-col gap-1 sm:order-1">
          {myBoss && <BossBar narrowHide name={card(myBoss.cardId).name} left={heartsLeft(view, myBoss)} max={stat(view, myBoss, "hearts")} />}
          <Seat name={me.name} xp={me.xp} dp={me.dpFree} deck={me.deck.length} discard={me.discard.length} boss={myBoss ? heartsLeft(view, myBoss) : null} active={owner === HUMAN && state.winner === null} />
        </div>
        <div className="relative z-20 ml-auto flex w-32 shrink-0 flex-col gap-1 sm:order-3 sm:ml-0 sm:w-36 sm:pb-2">
          <div className="flex gap-1 lg:hidden">
            <span className="nn-pixel flex-1 truncate bg-[#8bd448] px-1 py-1 text-center !text-[7px] text-[#06120d]">{PHASES.find((p) => p.id === state.phase)?.label ?? state.phase.replace(/_/g, " ")}</span>
            <button type="button" onClick={() => setPanel((v) => !v)} className="nn-pixel bg-[#17203a] px-1 !text-[7px] text-[#f2c47a] ring-1 ring-[#f3973a]">
              {panel ? "Close" : "Log"}
            </button>
          </div>
          {controls}
        </div>
        </div>
        <div className="min-h-0 min-w-0 flex-1 overflow-x-clip sm:order-2 sm:h-full">
          <Hand cards={me.hand} sources={all.sources} selected={sel} onKey={onKey} onInspect={onLook} />
        </div>
      </footer>

      {sel && selCard && (
        <CardPopover
          anchor={anchor}
          cardId={selCard}
          inst={sel.startsWith("inst:") ? view.inst.find((i) => i.id === sel.slice(5)) : undefined}
          state={view}
          intents={menu ?? selIntents}
          notes={menu ? [] : [...why].map(([k, r]) => `${card(view.inst.find((i) => `inst:${i.id}` === k)!.cardId).name}: ${r}`)}
          full={!!menu}
          avoid={menu ? [] : [...targets.keys()]}
          onAct={(i) => {
            act(i.action);
            setSelected(null);
          }}
          onRead={() => setInspect(selCard)}
          onClose={() => (setSelected(null), setMenu(null))}
        />
      )}
      {!sel && look && (
        <CardPopover
          anchor={look.anchor}
          cardId={look.cardId}
          inst={look.instId ? view.inst.find((i) => i.id === look.instId) : undefined}
          state={view}
          onAct={() => undefined}
          onRead={() => setInspect(look.cardId)}
          onClose={() => setLook(null)}
        />
      )}
      <AttackLayer fx={m.fx} anim={anim} cardOf={(id) => view.inst.find((x) => x.id === id)?.cardId} />
      <Arrows
        source={anchor}
        targets={pick.targets}
        verbOf={(k) => targets.get(k)?.[0]?.verb}
        attacks={m.fx.filter((x) => x.kind === "attack" && x.by && x.target).map((x) => ({ key: x.key, by: x.by!, target: x.target! }))}
      />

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

/** A Boss's hearts as an arcade boss life bar: one block a heart, emptied as damage lands. */
function BossBar({ name, left, max, narrowHide = false, inline = false }: { name: string; left: number; max: number; narrowHide?: boolean; inline?: boolean }) {
  const n = Math.min(Math.max(max, 1), 24);
  const lit = Math.round((left / Math.max(1, max)) * n);
  return (
    <div className={`shrink-0 gap-0.5 ${inline ? "items-center gap-2" : "flex-col"} ${narrowHide ? "hidden sm:flex" : "flex"}`} title={`${name}: ${left} of ${max} hearts`}>
      <p className="nn-pixel !text-[7px] text-[#ff8a5a]">⚠ BOSS ▸ {name.toUpperCase()}{inline ? ` ${left}♥` : ""}</p>
      {/* The Boss's life as a KAIJU Corp. threat gauge: hearts in blocks, in a hazard-striped frame. */}
      <div key={left} className="nn-hazard flex w-fit animate-[nn-pop_0.4s_ease-out] p-[3px] shadow-[0_0_8px_rgba(255,90,31,0.4)]">
        <div className="flex gap-[2px] bg-[#06120d] p-[2px]">
        {Array.from({ length: n }, (_, k) => (
          <span key={k} className={`h-[10px] w-[6px] ${k < lit ? (lit <= n / 4 ? "bg-[#ff3b3b]" : lit <= n / 2 ? "bg-[#ff9a3c]" : "bg-[#8bd448]") : "bg-[#2a3346]"}`} />
        ))}
        </div>
      </div>
    </div>
  );
}

/** One explorer's counts: XP, free DP, deck, Discard, and their Boss's hearts. */
function Seat({ name, xp, dp, deck, discard, boss, active }: { name: string; xp: number; dp: number; deck: number; discard: number; boss: number | null; active: boolean }) {
  return (
    // A Kaiju Hunter's licence (the lore's KAIJU Corp. licenses its hunters): name on a plate, XP as a lit meter.
    <div className={`flex shrink-0 flex-col gap-0.5 px-4 py-1.5 ${active ? "nn-panel nn-hot" : ""}`}>
      <p className="nn-pixel !text-[6px] tracking-[0.15em] text-[#f2c47a]">KAIJU HUNTER LICENCE</p>
      <p className="nn-plate nn-pixel nn-neon-cyan !text-[10px]">
        {active ? "▶ " : ""}
        {name.toUpperCase()}
      </p>
      <p className="flex items-center gap-2 text-[14px] tabular-nums text-muted">
        <span key={`xp${xp}`} className="nn-meter animate-[nn-pop_0.5s_ease-out]" title={`XP ${xp} of 5`}>
          {Array.from({ length: 5 }, (_, k) => (
            <i key={k} className={k < xp ? "on" : ""} />
          ))}
        </span>
        <span className="text-[#8bd448]">{xp} XP</span>
        <span key={`dp${dp}`} className="inline-block animate-[nn-pop_0.5s_ease-out] text-[#ff5a1f]" title="Free DP">
          {dp} DP
        </span>
        {boss !== null && <span title="Boss hearts">Boss {boss}♥</span>}
      </p>
      <p className="text-[12px] tabular-nums text-subtle">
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
