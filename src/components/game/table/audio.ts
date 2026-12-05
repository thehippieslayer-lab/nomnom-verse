/**
 * The game's own music and sound effects (owner, 2026-12-05: "make our own"), made by a small chiptune synth in the
 * browser (Web Audio): square, triangle and noise voices like an 80s/90s console. Nothing is downloaded and there is no
 * outside licence to track: every note is written here.
 *
 * - Music: an ambient loop for each region (the Sector where the fighting is, as the backdrop follows it), slow and
 *   quiet, changing at the end of a bar when the region changes.
 * - Effects: a Move, an Attack, a hit (bigger for more damage), a blocked hit, a KO, the dice, a heal, a Level-up, a
 *   Call, an Event, a Boss hit, a win and a loss, and a soft click.
 * - Volumes for each, kept on this device; nothing plays until the person has touched the page (browsers require it).
 */
import type { RegionId } from "@/data/regions";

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

// ---- Effects ----

export type Sfx = "move" | "attack" | "hit" | "block" | "ko" | "roll" | "heal" | "level" | "call" | "event" | "boss" | "win" | "lose" | "click";

let lastAt: Partial<Record<Sfx, number>> = {};

/** Play an effect. `amount`: damage or heal size, for a bigger sound. Repeats within 60 ms are dropped. */
export function sfx(kind: Sfx, amount = 1) {
  if (!ctx || !sfxGain || settings.sfx <= 0 || ctx.state !== "running") return;
  const now = ctx.currentTime;
  if ((lastAt[kind] ?? -1) > now - 0.06) return;
  lastAt[kind] = now;
  const o = sfxGain;
  const t = now + 0.01;
  switch (kind) {
    case "click":
      voice(o, t, 1400, 0.03, "square", 0.05);
      break;
    case "move":
      voice(o, t, midi(72), 0.06, "triangle", 0.25);
      voice(o, t + 0.06, midi(79), 0.08, "triangle", 0.22);
      break;
    case "attack":
      voice(o, t, 900, 0.16, "square", 0.12, 180);
      hiss(o, t, 0.12, 0.18, 3000, "highpass");
      break;
    case "hit": {
      const big = Math.min(1, 0.4 + amount / 8);
      hiss(o, t, 0.18 + 0.03 * Math.min(amount, 6), 0.5 * big, 900, "lowpass");
      voice(o, t, 160, 0.2, "square", 0.22 * big, 55);
      break;
    }
    case "block":
      voice(o, t, midi(88), 0.05, "square", 0.12);
      voice(o, t + 0.05, midi(93), 0.12, "square", 0.1);
      break;
    case "ko":
      [76, 72, 67, 60, 48].forEach((n, k) => voice(o, t + k * 0.07, midi(n), 0.1, "square", 0.16));
      hiss(o, t + 0.3, 0.4, 0.3, 500, "lowpass");
      break;
    case "roll":
      for (let k = 0; k < 6; k++) voice(o, t + k * 0.035, midi(70 + Math.floor(Math.random() * 14)), 0.03, "square", 0.08);
      hiss(o, t, 0.2, 0.1, 5000, "highpass");
      break;
    case "heal":
      [67, 71, 74, 79].forEach((n, k) => voice(o, t + k * 0.06, midi(n), 0.14, "triangle", 0.25));
      break;
    case "level":
      [60, 64, 67, 72, 76, 79, 84].forEach((n, k) => voice(o, t + k * 0.045, midi(n), 0.1, "square", 0.1));
      voice(o, t + 0.32, midi(84), 0.35, "triangle", 0.22);
      break;
    case "call":
      voice(o, t, midi(76), 0.12, "triangle", 0.25);
      voice(o, t + 0.1, midi(83), 0.22, "triangle", 0.22);
      break;
    case "event":
      [67, 72, 76].forEach((n, k) => voice(o, t + k * 0.09, midi(n), 0.14, "square", 0.12));
      voice(o, t + 0.27, midi(79), 0.4, "square", 0.12);
      voice(o, t + 0.27, midi(55), 0.4, "triangle", 0.25);
      break;
    case "boss":
      voice(o, t, 90, 0.45, "triangle", 0.5, 40);
      hiss(o, t, 0.35, 0.35, 300, "lowpass");
      break;
    case "win":
      [60, 64, 67, 72, 67, 72, 76, 79, 84].forEach((n, k) => voice(o, t + k * 0.11, midi(n), 0.16, "square", 0.12));
      [48, 52, 55, 60].forEach((n, k) => voice(o, t + k * 0.22, midi(n), 0.3, "triangle", 0.25));
      break;
    case "lose":
      [67, 66, 65, 64, 60, 55].forEach((n, k) => voice(o, t + k * 0.18, midi(n), 0.26, "square", 0.1));
      voice(o, t + 1.1, midi(43), 0.8, "triangle", 0.3);
      break;
  }
}

// ---- Music ----

/**
 * A region's loop: tempo, the scale its notes come from (semitones above the root), four chords (scale degrees), and its
 * colour: the lead's wave, whether a bell or a hand drum plays, and its weather (wind, rain).
 */
