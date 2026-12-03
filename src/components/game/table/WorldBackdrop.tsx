/**
 * The world behind the table: NomNom's six regions in one pixel-art panorama, each in its Sector cards' colours,
 * left to right as a traveller would cross them:
 *
 * - Mt. City (City): a neon skyline at night, indigo towers, pink and cyan signs.
 * - The Hunger (Jungle): teal canopy, a toxic-green swamp, a long-neck dinosaur.
 * - The Spine (Mountain): purple peaks, a lightning-lit chasm, a smoking volcano.
 * - Northern Frost (Tundra): ice spires around a glowing orb.
 * - Lost Sands (Desert): pale dunes, cacti and serpent ruins under a striped 80s sun.
 * - Sunken Harbor (Water): the sea at dusk, a red ship, the kraken's tentacles and a kaiju rising.
 *
 * Drawn once at 320×180 and scaled up with hard pixels, so it reads as 8-bit art. Decoration only: it never takes a tap.
 */
import { useEffect, useRef } from "react";

const W = 320;
const H = 180;
const HORIZON = 112;

function rnd(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    return x / 0x7fffffff;
  };
}

type Ctx = CanvasRenderingContext2D;

function rect(c: Ctx, col: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function disc(c: Ctx, col: string, cx: number, cy: number, r: number) {
  c.fillStyle = col;
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    c.fillRect(cx - half, cy + dy, half * 2, 1);
  }
}

function poly(c: Ctx, col: string, pts: number[][]) {
  c.fillStyle = col;
  c.beginPath();
  pts.forEach(([x, y], k) => (k ? c.lineTo(x!, y!) : c.moveTo(x!, y!)));
  c.closePath();
  c.fill();
}

function sky(c: Ctx, r: () => number) {
  // Dusk in stepped bands: night over the city on the left, warm light over the desert.
  const bands = ["#0b1430", "#101b3c", "#152447", "#1b3050", "#223d57", "#2f4b5c", "#55555a", "#8a5c4c", "#c2683f", "#e0864a"];
  const h = HORIZON / bands.length;
  bands.forEach((col, k) => rect(c, col, 0, k * h, W, h + 1));
  // A colder night above the city and the frost, a warmer glow over the sands.
  c.fillStyle = "rgba(20, 10, 50, 0.45)";
  c.fillRect(0, 0, 70, HORIZON);
  for (let k = 0; k < 50; k++) rect(c, k % 7 ? "#cfe0ff" : "#ffe9a8", r() * W, r() * 45, 1, 1);
  // The 80s sun over Lost Sands, striped.
  const sx = 236;
  const sy = 84;
  for (let y = -24; y <= 24; y++) {
    if (y > 0 && (y + 24) % 6 < 2) continue;
    const half = Math.floor(Math.sqrt(24 * 24 - y * y));
    rect(c, y < -8 ? "#ffe27a" : y < 6 ? "#ffb347" : "#ff7a2e", sx - half, sy + y, half * 2, 1);
  }
  // Pterosaurs.
  for (const [x, y] of [[110, 24], [128, 16], [96, 34], [190, 20]] as const) {
    rect(c, "#0b1430", x - 4, y, 4, 1);
    rect(c, "#0b1430", x + 1, y, 4, 1);
    rect(c, "#0b1430", x - 6, y - 1, 2, 1);
    rect(c, "#0b1430", x + 5, y - 1, 2, 1);
    rect(c, "#0b1430", x, y, 1, 2);
  }
}

