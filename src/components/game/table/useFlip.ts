/**
 * T5: cards and markers glide instead of jumping. After each action the board redraws; this remembers where every
 * card and marker (`data-key` with a `data-kind`) sat before, then slides each one that moved from its old place to
 * its new one, and pops in each one that is new (a Call, a Nomster dropped, a card that came into play). The "FLIP"
 * technique: First, Last, Invert, Play. It runs for the AI's actions as for the person's.
 */
import { useLayoutEffect, useRef } from "react";

const SLIDE_MS = 380;

export function useFlip(container: React.RefObject<HTMLElement | null>, dep: unknown, enabled: boolean) {
  const last = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const els = [...root.querySelectorAll<HTMLElement>("[data-key][data-kind]")];
    const now = new Map<string, DOMRect>();
    const seenBefore = last.current.size > 0;
    for (const el of els) {
      const id = `${el.getAttribute("data-kind")}|${el.getAttribute("data-key")}`;
      // Where it sits now, before any slide is applied.
      el.style.transition = "";
      el.style.transform = "";
      const r = el.getBoundingClientRect();
      now.set(id, r);
      if (!enabled || !seenBefore) continue;
      const was = last.current.get(id);
      if (!was) {
        el.animate(
          [
            { transform: "scale(0.4)", opacity: 0 },
            { transform: "scale(1.12)", opacity: 1, offset: 0.7 },
            { transform: "scale(1)", opacity: 1 },
          ],
          { duration: 420, easing: "ease-out" },
        );
        continue;
      }
      const dx = was.left - r.left;
      const dy = was.top - r.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], { duration: SLIDE_MS, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    last.current = now;
  }, [dep, enabled, container]);
}