type Theme = { bpm: number; root: number; scale: number[]; chords: number[]; lead: OscillatorType; bells?: boolean; drum?: "soft" | "wood" | "low" | "none"; weather?: "rain" | "wind" | "surf" };
const THEMES: Record<RegionId, Theme> = {
  // Neon nights over a ruined city: dorian, a steady pulse.
  city: { bpm: 92, root: 45, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 5, 2, 6], lead: "square", drum: "soft" },
  // Giant jungle: pentatonic, a wooden hand drum, rain.
  jungle: { bpm: 84, root: 43, scale: [0, 2, 4, 7, 9], chords: [0, 3, 1, 4], lead: "triangle", drum: "wood", weather: "rain" },
  // Sunken harbours: lydian, slow and wide, the surf.
  water: { bpm: 70, root: 41, scale: [0, 2, 4, 6, 7, 9, 11], chords: [0, 4, 5, 3], lead: "triangle", bells: true, drum: "none", weather: "surf" },
  // Frozen wastes: minor, sparse bells, wind.
  tundra: { bpm: 64, root: 40, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 3, 6], lead: "sine", bells: true, drum: "none", weather: "wind" },
  // Mountain kaiju country: power fifths, a low drum.
  mountain: { bpm: 78, root: 38, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 6, 5, 4], lead: "square", drum: "low", weather: "wind" },
  // Desert ruins: phrygian dominant, a snake-charmer lead.
  desert: { bpm: 80, root: 44, scale: [0, 1, 4, 5, 7, 8, 10], chords: [0, 1, 0, 6], lead: "square", drum: "wood" },
};

let wanted: RegionId | null = null;
let playing: RegionId | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let step = 0;
let nextAt = 0;
let rng = 1;
const rand = () => ((rng = (rng * 16807) % 2147483647) / 2147483647);

/** Play the loop for this region (null: silence). It changes at the next bar. */
export function setMusic(region: RegionId | null) {
  wanted = region;
  if (!ctx) return;
  if (region && !timer) startScheduler();
  if (!region && timer) stopScheduler();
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
    if (step % 64 === 0 && playing !== wanted) {
      playing = wanted;
      rng = 7 + playing.length * 131;
    }
    playStep(THEMES[playing ?? wanted], step, nextAt);
    nextAt += 60 / THEMES[playing ?? wanted].bpm / 4;
    step = (step + 1) % 256;
  }
}

function note(th: Theme, degree: number, octave: number): number {
  const n = th.scale.length;
  const d = ((degree % n) + n) % n;
  return th.root + 12 * (octave + Math.floor(degree / n)) + th.scale[d]!;
}

function playStep(th: Theme, k: number, at: number) {
  const out = musicGain!;
  const bar = Math.floor(k / 16) % 4;
  const s = k % 16;
  const chord = th.chords[bar]!;
  const sixteenth = 60 / th.bpm / 4;
  // Bass: the chord's root on the beat, its fifth on the off-beat now and then.
  if (s % 8 === 0) voice(out, at, midi(note(th, chord, 0)), sixteenth * 6, "triangle", 0.32);
  else if (s % 8 === 6 && rand() < 0.4) voice(out, at, midi(note(th, chord + 4, 0)), sixteenth * 2, "triangle", 0.2);
  // A slow arpeggio through the chord, an octave up.
  if (s % 2 === 0) {
    const tone = [0, 2, 4, 7][(s / 2) % 4]!;
    voice(out, at, midi(note(th, chord + tone, 1)), sixteenth * 1.8, th.lead === "sine" ? "triangle" : "square", th.lead === "square" ? 0.035 : 0.06);
  }
  // A melody that wanders the scale, sparse, different each time round.
  if (s % 4 === 0 && rand() < 0.45) {
    const deg = chord + [0, 2, 4, 1, 3, 5][Math.floor(rand() * 6)]!;
    voice(out, at, midi(note(th, deg, 2)), sixteenth * (rand() < 0.5 ? 3 : 6), th.lead, th.lead === "square" ? 0.04 : 0.07);
  }
  if (th.bells && s === 12 && rand() < 0.6) voice(out, at, midi(note(th, chord + 4, 3)), 1.2, "sine", 0.05);
  // Percussion.
  if (th.drum === "soft" && s % 4 === 2) hiss(out, at, 0.04, 0.05, 7000, "highpass");
  if (th.drum === "soft" && s % 8 === 0) voice(out, at, 120, 0.12, "sine", 0.18, 50);
  if (th.drum === "wood" && (s === 0 || s === 6 || s === 10 || (s === 14 && rand() < 0.5))) voice(out, at, s === 0 ? 220 : 330, 0.05, "triangle", 0.12, 150);
  if (th.drum === "low" && s % 8 === 0) voice(out, at, 70, 0.3, "sine", 0.3, 40);
  // Weather, once a bar.
  if (s === 0) {
    if (th.weather === "rain") hiss(out, at, sixteenth * 16, 0.025, 4500, "highpass");
    if (th.weather === "wind") hiss(out, at, sixteenth * 16, 0.04, 600 + rand() * 400, "bandpass", 3);
    if (th.weather === "surf" && bar % 2 === 0) hiss(out, at, sixteenth * 24, 0.05, 900, "lowpass");
  }
}

/**
 * The sounds of one applied action, from its events as `viewer` saw them: Moves, Calls, Level-ups and Events by their
 * action; Attacks, hits, blocks, heals, KOs and dice by what happened; the end of the match.
 */
export function soundsFor(action: { type: string } | null, events: { type: string; amount?: number; target?: string }[], bossIds: Set<string>, winner: 0 | 1 | null, viewer: 0 | 1, wasOver: boolean) {
  if (action) {
    if (action.type === "move" || action.type === "warp") sfx("move");
    else if (action.type === "call" || action.type === "attach" || action.type === "transform" || action.type === "call_relic") sfx("call");
    else if (action.type === "level_up") sfx("level");
  }
  for (const e of events) {
    if (e.type === "attack") sfx("attack");
    else if (e.type === "roll") sfx("roll");
    else if (e.type === "heal") sfx("heal");
    else if (e.type === "ko") sfx("ko");
    else if (e.type === "damage") sfx(!e.amount ? "block" : e.target && bossIds.has(e.target) ? "boss" : "hit", e.amount ?? 1);
  }
  if (!wasOver && winner !== null) sfx(winner === viewer ? "win" : "lose");
}
