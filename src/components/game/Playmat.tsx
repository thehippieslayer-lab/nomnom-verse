import { CARD_BY_ID, card } from "@/data/cards";
import { laneOf, laneSectors } from "@/engine/board";
import { heartsLeft } from "@/engine/engine";
import type { GameState, Inst } from "@/engine/types";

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
const SECTOR: Box[] = [8, 97, 185, 273, 361].map((y) => [352, y, 116, 80] as const);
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

/** A card standing in its slot: face, hearts left, AP, and its state. */
function SlotCard({ inst, state, upright, onInspect }: { inst: Inst; state: GameState; upright: boolean; onInspect: (id: string) => void }) {
  const c = card(inst.cardId);
  return (
    <button
      type="button"
      onClick={() => onInspect(inst.cardId)}
      title={c.label ?? c.name}
      className={`relative h-full w-full overflow-hidden rounded-[6px] border-2 ${inst.owner === 0 ? "border-accent" : "border-danger"} ${upright ? "rotate-180" : ""} ${inst.resting ? "opacity-70" : ""}`}
    >
      <img src={c.art} alt={c.label ?? c.name} draggable={false} className="h-full w-full object-cover" />
      <span className="absolute inset-x-0 bottom-0 bg-bg/85 px-0.5 text-[clamp(7px,1.1vw,11px)] leading-tight tabular-nums">
        {heartsLeft(state, inst)}♥ {inst.ap}AP{inst.resting ? " rest" : ""}
        {inst.stunned ? " stun" : ""}
      </span>
    </button>
  );
}

/** A location marker on a Sector space: whose card and which slot it stands for. */
function Marker({ inst, upright }: { inst: Inst; upright: boolean }) {
  return (
    <span
      title={card(inst.cardId).label ?? card(inst.cardId).name}
      className={`flex aspect-square h-full max-h-[22px] min-h-[12px] items-center justify-center rounded-[4px] text-[clamp(6px,0.9vw,10px)] font-semibold leading-none shadow ${
        inst.owner === 0 ? "bg-accent text-accent-fg" : "bg-danger text-fg"
      } ${upright ? "rotate-180" : ""}`}
    >
      {slotName(inst)}
    </span>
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
}: {
  state: GameState;
  owner: 0 | 1;
  flipped: boolean;
  onInspect: (id: string) => void;
}) {
  const p = state.players[owner]!;
  const enemy = (owner ^ 1) as 0 | 1;
  const bodies = state.inst.filter((i) => i.loc === "party" || i.loc === "nomster" || i.loc === "boss");
  const mine = bodies.filter((i) => i.owner === owner);
  const on = (lane: 0 | 1, space: number) => bodies.filter((b) => laneOf(b) === lane && b.space === space);
  const ownLane = laneSectors(state, owner);
  const nomLane = laneSectors(state, enemy);
  const up = flipped;

  return (
    <div
      className={`relative aspect-[823/487] w-full select-none overflow-hidden rounded-[12px] bg-cover bg-center ${flipped ? "rotate-180" : ""}`}
      style={{ backgroundImage: "url(/playmat.webp)" }}
      aria-label={`${p.name}'s playmat`}
    >
      {PARTY.map((box, n) => {
        const body = mine.find((i) => i.loc === "party" && i.slot === n);
        const gear = body?.gear ?? [];
        return (
          <div key={`p${n}`}>
            <div className="absolute p-[0.3%]" style={at(box)}>
              {body && <SlotCard inst={body} state={state} upright={up} onInspect={onInspect} />}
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
                    <img src={c.art} alt={c.label ?? c.name} draggable={false} className="h-full w-auto object-cover" />
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {p.sectors.map((sid, index) => {
        const box = SECTOR[index];
        if (!box) return null;
        const own = ownLane.find((x) => x.owner === owner && x.index === index);
        const nom = nomLane.find((x) => x.owner === owner && x.index === index);
        const n = own?.spaces ?? 1;
        // Party half: walking order runs bottom to top. Nomster half: top to bottom.
        const partySpaces = own ? Array.from({ length: n }, (_, j) => own.first + j).reverse() : [];
        const nomSpaces = nom ? Array.from({ length: nom.spaces }, (_, j) => nom.first + j) : [];
        const c = CARD_BY_ID[sid];
        return (
          <div key={`s${index}`} className="absolute" style={at(box)}>
            <button type="button" onClick={() => onInspect(sid)} title={c?.label ?? c?.name} className="absolute inset-0 overflow-hidden rounded-[4px]">
              {c && (
                <img
                  src={c.art}
                  alt={c.label ?? c.name}
                  draggable={false}
                  className={`absolute left-1/2 top-1/2 aspect-[5/7] w-[69.5%] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-80 ${up ? "rotate-90" : "-rotate-90"}`}
                />
              )}
            </button>
            <span className={`pointer-events-none absolute left-[2%] top-[2%] rounded-[3px] bg-bg/80 px-0.5 text-[clamp(6px,0.9vw,10px)] tabular-nums ${up ? "rotate-180" : ""}`}>
              S{index + 1}
            </span>
            {/* Relics lie under the Sector (rulebook p.11): shown between the two Lanes. */}
            <div className="pointer-events-none absolute inset-x-[34%] bottom-[4%] flex flex-col items-center gap-[4%]">
              {state.inst
                .filter((r) => r.loc === "relic" && r.sector?.owner === owner && r.sector.index === index)
                .map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    data-relic={r.id}
                    onClick={() => onInspect(r.cardId)}
                    title={`${card(r.cardId).name} (Relic, ${state.players[r.owner]!.name})`}
                    className={`pointer-events-auto rounded-[3px] px-[3px] text-[clamp(6px,0.9vw,10px)] font-semibold leading-tight tabular-nums shadow ${
                      r.owner === 0 ? "bg-accent text-accent-fg" : "bg-danger text-fg"
                    } ${up ? "rotate-180" : ""}`}
                  >
                    R {heartsLeft(state, r)}♥
                  </button>
                ))}
            </div>
            {[
              { spaces: partySpaces, lane: owner, side: "left-0" },
              { spaces: nomSpaces, lane: enemy, side: "right-0" },
            ].map(({ spaces, lane, side }) => (
              <div key={side} className={`pointer-events-none absolute ${side} top-0 flex h-full w-[34%] flex-col gap-[3%] p-[3%]`}>
                {spaces.map((sp) => (
                  <div
                    key={sp}
                    data-space={`${lane}:${sp}`}
                    className="flex min-h-0 flex-1 items-center justify-center gap-[4%] rounded-[3px] border border-fg/50 bg-bg/45"
                  >
                    {on(lane as 0 | 1, sp).map((b) => (
                      <Marker key={b.id} inst={b} upright={up} />
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        );
      })}

      <div className="absolute flex items-center justify-center gap-[2%]" style={at(ENTRANCE)} data-space={`${owner}:-1`}>
        {on(owner, -1).map((b) => (
          <Marker key={b.id} inst={b} upright={up} />
        ))}
      </div>

      {NOMSTER.map((box, n) => {
        const body = mine.find((i) => i.loc === "nomster" && i.slot === n);
        return (
          <div key={`n${n}`} className="absolute p-[0.3%]" style={at(box)}>
            {body && <SlotCard inst={body} state={state} upright={up} onInspect={onInspect} />}
          </div>
        );
      })}

      <div className="absolute p-[0.3%]" style={at(BOSS)}>
        {mine
          .filter((i) => i.loc === "boss")
          .map((b) => (
            <SlotCard key={b.id} inst={b} state={state} upright={up} onInspect={onInspect} />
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
