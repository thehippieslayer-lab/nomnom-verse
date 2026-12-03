/**
 * The selected card's actions, in a pop-up beside it on the board: the ones that land nowhere as buttons, and a note
 * pointing at the gold targets for the rest. It follows the card if the page moves.
 */
import { Button } from "@/components/ui/button";
import { CARD_BY_ID, card } from "@/data/cards";
import { useEffect, useState } from "react";
import type { Intent } from "./intents";

const W = 220;

function buttonText(i: Intent): string {
  if (i.verb === "Pack item" || i.verb === "Equip item" || i.verb === "Release item") return i.label.replace(/ on .*| from .*/, "");
  return i.verb;
}

export function ActionPopover({
  anchor,
  cardId,
  intents,
  full = false,
  onAct,
  onInspect,
  onCancel,
}: {
  anchor: Element | null;
  cardId: string;
  intents: Intent[];
  /** Two actions land on one target: list them all, by their full names ("Which one?"). */
  full?: boolean;
  onAct: (i: Intent) => void;
  onInspect: () => void;
  onCancel: () => void;
}) {
  const [, redraw] = useState(0);
  useEffect(() => {
    const again = () => redraw((n) => n + 1);
    window.addEventListener("resize", again);
    window.addEventListener("scroll", again, true);
    const t = setInterval(again, 400);
    return () => {
      window.removeEventListener("resize", again);
      window.removeEventListener("scroll", again, true);
      clearInterval(t);
    };
  }, []);
  if (!anchor || !anchor.isConnected) return null;
  const r = anchor.getBoundingClientRect();
  const free = full ? intents : intents.filter((i) => !i.target);
  const aimed = full ? [] : [...new Set(intents.filter((i) => i.target).map((i) => i.verb))];
  // Beside the card, on whichever side has room; above it for a card in hand.
  const inHand = r.top > window.innerHeight * 0.7;
  let left = r.right + 10;
  if (left + W > window.innerWidth - 8) left = Math.max(8, r.left - W - 10);
  const top = inHand ? r.top - 12 : r.top;
  const style: React.CSSProperties = inHand ? { left: Math.min(Math.max(8, r.left + r.width / 2 - W / 2), window.innerWidth - W - 8), bottom: window.innerHeight - top } : { left, top: Math.min(top, window.innerHeight - 260) };
  const c = card(cardId);
  return (
    <div className="fixed z-[35] flex flex-col gap-1 rounded-[12px] border border-sky-300/70 bg-surface/95 p-2 shadow-2xl backdrop-blur" style={{ ...style, width: W }} role="dialog" aria-label={`${c.name}: actions`}>
      <div className="flex items-center gap-2">
        {CARD_BY_ID[cardId]?.art ? (
          <button type="button" onClick={onInspect} title="Read the card">
            <img src={CARD_BY_ID[cardId]!.art} alt="" className="aspect-[5/7] w-10 rounded-[4px] object-cover" />
          </button>
        ) : null}
        <p className="min-w-0 flex-1 text-sm font-medium leading-tight">{c.label ?? c.name}</p>
        <button type="button" onClick={onCancel} className="px-1 text-lg leading-none text-muted" aria-label="Close">
          ×
        </button>
      </div>
      {full && <p className="text-xs text-muted">Which one?</p>}
      {free.map((i, k) => (
        <Button key={k} variant={i.action.type === "release" ? "ghost" : "primary"} className="min-h-9" title={i.label} onClick={() => onAct(i)}>
          {full ? i.label : buttonText(i)}
        </Button>
      ))}
      {aimed.length > 0 && (
        <p className="rounded-[6px] bg-amber-300/15 px-1.5 py-1 text-xs text-amber-200">
          {aimed.join(" / ")}: tap a gold target on the board.
        </p>
      )}
    </div>
  );
}
