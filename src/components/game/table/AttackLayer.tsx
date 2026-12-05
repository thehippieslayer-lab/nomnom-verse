/**
 * Each card's own attack, drawn over the table from the attacker to its target, and its fall when KO'd (owner,
 * 2026-12-05: "attack and death animations based on each card"). The style and colour come from attackFx.ts. Drawn
 * in screen space over everything, from card to card in their slots (as the Attack arrow runs), so zoom and scroll do not
 * matter. A KO'd card has left the board by the time it is drawn: where it stood is remembered from the frame before.
 */
import { faceImage, CARD_BY_ID } from "@/data/cards";
import { useLayoutEffect, useState, type CSSProperties } from "react";
import { attackStyle } from "./attackFx";
import { placeOf } from "./Arrows";
import type { Fx } from "./useMatch";

type Pt = { x: number; y: number };
const centre = (r: DOMRect): Pt => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

/** Where every card on the board stood at the last frame (for a KO, drawn after the card has gone). */
const lastSeen = new Map<string, DOMRect>();
export function rememberPlaces() {
  lastSeen.clear();
  for (const el of document.querySelectorAll<HTMLElement>('[data-key^="inst:"][data-kind="marker"], [data-key^="inst:"][data-kind="card"]')) {
    const id = el.getAttribute("data-key")!.slice(5);
    // The card in its slot wins over its marker on the Dungeon: it is large enough to see the fall.
    if (el.getAttribute("data-kind") === "card" || !lastSeen.has(id)) lastSeen.set(id, el.getBoundingClientRect());
  }
}

export function AttackLayer({ fx, cardOf, anim }: { fx: Fx[]; cardOf: (instId: string) => string | undefined; anim: boolean }) {
  if (!anim) return null;
  return (
    <svg className="nn-fx pointer-events-none fixed inset-0 z-[45] h-full w-full overflow-visible" aria-hidden>
      {fx.map((f) =>
        f.kind === "attack" && f.by && f.target ? (
          <Attack key={f.key} by={f.by} target={f.target} cardId={cardOf(f.by)} />
        ) : f.kind === "ko" && f.target ? (
          <Fall key={f.key} target={f.target} cardId={f.cardId} />
        ) : null,
      )}
    </svg>
  );
}