/** Mt. City: indigo towers with neon windows and signs. */
function city(c: Ctx, r: () => number) {
  const towers = [
    [0, 52, 14], [12, 40, 12], [22, 60, 10], [30, 30, 14], [42, 48, 10], [50, 36, 12], [60, 66, 10],
  ];
  for (const [x, top, w] of towers) {
    rect(c, "#1d1747", x!, top!, w!, HORIZON + 30 - top!);
    rect(c, "#2a2163", x!, top!, 2, HORIZON + 30 - top!);
    for (let y = top! + 4; y < HORIZON + 24; y += 5)
      for (let xx = x! + 3; xx < x! + w! - 2; xx += 3) if (r() < 0.45) rect(c, ["#ff4fa3", "#5fe3ff", "#ffe27a", "#8bd448"][Math.floor(r() * 4)]!, xx, y, 1, 2);
  }
  // Neon signs: a pink bar and a cyan one, and an antenna light.
  rect(c, "#ff4fa3", 31, 44, 12, 3);
  rect(c, "#ffd1ea", 32, 45, 10, 1);
  rect(c, "#5fe3ff", 51, 56, 9, 2);
  rect(c, "#ff3b3b", 36, 26, 1, 4);
  rect(c, "#ff8a8a", 36, 25, 1, 1);
}

/** The Hunger: teal canopy, a toxic-green swamp, red roots, a long-neck dinosaur. */
function jungle(c: Ctx, r: () => number) {
  poly(c, "#123a33", [[58, HORIZON + 34], [62, HORIZON - 2], [78, HORIZON - 8], [98, HORIZON - 5], [118, HORIZON - 10], [134, HORIZON - 3], [140, HORIZON + 34]]);
  const crowns = ["#14524a", "#1b6655", "#237a5a", "#2f8a4a"];
  for (let k = 0; k < 40; k++) disc(c, crowns[k % 4]!, 66 + Math.floor(r() * 70), HORIZON - 10 + Math.floor(r() * 22), 4 + Math.floor(r() * 7));
  // The swamp: toxic green water with ripples.
  rect(c, "#3f9e3a", 84, HORIZON + 14, 40, 6);
  rect(c, "#8bd448", 88, HORIZON + 15, 8, 1);
  rect(c, "#8bd448", 104, HORIZON + 17, 10, 1);
  // Red roots (Tangleroot).
  for (let k = 0; k < 6; k++) rect(c, "#a8323c", 70 + k * 10, HORIZON + 10 + (k % 2) * 3, 6, 1);
  // A long-neck dinosaur above the trees.
  const d = "#0d2a26";
  rect(c, d, 96, HORIZON - 4, 26, 12);
  rect(c, d, 116, HORIZON - 18, 5, 16);
  rect(c, d, 118, HORIZON - 26, 4, 10);
  rect(c, d, 120, HORIZON - 30, 9, 5);
  rect(c, d, 80, HORIZON, 18, 4);
  rect(c, "#ffe27a", 126, HORIZON - 29, 1, 1);
}

/** The Spine: purple and pink peaks, a volcano, lightning over the chasm. */
function spine(c: Ctx) {
  poly(c, "#2a2350", [[124, HORIZON + 34], [130, HORIZON + 2], [196, HORIZON + 2], [202, HORIZON + 34]]);
  poly(c, "#3b2f6b", [[128, HORIZON + 4], [140, 70], [150, 82], [160, 52], [170, 46], [178, 64], [190, 58], [200, HORIZON + 4]]);
  poly(c, "#5a4796", [[160, 52], [170, 46], [174, 56], [166, 60]]);
  poly(c, "#c9a3e8", [[168, 47], [171, 46], [173, 50], [169, 51]]); // snow on Drakkenspear
  // Volcano mouth, lava and smoke.
  rect(c, "#ff5a1f", 138, 70, 5, 2);
  rect(c, "#ffb347", 139, 69, 3, 1);
  for (let k = 0; k < 14; k++) rect(c, "#ff5a1f", 140 + Math.round(Math.sin(k / 3) * 1.5) + Math.floor(k / 5), 72 + k, 2, 1);
  for (let k = 0; k < 6; k++) rect(c, "rgba(110, 96, 150, 0.8)", 136 + k * 2, 62 - k * 6, 6 + k, 4);
  // Lightning from a cloud into the chasm.
  rect(c, "#2c2a55", 176, 22, 26, 6);
  rect(c, "#3a3870", 180, 20, 16, 3);
  const bolt = [[188, 28], [185, 36], [190, 36], [184, 48], [189, 48], [182, 60]];
  for (const [x, y] of bolt) rect(c, "#5fe3ff", x!, y!, 2, 8);
  rect(c, "#eaffff", 186, 34, 1, 20);
}

