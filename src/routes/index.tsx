import "@/components/game/table/retro.css";
import { RegionBackdrop } from "@/components/game/table/RegionBackdrop";
import { STARTER_DECKS, checkDeck, loadDecks, type Deck } from "@/data/deckbook";
import { REGIONS, type RegionId } from "@/data/regions";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/")({ component: Title });

type Level = "easy" | "normal" | "hard";
const LEVELS: { id: Level; label: string; about: string }[] = [
  { id: "easy", label: "EASY", about: "Plays the first thing that makes progress." },
  { id: "normal", label: "NORMAL", about: "Weighs every move it could make." },
  { id: "hard", label: "HARD", about: "Looks ahead to your next turn." },
];

/**
 * The title screen: start a match against the AI (your deck, its deck, how well it plays), or the tutorial, two players
 * at one screen, online, and the rest of the game's pages. The backdrop tours the six regions. (All 167 card faces,
 * which this page used to list, are browsed at /decks.)
 */
function Title() {
  // Decks and the level are kept on this device: read once the page is live (the pre-built page has the starters).
  const [decks, setDecks] = useState<Deck[]>(STARTER_DECKS);
  const [mine, setMine] = useState(STARTER_DECKS[0]!.id);
  const [theirs, setTheirs] = useState(STARTER_DECKS[1]!.id);
  const [level, setLevel] = useState<Level>("normal");
  const [region, setRegion] = useState<RegionId>("jungle");
  useEffect(() => {
    setDecks(loadDecks().filter((d) => checkDeck(d).ok));
    try {
      const v = localStorage.getItem("nn-level");
      if (v === "easy" || v === "hard") setLevel(v);
    } catch {
      /* Normal */
    }
    const t = setInterval(() => setRegion((r) => REGIONS[(REGIONS.findIndex((x) => x.id === r) + 1) % REGIONS.length]!.id), 9000);
    return () => clearInterval(t);
  }, []);
  const chooseLevel = (v: Level) => {
    setLevel(v);
    try {
      localStorage.setItem("nn-level", v);
    } catch {
      /* kept for this visit */
    }
  };
  const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
  const select = "min-w-0 flex-1 border-2 border-[#f3973a] bg-[#17203a] px-2 py-1.5 text-sm text-[#f4ead2]";
  const item = "nn-btn flex w-full items-center justify-center !py-3 text-center";
  return (
    <div className="nn-retro flex min-h-dvh flex-col overflow-clip">
      <RegionBackdrop region={region} />
      <main className="nn-layer mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 p-4">
        <h1 className="nn-chrome text-center text-[clamp(28px,9vw,56px)] leading-[1.05]" aria-label="NomNom Verse">
          NOMNOM
          <br />
          VERSE
        </h1>
        <p className="nn-pixel nn-neon-acid !text-[9px]">STAGE ▸ {REGIONS.find((r) => r.id === region)!.name.toUpperCase()}</p>

        <section className="nn-panel nn-hot flex w-full flex-col gap-2 p-4" aria-label="Play against the AI">
          <p className="nn-pixel nn-neon-acid !text-[11px]">1 PLAYER</p>
          <label className="flex items-center gap-2 text-sm">
            <span className="w-16 shrink-0">You</span>
            <select value={mine} onChange={(e) => setMine(e.target.value)} className={select} aria-label="Your deck">
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="w-16 shrink-0">The AI</span>
            <select value={theirs} onChange={(e) => setTheirs(e.target.value)} className={select} aria-label="The AI's deck">
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-1" role="radiogroup" aria-label="How well the AI plays">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={level === l.id}
                title={l.about}
                onClick={() => chooseLevel(l.id)}
                className={`nn-pixel flex-1 border-2 px-1 py-2 !text-[9px] ${level === l.id ? "border-[#8bd448] bg-[#8bd448] text-[#06120d]" : "border-[#f3973a] bg-[#17203a] text-[#f4ead2]"}`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">{LEVELS.find((l) => l.id === level)!.about}</p>
          <a href={`/play?${q({ deck: mine, vs: theirs })}`} className={`${item}`} data-variant="primary">
            PRESS START
          </a>
        </section>

        <div className="grid w-full grid-cols-2 gap-2">
          <a href="/play?tutorial=1" className={item} data-variant="ghost">
            Tutorial
          </a>
          <a href={`/play?${q({ hotseat: "1", deck: mine, vs: theirs })}`} className={item} data-variant="ghost">
            2 players, one screen
          </a>
          <a href="/online" className={item} data-variant="ghost">
            Online
          </a>
          <a href="/decks" className={item} data-variant="ghost">
            Decks and cards
          </a>
        </div>
        <nav className="nn-pixel flex flex-wrap justify-center gap-4 !text-[8px] text-[#f2c47a]">
          <a href="/rules">RULES</a>
          <a href="/replay">REPLAYS</a>
          <a href="/sandbox">SANDBOX</a>
          <a href="/credits">CREDITS</a>
        </nav>
        <p className="text-center text-[11px] text-muted">An unofficial fan table. NomNom Verse and its cards are Senpai Studio's.</p>
      </main>
    </div>
  );
}
