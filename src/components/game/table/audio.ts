/**
 * The game's own music and sound effects (owner, 2026-12-05: "make our own"), made by a small chiptune synth in the
 * browser (Web Audio): square, triangle and noise voices like an 80s/90s console. Nothing is downloaded and there is no
 * outside licence to track: every note is written here.
 *
 * - Music: an upbeat tribal loop for each Sector (where the fighting is, as the backdrop follows it), on its region's
 *   groove, and a theme for the title screen; changing at the end of a bar.
 * - Effects: a Move, an Attack, a hit (bigger for more damage), a blocked hit, a KO, the dice, a heal, a Level-up, a
 *   Call, an Event, a Boss hit, a win and a loss, and a soft click.
 * - Volumes for each, kept on this device; nothing plays until the person has touched the page (browsers require it).
 */
import type { RegionId } from "@/data/regions";
import { attackStyle, pitchOf, type AttackKind, type BossSound, type DeathKind } from "./attackFx";

type Settings = { music: number; sfx: number };
const KEY = "nn-audio";
let settings: Settings = { music: 0.35, sfx: 0.6 };
try {
  const v = typeof localStorage === "undefined" ? null : JSON.parse(localStorage.getItem(KEY) ?? "null");
  if (v && typeof v.music === "number" && typeof v.sfx === "number") settings = v;
} catch {
  /* defaults */
}
const listeners = new Set<(s: Settings) => void>();

export function audioSettings(): Settings {
  return settings;
}
export function onAudioSettings(fn: (s: Settings) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function setAudio(next: Partial<Settings>) {
  settings = { ...settings, ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* this visit only */
  }
  if (musicGain && ctx) musicGain.gain.setTargetAtTime(settings.music * 0.5, ctx.currentTime, 0.1);
  if (sfxGain && ctx) sfxGain.gain.setTargetAtTime(settings.sfx, ctx.currentTime, 0.05);
  for (const fn of listeners) fn(settings);
}

let ctx: AudioContext | null = null;
let musicGain: GainNode | null = null;
let sfxGain: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;

/** Start the sound on the first touch of the page. */
export function unlockAudio() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0.8;
    // A gentle low-pass over everything: chiptune, but soft enough to sit under play for hours.
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 6500;
    master.connect(tone).connect(ctx.destination);
    musicGain = ctx.createGain();
    musicGain.gain.value = settings.music * 0.5;
    musicGain.connect(master);
    sfxGain = ctx.createGain();
    sfxGain.gain.value = settings.sfx;
    sfxGain.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  if (wanted && !timer) startScheduler();
}

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

/** One note: a wave from `at` for `dur` seconds, with a short attack and a decay, optionally sliding in pitch. */
function voice(out: AudioNode, at: number, freq: number, dur: number, wave: OscillatorType, vol: number, slideTo?: number) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = wave;
  o.frequency.setValueAtTime(freq, at);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), at + dur);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + 0.02);
}

/** A burst of noise through a filter: hits, dice, wind and rain. */
function hiss(out: AudioNode, at: number, dur: number, vol: number, freq = 2000, type: BiquadFilterType = "bandpass", q = 0.8) {
  if (!ctx || !noiseBuf) return;
  const n = ctx.createBufferSource();
  n.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  n.connect(f).connect(g).connect(out);
  n.start(at, Math.random() * 0.5);
  n.stop(at + dur + 0.02);
}

// ---- Drums (shared by the music and the effects) ----

type Drum = "kick" | "low" | "mid" | "high" | "shaker" | "clap" | "block";
/** One hit of the tribal kit: `hard` for an accent. */
function drum(out: AudioNode, kind: Drum, at: number, hard = true) {
  const v = hard ? 1 : 0.55;
  switch (kind) {
    case "kick":
      voice(out, at, 150, 0.2, "sine", 0.6 * v, 42);
      break;
    case "low":
      voice(out, at, 115, 0.3, "sine", 0.42 * v, 62);
      voice(out, at, 230, 0.05, "triangle", 0.08 * v, 120);
      break;
    case "mid":
      voice(out, at, 175, 0.22, "sine", 0.36 * v, 105);
      voice(out, at, 350, 0.04, "triangle", 0.07 * v, 200);
      break;
    case "high":
      // A conga: a high skin, quick.
      voice(out, at, 290, 0.12, "sine", 0.3 * v, 215);
      hiss(out, at, 0.02, 0.06 * v, 3000, "bandpass", 1);
      break;
    case "shaker":
      hiss(out, at, 0.04, 0.07 * v, 8500, "highpass");
      break;
    case "clap":
      hiss(out, at, 0.08, 0.2 * v, 1400, "bandpass", 0.8);
      hiss(out, at + 0.013, 0.1, 0.16 * v, 1100, "bandpass", 0.8);
      break;
    case "block":
      voice(out, at, 1250, 0.035, "triangle", 0.18 * v, 1100);
      break;
  }
}