/** Northern Frost: ice spires and the Northstar orb. */
function frost(c: Ctx) {
  poly(c, "#9fd4ff", [[194, HORIZON + 34], [198, HORIZON + 4], [212, HORIZON + 1], [230, HORIZON + 3], [236, HORIZON + 34]]);
  poly(c, "#d9f0ff", [[200, HORIZON + 4], [212, HORIZON + 1], [222, HORIZON + 2], [210, HORIZON + 5]]);
  const spires = [[200, 70, 6], [208, 58, 7], [217, 66, 6], [224, 76, 6]];
  for (const [x, top, w] of spires) {
    poly(c, "#7fb8f0", [[x!, HORIZON + 4], [x! + w! / 2, top!], [x! + w!, HORIZON + 4]]);
    poly(c, "#d9f0ff", [[x! + w! / 2, top!], [x! + w! / 2 + 1, top! + 4], [x! + w! / 2 + 1, HORIZON]]);
  }
  disc(c, "#bff4ff", 214, 94, 4);
  disc(c, "#ffffff", 214, 94, 2);
  // The orb's glow, in rings.
  for (const [rr, a] of [[9, 0.12], [7, 0.18]] as const) {
    c.fillStyle = `rgba(191, 244, 255, ${a})`;
    for (let dy = -rr; dy <= rr; dy++) {
      const half = Math.floor(Math.sqrt(rr * rr - dy * dy));
      c.fillRect(214 - half, 94 + dy, half * 2, 1);
    }
  }
}

/** Lost Sands: dunes, cacti, a serpent ruin's pillars. */
function sands(c: Ctx) {
  poly(c, "#e8b77a", [[226, HORIZON + 6], [244, HORIZON - 6], [262, HORIZON + 2], [272, HORIZON - 2], [282, HORIZON + 8], [282, HORIZON + 40], [226, HORIZON + 40]]);
  poly(c, "#f6d39a", [[244, HORIZON - 6], [252, HORIZON - 2], [246, HORIZON + 2]]);
  // Cacti.
  for (const [x, h] of [[236, 14], [270, 10]] as const) {
    rect(c, "#3f8a3a", x, HORIZON + 4 - h, 3, h);
    rect(c, "#3f8a3a", x - 3, HORIZON - h + 6, 3, 2);
    rect(c, "#3f8a3a", x - 3, HORIZON - h + 2, 1, 5);
    rect(c, "#3f8a3a", x + 3, HORIZON - h + 8, 3, 2);
    rect(c, "#3f8a3a", x + 5, HORIZON - h + 4, 1, 5);
    rect(c, "#ff7aa0", x + 1, HORIZON + 3 - h, 1, 1);
  }
  // Serpent's Ruins: broken pillars.
  for (const [x, h] of [[252, 18], [258, 12], [264, 20]] as const) {
    rect(c, "#b9824f", x, HORIZON + 2 - h, 4, h);
    rect(c, "#8a5a33", x, HORIZON + 2 - h, 4, 1);
  }
}

