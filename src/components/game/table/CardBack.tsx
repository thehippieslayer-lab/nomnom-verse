/** The back of a card: what the other explorer's hand and a face-down card show. Drawn, not an image. */
export function CardBack({ className = "" }: { className?: string }) {
  return (
    <span
      className={`flex h-full w-full items-center justify-center rounded-[inherit] border border-amber-200/30 bg-[radial-gradient(circle_at_50%_40%,#2f7a3a_0%,#17402a_55%,#0a2214_100%)] border-[#f3973a]/70 ${className}`}
      aria-label="Face-down card"
    >
      <span className="rotate-[-18deg] text-center font-semibold uppercase leading-none tracking-wider text-[#f2c47a] [container-type:inline-size] [font-size:clamp(5px,0.8vw,11px)]">
        Nom
        <br />
        Nom
      </span>
    </span>
  );
}