// ---- Effects ----

export type Sfx = "move" | "attack" | "hit" | "block" | "ko" | "roll" | "heal" | "level" | "call" | "event" | "boss" | "win" | "lose" | "click";

let lastAt: Partial<Record<Sfx, number>> = {};

/**
 * Play an effect. `amount`: damage or heal size, for a bigger sound. Repeats within 60 ms are dropped. In NomNom's own
 * voice (owner, 2026-12-05: "sound effects should match the overall NomNom vibe"): an 80s arcade cabinet in a jungle,
 * skins and wood for the drums, a horn for a Call, a chomp for a KO, a munch for a heal.
 */
export function sfx(kind: Sfx, amount = 1) {
  if (!ctx || !sfxGain || settings.sfx <= 0 || ctx.state !== "running") return;
  const now = ctx.currentTime;
  if ((lastAt[kind] ?? -1) > now - 0.06) return;
  lastAt[kind] = now;
  const o = sfxGain;
  const t = now + 0.01;
  switch (kind) {
    case "click":
      drum(o, "block", t, false);
      break;
    case "move":
      // Two bongo steps and a shake.
      drum(o, "high", t);
      drum(o, "mid", t + 0.1, false);
      drum(o, "shaker", t + 0.05, false);
      break;
    case "attack":
      voice(o, t, 900, 0.16, "square", 0.12, 180);
      hiss(o, t, 0.12, 0.18, 3000, "highpass");
      break;
    case "hit": {
      const big = Math.min(1, 0.4 + amount / 8);
      drum(o, "kick", t);
      if (amount >= 3) drum(o, "low", t + 0.04);
      hiss(o, t, 0.18 + 0.03 * Math.min(amount, 6), 0.5 * big, 900, "lowpass");
      voice(o, t, 180, 0.14, "square", 0.16 * big, 60);
      break;
    }
    case "block":
      voice(o, t, midi(88), 0.05, "square", 0.12);
      voice(o, t + 0.05, midi(93), 0.3, "triangle", 0.16);
      drum(o, "block", t);
      break;
    case "ko":
      // NOM: two chomps, the arcade fall, a thud.
      voice(o, t, 320, 0.05, "square", 0.3, 90);
      voice(o, t + 0.11, 280, 0.07, "square", 0.32, 60);
      hiss(o, t + 0.11, 0.08, 0.3, 1200, "lowpass");
      [76, 72, 67, 60, 48].forEach((n, k) => voice(o, t + 0.22 + k * 0.06, midi(n), 0.09, "square", 0.12));
      drum(o, "low", t + 0.55);
      break;
    case "roll":
      // A gourd of dice: rattles and wooden clacks.
      for (let k = 0; k < 7; k++) hiss(o, t + k * 0.035 + Math.random() * 0.01, 0.03, 0.12, 6000 + Math.random() * 2000, "highpass");
      for (let k = 0; k < 3; k++) voice(o, t + 0.05 + k * 0.08, 700 + Math.random() * 500, 0.03, "triangle", 0.14, 500);
      break;
    case "heal":
      // A munch, then a sparkle up.
      hiss(o, t, 0.05, 0.25, 900, "lowpass");
      hiss(o, t + 0.08, 0.05, 0.22, 800, "lowpass");
      [67, 71, 74, 79, 83].forEach((n, k) => voice(o, t + 0.16 + k * 0.05, midi(n), 0.14, "triangle", 0.24));
      break;
    case "level":
      // A drum roll into a fanfare.
      for (let k = 0; k < 6; k++) drum(o, k < 3 ? "high" : "mid", t + k * 0.05, k % 2 === 0);
      [60, 64, 67, 72, 76, 79].forEach((n, k) => voice(o, t + 0.3 + k * 0.05, midi(n), 0.1, "square", 0.1));
      voice(o, t + 0.6, midi(84), 0.45, "square", 0.1);
      voice(o, t + 0.6, midi(48), 0.45, "triangle", 0.3);
      drum(o, "low", t + 0.6);
      break;
    case "call":
      // A war horn and a drum: someone joins the hunt.
      growl(o, t, 0.32, 196, 220, 0.22, 5, 1600);
      growl(o, t + 0.28, 0.4, 294, 294, 0.2, 5, 1800);
      drum(o, "low", t);
      drum(o, "mid", t + 0.28);
      break;
    case "event":
      for (let k = 0; k < 4; k++) drum(o, "mid", t + k * 0.06, k === 3);
      [67, 72, 76].forEach((n) => voice(o, t + 0.26, midi(n), 0.5, "square", 0.08));
      voice(o, t + 0.26, midi(48), 0.5, "triangle", 0.3);
      drum(o, "clap", t + 0.26);
      break;
    case "boss":
      drum(o, "kick", t);
      drum(o, "low", t + 0.02);
      growl(o, t, 0.45, 120, 55, 0.35, 8, 700);
      hiss(o, t, 0.35, 0.35, 300, "lowpass");
      break;
    case "win": {
      // A victory dance: toms under a fanfare.
      [0, 0.15, 0.3, 0.38, 0.45, 0.6, 0.75, 0.83, 0.9].forEach((d, k) => drum(o, k % 3 === 2 ? "mid" : "low", t + d, k % 3 === 0));
      [60, 64, 67, 72, 67, 72, 76, 79, 84].forEach((n, k) => voice(o, t + k * 0.11, midi(n), 0.16, "square", 0.12));
      [48, 52, 55, 60].forEach((n, k) => voice(o, t + k * 0.22, midi(n), 0.3, "triangle", 0.25));
      growl(o, t + 1.0, 0.8, 262, 262, 0.18, 5, 2000);
      break;
    }
    case "lose":
      [67, 66, 65, 64, 60, 55].forEach((n, k) => voice(o, t + k * 0.18, midi(n), 0.26, "square", 0.1));
      voice(o, t + 1.1, midi(43), 0.8, "triangle", 0.3);
      drum(o, "low", t + 1.1);
      drum(o, "low", t + 1.5, false);
      break;
  }
}