/** Sunken Harbor: the sea at dusk, a red ship, tentacles and a kaiju rising. */
function harbor(c: Ctx, r: () => number) {
  rect(c, "#1b3f6b", 276, HORIZON - 2, 44, 40);
  for (let k = 0; k < 16; k++) rect(c, "#3f78b0", 278 + Math.floor(r() * 40), HORIZON + Math.floor(r() * 22), 3, 1);
  // The kaiju rising from the sea: spines, horns, glowing eyes.
  const k = "#122133";
  rect(c, k, 294, 70, 24, HORIZON - 68);
  rect(c, k, 288, 62, 18, 14);
  rect(c, k, 284, 67, 6, 5);
  rect(c, k, 290, 56, 3, 6);
  rect(c, k, 300, 54, 3, 8);
  for (let s = 0; s < 4; s++) rect(c, k, 306 + s * 4, 64 - (s % 2) * 4, 3, 8 + (s % 2) * 4);
  rect(c, "#5fe3ff", 291, 66, 2, 2);
  rect(c, "#5fe3ff", 297, 66, 2, 2);
  // A red ship and the kraken's tentacles.
  poly(c, "#b8323a", [[278, HORIZON + 6], [292, HORIZON + 6], [289, HORIZON + 11], [281, HORIZON + 11]]);
  rect(c, "#5a3020", 284, HORIZON - 6, 1, 12);
  rect(c, "#f4ead2", 285, HORIZON - 5, 5, 6);
  for (const [x, h] of [[296, 14], [302, 10], [312, 16]] as const) {
    for (let y = 0; y < h; y++) rect(c, "#8a2a4a", x + Math.round(Math.sin(y / 2) * 2), HORIZON + 8 - y, 2, 1);
    rect(c, "#c24a6a", x, HORIZON + 8 - h, 2, 1);
  }
}

/** The near edge: dark fronds rising at both corners, vines from the top, the ground. */
function edges(c: Ctx) {
  rect(c, "#081a14", 0, 150, W, 30);
  const frond = (x0: number, y0: number, dir: number, len: number) => {
    for (let k = 0; k < len; k++) {
      const x = x0 + dir * k;
      const y = y0 - Math.floor((k * k) / (len * 0.9));
      c.fillRect(x, y, 2, 2);
      if (k % 3 === 0) {
        c.fillRect(x - dir * 2, y - 3, 2, 3);
        c.fillRect(x + dir, y + 2, 2, 3);
      }
    }
  };
  c.fillStyle = "#0c241a";
  for (let k = 0; k < 9; k++) frond(4 + k * 6, 178, 1, 24 + k * 3);
  for (let k = 0; k < 9; k++) frond(316 - k * 6, 178, -1, 24 + k * 3);
}

function draw(c: Ctx) {
  const r = rnd(11);
  sky(c, r);
  spine(c);
  city(c, r);
  jungle(c, r);
  frost(c);
  sands(c);
  harbor(c, r);
  // The ground the regions stand on, darker toward the viewer.
  rect(c, "#0f2a22", 0, HORIZON + 30, W, 10);
  edges(c);
}

export function WorldBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext("2d");
    if (c) draw(c);
  }, []);
  return (
    <div className="nn-world pointer-events-none fixed inset-0 z-0" aria-hidden>
      <canvas ref={ref} width={W} height={H} className="h-full w-full object-cover [image-rendering:pixelated]" />
      {/* Fireflies over the jungle, sparks over the city. */}
      {[
        [22, 70, "#c6ff5e"], [27, 82, "#c6ff5e"], [33, 76, "#c6ff5e"], [38, 88, "#c6ff5e"], [8, 40, "#ff4fa3"], [14, 55, "#5fe3ff"], [86, 72, "#bff4ff"], [64, 60, "#ffe27a"],
      ].map(([x, y, col], k) => (
        <span
          key={k}
          className="nn-firefly absolute h-[4px] w-[4px]"
          style={{ left: `${x}%`, top: `${y}%`, background: col as string, boxShadow: `0 0 8px ${col}`, animationDelay: `${k * 0.41}s` }}
        />
      ))}
      {/* A darker wash in the middle so the table stays easy to read. */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_62%_62%_at_50%_45%,rgba(5,12,18,0.62),rgba(5,12,18,0.12)_78%)]" />
    </div>
  );
}
