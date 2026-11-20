import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({ component: Faces });

const GROUPS: { title: string; files: string[] }[] = [
  {
    title: "Champions",
    files: [
      "KS-BS-1-Ralph-Branch.png",
      "KS-BS-2-Mugi.png",
      "KS-BS-3-Amos-Saurus.png",
      "KS-BS-4-Vincen.png",
      "KS-BS-5-Leroy.png",
    ],
  },
  {
    title: "Bosses",
    files: [
      "KS-BS-16-Lily-Boss.png",
      "KS-BS-17-Asterex-Boss.png",
      "KS-BS-18-Big-Daddy-Battleship-Boss.png",
      "KS-BS-19-King-Regulos-Boss.png",
      "KS-BS-20-Dawn-Tree.png",
    ],
  },
  {
    title: "Nomsters",
    files: [
      "KS-BS-22-Dawntree-Guardian.png",
      "KS-BS-23-Peanut-the-Runt.png",
      "KS-BS-24-Sabregryph.png",
      "KS-BS-25-Bell-Dragon.png",
      "KS-BS-26-Truth-Seeker.png",
    ],
  },
  {
    title: "Relics",
    files: [
      "KS-BS-71-Golden-Fish.png",
      "KS-BS-72-Golden-Eagle.png",
      "KS-BS-73-Golden-Boar.png",
      "KS-BS-74-Golden-Wolf.png",
      "KS-BS-75-Golden-Turtle.png",
    ],
  },
  {
    title: "Transformation",
    files: ["KS-BS-79-Big-Red.png"],
  },
  {
    title: "Items",
    files: [
      "KS-BS-80-Kaiju-Cookies.png",
      "KS-BS-81-Bubble-Crab-Chips.png",
      "KS-BS-82-Howler-Bar.png",
      "KS-BS-83-Spicy-Swoodlez.png",
      "KS-BS-84-Shroom-Burger.png",
    ],
  },
  {
    title: "Events",
    files: [
      "KS-BS-104-Adrenaline-Rush.png",
      "KS-BS-105-Rampant-Research.png",
      "KS-BS-106-Cosmic-Banishment.png",
      "KS-BS-107-Tag-Team.png",
    ],
  },
  {
    title: "Sectors",
    files: [
      "KS-BS-108-Belmonti_s-Arcanum.png",
      "KS-BS-109-Cliffview-Labs.png",
      "KS-BS-110-Dino-Mart.png",
      "KS-BS-111-Zoe_s-Garage.png",
      "KS-BS-112-Hush-Street-Alley.png",
    ],
  },
];

function Faces() {
  return (
    <main className="bg-[#12110e] px-4 py-6 text-[#f4efe4]">
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h1 className="font-display text-2xl">Card faces</h1>
        <Link to="/play" className="text-sm text-[#b7ad9a] underline">
          Play
        </Link>
      </div>
      {GROUPS.map((group) => (
        <section key={group.title} className="mb-10">
          <h2 className="mb-3 text-sm uppercase tracking-[0.18em] text-[#b7ad9a]">{group.title}</h2>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {group.files.map((file) => (
              <img
                key={file}
                src={`/cards/${file}`}
                alt={file}
                className="h-[720px] w-auto shrink-0 rounded-sm bg-black"
              />
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