// ---- Music ----

/**
 * A track: tempo, key, scale and an eight-bar chord walk, its lead's wave, and its kit as sixteen-step patterns (x a
 * hit, o a soft one). Owner, 2026-12-05: "more upbeat and tribal: the Eyewitness theme meets dino hunters meets kaiju
 * slayers meets jungle beats". So each track has hand drums and toms under a syncopated bass, a marimba-like ostinato
 * (the nature-documentary feel), a hook that calls and answers with an echo, and now and then a chant.
 */
type Theme = {
  bpm: number;
  root: number;
  scale: number[];
  chords: number[];
  lead: OscillatorType;
  kit: Partial<Record<Drum, string>>;
  /** The bass's sixteen steps: R the chord's root, 5 its fifth, o the octave, 7 the seventh, 2 a step up. */
  bass: string;
  ostinato?: boolean;
  bells?: boolean;
  chant?: boolean;
  weather?: "rain" | "wind" | "surf";
  /** A fixed hook (scale degrees per eighth, null a rest) instead of one made from the seed. */
  hook?: (number | null)[];
  seed: number;
};

const BASE: Record<RegionId, Omit<Theme, "seed">> = {
  // The Hunger: jungle beats. Pentatonic minor, congas over a running shaker, a clave, rain.
  jungle: {
    bpm: 128, root: 43, scale: [0, 3, 5, 7, 10], chords: [0, 0, 3, 2, 0, 0, 4, 3], lead: "square", ostinato: true, weather: "rain", chant: true,
    bass: "R..R..5.R..o.5..",
    kit: { kick: "x.....x...x.....", low: "....x.......x.o.", mid: "..o.....o.....x.", high: ".o.o..o..o.o..o.", shaker: "oxoxoxoxoxoxoxox", block: "x..x..x...x.x..." },
  },
  // Mt. City: neon streets. Dorian, a drum machine's backbeat with congas.
  city: {
    bpm: 122, root: 45, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 0, 5, 5, 3, 3, 4, 6], lead: "square", ostinato: true,
    bass: "R.Ro..R.R.5o..R.",
    kit: { kick: "x...x...x...x...", clap: "....x.......x...", shaker: "..o...o...o...o.", high: "...o..o....o.o..", block: "x.......x..x...." },
  },
  // Sunken Harbor: lydian, a kalimba ostinato, surf, a rolling hand-drum groove.
  water: {
    bpm: 112, root: 41, scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 0, 4, 4, 5, 5, 3, 4], lead: "triangle", ostinato: true, bells: true, weather: "surf",
    bass: "R...5...R..5..o.",
    kit: { kick: "x.......x..x....", low: "......x.......o.", high: ".o..o..o.o..o...", shaker: "o.o.o.o.o.o.o.o." },
  },
  // Northern Frost: minor, bells and wind over sparse war drums.
  tundra: {
    bpm: 108, root: 40, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 0, 5, 5, 3, 3, 6, 4], lead: "triangle", bells: true, weather: "wind", ostinato: true,
    bass: "R.......5...R...",
    kit: { kick: "x.......x.......", low: "....o.......o.o.", mid: "......o.......o.", shaker: ".o.o.o.o.o.o.o.o" },
  },
  // The Spine: kaiju slayers. Power fifths, heavy toms in half time, a chant.
  mountain: {
    bpm: 104, root: 38, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 0, 6, 6, 5, 5, 4, 4], lead: "square", chant: true, weather: "wind",
    bass: "R.R.R...R.R.5.7.",
    kit: { kick: "x..x....x.x.....", low: "x...x...x...x.xx", mid: "..o...o...o...o.", clap: "........x.......", shaker: "o.o.o.o.o.o.o.o." },
  },
  // Lost Sands: phrygian dominant, a snake-charmer lead over a darbuka.
  desert: {
    bpm: 116, root: 44, scale: [0, 1, 4, 5, 7, 8, 10], chords: [0, 0, 1, 0, 6, 6, 1, 0], lead: "square", ostinato: true,
    bass: "R..2..R.R..2.5..",
    kit: { high: "x..o.x..x.o.x...", low: "x.....x...x.....", block: "..o...o...o...o.", shaker: "oooooooooooooooo" },
  },
};

