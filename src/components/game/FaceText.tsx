import { faceOf, iconId, iconName, type FaceLine } from "@/data/faces";
import type { ReactNode } from "react";

// The legend crops (docs/nomnom/graph/icons, cut by scripts/kg-icons.mjs), served as assets.
const ICONS = import.meta.glob<string>("../../../docs/nomnom/graph/icons/*.png", { eager: true, query: "?url", import: "default" });
const iconUrl = (id: string) => ICONS[`../../../docs/nomnom/graph/icons/${id}.png`];

function Symbol({ token }: { token: string }) {
  const id = iconId(token);
  const url = id && iconUrl(id);
  const name = iconName(token);
  if (!url) return <span className="font-mono text-xs">[{name}]</span>;
  return <img src={url} alt={name} title={name} className="mx-0.5 inline-block h-[1.15em] w-auto align-[-0.2em]" draggable={false} />;
}

/** Text with its {symbol} tokens drawn as the printed icons. */
function Inline({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(/\{([^}]+)\}/g)) {
    if (m.index! > at) out.push(text.slice(at, m.index));
    out.push(<Symbol key={m.index} token={m[1]} />);
    at = m.index! + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

function Label({ line }: { line: FaceLine }) {
  if (!line.label) return null;
  // Level lines print a green label, triggers a black one; a Sector's synergy label is its icon.
  const tone = line.kind === "level" ? "bg-[#1f8a3b] text-white" : line.kind === "trigger" ? "bg-black text-white" : "";
  return (
    <span className={`mr-1 inline-block rounded px-1 font-mono text-xs leading-5 ${tone}`}>
      <Inline text={line.label} />
    </span>
  );
}

/** A card's rules text as its face prints it: labels, AP pills and symbols, then the flavor line. */
export function FaceText({ cardId, fallback }: { cardId: string; fallback?: string }) {
  const face = faceOf(cardId);
  if (!face) return fallback ? <p className="mt-2 text-sm">{fallback}</p> : null;
  return (
    <div className="mt-2 space-y-1.5 text-sm">
      {face.text.map((l, i) => (
        <p key={i}>
          <Label line={l} />
          {l.trigger && <span className="mr-1 inline-block rounded bg-black px-1 font-mono text-xs leading-5 text-white">{l.trigger}</span>}
          {Array.from({ length: l.ap ?? 0 }, (_, k) => (
            <Symbol key={k} token="ap" />
          ))}
          {l.name && (
            <b className="font-medium">
              <Inline text={l.name} />:{" "}
            </b>
          )}
          <Inline text={l.text} />
        </p>
      ))}
      {face.flavor && <p className="pt-1 text-xs italic text-muted">{face.flavor}</p>}
    </div>
  );
}
