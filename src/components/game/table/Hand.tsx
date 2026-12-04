/** The human's hand, fanned along the bottom of the table: cards that can be played glow; a tap selects one. */
import { HoverCard } from "@/components/game/Playmat";
import { CARD_BY_ID, cardImage } from "@/data/cards";
import { useContext } from "react";

export function Hand({
  cards,
  sources,
  selected,
  onKey,
  onInspect,
}: {
  cards: string[];
  sources: Set<string>;
  selected: string | null;
  onKey: (key: string) => void;
  onInspect: (cardId: string) => void;
}) {
  const n = cards.length;
  const hover = useContext(HoverCard);
  return (
    <div className="relative flex h-full items-end justify-center px-2" aria-label="Your hand">
      {cards.map((id, k) => {
        // A key that stays with the card while others come and go, so only a new card is dealt in.
        const copy = cards.slice(0, k).filter((x) => x === id).length;
        const c = CARD_BY_ID[id];
        if (!c) return null;
        const key = `hand:${id}`;
        const live = sources.has(key);
        const sel = selected === key;
        // A gentle fan: cards lean out from the middle and overlap more as the hand grows.
        const mid = (n - 1) / 2;
        const tilt = n > 1 ? ((k - mid) / Math.max(mid, 1)) * Math.min(10, n * 1.2) : 0;
        return (
          <button
            key={`${id}#${copy}`}
            type="button"
            title={c.label ?? c.name}
            data-key={key}
            data-kind="card"
            onClick={() => (live ? onKey(key) : onInspect(id))}
            onMouseEnter={() => hover(id)}
            onMouseLeave={() => hover(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              onInspect(id);
            }}
            style={{ transform: `rotate(${tilt}deg) translateY(${sel ? -28 : Math.abs(tilt) * 0.9}px)`, marginLeft: k ? `clamp(-46px, ${-(n - 6) * 4}px, 2px)` : 0, zIndex: sel ? 50 : k }}
            className={`group relative aspect-[5/7] w-[clamp(64px,9vw,118px)] shrink-0 origin-bottom animate-[nn-deal_0.4s_ease-out] rounded-[8px] shadow-xl transition-transform duration-150 hover:z-40 hover:!-translate-y-6 hover:scale-110 ${
              sel ? "ring-[3px] ring-sky-300" : live ? "ring-2 ring-emerald-400" : "brightness-[0.8]"
            }`}
          >
            {/* The illustration, the name and the cost; the whole face is in the sidebar (and the pop-up). */}
            <span className="flex h-full w-full flex-col overflow-hidden rounded-[8px] border-2 border-[#f3973a] bg-[#0f1730]">
              <img src={cardImage(c, "art")} alt={c.label ?? c.name} draggable={false} className="min-h-0 w-full flex-1 object-cover" />
              <span className="flex items-center gap-1 bg-[#0f1730] px-1 py-[3px]">
                {(c.callingCost ?? c.dp) != null && (
                  <span className={`flex h-[1.4em] min-w-[1.4em] shrink-0 items-center justify-center rounded-full font-['Press_Start_2P',monospace] text-[clamp(6px,0.6vw,8px)] text-black ${c.type === "nomster" ? "bg-[#ff6b6b]" : "bg-[#8bd448]"}`}>{c.callingCost ?? c.dp}</span>
                )}
                <span className="truncate text-left font-['Press_Start_2P',monospace] text-[clamp(5px,0.55vw,7px)] leading-tight text-[#f4ead2]">{c.label ?? c.name}</span>
              </span>
            </span>
          </button>
        );
      })}
      {n === 0 && <p className="pb-6 text-sm text-muted">No cards in hand.</p>}
    </div>
  );
}