/** The title screen's theme: a heroic hunt in mixolydian, big toms, its own hook. */
const TITLE: Theme = {
  bpm: 126, root: 45, scale: [0, 2, 4, 5, 7, 9, 10], chords: [0, 0, 6, 6, 3, 3, 4, 4], lead: "square", ostinato: true, chant: true, seed: 1,
  bass: "R..R..5.R..R.o5.",
  kit: { kick: "x...x..x..x.x...", low: "x.x...x.x...x.x.", mid: "....x.......x...", high: "..o..o....o..o.o", shaker: "oxoxoxoxoxoxoxox", clap: "....x.......x..." },
  hook: [4, null, 4, 5, 7, null, 5, 4, 2, null, 4, null, 0, null, null, null],
};

/**
 * What to play: "title", a region, or a Sector as "sector:<card number>:<region>". Each Sector takes its region's
 * groove in its own key, tempo, chords and hook, so all of them sound different.
 */
export type Track = "title" | RegionId | `sector:${number}:${RegionId}`;

const PROGRESSIONS: Record<RegionId, number[][]> = {
  jungle: [[0, 0, 3, 2, 0, 0, 4, 3], [0, 2, 3, 3, 0, 2, 4, 4], [0, 0, 4, 4, 3, 3, 2, 4]],
  city: [[0, 0, 5, 5, 3, 3, 4, 6], [0, 3, 0, 3, 5, 4, 3, 4], [0, 0, 6, 6, 5, 5, 4, 4]],
  water: [[0, 0, 4, 4, 5, 5, 3, 4], [0, 1, 0, 1, 3, 4, 5, 4], [0, 0, 3, 3, 4, 4, 1, 4]],
  tundra: [[0, 0, 5, 5, 3, 3, 6, 4], [0, 5, 3, 6, 0, 5, 4, 4], [0, 0, 3, 3, 5, 5, 4, 6]],
  mountain: [[0, 0, 6, 6, 5, 5, 4, 4], [0, 0, 5, 6, 0, 0, 3, 4], [0, 6, 5, 6, 0, 6, 4, 4]],
  desert: [[0, 0, 1, 0, 6, 6, 1, 0], [0, 1, 0, 1, 5, 5, 1, 0], [0, 0, 5, 5, 1, 1, 0, 0]],
};

