const GROUPS: { title: string; files: string[] }[] = [
  {
    title: "Champions — Ralph, Mugi, Amos, Vincen, Leroy",
    files: [
      "KS-BS-1-Ralph-Branch.png",
      "KS-BS-2-Mugi.png",
      "KS-BS-3-Amos-Saurus.png",
      "KS-BS-4-Vincen.png",
      "KS-BS-5-Leroy.png",
    ],
  },
  {
    title: "Bosses — Lily, Asterex, Big Daddy, King Regulos, Dawn Tree",
    files: [
      "KS-BS-16-Lily-Boss.png",
      "KS-BS-17-Asterex-Boss.png",
      "KS-BS-18-Big-Daddy-Battleship-Boss.png",
      "KS-BS-19-King-Regulos-Boss.png",
      "KS-BS-20-Dawn-Tree.png",
    ],
  },
  {
    title: "Nomsters — Dawntree Guardian, Peanut, Sabregryph, Bell Dragon, Truth Seeker",
    files: [
      "KS-BS-22-Dawntree-Guardian.png",
      "KS-BS-23-Peanut-the-Runt.png",
      "KS-BS-24-Sabregryph.png",
      "KS-BS-25-Bell-Dragon.png",
      "KS-BS-26-Truth-Seeker.png",
    ],
  },
  {
    title: "Relics — Fish, Eagle, Boar, Wolf, Turtle",
    files: [
      "KS-BS-71-Golden-Fish.png",
      "KS-BS-72-Golden-Eagle.png",
      "KS-BS-73-Golden-Boar.png",
      "KS-BS-74-Golden-Wolf.png",
      "KS-BS-75-Golden-Turtle.png",
    ],
  },
  { title: "Transformation — Big Red", files: ["KS-BS-79-Big-Red.png"] },
  {
    title: "Items — Kaiju Cookies, Bubble Crab Chips, Howler Bar, Spicy Swoodlez, Shroom Burger",
    files: [
      "KS-BS-80-Kaiju-Cookies.png",
      "KS-BS-81-Bubble-Crab-Chips.png",
      "KS-BS-82-Howler-Bar.png",
      "KS-BS-83-Spicy-Swoodlez.png",
      "KS-BS-84-Shroom-Burger.png",
    ],
  },
  {
    title: "Events — Adrenaline Rush, Rampant Research, Cosmic Banishment, Tag Team",
    files: [
      "KS-BS-104-Adrenaline-Rush.png",
      "KS-BS-105-Rampant-Research.png",
      "KS-BS-106-Cosmic-Banishment.png",
      "KS-BS-107-Tag-Team.png",
    ],
  },
  {
    title: "Sectors — Belmonti's Arcanum, Cliffview Labs, Dino Mart, Zoe's Garage, Hush Street Alley",
    files: [
      "KS-BS-108-Belmonti_s-Arcanum.png",
      "KS-BS-109-Cliffview-Labs.png",
      "KS-BS-110-Dino-Mart.png",
      "KS-BS-111-Zoe_s-Garage.png",
      "KS-BS-112-Hush-Street-Alley.png",
    ],
  },
];

export function FaceWall() {
  return (
    <div style={{ background: "#12110e", color: "#f4efe4", padding: 16 }}>
      <h1 style={{ fontSize: 28, margin: "0 0 12px" }}>Card faces</h1>
      {GROUPS.map((group) => (
        <section key={group.title} style={{ marginBottom: 28 }}>
          <h2 style={{ fontSize: 16, margin: "0 0 8px" }}>{group.title}</h2>
          <div style={{ display: "flex", gap: 12, overflowX: "auto" }}>
            {group.files.map((file) => (
              <img
                key={file}
                src={`/cards/${file}`}
                alt={group.title}
                style={{ height: 640, width: "auto", flex: "0 0 auto", background: "#000" }}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
