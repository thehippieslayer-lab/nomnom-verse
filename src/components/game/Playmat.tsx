import { CardBack } from "@/components/game/table/CardBack";
import type { Fx } from "@/components/game/table/useMatch";
import { CARD_BY_ID, card, cardImage, faceImage } from "@/data/cards";
import { laneOf, laneSectors } from "@/engine/board";
import { REGION, regionOfSynergy } from "@/data/regions";
import { heartsLeft } from "@/engine/engine";
import { genes, stat } from "@/engine/stats";
import { GENE_RULE } from "@/data/geneRules";
import { geneIcon } from "@/components/game/icons";
import type { GameState, Inst } from "@/engine/types";
import { createContext, useContext, useSyncExternalStore } from "react";

/**
 * T3: what the board may be touched for. `sources` start an action, `targets` are where the selected one lands
 * (keys as in table/intents.ts). Without it the board is for looking only (a tap inspects).
 */
export type Pick = {
  sources: Set<string>;
  targets: Set<string>;
  selected: string | null;
  onKey: (key: string) => void;
  /** Two places tapped at once (a marker that is a target, standing on a target space): a choice of what lands on either. */
  onKeys?: (keys: string[]) => void;
  /** Nearby Enemies the selected card cannot Attack, and why ("Digging: can't be Attacked"). */
  why?: Map<string, string>;
};

/** The card under the pointer, for the table's large preview. */
export const HoverCard = createContext<(cardId: string | null) => void>(() => undefined);

/**
 * The card in play under the pointer, by instance (owner, 2026-12-05: "when you hover over a card in play its pip needs
 * to glow to show where it is on the board"): its pip glows on the Lane, and the other way round.
 */
let pointed: string | null = null;
const pointedWatchers = new Set<() => void>();
export function pointAt(instId: string | null) {
  if (pointed === instId) return;
  pointed = instId;
  for (const w of pointedWatchers) w();
}
const watchPointed = (w: () => void) => (pointedWatchers.add(w), () => void pointedWatchers.delete(w));
function usePointed(instId: string): boolean {
  return useSyncExternalStore(watchPointed, () => pointed === instId, () => false);
}

/** The ring a card or space wears: selected, a target, able to act, caught in the last Attack. */
function ring(key: string, pick?: Pick, focus?: Set<string>): string {
  if (pick?.selected === key) return "ring-[3px] ring-sky-300 z-10";
  if (pick?.targets.has(key)) return "ring-[3px] ring-amber-300 animate-pulse z-10";
  if (focus?.has(key)) return "ring-2 ring-red-400";
  if (pick?.sources.has(key)) return "ring-2 ring-emerald-400/90";
  return "";
}