const themes = new Map<string, Theme>();
function themeOf(track: Track): Theme {
  const hit = themes.get(track);
  if (hit) return hit;
  let th: Theme;
  if (track === "title") th = TITLE;
  else if (track.startsWith("sector:")) {
    const [, n, region] = track.split(":") as [string, string, RegionId];
    const k = Number(n);
    const base = BASE[region] ?? BASE.jungle;
    const sh = (k % 4) * 2;
    const rotate = (p: string) => p.slice(16 - sh) + p.slice(0, 16 - sh);
    th = {
      ...base,
      seed: k * 7919 + 13,
      root: base.root + [0, 2, -2, 3, -3, 5][k % 6]!,
      bpm: base.bpm + ((k * 7) % 9) - 4,
      chords: PROGRESSIONS[region]![k % 3]!,
      lead: k % 5 === 2 ? "triangle" : base.lead,
      kit: { ...base.kit, ...(base.kit.high ? { high: rotate(base.kit.high) } : {}) },
    };
  } else th = { ...BASE[track as RegionId], seed: track.length * 131 + 7 };
  themes.set(track, th);
  return th;
}

let wanted: Track | null = null;
let playing: Track | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let step = 0;
let nextAt = 0;

/** Play this track (null: silence). It changes at the next bar. */
export function setMusic(track: Track | null) {
  wanted = track;
  if (!ctx) return;
  if (track && !timer) startScheduler();
  if (!track && timer) stopScheduler();
}

function startScheduler() {
  if (!ctx || timer) return;
  step = 0;
  nextAt = ctx.currentTime + 0.1;
  timer = setInterval(schedule, 40);
}
function stopScheduler() {
  if (timer) clearInterval(timer);
  timer = null;
  playing = null;
}

/** Schedule the sixteenth-note steps in the next 200 ms. */
function schedule() {
  if (!ctx || !musicGain || !wanted) return;
  if (ctx.state !== "running") return;
  while (nextAt < ctx.currentTime + 0.2) {
    if (step % 16 === 0 && playing !== wanted) {
      playing = wanted;
      step = 0;
    }
    const th = themeOf(playing ?? wanted);
    playStep(th, step, nextAt);
    nextAt += 60 / th.bpm / 4;
    step = (step + 1) % 128;
  }
}

function note(th: Theme, degree: number, octave: number): number {
  const n = th.scale.length;
  const d = ((degree % n) + n) % n;
  return th.root + 12 * (octave + Math.floor(degree / n)) + th.scale[d]!;
}

/** A track's hook: two bars of eighths (scale degrees above the chord, null a rest), made once from its seed. */
const hooks = new Map<Theme, (number | null)[]>();
function hookOf(th: Theme): (number | null)[] {
  const hit = hooks.get(th);
  if (hit) return hit;
  if (th.hook) {
    hooks.set(th, th.hook);
    return th.hook;
  }
  let x = th.seed;
  const r = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const rhythms = ["x.xx.x..x.x.x...", "x..x..x.x.xx....", "xx.x.x..x..x.x..", "x.x.xx..x.x.x..."];
  const rhythm = rhythms[Math.floor(r() * rhythms.length)]!;
  let deg = [0, 2, 4][Math.floor(r() * 3)]!;
  const out = [...rhythm].map((ch) => {
    if (ch !== "x") return null;
    deg = Math.max(-1, Math.min(6, deg + [-2, -1, 1, 2, 0, 3][Math.floor(r() * 6)]!));
    return deg;
  });
  hooks.set(th, out);
  return out;
}

const BASS_STEP: Record<string, number> = { R: 0, "5": 4, o: 7, "7": 6, "2": 1 };

