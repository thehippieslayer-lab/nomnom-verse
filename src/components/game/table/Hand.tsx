/** The human's hand, fanned along the bottom of the table: cards that can be played glow; a tap selects one. */
import { HoverCard } from "@/components/game/Playmat";
import { CARD_BY_ID } from "@/data/cards";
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
            <img src={c.art} alt={c.label ?? c.name} draggable={false} className="h-full w-full rounded-[8px] object-cover" />
          </button>
        );
      })}
      {n === 0 && <p className="pb-6 text-sm text-muted">No cards in hand.</p>}
    </div>
  );
}