/** Floating marks over a card: damage, heals, a KO. */
function Marks({ id, fx, upright }: { id: string; fx?: Fx[]; upright: boolean }) {
  const mine = (fx ?? []).filter((f) => f.target === id && f.kind !== "attack");
  if (!mine.length) return null;
  return (
    <span className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-0.5 ${upright ? "rotate-180" : ""}`}>
      {mine.map((f) => (
        <span
          key={f.key}
          className={`animate-[nn-float_1.5s_ease-out_forwards] border-2 border-black px-1 font-['Press_Start_2P',monospace] text-[clamp(8px,1.3vw,15px)] tabular-nums shadow-[3px_3px_0_#000] ${
            f.kind === "damage" ? "bg-red-600 text-white" : f.kind === "heal" ? "bg-emerald-600 text-white" : "bg-black text-red-300"
          }`}
        >
          {f.kind === "damage" ? (f.amount ? `−${f.amount}` : "Blocked") : f.kind === "heal" ? `+${f.amount}` : "KO"}
        </span>
      ))}
    </span>
  );
}

/**
 * The playmat, laid out as the official one (public/playmat.webp, 823×487; rulebook p.5): Party slots and their Items
 * on the left, the five Sectors down the middle with the Entrance under S5, Nomster slots, Boss, Deck and Discard on
 * the right. Boxes are [x, y, w, h] in the mat's pixels, seen from the mat owner's seat. The slots are a little smaller
 * than the printed ones and drawn by the table itself, so the Lanes beside the Sectors can be wide (owner, 2026-12-05:
 * "the lane can be bigger to make things clearer") and each card has room under it for its plate; the printed mat
 * stays as a soft background.
 */
const W = 823;
const H = 487;
type Box = readonly [number, number, number, number];
const SLOT_W = 75;
const SLOT_H = 105;
/** The plate under each card: name, level and state; hearts, Power and AP; its genes. */
const PLATE_H = 38;
const ROWS = [6, 158, 310] as const;
const ITEMS: Box[] = ROWS.map((y) => [8, y, 160, SLOT_H] as const);
const PARTY: Box[] = ROWS.map((y) => [176, y, SLOT_W, SLOT_H] as const);
const SECTOR_Y = [8, 97, 185, 273, 361] as const;
/**
 * The Sector cards stand narrower than the mat prints them, so each Lane has a strip of its own beside them (owner,
 * 2026-12-05: "don't stack the character pips on top of the Sectors, put them to the side, that's the lane area"): the
 * mat owner's Party Lane on the left, their Nomster Lane (where the enemy Party walks) on the right, each space level
 * with its Sector.
 */
// A Sector lies sideways and shows its whole face (owner, 2026-12-05: "don't crop sectors down, keep them full card
// face"): 101 wide by 72 tall is a card on its side; the Lanes either side take the rest.
const SECTOR: Box[] = SECTOR_Y.map((y) => [360, y + 4, 101, 72] as const);
/** Each Sector's stretch of a Lane: as wide as the mat's gap allows, its full share of the column's height. */
const LANE_W = 98;
const LANE_H = 84;
const LANE_PARTY: Box[] = SECTOR_Y.map((y) => [259, y, LANE_W, LANE_H] as const);
const LANE_NOM: Box[] = SECTOR_Y.map((y) => [464, y, LANE_W, LANE_H] as const);
/**
 * A Sector's band (owner, 2026-12-05: "the lane is still unclear who's in what sector"): one frame in its region's
 * colours around its Party Lane spaces, the Sector and its Nomster Lane spaces, so a space plainly belongs to it.
 */
const BAND: Box[] = SECTOR_Y.map((y) => [256, y - 1, 309, LANE_H + 2] as const);
/** Inside a Lane's stretch: its padding and the gap between spaces, in the mat's pixels. */
const LANE_PAD = 3;
const SPACE_GAP = 3;

/** The width a pip's plate takes beside its face, in the mat's pixels. */
const PIP_PLATE = 26;

/**
 * How the pips on one stretch of a Lane are laid out (owner, 2026-12-05: "the pips are too small and auto-fit the space,
 * distorting the face; with more than one on a space make sure they all display clearly; move the pip overlay outside
 * the picture frame so it doesn't block the face"): every pip is a square face, never squeezed or covered, with its
 * plate (slot, hearts, Power) beside it, outside the frame. A space with several takes height from the empty spaces
 * beside it and lays them two to a row (three, plates on hover, when it is crowded).
 */
function stretchLayout(counts: number[]): { grow: number; size: number; stats: boolean }[] {
  const inner = LANE_H - 2 * LANE_PAD - SPACE_GAP * (counts.length - 1);
  const w = LANE_W - 2 * LANE_PAD - 2;
  const shape = counts.map((n) => {
    // One or two: each on its own row with its plate. Three or four: two to a row, faces only (the plate on the pointer).
    const cols = n <= 2 ? 1 : n <= 4 ? 2 : 3;
    const rows = Math.max(1, Math.ceil(n / cols));
    return { n, cols, rows, grow: n === 0 ? 0.45 : rows };
  });
  const total = shape.reduce((t, x) => t + x.grow, 0);
  return shape.map(({ n, cols, rows, grow }) => {
    const h = (inner * grow) / total - 2;
    const cell = w / cols - 2;
    const stats = n <= 2;
    const side = Math.min(h / rows - 1, stats ? cell - PIP_PLATE : cell);
    return { grow, size: (side / h) * 100, stats };
  });
}

const ENTRANCE: Box = [340, 448, 140, 26];
/** N1–N6: N1 N3 N5 across the top row, N2 N4 N6 under them. */
const NCOLS = [572, 655, 738] as const;
const NOMSTER: Box[] = NCOLS.flatMap((x) => [ROWS[0], ROWS[1]].map((y) => [x, y, SLOT_W, SLOT_H] as const));
const BOSS: Box = [NCOLS[0], ROWS[2], SLOT_W, SLOT_H];
const DECK: Box = [NCOLS[1], ROWS[2], SLOT_W, SLOT_H];
const DISCARD: Box = [NCOLS[2], ROWS[2], SLOT_W, SLOT_H];

const at = ([x, y, w, h]: Box) => ({
  left: `${(x / W) * 100}%`,
  top: `${(y / H) * 100}%`,
  width: `${(w / W) * 100}%`,
  height: `${(h / H) * 100}%`,
});

function slotName(i: Inst): string {
  return i.loc === "boss" ? "B" : i.loc === "party" ? `P${i.slot + 1}` : `N${i.slot + 1}`;
}

/** A pixel-art heart (a 9×8 grid, like an 8-bit life meter), with the hearts left inside it. */
const HEART = ["011000110", "111101111", "111111111", "111111111", "011111110", "001111100", "000111000", "000010000"];
function PixelHeart({ hurt }: { hurt: boolean }) {
  return (
    <svg viewBox="0 0 9 8" className="absolute inset-0 h-full w-full" shapeRendering="crispEdges" aria-hidden>
      <rect x="-0.6" y="-0.6" width="10.2" height="9.2" fill="none" />
      {HEART.flatMap((row, y) =>
        [...row].map((on, x) => (on === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={y < 2 && x % 4 === 1 ? "#ffb3c1" : hurt ? "#b0102a" : "#ff2b4f"} /> : null)),
      )}
    </svg>
  );
}

/** A small pixel sword: Power, the damage an Attack deals. */
function Sword() {
  return (
    <svg viewBox="0 0 8 8" className="mr-[1px] inline-block h-[1em] w-[1em] align-[-0.1em]" shapeRendering="crispEdges" aria-hidden>
      <path d="M6 0h2v2h-1v1h-1v1h-1v1h-1v-1h-1v-1h1v-1h1v-1h1z" fill="currentColor" />
      <path d="M1 4h1v1h1v1h1v1h-1v-1h-1v1h-1v1h-1v-1h1v-1h-1v-1h1z" fill="currentColor" />
    </svg>
  );
}

/** AP as pips: lit for AP left, dark for AP spent (up to the card's AP this turn). */
function Pips({ left, max }: { left: number; max: number }) {
  const n = Math.max(left, max);
  if (n <= 0) return <span className="text-[clamp(6px,0.8vw,9px)] font-semibold text-white/60">0 AP</span>;
  return (
    <span className="flex items-center gap-[2px]" title={`${left} of ${max} AP left`}>
      {Array.from({ length: Math.min(n, 5) }, (_, k) => (
        <span key={k} className={`block aspect-square w-[0.75em] border border-black ${k < left ? "bg-[#8bd448] shadow-[0_0_4px_rgba(139,212,72,0.9)]" : "bg-white/15"}`} />
      ))}
    </span>
  );
}

/**
 * The whole illustration, uncropped (owner, 2026-12-05: "full body for the card faces; the face only for the pips in the
 * Sectors"): the picture is wider than a card, so it sits in the middle at full width over a blurred, darkened copy of
 * itself that fills the card's shape.
 */
function FullArt({ src, alt }: { src: string; alt: string }) {
  return (
    <>
      <img src={src} alt="" aria-hidden draggable={false} className="absolute inset-0 h-full w-full scale-125 object-cover blur-[6px] brightness-[0.45] saturate-150" />
      <img src={src} alt={alt} draggable={false} className="absolute inset-0 h-full w-full object-contain" />
    </>
  );
}

/**
 * A card standing in its slot: its whole printed face (owner, 2026-12-06), and under it a plate with its name, hearts, Power, AP, level, genes and
 * state (owner, 2026-12-05: "make sure the overlay isn't blocking the card art, set it on the outside of the art
 * frame"). The plate sits in the gap the mat leaves under each slot; it stays under the card in the mat's own frame, so
 * on the far mat it shows above the card, where that mat has room.
 */
function SlotCard({ inst, state, upright, onInspect, pick, fx, focus }: { inst: Inst; state: GameState; upright: boolean; onInspect: (id: string) => void; pick?: Pick; fx?: Fx[]; focus?: Set<string> }) {
  const c = card(inst.cardId);
  const key = `inst:${inst.id}`;
  const live = pick && (pick.sources.has(key) || pick.targets.has(key));
  const hidden = c.virtual === "hidden";
  const hover = useContext(HoverCard);
  const left = heartsLeft(state, inst);
  const max = hidden ? 0 : stat(state, inst, "hearts");
  const apMax = hidden ? 0 : stat(state, inst, "ap");
  const power = hidden ? 0 : stat(state, inst, "power");
  const hurt = left < max;
  const gs = hidden ? [] : genes(state, inst);
  const status = [inst.resting && "Resting", inst.stunned && "Stunned", inst.digging && "Digging"].filter(Boolean).join(" · ");
  const lit = usePointed(inst.id);
  return (
    <>
      <button
        type="button"
        onMouseEnter={() => (hover(hidden ? null : inst.cardId), pointAt(inst.id))}
        onMouseLeave={() => (hover(null), pointAt(null))}
        onClick={() => (live ? pick!.onKey(key) : onInspect(inst.cardId))}
        title={hidden ? "Face-down card" : `${c.label ?? c.name}${status ? ` (${status})` : ""}${pick?.why?.has(key) ? ` (${pick.why.get(key)})` : ""}`}
        data-inst={inst.id}
        data-key={key}
        data-kind="card"
        className={`relative h-full w-full rounded-[6px] border-2 transition-transform ${inst.owner === 0 ? "border-sky-200/80" : "border-red-300/80"} ${upright ? "rotate-180" : ""} ${ring(key, pick, focus)} ${lit ? "nn-lit" : ""}`}
      >
        {/* A Resting card turns sideways, as on the table (tapped); it straightens when it wakes. */}
        <span
          className={`absolute inset-0 overflow-hidden rounded-[4px] ${inst.resting ? "brightness-[0.6] saturate-50" : inst.stunned ? "brightness-75 hue-rotate-[200deg]" : ""}`}
          style={{ transform: inst.resting ? "rotate(90deg) scale(0.7)" : "none", transition: "transform 320ms ease, filter 320ms" }}
        >
          {/* The whole printed card face (owner, 2026-12-06: "use the whole card face, take out the full arts"). */}
          {hidden ? <CardBack /> : <img src={cardImage(c, "md")} alt={c.label ?? c.name} draggable={false} className="absolute inset-0 h-full w-full object-cover" />}
        </span>
        {pick?.why?.has(key) && <WhyNot text={pick.why.get(key)!} />}
        <Marks id={inst.id} fx={fx} upright={false} />
      </button>
      {!hidden && (
        <span
          style={{ height: `${(PLATE_H / SLOT_H) * 100}%` }}
          className={`pointer-events-none absolute inset-x-[-3%] top-full z-[2] mt-[2px] flex flex-col justify-evenly whitespace-nowrap rounded-[5px] border-2 bg-[#0b1024]/95 px-[3px] font-['Press_Start_2P',monospace] leading-none text-[#f4ead2] shadow-[2px_2px_0_#000] ${
            inst.owner === 0 ? "border-sky-200/70" : "border-red-300/70"
          } ${upright ? "rotate-180" : ""}`}
        >
          {/* Its name, level and state. */}
          <span className="flex min-w-0 items-center gap-[3px] overflow-hidden">
            <span className="min-w-0 flex-1 truncate text-[length:7.5cqw]">{c.label ?? c.name}</span>
            {inst.level > 0 && (
              <span key={`lv${inst.level}`} className="shrink-0 animate-[nn-pop_0.6s_ease-out] bg-[#ffe14d] px-[2px] py-[1px] text-[length:6.5cqw] leading-none text-black" title={`Level ${inst.level}`}>
                L{inst.level}
              </span>
            )}
            {status && (
              <span className="shrink-0 bg-[#f3973a]/90 px-[2px] py-[1px] text-[length:6.5cqw] leading-none text-black" title={status}>
                {[inst.resting && "REST", inst.stunned && "STUN", inst.digging && "DIG"].filter(Boolean).join("·")}
              </span>
            )}
          </span>
          {/* Hearts and damage, Power and AP, big enough to read at a glance (owner, 2026-12-05). */}
          <span className="flex min-w-0 items-center gap-[4px] overflow-hidden text-[length:10cqw] [&>*]:shrink-0">
            <span className="flex items-center gap-[2px]" title={`${left} of ${max} hearts`}>
              <span className="relative inline-block aspect-[9/8] w-[1.1em]"><PixelHeart hurt={hurt} /></span>
              <span className={hurt ? "text-[#ff8fa3]" : ""}>{left}</span>
              {hurt && <span className="text-[0.7em] text-white/60">/{max}</span>}
            </span>
            {power > 0 && (
              <span className="text-[#ffe14d]" title={`Power ${power}: the damage its Attack deals`}>
                <Sword />{power}
              </span>
            )}
            <span className="ml-auto"><Pips left={inst.ap} max={apMax} /></span>
          </span>
          {/* Its Genetics (owner, 2026-12-05: "the card overlays need to include things like Genetics"): each gene's
              icon, with its name when there is room. */}
          <span className="pointer-events-auto flex min-h-[1.2em] min-w-0 items-center gap-[3px] overflow-hidden text-[length:6cqw] text-[#cfe9ff]">
            {gs.length === 0 ? (
              <span className="text-white/35">NO GENES</span>
            ) : (
              gs.slice(0, 6).map((g, _, shown) => {
                // Names when they fit on the line (about 12 letters), the icons alone when not.
                const named = shown.reduce((t, x) => t + (GENE_RULE.get(x)?.name ?? x).length, 0) <= 12;
                const url = geneIcon(g);
                const name = GENE_RULE.get(g)?.name ?? g;
                return (
                  <span key={g} className="flex shrink-0 items-center gap-[1px]" title={`${name}: ${GENE_RULE.get(g)?.text ?? ""}`}>
                    {url && <img src={url} alt="" className="aspect-square w-[13cqw] rounded-full bg-white/90 p-[1px]" draggable={false} />}
                    {named && <span>{name.toUpperCase()}</span>}
                  </span>
                );
              })
            )}
          </span>
        </span>
      )}
    </>
  );
}

/** On a card the selected one cannot Attack: a no-entry mark and the reason, short. */
function WhyNot({ text, small = false }: { text: string; small?: boolean }) {
  return small ? (
    <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-[clamp(8px,1vw,12px)] text-[#ff5d8f]" title={text} aria-label={text}>
      ⊘
    </span>
  ) : (
    <span className="pointer-events-none absolute inset-x-[-6%] top-[2%] z-20 border-2 border-[#ff5d8f] bg-[#1a0d1f]/95 px-[2px] py-[2px] text-center font-['Press_Start_2P',monospace] text-[clamp(4px,0.55vw,7px)] leading-tight text-[#ffb3c8] shadow" aria-label={text}>
      ⊘ {text.split(":")[0]}
    </span>
  );
}

/** A Sector's band: its region's sky, colour and ground, a faint texture of the land, and its accent for the frame. */
function bandLook(sid: string): { background: string; accent: string } {
  const c = CARD_BY_ID[sid];
  const r = c && c.virtual !== "hidden" ? REGION.get(regionOfSynergy(c.synergy) ?? "city") : undefined;
  const ground = r ? r.colours.ground : "#1a2240";
  const sky = r ? r.colours.sky : "#10162c";
  const accent = r ? r.colours.accent : "#3a4a8a";
  return {
    background: `repeating-linear-gradient(135deg, rgba(255,255,255,0.05) 0 3px, transparent 3px 9px), linear-gradient(to bottom, ${sky}, color-mix(in srgb, ${accent} 38%, ${sky}) 50%, color-mix(in srgb, ${ground} 80%, ${accent}))`,
    accent,
  };
}

/**
 * A location marker (a pip) on a Sector space: the face of the card it stands for, a square never squeezed (`size`: its
 * height as a share of the space's). Its slot, hearts and Power beside it when there is room, else under it on the
 * pointer. It glows while its card is pointed at, on the Lane or in its slot.
 */
function Marker({ inst, state, upright, pick, fx, focus, onInspect, spaceKey, size = 100, stats = true }: { inst: Inst; state: GameState; upright: boolean; pick?: Pick; fx?: Fx[]; focus?: Set<string>; onInspect: (id: string) => void; spaceKey?: string; size?: number; stats?: boolean }) {
  const key = `inst:${inst.id}`;
  const live = pick && (pick.sources.has(key) || pick.targets.has(key));
  const c = card(inst.cardId);
  const hover = useContext(HoverCard);
  const lit = usePointed(inst.id);
  const hidden = c.virtual === "hidden";
  const hearts = hidden ? null : heartsLeft(state, inst);
  const power = hidden ? 0 : stat(state, inst, "power");
  return (
    <button
      type="button"
      onMouseEnter={() => (hover(hidden ? null : inst.cardId), pointAt(inst.id))}
      onMouseLeave={() => (hover(null), pointAt(null))}
      onClick={(e) => {
        e.stopPropagation();
        const spaceTarget = !!spaceKey && !!pick?.targets.has(spaceKey);
        // A card selected and its space a target (a Move onto an occupied space): the space, unless this card is also a
        // target of the selected one, then a choice of the two (owner, 2026-12-04: a click to Move kept selecting the
        // card standing there instead).
        if (pick?.selected && spaceTarget && pick.targets.has(key)) pick.onKeys ? pick.onKeys([key, spaceKey!]) : pick.onKey(key);
        else if (pick?.selected && spaceTarget) pick.onKey(spaceKey!);
        else if (live) pick!.onKey(key);
        else if (spaceTarget) pick!.onKey(spaceKey!);
        else onInspect(inst.cardId);
      }}
      title={hidden ? "Face-down card" : `${c.label ?? c.name} (${slotName(inst)}: ${hearts} hearts, Power ${power})${pick?.why?.has(key) ? ` (${pick.why.get(key)})` : ""}`}
      data-key={key}
      data-kind="marker"
      style={{ height: `${size}%`, ["--pf" as string]: `min(${(size * 0.26).toFixed(1)}cqh, 6.6cqw)` }}
      className={`group pointer-events-auto relative flex shrink-0 items-stretch leading-none transition-[transform,margin] duration-150 hover:z-40 hover:scale-[1.8] ${
        upright ? "rotate-180" : ""
      } ${lit ? "nn-lit z-40 scale-[1.35]" : ""}`}
    >
      {/* The face, clean and square (owner, 2026-12-05: "the overlay shouldn't block the art"). */}
      <span className={`relative block aspect-square h-full overflow-hidden rounded-[5px] border-2 shadow-[1px_1px_0_#000] ${inst.owner === 0 ? "border-sky-300 bg-[#10305a]" : "border-red-400 bg-[#5a1020]"} ${ring(key, pick, focus)}`}>
        {c.art && !hidden ? <img src={faceImage(c)} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" /> : <CardBack />}
        {pick?.why?.has(key) && <WhyNot text={pick.why.get(key)!} small />}
      </span>
      {/* Its plate, outside the face (owner, 2026-12-05: "clean up the pip overlay so it's easier to read, and move it
          outside the picture frame so it doesn't block the face"): slot, hearts, Power. */}
      {!hidden && (
        <span
          className={`${stats ? "flex" : "pointer-events-none absolute left-1/2 top-full z-10 mt-[1px] hidden -translate-x-1/2 group-hover:flex"} shrink-0 flex-col justify-center gap-[2px] whitespace-nowrap rounded-r-[4px] border-y-2 border-r-2 bg-[#0b1024]/95 px-[3px] font-['Press_Start_2P',monospace] text-[length:var(--pf)] leading-none text-white shadow-[1px_1px_0_#000] ${
            inst.owner === 0 ? "border-sky-300" : "border-red-400"
          } ${stats ? "" : "rounded-[4px] border-l-2"}`}
        >
          <span className={inst.owner === 0 ? "text-sky-200" : "text-red-200"}>{slotName(inst)}</span>
          {hearts !== null && <span className={hearts < stat(state, inst, "hearts") ? "text-[#ff8fa3]" : "text-[#ffd0da]"}>♥{hearts}</span>}
          {power > 0 && <span className="text-[#ffe14d]"><Sword />{power}</span>}
        </span>
      )}
      <Marks id={inst.id} fx={fx} upright={false} />
    </button>
  );
}

/**
 * One explorer's playmat. `flipped` turns it to face the far seat; card faces and labels on it are
 * turned back so they still read the right way up.
 *
 * On each Sector the left half is the mat owner's Party lane (they walk it from the Entrance upward,
 * S5 to S1) and the right half is the mat owner's Nomster lane, where the enemy Party walks down
 * (S1 to S5). Each half has as many spaces as the Sector card prints.
 */
export function Playmat({
  state,
  owner,
  flipped,
  onInspect,
  pick,
  fx,
  focus,
}: {
  state: GameState;
  owner: 0 | 1;
  flipped: boolean;
  onInspect: (id: string) => void;
  pick?: Pick;
  fx?: Fx[];
  focus?: Set<string>;
}) {
  const p = state.players[owner]!;
  const enemy = (owner ^ 1) as 0 | 1;
  const bodies = state.inst.filter((i) => i.loc === "party" || i.loc === "nomster" || i.loc === "boss");
  const mine = bodies.filter((i) => i.owner === owner);
  const on = (lane: 0 | 1, space: number) => bodies.filter((b) => laneOf(b) === lane && b.space === space);
  const ownLane = laneSectors(state, owner);
  const nomLane = laneSectors(state, enemy);
  const up = flipped;
  const hover = useContext(HoverCard);

  return (
    <div
      className={`relative aspect-[823/487] w-full select-none overflow-hidden rounded-[12px] bg-[#0b1024] ${flipped ? "rotate-180" : ""}`}
      aria-label={`${p.name}'s playmat`}
    >
      {/* The printed mat as a soft background (its slots are drawn by the table, a little smaller, to widen the Lanes). */}
      <div aria-hidden className="pointer-events-none absolute inset-[-2%] bg-cover bg-center blur-[3px] brightness-[0.38] saturate-[1.2]" style={{ backgroundImage: "url(/playmat.webp)" }} />
      {[
        ...PARTY.map((b, k) => ({ b, label: `P${k + 1}` })),
        ...ITEMS.map((b) => ({ b, label: "ITEMS" })),
        ...NOMSTER.map((b, k) => ({ b, label: `N${k + 1}` })),
        { b: BOSS, label: "BOSS" },
        { b: DECK, label: "DECK" },
        { b: DISCARD, label: "DISCARD" },
        { b: ENTRANCE, label: "ENTRANCE" },
      ].map(({ b, label }, k) => (
        <div key={`frame${k}`} aria-hidden className="pointer-events-none absolute flex items-end justify-end rounded-[6px] border-2 border-dashed border-white/20 bg-black/25 p-[3px]" style={at(b)}>
          <span className={`font-['Press_Start_2P',monospace] text-[clamp(5px,0.55vw,9px)] text-white/40 ${flipped ? "rotate-180" : ""}`}>{label}</span>
        </div>
      ))}
      {PARTY.map((box, n) => {
        const body = mine.find((i) => i.loc === "party" && i.slot === n);
        const gear = body?.gear ?? [];
        return (
          <div key={`p${n}`}>
            <div className="absolute p-[0.3%] [container-type:size]" style={at(box)}>
              {body ? (
                <SlotCard inst={body} state={state} upright={up} onInspect={onInspect} pick={pick} fx={fx} focus={focus} />
              ) : (
                owner === state.active &&
                pick?.targets.has(`slot:party:${n}`) && (
                  <button
                    type="button"
                    data-key={`slot:party:${n}`}
                    onClick={() => pick.onKey(`slot:party:${n}`)}
                    className="h-full w-full animate-pulse rounded-[6px] border-2 border-dashed border-amber-300 bg-amber-300/15 text-[clamp(7px,1.1vw,12px)] font-semibold text-amber-200"
                  >
                    <span className={up ? "inline-block rotate-180" : ""}>Call here</span>
                  </button>
                )
              )}
            </div>
            <div className="absolute flex items-center gap-[2%] p-[0.6%]" style={at(ITEMS[n]!)}>
              {gear.map((g) => {
                const c = CARD_BY_ID[g.cardId];
                if (!c) return null;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onInspect(g.cardId)}
                    title={`${c.label ?? c.name} (${g.role})`}
                    className={`relative h-full overflow-hidden rounded-[4px] border ${g.role === "packed" ? "border-dashed border-muted opacity-60" : g.role === "hex" ? "border-danger" : "border-line"} ${up ? "rotate-180" : ""}`}
                  >
                    <span className="relative block aspect-[5/7] h-full"><FullArt src={cardImage(c, "art")} alt={c.label ?? c.name} /></span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Each Sector's band: its Party Lane spaces, the Sector and its Nomster Lane spaces in one frame of its region's
          colours, with its number on both Lanes (owner, 2026-12-05: "unclear who's in what sector"). */}
      {p.sectors.map((sid, index) => {
        const look = bandLook(sid);
        return (
          <div
            key={`band${index}`}
            aria-hidden
            className="pointer-events-none absolute rounded-[7px] border-2 shadow-[inset_0_0_10px_rgba(0,0,0,0.65),0_0_0_1px_#000]"
            style={{ ...at(BAND[index]!), backgroundImage: look.background, borderColor: look.accent }}
          >
            {(["left-[0.6%]", "right-[0.6%]"] as const).map((side) => (
              <span
                key={side}
                className={`absolute ${side} ${up ? "bottom-0 translate-y-1/2 rotate-180" : "top-0 -translate-y-1/2"} z-[1] rounded-[2px] border border-black px-[2px] font-['Press_Start_2P',monospace] text-[clamp(4px,0.42vw,7px)] leading-[1.3] text-black`}
                style={{ background: look.accent }}
              >
                S{index + 1}
              </span>
            ))}
          </div>
        );
      })}
      {p.sectors.map((sid, index) => {
        const box = SECTOR[index];
        if (!box) return null;
        const c = CARD_BY_ID[sid];
        return (
          <div key={`s${index}`} className="absolute" style={at(box)}>
            <button
              type="button"
              onClick={() => {
                const key = `sector:${owner}:${index}`;
                if (pick && (pick.sources.has(key) || pick.targets.has(key))) pick.onKey(key);
                else onInspect(sid);
              }}
              title={`${c?.label ?? c?.name ?? ""}${state.stage === 1 ? " (Sector effects are off in Basics)" : ""}`}
              onMouseEnter={() => hover(c && c.virtual !== "hidden" ? sid : null)}
              onMouseLeave={() => hover(null)}
              data-key={`sector:${owner}:${index}`}
              className={`absolute inset-0 overflow-hidden rounded-[4px] ${ring(`sector:${owner}:${index}`, pick)}`}
            >
              {c?.virtual === "hidden" ? (
                <span className="absolute inset-[6%] block overflow-hidden rounded-[4px]">
                  <CardBack />
                </span>
              ) : c && (
                <img
                  src={cardImage(c, "sm")}
                  alt={c.label ?? c.name}
                  draggable={false}
                  // Basics (rules stage 1): a Sector is only its spaces, its effect off: drawn faded.
                  className={`absolute left-1/2 top-1/2 aspect-[5/7] w-[71.43%] max-w-none -translate-x-1/2 -translate-y-1/2 ${state.stage === 1 ? "opacity-35 grayscale" : ""} ${up ? "rotate-90" : "-rotate-90"}`}
                />
              )}
            </button>
            {/* Which Sector it is, in a corner, so the whole face stays in view (its printed name is on it). */}
            <span className={`pointer-events-none absolute z-[1] rounded-[3px] bg-[#0f1730]/90 px-[3px] text-[clamp(6px,0.58vw,10px)] font-semibold leading-[1.2] text-[#f4ead2] ${up ? "bottom-[2%] right-[2%] rotate-180" : "left-[2%] top-[2%]"}`}>
              S{index + 1}
            </span>
            {/* Relics lie under the Sector (rulebook p.11): shown between the two Lanes. */}
            <div className="pointer-events-none absolute inset-x-[10%] bottom-[4%] flex flex-col items-center gap-[4%]">
              {state.inst
                .filter((r) => r.loc === "relic" && r.sector?.owner === owner && r.sector.index === index)
                .map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    data-relic={r.id}
                    data-key={`inst:${r.id}`}
                    data-kind="marker"
                    onClick={() => {
                      const key = `inst:${r.id}`;
                      if (pick && (pick.sources.has(key) || pick.targets.has(key))) pick.onKey(key);
                      else onInspect(r.cardId);
                    }}
                    title={`${card(r.cardId).name} (Relic, ${state.players[r.owner]!.name})`}
                    className={`pointer-events-auto relative rounded-[3px] px-[3px] text-[clamp(6px,0.9vw,10px)] font-semibold leading-tight tabular-nums shadow ${
                      r.owner === 0 ? "bg-accent text-accent-fg" : "bg-danger text-fg"
                    } ${up ? "rotate-180" : ""} ${ring(`inst:${r.id}`, pick, focus)}`}
                  >
                    R {heartsLeft(state, r)}♥
                    <Marks id={r.id} fx={fx} upright={false} />
                  </button>
                ))}
            </div>
          </div>
        );
      })}
      {/* The Lanes' spaces, beside their Sectors. */}
      {p.sectors.map((_, index) => {
        const own = ownLane.find((x) => x.owner === owner && x.index === index);
        const nom = nomLane.find((x) => x.owner === owner && x.index === index);
        // Party Lane: walking order runs bottom to top. Nomster Lane: top to bottom.
        const partySpaces = own ? Array.from({ length: own.spaces }, (_, j) => own.first + j).reverse() : [];
        const nomSpaces = nom ? Array.from({ length: nom.spaces }, (_, j) => nom.first + j) : [];
        return (
          <div key={`l${index}`}>
            {[
              { spaces: partySpaces, lane: owner, box: LANE_PARTY[index]!, side: "p" },
              { spaces: nomSpaces, lane: enemy, box: LANE_NOM[index]!, side: "n" },
            ].map(({ spaces, lane, box, side }) => (
              <div key={side} style={at(box)} className="pointer-events-none absolute flex flex-col gap-[3px] p-[3px]">
                {spaces.map((sp, j, all) => {
                  const key = `space:${lane}:${sp}`;
                  const target = pick?.targets.has(key);
                  const here = on(lane as 0 | 1, sp);
                  const lay = stretchLayout(all.map((x) => on(lane as 0 | 1, x).length))[j]!;
                  return (
                    <div
                      key={sp}
                      data-space={`${lane}:${sp}`}
                      data-key={key}
                      onClick={target ? () => pick!.onKey(key) : undefined}
                      style={{ flex: `${lay.grow} 1 0`, containerType: "size" }}
                      className={`relative flex min-h-0 flex-wrap content-center items-center justify-center gap-[1px] rounded-[4px] border hover:z-30 ${
                        target ? "pointer-events-auto cursor-pointer animate-pulse border-2 border-amber-200 bg-amber-300/80 shadow-[0_0_10px_rgba(252,211,77,0.9)]" : "border-white/35 bg-black/25"
                      }`}
                    >
                      {here.map((b) => (
                        <Marker key={b.id} inst={b} state={state} upright={up} pick={pick} fx={fx} focus={focus} onInspect={onInspect} spaceKey={key} size={lay.size} stats={lay.stats} />
                      ))}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        );
      })}

      <div
        className={`absolute flex items-center justify-center gap-[2%] rounded-[3px] ${pick?.targets.has(`space:${owner}:-1`) ? "animate-pulse cursor-pointer bg-amber-300/40" : ""}`}
        style={{ ...at(ENTRANCE), containerType: "size" }}
        data-space={`${owner}:-1`}
        data-key={`space:${owner}:-1`}
        onClick={pick?.targets.has(`space:${owner}:-1`) ? () => pick.onKey(`space:${owner}:-1`) : undefined}
      >
        {on(owner, -1).map((b) => (
          <Marker key={b.id} inst={b} state={state} upright={up} pick={pick} fx={fx} focus={focus} onInspect={onInspect} spaceKey={`space:${owner}:-1`} />
        ))}
      </div>

      {NOMSTER.map((box, n) => {
        const body = mine.find((i) => i.loc === "nomster" && i.slot === n);
        return (
          <div key={`n${n}`} className="absolute p-[0.3%] [container-type:size]" style={at(box)}>
            {body && <SlotCard inst={body} state={state} upright={up} onInspect={onInspect} pick={pick} fx={fx} focus={focus} />}
          </div>
        );
      })}

      <div className="absolute p-[0.3%] [container-type:size]" style={at(BOSS)}>
        {mine
          .filter((i) => i.loc === "boss")
          .map((b) => (
            <SlotCard key={b.id} inst={b} state={state} upright={up} onInspect={onInspect} pick={pick} fx={fx} focus={focus} />
          ))}
      </div>
      {[
        { box: DECK, n: p.deck.length, label: "deck" },
        { box: DISCARD, n: p.discard.length, label: "discard" },
      ].map(({ box, n, label }) => (
        <div key={label} className="absolute flex items-center justify-center" style={at(box)}>
          <span className={`rounded-[4px] bg-bg/80 px-1 text-[clamp(8px,1.2vw,13px)] tabular-nums ${up ? "rotate-180" : ""}`}>
            {n} {label}
          </span>
        </div>
      ))}
    </div>
  );
}