function playStep(th: Theme, k: number, at: number) {
  const out = musicGain!;
  const bar = Math.floor(k / 16) % 8;
  const s = k % 16;
  const chord = th.chords[bar]!;
  const sixteenth = 60 / th.bpm / 4;
  // Drums.
  for (const [name, pat] of Object.entries(th.kit) as [Drum, string][]) {
    const ch = pat[s];
    if (ch === "x" || ch === "o") drum(out, name, at, ch === "x");
  }
  // A fill into each new phrase: toms down the kit.
  if (bar === 7 && s >= 12) drum(out, s < 14 ? "high" : "low", at, s % 2 === 0);
  // Bass: syncopated, the chord's root, fifth and octave.
  const b = th.bass[s];
  if (b && b !== ".") {
    const deg = chord + (BASS_STEP[b] ?? 0);
    voice(out, at, midi(note(th, b === "o" ? chord : deg, b === "o" ? 1 : 0)), sixteenth * 1.8, "triangle", 0.34);
  }
  // The ostinato: a marimba figure through the chord, every sixteenth, soft.
  if (th.ostinato) {
    const tone = [0, 2, 4, 2, 7, 4, 2, 4][s % 8]!;
    voice(out, at, midi(note(th, chord + tone, 1)), sixteenth * 0.9, "triangle", s % 4 === 0 ? 0.09 : 0.055);
  }
  // The hook: called in bars 1–2, answered in 3–4 (its end falling home), again an octave up in 5–6, answered in 7–8.
  if (s % 2 === 0) {
    const hook = hookOf(th);
    const pos = (bar % 2) * 8 + s / 2;
    let deg = hook[pos];
    const answer = bar % 4 >= 2;
    if (answer && pos >= 12) deg = deg === null ? null : [2, 1, 0, 0][pos - 12]!;
    if (deg !== null && deg !== undefined) {
      const oct = bar >= 4 && !answer ? 3 : 2;
      const f = midi(note(th, chord + deg, oct));
      const len = sixteenth * (hook[pos + 1] === null ? 3.5 : 1.8);
      const vol = th.lead === "square" ? 0.05 : 0.09;
      voice(out, at, f, len, th.lead, vol);
      voice(out, at + sixteenth * 3, f, len, th.lead, vol * 0.35); // the echo
    }
  }
  if (th.bells && s === 12 && bar % 2 === 1) voice(out, at, midi(note(th, chord + 4, 3)), 1.2, "sine", 0.06);
  // A chant at the end of the phrase: HUH!
  if (th.chant && bar === 7 && s === 8) {
    growl(out, at, 0.18, midi(note(th, chord, 1)), midi(note(th, chord, 1)) * 0.8, 0.25, 4, 900);
    hiss(out, at, 0.12, 0.15, 700, "bandpass", 1.2);
  }
  // Weather, once a bar.
  if (s === 0) {
    if (th.weather === "rain") hiss(out, at, sixteenth * 16, 0.02, 4500, "highpass");
    if (th.weather === "wind") hiss(out, at, sixteenth * 16, 0.035, 700, "bandpass", 3);
    if (th.weather === "surf" && bar % 2 === 0) hiss(out, at, sixteenth * 24, 0.05, 900, "lowpass");
  }
}

/**
 * The sounds of one applied action, from its events as `viewer` saw them: Moves, Calls, Level-ups and Events by their
 * action; Attacks, hits, blocks, heals, KOs and dice by what happened; the end of the match.
 */
export function soundsFor(action: { type: string } | null, events: { type: string; amount?: number; target?: string; attacker?: string; cardId?: string }[], bossIds: Set<string>, winner: 0 | 1 | null, viewer: 0 | 1, wasOver: boolean, cardOf: (instId: string) => string | undefined = () => undefined) {
  if (action) {
    if (action.type === "move" || action.type === "warp") sfx("move");
    else if (action.type === "call" || action.type === "attach" || action.type === "transform" || action.type === "call_relic") sfx("call");
    else if (action.type === "level_up") sfx("level");
  }
  for (const e of events) {
    if (e.type === "attack") {
      const c = e.attacker ? cardOf(e.attacker) : undefined;
      if (c) attackSound(c);
      else sfx("attack");
    }
    else if (e.type === "roll") sfx("roll");
    else if (e.type === "heal") sfx("heal");
    else if (e.type === "ko") (e.cardId ? deathSound(e.cardId) : sfx("ko"));
    else if (e.type === "damage") sfx(!e.amount ? "block" : e.target && bossIds.has(e.target) ? "boss" : "hit", e.amount ?? 1);
  }
  if (!wasOver && winner !== null) sfx(winner === viewer ? "win" : "lose");
}

