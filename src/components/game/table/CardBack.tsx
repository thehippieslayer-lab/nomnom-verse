/** The back of a card: what the other explorer's hand and a face-down card show. Drawn, not an image. */
export function CardBack({ className = "" }: { className?: string }) {
  return (
    <span
      className={`flex h-full w-full items-center justify-center rounded-[inherit] border border-amber-200/30 bg-[radial-gradient(circle_at_50%_40%,#3a2d55_0%,#1d1630_60%,#110d1c_100%)] ${className}`}
      aria-label="Face-down card"
    >
      <span className="rotate-[-18deg] text-center font-semibold uppercase leading-none tracking-wider text-amber-200/80 [container-type:inline-size] [font-size:clamp(5px,0.8vw,11px)]">
        Nom
        <br />
        Nom
      </span>
    </span>
  );
}