function Attack({ by, target, cardId }: { by: string; target: string; cardId?: string }) {
  const [pts, setPts] = useState<{ a: Pt; b: Pt } | null>(null);
  useLayoutEffect(() => {
    // Card to card, as the Attack arrow runs: the markers on a Sector stand too close together to see it between them.
    const ea = placeOf(`inst:${by}`, "card");
    const eb = placeOf(`inst:${target}`, "card");
    if (ea && eb) setPts({ a: centre(ea.getBoundingClientRect()), b: centre(eb.getBoundingClientRect()) });
  }, [by, target]);
  if (!pts || !cardId) return null;
  const st = attackStyle(cardId);
  const { a, b } = pts;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  const c = st.color;
  // Big enough to see at any zoom, and a Boss's bigger still.
  const big = (st.boss ? 1.6 : 1) * 1.8;
  const glow = { filter: `drop-shadow(0 0 6px ${c})` } as CSSProperties;
  const anim = (name: string, ms: number, delay = 0): CSSProperties => ({ animation: `${name} ${Math.round(ms * 1.4)}ms ease-out ${Math.round(delay * 1.4)}ms both` });
  switch (st.kind) {
    case "slash":
      return (
        <g transform={`translate(${b.x} ${b.y}) rotate(-35) scale(${big})`} style={glow}>
          {[-14, 0, 14].map((o, k) => (
            <line key={k} x1={-34} y1={o} x2={34} y2={o} stroke={c} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray="1" style={anim("nn-draw", 380, k * 60)} />
          ))}
        </g>
      );
    case "bite":
      return (
        <g transform={`translate(${b.x} ${b.y}) scale(${big})`} style={glow}>
          <path d="M-30 -6 Q0 -40 30 -6 L22 -12 L14 -4 L6 -12 L-2 -4 L-10 -12 L-18 -4 Z" fill={c} style={anim("nn-jaw-top", 420)} />
          <path d="M-30 6 Q0 40 30 6 L22 12 L14 4 L6 12 L-2 4 L-10 12 L-18 4 Z" fill={c} style={anim("nn-jaw-bottom", 420)} />
        </g>
      );
    case "zap": {
      const n = 7;
      const d = Array.from({ length: n + 1 }, (_, k) => {
        const t = k / n;
        const j = k === 0 || k === n ? 0 : (k % 2 ? 1 : -1) * 14;
        return `${a.x + dx * t - (dy / len) * j},${a.y + dy * t + (dx / len) * j}`;
      }).join(" ");
      return (
        <g style={glow}>
          <polyline points={d} fill="none" stroke="#fff" strokeWidth={6 * big} style={anim("nn-flicker", 500)} />
          <polyline points={d} fill="none" stroke={c} strokeWidth={3 * big} style={anim("nn-flicker", 500)} />
        </g>
      );
    }
    case "beam":
      return (
        <g style={glow}>
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c} strokeWidth={14 * big} strokeLinecap="round" opacity={0.6} pathLength={1} strokeDasharray="1" style={anim("nn-beam", 600)} />
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#fff" strokeWidth={4 * big} strokeLinecap="round" pathLength={1} strokeDasharray="1" style={anim("nn-beam", 600)} />
        </g>
      );
    case "shot":
      return (
        <g style={glow}>
          {[0, 1, 2].map((k) => (
            <circle key={k} r={6 * big} fill={c} cx={a.x} cy={a.y} style={{ ["--dx" as string]: `${dx}px`, ["--dy" as string]: `${dy}px`, ...anim("nn-fly", 320, k * 90) }} />
          ))}
          <Burst at={b} color={c} delay={300} size={big} />
        </g>
      );
    case "punch":
      return <Burst at={b} color={c} size={1.5 * big} star />;
    case "tackle":
      return (
        <g style={glow}>
          {[-10, 0, 10].map((o, k) => (
            <line key={k} x1={a.x - (dy / len) * o} y1={a.y + (dx / len) * o} x2={b.x - (dy / len) * o} y2={b.y + (dx / len) * o} stroke={c} strokeWidth={3} pathLength={1} strokeDasharray="1" opacity={0.7} style={anim("nn-dash", 360, k * 40)} />
          ))}
          <Burst at={b} color={c} delay={280} size={1.2 * big} star />
        </g>
      );
    case "flame":
      return (
        <g style={glow}>
          {[0, 1, 2, 3, 4].map((k) => (
            <circle key={k} r={(8 + k * 4) * big} fill={k % 2 ? c : "#ff7a1a"} opacity={0.85} cx={a.x} cy={a.y} style={{ ["--dx" as string]: `${dx}px`, ["--dy" as string]: `${dy}px`, ...anim("nn-fly-fade", 420, k * 50) }} />
          ))}
        </g>
      );
    case "wave":
      return (
        <g transform={`translate(${b.x} ${b.y})`} style={glow}>
          {[0, 1, 2].map((k) => (
            <circle key={k} r={30 * big} fill="none" stroke={c} strokeWidth={4} style={anim("nn-ring", 600, k * 120)} />
          ))}
          {/* Placed by its parent group: an animated transform would replace a transform on the shape itself. */}
          {[0, 60, 120, 180, 240, 300].map((r, k) => (
            <g key={`d${k}`} transform={`rotate(${r})`}>
              <circle r={4 * big} fill={c} cx={0} cy={0} style={anim("nn-drop", 600, 100)} />
            </g>
          ))}
        </g>
      );
    case "frost":
      return (
        <g transform={`translate(${b.x} ${b.y}) scale(${big})`} style={glow}>
          {[0, 60, 120].map((r, k) => (
            <line key={k} x1={-30} y1={0} x2={30} y2={0} transform={`rotate(${r})`} stroke={c} strokeWidth={4} strokeLinecap="round" pathLength={1} strokeDasharray="1" style={anim("nn-draw", 400, k * 70)} />
          ))}
          <circle r={10} fill="#fff" style={anim("nn-pop-fade", 500, 200)} />
        </g>
      );
    case "magic":
      return (
        <g transform={`translate(${b.x} ${b.y})`} style={glow}>
          {Array.from({ length: 8 }, (_, k) => (
            <g key={k} transform={`rotate(${k * 45}) translate(0 ${-38 * big}) scale(${big})`}>
              <path d="M0 -7 L2 -2 L7 0 L2 2 L0 7 L-2 2 L-7 0 L-2 -2 Z" fill={k % 2 ? c : "#fff"} style={anim("nn-spiral", 650, k * 30)} />
            </g>
          ))}
        </g>
      );
    case "sting":
      return (
        <g style={glow}>
          <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c} strokeWidth={2.5 * big} pathLength={1} strokeDasharray="0.15 1" style={anim("nn-needle", 260)} />
          <Burst at={b} color={c} delay={220} size={0.8 * big} />
        </g>
      );
    case "quake":
      return (
        <g transform={`translate(${b.x} ${b.y})`} style={glow}>
          {[0, 1, 2].map((k) => (
            <ellipse key={k} rx={44 * big} ry={18 * big} fill="none" stroke={c} strokeWidth={5} style={anim("nn-ring", 700, k * 140)} />
          ))}
          <Burst at={{ x: 0, y: 0 }} color={c} size={big} star />
        </g>
      );
    case "sonic":
      return (
        <g transform={`translate(${a.x} ${a.y}) rotate(${ang})`} style={glow}>
          {[0, 1, 2, 3].map((k) => (
            <path key={k} d={`M ${len * 0.2} -26 Q ${len * 0.2 + 18} 0 ${len * 0.2} 26`} fill="none" stroke={c} strokeWidth={4 * big} style={{ ["--dx" as string]: `${len * 0.75}px`, ["--dy" as string]: "0px", ...anim("nn-fly-fade", 520, k * 90) }} />
          ))}
        </g>
      );
    case "wail": {
      const d = `M ${a.x} ${a.y} ` + Array.from({ length: 6 }, (_, k) => `Q ${a.x + dx * ((k + 0.5) / 6) - (dy / len) * (k % 2 ? 18 : -18)} ${a.y + dy * ((k + 0.5) / 6) + (dx / len) * (k % 2 ? 18 : -18)} ${a.x + dx * ((k + 1) / 6)} ${a.y + dy * ((k + 1) / 6)}`).join(" ");
      return <path d={d} fill="none" stroke={c} strokeWidth={8 * big} opacity={0.6} strokeLinecap="round" pathLength={1} strokeDasharray="1" style={{ ...glow, ...anim("nn-beam", 700) }} />;
    }
  }
}