// ---- Each card's own attack and fall ----

/** A sawtooth through a low-pass with a wobble: a roar, a growl, a horn. */
function growl(out: AudioNode, at: number, dur: number, f0: number, f1: number, vol: number, wobble = 6, cutoff = 900) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = wobble;
  const lg = ctx.createGain();
  lg.gain.value = f0 * 0.06;
  lfo.connect(lg).connect(o.frequency);
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = cutoff;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.25, dur / 4));
  g.gain.setValueAtTime(vol, at + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(f).connect(g).connect(out);
  o.start(at);
  lfo.start(at);
  o.stop(at + dur + 0.05);
  lfo.stop(at + dur + 0.05);
}

function bossSound(o: AudioNode, t: number, b: BossSound) {
  switch (b) {
    case "battleship":
      // A monster's roar, then the fog horn: two low tones, long.
      growl(o, t, 1.1, 260, 90, 0.5, 9, 1400);
      hiss(o, t, 1.0, 0.25, 700, "bandpass", 1.5);
      growl(o, t + 0.9, 1.6, 73, 70, 0.45, 0.8, 500);
      growl(o, t + 0.9, 1.6, 110, 106, 0.3, 0.8, 600);
      break;
    case "rex":
      // The king dino: a rising then falling roar and a stomp.
      growl(o, t, 0.5, 180, 320, 0.45, 12, 1600);
      growl(o, t + 0.45, 0.8, 320, 70, 0.5, 8, 1200);
      voice(o, t + 1.1, 60, 0.4, "sine", 0.7, 30);
      hiss(o, t + 1.1, 0.3, 0.3, 200, "lowpass");
      break;
    case "kaiju":
      // A thunderous roar with crackling electricity.
      growl(o, t, 1.2, 140, 60, 0.55, 5, 1000);
      for (let k = 0; k < 8; k++) hiss(o, t + 0.1 + k * 0.09, 0.05, 0.25, 4000 + Math.random() * 3000, "highpass");
      voice(o, t + 0.2, 50, 0.9, "sine", 0.4, 30);
      break;
    case "plant":
      // A hiss and snapping jaws.
      hiss(o, t, 0.6, 0.35, 3000, "highpass");
      for (let k = 0; k < 3; k++) voice(o, t + 0.5 + k * 0.12, 220, 0.06, "square", 0.25, 80);
      growl(o, t + 0.4, 0.5, 200, 120, 0.3, 14, 900);
      break;
    case "tree":
      // Creaking wood and a deep choir chord.
      growl(o, t, 0.7, 90, 60, 0.25, 22, 500);
      [48, 55, 60, 64].forEach((n) => voice(o, t + 0.3, midi(n), 1.6, "sine", 0.18));
      voice(o, t + 0.3, midi(72), 1.6, "triangle", 0.08);
      break;
    case "swarm":
      // A swarm's buzz rising.
      for (let k = 0; k < 4; k++) growl(o, t + k * 0.05, 1.0, 180 + k * 23, 260 + k * 30, 0.12, 40 + k * 7, 2500);
      break;
  }
}

