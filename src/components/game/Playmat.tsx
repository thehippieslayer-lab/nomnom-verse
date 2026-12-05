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
import { createContext, useContext } from "react";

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
 * The official playmat (public/playmat.webp, 823×487). Boxes are [x, y, w, h] in the image's pixels,
 * seen from the mat owner's seat. Rulebook p.5: Party slots and their Items on the left, the five
 * Sectors down the middle with the Entrance under S5, Nomster slots, Boss, Deck and Discard on the right.
 */
const W = 823;
const H = 487;
type Box = readonly [number, number, number, number];
// Measured on the image: card slots are 83×117 on a 101 px column pitch and a 166 px row pitch.
const ROWS = [16, 182, 348] as const;
const SLOT_W = 83;
const SLOT_H = 117;
const ITEMS: Box[] = ROWS.map((y) => [23, y, 178, SLOT_H] as const);
const PARTY: Box[] = ROWS.map((y) => [221, y, SLOT_W, SLOT_H] as const);
const SECTOR_Y = [8, 97, 185, 273, 361] as const;
/**
 * The Sector cards stand narrower than the mat prints them, so each Lane has a strip of its own beside them (owner,
 * 2026-12-05: "don't stack the character pips on top of the Sectors, put them to the side, that's the lane area"): the
 * mat owner's Party Lane on the left, their Nomster Lane (where the enemy Party walks) on the right, each space level
 * with its Sector.
 */
// A Sector lies sideways and shows its whole face (owner, 2026-12-05: "don't crop sectors down, keep them full card
// face"): 112 wide by 80 tall is a card on its side; the Lanes either side take the rest.
const SECTOR: Box[] = SECTOR_Y.map((y) => [354, y, 112, 80] as const);
const LANE_PARTY: Box[] = SECTOR_Y.map((y) => [308, y, 43, 80] as const);
const LANE_NOM: Box[] = SECTOR_Y.map((y) => [469, y, 44, 80] as const);
/** The whole length of each Lane strip, behind its spaces. */
const STRIP_TOP = 4;
const STRIP_BOTTOM = 474;
const ENTRANCE: Box = [352, 448, 116, 24];
/** N1–N6: N1 N3 N5 across the top row, N2 N4 N6 under them. */
const NOMSTER: Box[] = [517, 618, 719].flatMap((x) => [ROWS[0], ROWS[1]].map((y) => [x, y, SLOT_W, SLOT_H] as const));
const BOSS: Box = [517, ROWS[2], SLOT_W, SLOT_H];
const DECK: Box = [618, ROWS[2], SLOT_W, SLOT_H];
const DISCARD: Box = [719, ROWS[2], SLOT_W, SLOT_H];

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
        <span key={k} className={`block aspect-square w-[clamp(4px,0.55vw,8px)] border border-black ${k < left ? "bg-[#8bd448] shadow-[0_0_4px_rgba(139,212,72,0.9)]" : "bg-white/15"}`} />
      ))}
    </span>
  );
}