function Burst({ at, color, delay = 0, size = 1, star = false }: { at: Pt; color: string; delay?: number; size?: number; star?: boolean }) {
  const d = star ? "M0 -30 L8 -9 L30 -9 L12 4 L19 26 L0 13 L-19 26 L-12 4 L-30 -9 L-8 -9 Z" : "M0 -18 L5 -5 L18 0 L5 5 L0 18 L-5 5 L-18 0 L-5 -5 Z";
  return (
    <g transform={`translate(${at.x} ${at.y}) scale(${size})`}>
      <path d={d} fill={color} stroke="#fff" strokeWidth={2} style={{ animation: `nn-pop-fade 600ms ease-out ${delay * 1.4}ms both`, filter: `drop-shadow(0 0 8px ${color})` }} />
    </g>
  );
}

/** A card KO'd: its face where it stood, falling the way it falls. */
function Fall({ target, cardId }: { target: string; cardId?: string }) {
  const [at, setAt] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    setAt(lastSeen.get(target) ?? placeOf(`inst:${target}`, "card")?.getBoundingClientRect() ?? null);
  }, [target]);
  if (!at || !cardId) return null;
  const st = attackStyle(cardId);
  const size = Math.max(80, Math.min(150, 1.6 * Math.max(at.width, at.height)));
  const p = centre(at);
  const img = faceImage(CARD_BY_ID[cardId]);
  const half = size / 2;
  const anim = (name: string, ms: number, delay = 0): CSSProperties => ({ animation: `${name} ${ms}ms ease-in ${delay}ms both`, transformBox: "fill-box", transformOrigin: "center" });
  const pieces = st.death === "shatter" || st.death === "explode";
  return (
    <g transform={`translate(${p.x} ${p.y})`}>
      {pieces ? (
        [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map(([sx, sy], k) => (
          <g key={k} style={{ ["--sx" as string]: `${sx! * 50}px`, ["--sy" as string]: `${sy! * 50}px`, ...anim("nn-shard", 800) }}>
            <clipPath id={`clip-${target}-${k}`}>
              <rect x={sx! < 0 ? -half : 0} y={sy! < 0 ? -half : 0} width={half} height={half} />
            </clipPath>
            <image href={img} x={-half} y={-half} width={size} height={size} clipPath={`url(#clip-${target}-${k})`} />
          </g>
        ))
      ) : (
        <image href={img} x={-half} y={-half} width={size} height={size} style={anim(st.death === "ghost" ? "nn-ghost" : st.death === "wilt" ? "nn-wilt" : st.death === "splash" ? "nn-melt" : "nn-poof", 900)} />
      )}
      {st.death === "explode" &&
        [0, 1, 2].map((k) => <circle key={k} r={size * 0.6} fill="none" stroke={k ? "#ffd34a" : "#ff5a1f"} strokeWidth={6} style={{ animation: `nn-ring 700ms ease-out ${k * 110}ms both` }} />)}
      {st.death === "poof" &&
        [0, 1, 2, 3, 4].map((k) => (
          <g key={k} transform={`rotate(${k * 72}) translate(0 ${-size * 0.3})`}>
            <circle r={size * 0.25} fill="#e8e8f0" opacity={0.8} style={{ animation: `nn-pop-fade 700ms ease-out ${k * 40}ms both` }} />
          </g>
        ))}
      {st.death === "splash" && [0, 1].map((k) => <circle key={k} r={size * 0.5} fill="none" stroke="#5ad1ff" strokeWidth={4} style={{ animation: `nn-ring 700ms ease-out ${k * 150}ms both` }} />)}
      <text y={size * 0.62} textAnchor="middle" className="nn-pixel" fontSize={12} fill="#ff5d8f" stroke="#000" strokeWidth={3} paintOrder="stroke" style={{ animation: "nn-pop-fade 1000ms ease-out both" }}>
        KO
      </text>
    </g>
  );
}