function kindSound(o: AudioNode, t: number, kind: AttackKind, p: number) {
  switch (kind) {
    case "slash":
      for (let k = 0; k < 3; k++) hiss(o, t + k * 0.06, 0.09, 0.3, 3500 * p, "highpass");
      break;
    case "bite":
      voice(o, t, 300 * p, 0.05, "square", 0.25, 90);
      voice(o, t + 0.12, 260 * p, 0.07, "square", 0.3, 60);
      hiss(o, t + 0.12, 0.08, 0.3, 1200, "lowpass");
      break;
    case "zap":
      for (let k = 0; k < 6; k++) voice(o, t + k * 0.03, (600 + Math.random() * 900) * p, 0.03, "square", 0.12);
      hiss(o, t, 0.25, 0.2, 5000, "highpass");
      break;
    case "beam":
      voice(o, t, 300 * p, 0.45, "sawtooth", 0.12, 1400 * p);
      voice(o, t, 302 * p, 0.45, "square", 0.06, 1410 * p);
      break;
    case "shot":
      for (let k = 0; k < 3; k++) voice(o, t + k * 0.09, 1300 * p, 0.08, "square", 0.12, 250);
      break;
    case "punch":
      voice(o, t, 150 * p, 0.18, "sine", 0.6, 50);
      hiss(o, t, 0.1, 0.35, 900, "lowpass");
      break;
    case "tackle":
      hiss(o, t, 0.2, 0.2, 1200, "bandpass", 0.6);
      voice(o, t + 0.18, 110 * p, 0.2, "sine", 0.55, 45);
      break;
    case "flame":
      hiss(o, t, 0.55, 0.4, 700, "lowpass");
      growl(o, t, 0.5, 90 * p, 60, 0.2, 18, 700);
      break;
    case "wave":
      hiss(o, t, 0.5, 0.3, 900, "lowpass");
      for (let k = 0; k < 5; k++) voice(o, t + 0.1 + k * 0.06, (500 + k * 90) * p, 0.05, "sine", 0.18, 900 * p);
      break;
    case "frost":
      [88, 91, 95, 100].forEach((n, k) => voice(o, t + k * 0.05, midi(n) * p, 0.25, "triangle", 0.12));
      hiss(o, t, 0.2, 0.15, 6000, "highpass");
      break;
    case "magic":
      [72, 76, 79, 84, 88].forEach((n, k) => voice(o, t + k * 0.05, midi(n) * p, 0.18, "sine", 0.14));
      break;
    case "sting":
      voice(o, t, 2400 * p, 0.07, "square", 0.12, 800);
      voice(o, t + 0.08, 180, 0.08, "sine", 0.3, 80);
      break;
    case "quake":
      voice(o, t, 55, 0.6, "sine", 0.7, 35);
      hiss(o, t, 0.5, 0.35, 220, "lowpass");
      break;
    case "sonic":
      for (let k = 0; k < 3; k++) voice(o, t + k * 0.1, 900 * p, 0.12, "square", 0.1, 1800 * p);
      break;
    case "wail":
      growl(o, t, 0.7, 500 * p, 300 * p, 0.12, 5, 2200);
      voice(o, t, 700 * p, 0.7, "sine", 0.12, 420 * p);
      break;
  }
}

/** The attacking card's own sound; a Boss adds its signature (a roar, a fog horn…). */
export function attackSound(cardId: string) {
  if (!ctx || !sfxGain || settings.sfx <= 0 || ctx.state !== "running") return;
  const st = attackStyle(cardId);
  const t = ctx.currentTime + 0.01;
  if (st.boss) bossSound(sfxGain, t, st.boss);
  kindSound(sfxGain, t + (st.boss ? 0.15 : 0), st.kind, pitchOf(cardId));
}

/** A card KO'd, by how it falls. */
export function deathSound(cardId: string) {
  if (!ctx || !sfxGain || settings.sfx <= 0 || ctx.state !== "running") return;
  const o = sfxGain;
  const t = ctx.currentTime + 0.01;
  const d: DeathKind = attackStyle(cardId).death;
  const p = pitchOf(cardId);
  if (d === "explode") {
    hiss(o, t, 0.9, 0.55, 400, "lowpass");
    voice(o, t, 70, 0.8, "sine", 0.6, 30);
  } else if (d === "ghost") {
    voice(o, t, 900 * p, 0.8, "sine", 0.15, 200);
    voice(o, t, 905 * p, 0.8, "triangle", 0.08, 210);
  } else if (d === "wilt") {
    [72, 70, 67, 63, 60].forEach((n, k) => voice(o, t + k * 0.09, midi(n) * p, 0.14, "triangle", 0.15));
  } else if (d === "splash") {
    hiss(o, t, 0.4, 0.35, 900, "lowpass");
    for (let k = 0; k < 4; k++) voice(o, t + k * 0.07, (800 - k * 120) * p, 0.06, "sine", 0.15);
  } else if (d === "poof") {
    hiss(o, t, 0.35, 0.3, 1500, "bandpass", 0.5);
    voice(o, t, 600 * p, 0.12, "triangle", 0.15, 1200);
  } else {
    sfx("ko");
  }
}

// In development only: play any track from the console (and record samples), e.g. __nnMusic("sector:116:jungle").
if (import.meta.env?.DEV && typeof window !== "undefined") (window as unknown as { __nnMusic?: typeof setMusic }).__nnMusic = setMusic;