/** A card standing in its slot: its face, with hearts, AP, level, genes and its state marked cleanly over it. */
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
  return (
    <button
      type="button"
      onMouseEnter={() => hover(hidden ? null : inst.cardId)}
      onMouseLeave={() => hover(null)}
      onClick={() => (live ? pick!.onKey(key) : onInspect(inst.cardId))}
      title={hidden ? "Face-down card" : `${c.label ?? c.name}${pick?.why?.has(key) ? ` (${pick.why.get(key)})` : ""}`}
      data-inst={inst.id}
      data-key={key}
      data-kind="card"
      className={`relative h-full w-full rounded-[6px] border-2 transition-transform ${inst.owner === 0 ? "border-sky-200/80" : "border-red-300/80"} ${upright ? "rotate-180" : ""} ${ring(key, pick, focus)}`}
    >
      {/* A Resting card turns sideways, as on the table (tapped); it straightens when it wakes. */}
      <span
        className={`absolute inset-0 overflow-hidden rounded-[4px] ${inst.resting ? "brightness-[0.55] saturate-50" : ""}`}
        style={{ transform: inst.resting ? "rotate(90deg) scale(0.7)" : "none", transition: "transform 320ms ease, filter 320ms" }}
      >
        {hidden ? (
          <CardBack />
        ) : (
          <>
            <img src={cardImage(c, "art")} alt={c.label ?? c.name} draggable={false} className="h-full w-full object-cover" />
            {/* Its name: the picture is the illustration only; the whole face is in the sidebar. */}
            <span className="absolute inset-x-0 top-0 truncate bg-[#0f1730]/85 px-[3px] py-[1px] text-center font-['Press_Start_2P',monospace] text-[clamp(4px,0.5vw,7px)] leading-tight text-[#f4ead2]">{c.label ?? c.name}</span>
          </>
        )}
      </span>
      {!hidden && (
        <>
          {/* Hearts and damage, big enough to read at a glance (owner, 2026-12-05: "I can't tell how many hearts a unit
              has or how much damage it does"): the hearts left in a heart, "of" the maximum when hurt, and its Power. */}
          <span
            className="absolute -bottom-[8%] -left-[10%] z-[1] flex aspect-[9/8] w-[56%] items-center justify-center font-['Press_Start_2P',monospace] leading-none text-white [filter:drop-shadow(1px_1px_0_#000)_drop-shadow(-1px_-1px_0_#000)]"
            title={`${left} of ${max} hearts`}
          >
            <PixelHeart hurt={hurt} />
            <span className="relative -mt-[12%] text-[clamp(8px,1.15vw,15px)] [text-shadow:1px_1px_0_#000]">{left}</span>
          </span>
          <span className="absolute -bottom-[4%] left-[42%] z-[1] flex flex-col items-start gap-[1px] font-['Press_Start_2P',monospace] leading-none">
            {hurt && (
              <span className="bg-black/85 px-[2px] py-[1px] text-[clamp(5px,0.6vw,8px)] text-[#ffb3c1]" title={`${left} of ${max} hearts`}>
                /{max}♥
              </span>
            )}
            {power > 0 && (
              <span className="border border-black bg-[#ffe14d] px-[3px] py-[2px] text-[clamp(6px,0.8vw,10px)] text-black shadow-[1px_1px_0_#000]" title={`Power ${power}: the damage its Attack deals`}>
                <Sword />{power}
              </span>
            )}
          </span>
          {/* AP pips. */}
          <span className="absolute -bottom-[3%] right-[3%] rounded-full bg-black/85 px-[4px] py-[2px] shadow">
            <Pips left={inst.ap} max={apMax} />
          </span>
          {inst.level > 0 && (
            <span key={`lv${inst.level}`} className="absolute -right-[7%] -top-[5%] flex aspect-square w-[30%] animate-[nn-pop_0.6s_ease-out] items-center justify-center border-2 border-black bg-[#f3973a] font-['Press_Start_2P',monospace] text-[clamp(5px,0.75vw,9px)] text-black shadow-[2px_2px_0_#000]" title={`Level ${inst.level}`}>
              {inst.level}
            </span>
          )}
          {gs.length > 0 && (
            <span className="absolute left-[3%] top-[14%] flex flex-col gap-[2px]">
              {gs.slice(0, 4).map((g) => {
                const url = geneIcon(g);
                return url ? <img key={g} src={url} alt={g} title={GENE_RULE.get(g)?.name ?? g} className="aspect-square w-[clamp(8px,1.1vw,14px)] rounded-full bg-white/90 p-[1px] shadow" draggable={false} /> : null;
              })}
            </span>
          )}
        </>
      )}
      {status && (
        <span className="absolute inset-x-[-4%] top-1/2 -translate-y-1/2 -rotate-12 border-y-2 border-[#f3973a] bg-[#0f1730]/90 py-[2px] text-center font-['Press_Start_2P',monospace] text-[clamp(4px,0.6vw,8px)] uppercase text-[#ffe14d] shadow">
          {status}
        </span>
      )}
      {pick?.why?.has(key) && <WhyNot text={pick.why.get(key)!} />}
      <Marks id={inst.id} fx={fx} upright={false} />
    </button>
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

/**
 * A Lane's background: each Sector's stretch in its region's colours (ground over sky), blending into the next across
 * the gap between them, and a faint texture of the land; before the reveal, plain.
 */
function laneBackground(sectors: string[]): string {
  const span = STRIP_BOTTOM - STRIP_TOP;
  const stops: string[] = [];
  sectors.forEach((sid, k) => {
    const c = CARD_BY_ID[sid];
    const r = c && c.virtual !== "hidden" ? REGION.get(regionOfSynergy(c.synergy) ?? "city") : undefined;
    const ground = r ? r.colours.ground : "#1a2240";
    const sky = r ? r.colours.sky : "#10162c";
    const accent = r ? r.colours.accent : "#3a4a8a";
    const y0 = ((SECTOR_Y[k]! + 10 - STRIP_TOP) / span) * 100;
    const y1 = ((SECTOR_Y[k]! + 70 - STRIP_TOP) / span) * 100;
    const mid = (y0 + y1) / 2;
    // Sky above, the region's own colour glowing through the middle, its ground below; the gaps between Sectors blend.
    stops.push(
      `${sky} ${y0.toFixed(1)}%`,
      `color-mix(in srgb, ${accent} 38%, ${sky}) ${mid.toFixed(1)}%`,
      `color-mix(in srgb, ${ground} 80%, ${accent}) ${y1.toFixed(1)}%`,
    );
  });
  return `repeating-linear-gradient(135deg, rgba(255,255,255,0.05) 0 3px, transparent 3px 9px), linear-gradient(to bottom, ${stops.join(", ")})`;
}

/** A location marker on a Sector space: whose card and which slot it stands for. */
function Marker({ inst, state, upright, pick, fx, focus, onInspect, spaceKey }: { inst: Inst; state: GameState; upright: boolean; pick?: Pick; fx?: Fx[]; focus?: Set<string>; onInspect: (id: string) => void; spaceKey?: string }) {
  const key = `inst:${inst.id}`;
  const live = pick && (pick.sources.has(key) || pick.targets.has(key));
  const c = card(inst.cardId);
  const hover = useContext(HoverCard);
  const hearts = c.virtual === "hidden" ? null : heartsLeft(state, inst);
  const power = c.virtual === "hidden" ? 0 : stat(state, inst, "power");
  return (
    <button
      type="button"
      onMouseEnter={() => hover(c.virtual === "hidden" ? null : inst.cardId)}
      onMouseLeave={() => hover(null)}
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
      title={c.virtual === "hidden" ? "Face-down card" : `${c.label ?? c.name}${pick?.why?.has(key) ? ` (${pick.why.get(key)})` : ""}`}
      data-key={key}
      data-kind="marker"
      className={`pointer-events-auto relative flex aspect-square h-full max-h-full min-h-[18px] max-w-full items-center justify-center overflow-hidden rounded-[5px] border-2 border-black/70 transition-transform duration-100 hover:z-30 hover:scale-[1.9] text-[clamp(8px,1vw,12px)] font-semibold leading-none shadow ${
        inst.owner === 0 ? "bg-accent text-accent-fg" : "bg-danger text-fg"
      } ${upright ? "rotate-180" : ""} ${ring(key, pick, focus)}`}
    >
      {c.art && c.virtual !== "hidden" ? <img src={faceImage(c)} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" /> : null}
      {/* Which slot it stands for, in a corner, off the face. */}
      <span className="absolute left-0 top-0 rounded-br-[3px] bg-black/70 px-[2px] text-[clamp(5px,0.5vw,8px)] leading-tight text-white">{slotName(inst)}</span>
      {c.virtual !== "hidden" && hearts !== null && (
        <span className="absolute inset-x-0 bottom-0 flex justify-between bg-black/75 px-[1px] font-['Press_Start_2P',monospace] text-[clamp(4px,0.45vw,7px)] leading-[1.3] text-white" title={`${hearts} hearts, Power ${power}`}>
          <span className="text-[#ff8fa3]">{hearts}♥</span>
          {power > 0 && <span className="text-[#ffe14d]"><Sword />{power}</span>}
        </span>
      )}
      {pick?.why?.has(key) && <WhyNot text={pick.why.get(key)!} small />}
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
      className={`relative aspect-[823/487] w-full select-none overflow-hidden rounded-[12px] bg-cover bg-center ${flipped ? "rotate-180" : ""}`}
      // The mat's art is loud: a dark wash over it lets the cards in play stand out (the slots' labels still read).
      style={{ backgroundImage: "linear-gradient(rgba(8,12,30,0.58), rgba(8,12,30,0.58)), url(/playmat.webp)" }}
      aria-label={`${p.name}'s playmat`}
    >
      {PARTY.map((box, n) => {
        const body = mine.find((i) => i.loc === "party" && i.slot === n);
        const gear = body?.gear ?? [];
        return (
          <div key={`p${n}`}>
            <div className="absolute p-[0.3%]" style={at(box)}>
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
                    <img src={cardImage(c, "art")} alt={c.label ?? c.name} draggable={false} className="aspect-[5/7] h-full w-auto object-cover" />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* The Lane strips: each stretch takes the look of its Sector's region and blends into the next, like the landscape
          changing along the road (owner, 2026-12-05). */}
      {([
        [308, 43],
        [469, 44],
      ] as const).map(([x, w]) => (
        <div
          key={x}
          aria-hidden
          className="pointer-events-none absolute rounded-[6px] shadow-[inset_0_0_8px_rgba(0,0,0,0.6)]"
          style={{ ...at([x, STRIP_TOP, w, STRIP_BOTTOM - STRIP_TOP]), backgroundImage: laneBackground(p.sectors) }}
        />
      ))}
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
                {spaces.map((sp) => {
                  const key = `space:${lane}:${sp}`;
                  const target = pick?.targets.has(key);
                  return (
                    <div
                      key={sp}
                      data-space={`${lane}:${sp}`}
                      data-key={key}
                      onClick={target ? () => pick!.onKey(key) : undefined}
                      className={`flex min-h-0 flex-1 items-center justify-center gap-[4%] rounded-[4px] border ${
                        target ? "pointer-events-auto cursor-pointer animate-pulse border-2 border-amber-200 bg-amber-300/80 shadow-[0_0_10px_rgba(252,211,77,0.9)]" : "border-white/35 bg-black/15"
                      }`}
                    >
                      {on(lane as 0 | 1, sp).map((b) => (
                        <Marker key={b.id} inst={b} state={state} upright={up} pick={pick} fx={fx} focus={focus} onInspect={onInspect} spaceKey={key} />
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
        style={at(ENTRANCE)}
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
          <div key={`n${n}`} className="absolute p-[0.3%]" style={at(box)}>
            {body && <SlotCard inst={body} state={state} upright={up} onInspect={onInspect} pick={pick} fx={fx} focus={focus} />}
          </div>
        );
      })}

      <div className="absolute p-[0.3%]" style={at(BOSS)}>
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
