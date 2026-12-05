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
import { REGION_SONG, SONGS, TITLE_SONG, arrangement, type DrumKey, type FxKey, type Song, type Wave } from "./songs";
import { voiceOf, type Kit } from "./voices";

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
  if (musicGain && ctx) musicGain.gain.setTargetAtTime(settings.music * 0.6, ctx.currentTime, 0.1);
  if (sfxGain && ctx) sfxGain.gain.setTargetAtTime(settings.sfx, ctx.currentTime, 0.05);
  for (const fn of listeners) fn(settings);
}

let ctx: AudioContext | null = null;
let musicGain: GainNode | null = null;
let leadBus: GainNode | null = null;
let echoL: DelayNode | null = null;
let echoR: DelayNode | null = null;
/** The echo's time: three sixteenths of the song playing, each side. */
function setEcho(sec: number) {
  if (!ctx || !echoL || !echoR) return;
  echoL.delayTime.setTargetAtTime(sec, ctx.currentTime, 0.05);
  echoR.delayTime.setTargetAtTime(sec, ctx.currentTime, 0.05);
}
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
    // A light low-pass over everything (owner, 2026-12-05: the music was "a little bland and flat": brighter now, like
    // the keygen and cracktro music of old trackers).
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 12000;
    master.connect(tone).connect(ctx.destination);
    // The music glued by a compressor, as a tracker's mixdown.
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -20;
    glue.knee.value = 8;
    glue.ratio.value = 4;
    glue.attack.value = 0.004;
    glue.release.value = 0.2;
    glue.connect(master);
    musicGain = ctx.createGain();
    musicGain.gain.value = settings.music * 0.6;
    musicGain.connect(glue);
    // The lead bus: the melody and the arpeggios, straight into the mix and through a stereo ping-pong echo.
    leadBus = ctx.createGain();
    leadBus.connect(musicGain);
    const send = ctx.createGain();
    send.gain.value = 0.42;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 350;
    echoL = ctx.createDelay(2);
    echoR = ctx.createDelay(2);
    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.42;
    fbR.gain.value = 0.42;
    const damp = ctx.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.value = 4500;
    const panL = ctx.createStereoPanner();
    const panR = ctx.createStereoPanner();
    panL.pan.value = -0.75;
    panR.pan.value = 0.75;
    leadBus.connect(send).connect(hp).connect(echoL);
    echoL.connect(panL).connect(musicGain);
    echoL.connect(fbL).connect(damp).connect(echoR);
    echoR.connect(panR).connect(musicGain);
    echoR.connect(fbR).connect(echoL);
    setEcho(0.3);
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

type Drum = DrumKey;
/** One hit of the tribal kit: `hard` for an accent. */
function drum(out: AudioNode, kind: Drum, at: number, hard = true) {
  const v = hard ? 1 : 0.55;
  switch (kind) {
    case "kick":
      voice(out, at, 190, 0.18, "sine", 0.75 * v, 40);
      voice(out, at, 1400, 0.012, "square", 0.1 * v, 300);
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
    case "snare":
      hiss(out, at, 0.12, 0.22 * v, 1800, "bandpass", 0.7);
      voice(out, at, 190, 0.07, "triangle", 0.18 * v, 120);
      break;
    case "hat":
      hiss(out, at, 0.03, 0.08 * v, 9500, "highpass");
      break;
    case "metal":
      voice(out, at, 1580, 0.12, "square", 0.05 * v, 1500);
      voice(out, at, 2370, 0.09, "square", 0.04 * v, 2300);
      hiss(out, at, 0.06, 0.08 * v, 5000, "bandpass", 3);
      break;
    case "timp":
      voice(out, at, 98, 0.6, "sine", 0.5 * v, 78);
      hiss(out, at, 0.05, 0.08 * v, 400, "lowpass");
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
 * The music: a song for every Sector, written in `songs.ts` (owner, 2026-12-05: "a chiptune song that matches the vibe
 * of each sector and its art"), each 90 to 120 seconds, and the title theme. In a match the songs play one after
 * another from the playlist, shuffled or in the person's own order (owner, 2026-12-05: "songs play randomly during the
 * match; a playlist in the menu to toggle songs on and off or make a custom order"); the table's backdrop shows the
 * Sector of the song playing.
 */
export type Track = "title" | "match" | RegionId | `sector:${number}:${RegionId}`;

/** The playlist: every song in the person's order, the ones switched off, and whether to shuffle. Kept on this device. */
export type Playlist = { order: number[]; off: number[]; shuffle: boolean };
const PKEY = "nn-playlist";
const ALL_SONGS = Object.keys(SONGS).map(Number).sort((x, y) => x - y);
let list: Playlist = { order: ALL_SONGS, off: [], shuffle: true };
try {
  const v = typeof localStorage === "undefined" ? null : JSON.parse(localStorage.getItem(PKEY) ?? "null");
  if (v && Array.isArray(v.order) && Array.isArray(v.off)) {
    const order = (v.order as number[]).filter((n) => SONGS[n]);
    list = { order: [...order, ...ALL_SONGS.filter((n) => !order.includes(n))], off: (v.off as number[]).filter((n) => SONGS[n]), shuffle: v.shuffle !== false };
  }
} catch {
  /* the whole set, shuffled */
}
const listListeners = new Set<(p: Playlist) => void>();
export function playlist(): Playlist {
  return list;
}
export function onPlaylist(fn: (p: Playlist) => void): () => void {
  listListeners.add(fn);
  return () => listListeners.delete(fn);
}
export function setPlaylist(next: Partial<Playlist>) {
  list = { ...list, ...next };
  try {
    localStorage.setItem(PKEY, JSON.stringify(list));
  } catch {
    /* this visit only */
  }
  for (const fn of listListeners) fn(list);
}

/** The song playing in a match (its Sector's card number), and listeners for when it changes. */
let current: number | null = null;
let queued: number | null = null;
const nowListeners = new Set<(n: number | null) => void>();
export function nowPlaying(): number | null {
  return wanted === "match" ? current : null;
}
export function onNowPlaying(fn: (n: number | null) => void): () => void {
  nowListeners.add(fn);
  return () => nowListeners.delete(fn);
}
function announce() {
  for (const fn of nowListeners) fn(nowPlaying());
}
/** The next song from the playlist: a random one of those switched on (not the one just played), or the next in order. */
function nextSong(): number {
  let on = list.order.filter((n) => !list.off.includes(n) && SONGS[n]);
  if (!on.length) on = list.order.filter((n) => SONGS[n]);
  if (list.shuffle) {
    const pool = on.length > 1 ? on.filter((n) => n !== current) : on;
    return pool[Math.floor(Math.random() * pool.length)]!;
  }
  const at = current === null ? -1 : on.indexOf(current);
  return on[(at + 1) % on.length]!;
}
/** Skip to the next song (at the end of the bar). */
export function skipSong() {
  queued = nextSong();
}
/** Play this song now (at the end of the bar). */
export function playSong(n: number) {
  if (SONGS[n]) queued = n;
}

function songOf(track: Track): Song {
  if (track === "title") return TITLE_SONG;
  if (track === "match") return SONGS[current ?? ALL_SONGS[0]!]!;
  if (track.startsWith("sector:")) {
    const [, n, region] = track.split(":");
    return SONGS[Number(n)] ?? SONGS[REGION_SONG[region!] ?? 116]!;
  }
  return SONGS[REGION_SONG[track] ?? 116]!;
}

/** NES-style pulse waves, 12.5% and 25%, made once. */
const pulses = new Map<number, PeriodicWave>();
function pulse(duty: number): PeriodicWave | null {
  if (!ctx) return null;
  const hit = pulses.get(duty);
  if (hit) return hit;
  const n = 48;
  const real = new Float32Array(n);
  const imag = new Float32Array(n);
  for (let k = 1; k < n; k++) real[k] = ((2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty));
  const w = ctx.createPeriodicWave(real, imag);
  pulses.set(duty, w);
  return w;
}

/**
 * A note of a song's voice: its wave, an envelope, a vibrato, a slide up from the note before; with `uni`, two voices
 * detuned that many cents apart and spread left and right (a tracker's fat lead).
 */
function tone(out: AudioNode, at: number, freq: number, dur: number, wave: Wave, vol: number, o: { vib?: number; from?: number; pluck?: boolean; uni?: number } = {}) {
  if (!ctx) return;
  const voices = o.uni ? [-1, 1] : [0];
  for (const side of voices) {
    const osc = ctx.createOscillator();
    if (wave === "p25" || wave === "p12") {
      const w = pulse(wave === "p25" ? 0.25 : 0.125);
      if (w) osc.setPeriodicWave(w);
    } else osc.type = wave === "sq" ? "square" : wave === "tri" ? "triangle" : wave === "saw" ? "sawtooth" : "sine";
    if (side) osc.detune.value = side * (o.uni ?? 0);
    if (o.from) {
      osc.frequency.setValueAtTime(o.from, at);
      osc.frequency.exponentialRampToValueAtTime(freq, at + 0.06);
    } else osc.frequency.setValueAtTime(freq, at);
    if (o.vib && dur > 0.18) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.5;
      const depth = ctx.createGain();
      depth.gain.setValueAtTime(0, at);
      depth.gain.linearRampToValueAtTime(freq * (Math.pow(2, o.vib / 12) - 1), at + Math.min(0.25, dur * 0.6));
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(at);
      lfo.stop(at + dur + 0.05);
    }
    const g = ctx.createGain();
    const v = side ? vol * 0.7 : vol;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(v, at + 0.006);
    if (o.pluck) g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    else {
      g.gain.setValueAtTime(v * 0.8, at + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    }
    let node: AudioNode = osc.connect(g);
    if (side) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = side * 0.8;
      node = node.connect(pan);
    }
    node.connect(out);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }
}

/** A chord as a tracker plays it: one voice racing through its notes fifty times a second. */
function chipChord(out: AudioNode, at: number, dur: number, freqs: number[], wave: Wave, vol: number) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  if (wave === "p25" || wave === "p12") {
    const w = pulse(wave === "p25" ? 0.25 : 0.125);
    if (w) osc.setPeriodicWave(w);
  } else osc.type = wave === "sq" ? "square" : wave === "tri" ? "triangle" : wave === "saw" ? "sawtooth" : "sine";
  const tick = 1 / 50;
  for (let t = 0, k = 0; t < dur; t += tick, k++) osc.frequency.setValueAtTime(freqs[k % freqs.length]!, at + t);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
  g.gain.setValueAtTime(vol * 0.75, at + dur * 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(g).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.05);
}

/** A song's melody read once into notes: start step, length in steps, scale degree and accidental. */
type Note = { step: number; len: number; deg: number; acc: number };
const melodies = new Map<string, Note[]>();
const songKey = new Map<Song, number>();
function degreeMidi(song: Song, deg: number, acc: number, octave: number): number {
  const n = song.scale.length;
  const d = ((deg % n) + n) % n;
  return song.root + 12 * (octave + Math.floor(deg / n)) + song.scale[d]! + acc;
}
function melodyOf(song: Song, chorus = false): Note[] {
  if (!songKey.has(song)) songKey.set(song, songKey.size);
  const key = `${songKey.get(song)}:${chorus}`;
  const hit = melodies.get(key);
  if (hit) return hit;
  const notes: Note[] = [];
  let step = 0;
  for (const tok of (chorus && song.melodyB ? song.melodyB : song.melody).split(/\s+/).filter((t) => t && t !== "|")) {
    const parts = tok.split(":");
    const each = 2 / parts.length;
    for (const p of parts) {
      if (p === "_") {
        const last = notes[notes.length - 1];
        if (last) last.len += each;
      } else if (p !== ".") {
        const m = /^(-?\d+)([#b]?)$/.exec(p);
        if (m) notes.push({ step, len: each, deg: Number(m[1]), acc: m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0 });
      }
      step += each;
    }
  }
  melodies.set(key, notes);
  return notes;
}

/** The chord of a bar: scale degrees of its root, third, fifth, octave and tenth. */
const chordTones = (c: number) => [c, c + 2, c + 4, c + 7, c + 9];

let wanted: Track | null = null;
let playing: Track | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let step = 0;
let nextAt = 0;

/** Play this track (null: silence): "title", "match" (the playlist), or one Sector's song. It changes at the next bar. */
export function setMusic(track: Track | null) {
  wanted = track;
  if (track === "match" && current === null) current = nextSong();
  announce();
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

/** Schedule the steps in the next 200 ms. */
function schedule() {
  if (!ctx || !musicGain || !wanted) return;
  if (ctx.state !== "running") return;
  while (nextAt < ctx.currentTime + 0.2) {
    const per = songOf(playing ?? wanted).steps ?? 16;
    if (step % per === 0) {
      if (playing !== wanted) {
        playing = wanted;
        step = 0;
      }
      // In a match: the next song when this one ends, or the one asked for.
      const len = arrangement(songOf(playing)).length * per;
      if (playing === "match" && (queued !== null || step >= len)) {
        current = queued ?? nextSong();
        queued = null;
        step = 0;
        announce();
      } else if (step >= len) step = 0;
    }
    const song = songOf(playing ?? wanted);
    if (step === 0) setEcho((60 / song.bpm / 4) * 3);
    playStep(song, step, nextAt);
    nextAt += 60 / song.bpm / 4;
    step++;
  }
}

function playStep(song: Song, k: number, at0: number) {
  const out = musicGain!;
  const per = song.steps ?? 16;
  const arr = arrangement(song);
  const { section, bar } = arr[Math.floor(k / per) % arr.length]!;
  const s = k % per;
  const six = 60 / song.bpm / 4;
  // Swing: the off eighths come late.
  const at = song.swing && s % 4 === 2 ? at0 + six * song.swing * 2 : at0;
  // The middle part moves a fourth up; the outro fades.
  // The chorus: the song's own, or else the theme a fourth up.
  const chorus = section === "B" && !!song.melodyB;
  const shift = section === "B" && !chorus ? 3 : 0;
  const amp = section === "outro" ? 1 - bar * 0.18 : section === "B" && !chorus ? 0.9 : 1;
  const chords = chorus && song.chordsB ? song.chordsB : song.chords;
  const chord = chords[bar % chords.length]! + shift;
  const tones = chordTones(chord);
  const pitch = (deg: number, octave: number) => midi(degreeMidi(song, deg, 0, octave));
  const lead = section === "A" || section === "A2" || section === "B" || section === "outro";
  const layers = section !== "break" && !(section === "intro" && bar < 2);
  const light = section === "intro" || (section === "B" && !chorus) || section === "outro";

  // Drums: all of them in the theme and the break; only the accents in the intro, middle part and outro.
  for (const [name, pat] of Object.entries(song.kit) as [Drum, string][]) {
    const ch = pat[s];
    if (ch === "x" || (ch === "o" && !light)) {
      if (section === "outro" && (bar === 3 ? s > 0 : bar === 2 && name !== "kick")) continue;
      drum(out, name, at, ch === "x");
    }
  }
  // A fill into each new part.
  const lastBar = section === "intro" || section === "break" || section === "outro" ? 3 : 7;
  if (bar === lastBar && section !== "outro" && s >= per - 4) drum(out, s < per - 2 ? "mid" : "low", at, s % 2 === 0);

  // Bass (from the intro's second bar).
  const b = song.bass.pattern[s];
  if (b && b !== "." && !(section === "intro" && bar === 0) && !(section === "outro" && bar === 3 && s > 0)) {
    let next = 1;
    while (next < 8 && song.bass.pattern[(s + next) % per] === ".") next++;
    const f = b === "o" ? pitch(chord, 1) : pitch(chord + Number(b), 0);
    const last = section === "outro" && bar === 3;
    // A rolling octave bass, as the trackers played it: a long bass note bounces between its octaves every sixteenth
    // (not in the calm songs, which keep their held bass).
    if (!last && song.bpm >= 96 && next >= 4 && section !== "intro") {
      for (let r = 0; r < next; r++) tone(out, at + r * six, r % 2 ? f * 2 : f, six * 0.85, song.bass.wave, song.bass.vol * amp * (r % 2 ? 0.75 : 1), { pluck: true });
    } else tone(out, at, f, last ? six * per : six * next * 0.9, song.bass.wave, song.bass.vol * amp, { pluck: !last && next <= 2 });
  }

  // Layers: arpeggios, picked rolls, chord stabs, held pads.
  if (layers) {
    for (const L of song.layers ?? []) {
      const oct = L.oct ?? 1;
      if (L.kind === "pad") {
        // The held chord as a tracker's arpeggio chord; soft voices stay soft.
        if (s === 0) chipChord(leadBus ?? out, at, six * per * 0.95, [0, 1, 2, 3].map((k) => pitch(tones[k]!, oct)), L.wave === "saw" || L.wave === "sq" ? "p25" : L.wave, L.vol * amp * 1.6);
        continue;
      }
      const ch = L.pattern?.[s];
      if (!ch || ch === ".") continue;
      if (L.kind === "stab") {
        const v = (ch === "o" ? L.vol * 0.6 : L.vol) * amp;
        for (const t of tones.slice(0, 3)) tone(out, at, pitch(t, oct), six * 0.8, L.wave, v, { pluck: true });
      } else {
        const t = tones[Number(ch)] ?? chord;
        tone(leadBus ?? out, at, pitch(t, oct), six * (L.kind === "arp" ? 0.9 : 1.6), L.wave, L.vol * amp, { pluck: true });
      }
    }
  }

  // The lead: the theme; again with a voice an octave under it; a fourth up on another voice in the middle; its last
  // four bars in the outro.
  if (lead) {
    const notes = melodyOf(song, chorus);
    const mbar = section === "outro" ? bar + 4 : bar;
    const local = mbar * per + s;
    const oct = song.lead.oct ?? 2;
    const wave: Wave = section === "B" && !chorus ? (song.lead.wave === "tri" || song.lead.wave === "sine" ? "p25" : "tri") : song.lead.wave;
    const vol = (section === "B" && (wave === "tri") ? song.lead.vol * 1.8 : song.lead.vol) * amp;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i]!;
      if (Math.floor(n.step) !== local) continue;
      const startAt = at + (n.step - Math.floor(n.step)) * six;
      const f = midi(degreeMidi(song, n.deg + shift, n.acc, oct));
      const prev = notes[i - 1];
      const len = six * n.len * (song.lead.staccato ? 0.55 : 0.92);
      const from = song.lead.slide && prev && prev.step + prev.len >= n.step - 0.01 ? midi(degreeMidi(song, prev.deg + shift, prev.acc, oct)) : undefined;
      // The lead fat and wide (two voices detuned, spread), with a little vibrato on held notes, into the echo.
      const fat = wave === "sq" || wave === "saw" || wave === "p25" || wave === "p12";
      tone(leadBus ?? out, startAt, f, len, wave, vol * (fat ? 0.85 : 1), { vib: song.lead.vib ?? 0.12, from, uni: fat ? 9 : undefined });
      if (section === "A2") tone(out, startAt, f / 2, len, "tri", Math.min(0.12, song.lead.vol * 1.6), {});
    }
  }

  // The place's own sounds.
  for (const [fx, every, onBar, atStep] of song.fx ?? []) {
    if (s === atStep && bar % every === onBar % every && section !== "outro") placeSound(out, fx, at, six);
  }
}

/** The sounds of a place, played into the song. */
function placeSound(o: AudioNode, fx: FxKey, t: number, six: number) {
  const r = Math.random;
  switch (fx) {
    case "rain":
      hiss(o, t, six * 16, 0.03, 5000, "highpass");
      for (let k = 0; k < 6; k++) voice(o, t + r() * six * 16, 2400 + r() * 1800, 0.02, "sine", 0.02);
      break;
    case "wind":
      hiss(o, t, six * 32, 0.045, 500 + r() * 500, "bandpass", 4);
      break;
    case "surf":
      hiss(o, t, six * 24, 0.06, 800, "lowpass");
      break;
    case "fire":
      hiss(o, t, six * 16, 0.025, 1200, "bandpass", 0.6);
      for (let k = 0; k < 5; k++) hiss(o, t + r() * six * 16, 0.015, 0.12, 3000 + r() * 3000, "highpass");
      break;
    case "bubbles":
      for (let k = 0; k < 4; k++) voice(o, t + k * six * 0.7 + r() * 0.05, 500 + r() * 400, 0.06, "sine", 0.06, 1100 + r() * 400);
      break;
    case "thunder":
      hiss(o, t, 0.08, 0.3, 4000, "highpass");
      hiss(o, t + 0.05, 2.2, 0.35, 160, "lowpass");
      voice(o, t + 0.05, 55, 1.6, "sine", 0.25, 32);
      break;
    case "howl":
      // A Mist Howler: "more musical than a wolf in their tone".
      tone(o, t, midi(64), 1.6, "sine", 0.08, { from: midi(57), vib: 0.4 });
      tone(o, t + 0.5, midi(67), 1.4, "tri", 0.05, { from: midi(62), vib: 0.4 });
      break;
    case "gull":
      for (let k = 0; k < 3; k++) voice(o, t + k * 0.18, 1900, 0.14, "triangle", 0.05, 1300);
      break;
    case "drip":
      voice(o, t, 1700 + r() * 600, 0.08, "sine", 0.08, 2600);
      voice(o, t + six * 3, 1700 + r() * 600, 0.08, "sine", 0.03, 2600);
      break;
    case "frog":
      voice(o, t, 140, 0.09, "square", 0.05, 110);
      voice(o, t + 0.12, 150, 0.09, "square", 0.05, 115);
      break;
    case "ding":
      // The till: ka-ching.
      hiss(o, t, 0.05, 0.12, 4000, "bandpass", 2);
      voice(o, t + 0.06, midi(96), 0.8, "triangle", 0.1);
      voice(o, t + 0.06, midi(91), 0.8, "triangle", 0.06);
      break;
    case "sonar":
      voice(o, t, midi(88), 1.6, "sine", 0.07);
      voice(o, t + six * 6, midi(88), 1.2, "sine", 0.025);
      break;
    case "chatter":
      for (let k = 0; k < 10; k++) voice(o, t + r() * six * 16, 300 + r() * 500, 0.06, "triangle", 0.015, 250 + r() * 300);
      break;
    case "rattle":
      for (let k = 0; k < 14; k++) hiss(o, t + k * 0.022, 0.015, 0.08, 7000, "highpass");
      break;
    case "roar":
      growl(o, t, 1.2, 150, 70, 0.22, 7, 900);
      break;
    case "zap":
      for (let k = 0; k < 5; k++) voice(o, t + k * 0.03, 800 + r() * 1400, 0.03, "square", 0.04);
      break;
    case "chant":
      growl(o, t, 0.18, 196, 160, 0.22, 4, 900);
      hiss(o, t, 0.12, 0.12, 700, "bandpass", 1.2);
      break;
    case "saw":
      voice(o, t, 900, 0.5, "sawtooth", 0.03, 1300);
      hiss(o, t, 0.5, 0.05, 3500, "bandpass", 2);
      break;
    case "sparkle":
      [88, 91, 95, 100, 103].forEach((n, k) => voice(o, t + k * 0.07, midi(n), 0.3, "sine", 0.03));
      break;
    case "whisper":
      hiss(o, t, 1.4, 0.05, 2500, "bandpass", 6);
      hiss(o, t + 0.5, 1.0, 0.04, 3200, "bandpass", 6);
      break;
    case "boing":
      voice(o, t, 220, 0.4, "square", 0.05, 900);
      voice(o, t + 0.1, 600, 0.2, "triangle", 0.05, 300);
      break;
    case "creak":
      growl(o, t, 0.6, 70, 60, 0.07, 28, 400);
      break;
    case "rumble":
      hiss(o, t, 1.2, 0.2, 180, "lowpass");
      for (let k = 0; k < 4; k++) voice(o, t + k * 0.15, 90 - k * 10, 0.2, "sine", 0.2, 50);
      break;
    case "bleep":
      voice(o, t, midi(84 + Math.floor(r() * 12)), 0.05, "square", 0.025);
      voice(o, t + 0.07, midi(84 + Math.floor(r() * 12)), 0.05, "square", 0.025);
      break;
    case "bell":
      voice(o, t, midi(79), 1.4, "triangle", 0.08);
      voice(o, t, midi(91), 0.9, "sine", 0.04);
      break;
    case "tick":
      voice(o, t, 2000, 0.02, "square", 0.02);
      break;
  }
}

/**
 * The sounds of one applied action, from its events as `viewer` saw them: Moves, Calls, Level-ups and Events by their
 * action; Attacks, hits, blocks, heals, KOs and dice by what happened; the end of the match.
 */
export function soundsFor(action: { type: string; cardId?: string } | null, events: { type: string; amount?: number; target?: string; attacker?: string; cardId?: string; gene?: string }[], bossIds: Set<string>, winner: 0 | 1 | null, viewer: 0 | 1, wasOver: boolean, cardOf: (instId: string) => string | undefined = () => undefined) {
  // A card's own sound once per action, and the genes, lines and SLAYER spaced out so they do not land on each other.
  const heard = new Set<string>();
  let later = 0;
  const after = (fn: () => void) => {
    later += 1;
    if (later === 1) fn();
    else setTimeout(fn, (later - 1) * 260);
  };
  if (action) {
    if (action.type === "move" || action.type === "warp") sfx("move");
    else if (action.type === "call" || action.type === "attach" || action.type === "transform" || action.type === "call_relic") {
      if (action.cardId) {
        heard.add(action.cardId);
        after(() => cardSound(action.cardId!));
      } else sfx("call");
    } else if (action.type === "level_up") sfx("level");
  }
  for (const e of events) {
    if (e.type === "attack") {
      const c = e.attacker ? cardOf(e.attacker) : undefined;
      if (c) {
        attackSound(c);
        if (attackStyle(c).blast) blastSound();
      } else sfx("attack");
    } else if (e.type === "roll") sfx("roll");
    else if (e.type === "heal") sfx("heal");
    else if (e.type === "ko") (e.cardId ? deathSound(e.cardId) : sfx("ko"));
    else if (e.type === "damage") sfx(!e.amount ? "block" : e.target && bossIds.has(e.target) ? "boss" : "hit", e.amount ?? 1);
    else if (e.type === "gene" && e.gene) after(() => geneSound(e.gene!));
    else if (e.type === "slayer") after(slayerSound);
    else if (e.type === "ability" && e.cardId && !heard.has(e.cardId)) {
      heard.add(e.cardId);
      after(() => cardSound(e.cardId!));
    }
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
  const v = voiceOf(cardId);
  if (v) v.attack(kitFor(sfxGain), t + (st.boss ? 0.15 : 0));
  else kindSound(sfxGain, t + (st.boss ? 0.15 : 0), st.kind, pitchOf(cardId));
}

/** A sawtooth gated `rate` times a second through a low-pass: an engine, a chainsaw, a drill, wings. */
function chop(out: AudioNode, at: number, dur: number, f0: number, f1: number, rate: number, vol: number, cutoff = 2000) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  o.type = "sawtooth";
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
  const gate = ctx.createOscillator();
  gate.type = "square";
  gate.frequency.value = rate;
  const depth = ctx.createGain();
  depth.gain.value = 0.5;
  const g = ctx.createGain();
  g.gain.value = 0.5;
  gate.connect(depth).connect(g.gain);
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = cutoff;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(vol, at + 0.02);
  env.gain.setValueAtTime(vol, at + dur * 0.75);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(f).connect(env).connect(out);
  o.start(at);
  gate.start(at);
  o.stop(at + dur + 0.05);
  gate.stop(at + dur + 0.05);
}

/** The synth kit the characters' voices are played on (voices.ts), bound to an output. */
function kitFor(o: AudioNode): Kit {
  return {
    m: midi,
    v: (at, f, dur, wave, vol, to) => voice(o, at, f, dur, wave, vol, to),
    n: (at, dur, vol, freq, type, q) => hiss(o, at, dur, vol, freq, type, q),
    g: (at, dur, f0, f1, vol, wobble, cutoff) => growl(o, at, dur, f0, f1, vol, wobble, cutoff),
    t: (at, f, dur, wave, vol, opt) => tone(o, at, f, dur, wave, vol, opt),
    d: (kind, at, hard) => drum(o, kind, at, hard),
    chop: (at, dur, f0, f1, rate, vol, cutoff) => chop(o, at, dur, f0, f1, rate, vol, cutoff),
  };
}

/** A card KO'd, by how it falls. */
export function deathSound(cardId: string) {
  if (!ctx || !sfxGain || settings.sfx <= 0 || ctx.state !== "running") return;
  const o = sfxGain;
  const t = ctx.currentTime + 0.01;
  const d: DeathKind = attackStyle(cardId).death;
  const p = pitchOf(cardId);
  if (d === "bomb") {
    bombSound();
  } else if (d === "explode") {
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
if (import.meta.env?.DEV && typeof window !== "undefined") {
  const w = window as unknown as Record<string, unknown>;
  w.__nnMusic = setMusic;
  // And the sounds: __nnSfx.gene("tough-skin"), __nnSfx.card("ks-bs-80"), __nnSfx.slayer(), __nnSfx.bomb().
  queueMicrotask(() => (w.__nnSfx = { gene: geneSound, card: cardSound, attack: attackSound, death: deathSound, slayer: slayerSound, bomb: bombSound, blast: blastSound }));
}

// ---- Genes, card abilities, SLAYER, the Bugadon bomb ----

/**
 * Each gene's own sound when it takes effect (owner, 2026-12-05: "read what they do, think about what they would sound
 * like"):
 * - Tough Skin: the blow glances off armour, a metal tink and a dull clank.
 * - Siphon: life drawn back in, a slurp rising into a heal chime.
 * - Defense Mechanism: spikes spring out, two quick shings and a zap back at the Attacker.
 * - Quick Reflex: a blur, a fast whoosh and a snapping counter.
 * - Focus: charging up, a rising tone and a critical "ding!".
 * - Hunter: the hunter's horn, and a coin of XP.
 * - Boost: a quick power-up arpeggio, AP back.
 * - Imposing: a low, menacing growl and a stomp that shakes the Lane.
 * - Digger: claws scraping, the earth swallowing them, a falling rumble.
 * - Genius: a light bulb, ding, and a computer's bleep.
 * - Flying: wings beating, a whoosh from above.
 * - Reach: a long stretch, a twang.
 * - Long Range: a sniper's ping and its echo down the Lane.
 * - Nimble: light quick footsteps.
 */
export function geneSound(gene: string) {
  if (!ctx || !sfxGain || settings.sfx <= 0 || ctx.state !== "running") return;
  const o = sfxGain;
  const t = ctx.currentTime + 0.01;
  switch (gene) {
    case "tough-skin":
      voice(o, t, 2200, 0.08, "square", 0.08, 1800);
      voice(o, t, 3300, 0.25, "triangle", 0.08);
      drum(o, "metal", t + 0.02);
      voice(o, t + 0.05, 140, 0.15, "square", 0.12, 90);
      break;
    case "siphon":
      tone(o, t, 300, 0.45, "saw", 0.06, { from: 900 });
      hiss(o, t, 0.4, 0.08, 1200, "bandpass", 3);
      [72, 76, 79].forEach((n, k) => voice(o, t + 0.4 + k * 0.05, midi(n), 0.16, "triangle", 0.18));
      break;
    case "defense-mechanism":
      for (let k = 0; k < 2; k++) {
        hiss(o, t + k * 0.08, 0.07, 0.25, 6500, "highpass");
        voice(o, t + k * 0.08, 2600, 0.06, "square", 0.08, 1400);
      }
      for (let k = 0; k < 5; k++) voice(o, t + 0.2 + k * 0.025, 900 + Math.random() * 1200, 0.03, "square", 0.08);
      break;
    case "quick-reflexes":
      hiss(o, t, 0.12, 0.25, 2500, "bandpass", 1.2);
      voice(o, t, 400, 0.12, "triangle", 0.15, 1600);
      voice(o, t + 0.14, 1800, 0.04, "square", 0.12);
      drum(o, "block", t + 0.15);
      break;
    case "focus":
      tone(o, t, midi(88), 0.4, "p25", 0.08, { from: midi(60) });
      voice(o, t + 0.42, midi(96), 0.5, "square", 0.1);
      voice(o, t + 0.42, midi(91), 0.5, "triangle", 0.15);
      hiss(o, t + 0.42, 0.1, 0.15, 7000, "highpass");
      break;
    case "hunter":
      growl(o, t, 0.25, 233, 247, 0.16, 5, 1800);
      growl(o, t + 0.24, 0.4, 311, 311, 0.16, 5, 2000);
      voice(o, t + 0.62, midi(88), 0.06, "square", 0.08);
      voice(o, t + 0.68, midi(95), 0.25, "square", 0.08);
      break;
    case "boost":
      [60, 64, 67, 72, 76].forEach((n, k) => voice(o, t + k * 0.035, midi(n + 12), 0.08, "square", 0.07));
      voice(o, t + 0.2, midi(91), 0.3, "triangle", 0.18);
      break;
    case "imposing":
      growl(o, t, 0.7, 90, 70, 0.3, 6, 700);
      drum(o, "kick", t + 0.35);
      drum(o, "low", t + 0.37);
      break;
    case "digger":
      for (let k = 0; k < 5; k++) hiss(o, t + k * 0.07, 0.06, 0.2, 1800 + k * 200, "bandpass", 1.5);
      voice(o, t + 0.3, 200, 0.45, "triangle", 0.25, 50);
      hiss(o, t + 0.3, 0.45, 0.2, 300, "lowpass");
      break;
    case "genius":
      voice(o, t, midi(84), 0.06, "square", 0.08);
      voice(o, t + 0.07, midi(96), 0.35, "triangle", 0.18);
      for (let k = 0; k < 4; k++) voice(o, t + 0.2 + k * 0.05, midi(84 + ((k * 5) % 12)), 0.04, "square", 0.05);
      break;
    case "flying":
      for (let k = 0; k < 3; k++) hiss(o, t + k * 0.12, 0.1, 0.25, 900, "bandpass", 0.8);
      voice(o, t + 0.35, 700, 0.3, "sine", 0.1, 300);
      break;
    case "reach":
      tone(o, t, 180, 0.3, "tri", 0.2, { from: 90 });
      voice(o, t + 0.3, 520, 0.2, "square", 0.08, 260);
      break;
    case "long-range":
      voice(o, t, 2400, 0.05, "square", 0.1, 800);
      voice(o, t + 0.25, 2400, 0.05, "square", 0.04, 800);
      voice(o, t + 0.5, 2400, 0.05, "square", 0.015, 800);
      break;
    case "nimble":
      for (let k = 0; k < 4; k++) drum(o, "high", t + k * 0.06, k % 2 === 0);
      break;
  }
}

/** SLAYER: a blade drawn three times through the air, a heavy blow, and a wet splat. */
export function slayerSound() {
  if (!ctx || !sfxGain || settings.sfx <= 0 || ctx.state !== "running") return;
  const o = sfxGain;
  const t = ctx.currentTime + 0.01;
  for (let k = 0; k < 3; k++) {
    hiss(o, t + k * 0.11, 0.12, 0.35, 5000 - k * 800, "highpass");
    voice(o, t + k * 0.11, 3200 - k * 300, 0.1, "sawtooth", 0.05, 1200);
  }
  drum(o, "kick", t + 0.36);
  voice(o, t + 0.36, 70, 0.6, "sine", 0.6, 35);
  hiss(o, t + 0.4, 0.3, 0.35, 500, "lowpass");
  for (let k = 0; k < 4; k++) hiss(o, t + 0.45 + k * 0.05, 0.05, 0.15, 900 + Math.random() * 400, "bandpass", 2);
  [55, 52, 48].forEach((n, k) => voice(o, t + 0.5 + k * 0.12, midi(n), 0.3, "square", 0.08));
}

/** A Bugadon going off like a bomb in its Sector. */
export function bombSound() {
  if (!ctx || !sfxGain || settings.sfx <= 0 || ctx.state !== "running") return;
  const o = sfxGain;
  const t = ctx.currentTime + 0.01;
  // The fuse, then the blast.
  hiss(o, t, 0.25, 0.08, 6000, "highpass");
  voice(o, t + 0.25, 1200, 0.05, "square", 0.15, 400);
  hiss(o, t + 0.28, 1.8, 0.7, 300, "lowpass");
  hiss(o, t + 0.28, 0.35, 0.5, 2500, "bandpass", 0.5);
  voice(o, t + 0.28, 90, 1.3, "sine", 0.8, 25);
  voice(o, t + 0.28, 60, 1.5, "square", 0.2, 25);
  for (let k = 0; k < 8; k++) hiss(o, t + 0.5 + Math.random() * 0.9, 0.05, 0.12, 2000 + Math.random() * 3000, "bandpass", 2);
}

/** An explosion at the end of an Attack (Zoe's ray gun, Alpha Bugadon). */
export function blastSound() {
  if (!ctx || !sfxGain || settings.sfx <= 0 || ctx.state !== "running") return;
  const o = sfxGain;
  const t = ctx.currentTime + 0.35;
  hiss(o, t, 0.9, 0.5, 450, "lowpass");
  voice(o, t, 110, 0.7, "sine", 0.55, 35);
  hiss(o, t, 0.15, 0.3, 3000, "bandpass", 0.6);
}

/** A quick bite of food: crunches and a swallow. */
function munch(o: AudioNode, t: number, crunches: number, freq = 900) {
  for (let k = 0; k < crunches; k++) hiss(o, t + k * 0.09, 0.05, 0.25, freq + Math.random() * 300, "lowpass");
  voice(o, t + crunches * 0.09 + 0.02, 300, 0.12, "triangle", 0.18, 160);
}
const chime = (o: AudioNode, t: number, notes: number[], gap = 0.06, wave: OscillatorType = "triangle", vol = 0.14) =>
  notes.forEach((n, k) => voice(o, t + k * gap, midi(n), 0.2, wave, vol));

/**
 * Each card's own sound, when it is Called or Played or one of its lines resolves (owner, 2026-12-05: "read every card
 * and make custom chiptune sound effects for each one"). Items, Foods, Events, Relics, the Transformation and the
 * Sectors each have theirs, from what the card is and does; the characters cry in their own voice (voices.ts).
 */
export function cardSound(cardId: string) {
  if (!ctx || !sfxGain || settings.sfx <= 0 || ctx.state !== "running") return;
  const o = sfxGain;
  const t = ctx.currentTime + 0.01;
  const n = Number(/ks-bs-(\d+)/.exec(cardId)?.[1] ?? 0);
  switch (n) {
    // The Golden relics: a golden shimmer and the animal's voice.
    case 71: chime(o, t, [79, 84, 88, 91]); for (let k = 0; k < 3; k++) voice(o, t + 0.3 + k * 0.08, 500 + k * 150, 0.06, "sine", 0.1, 1100); return; // Fish: bubbles
    case 72: chime(o, t, [79, 84, 88, 91]); voice(o, t + 0.3, 2200, 0.35, "sawtooth", 0.05, 1400); for (let k = 0; k < 2; k++) hiss(o, t + 0.4 + k * 0.12, 0.1, 0.2, 900, "bandpass", 0.8); return; // Eagle: a screech, wings
    case 73: chime(o, t, [79, 84, 88, 91]); growl(o, t + 0.3, 0.25, 180, 140, 0.15, 14, 900); return; // Boar: a grunt
    case 74: chime(o, t, [79, 84, 88, 91]); tone(o, t + 0.3, midi(69), 0.9, "sine", 0.1, { from: midi(62), vib: 0.4 }); return; // Wolf: a howl
    case 75: chime(o, t, [79, 84, 88, 91]); voice(o, t + 0.3, 110, 1.2, "triangle", 0.3); voice(o, t + 0.3, 165, 1.2, "sine", 0.12); return; // Turtle: a slow gong
    case 76: hiss(o, t, 1.0, 0.12, 1500, "bandpass", 0.4); voice(o, t + 0.1, 98, 1.4, "triangle", 0.35); voice(o, t + 0.1, 147, 1.4, "sine", 0.15); return; // Swordhead's Arena: the crowd, a gong
    case 77: hiss(o, t, 0.06, 0.3, 3000, "highpass"); hiss(o, t + 0.1, 0.06, 0.3, 2600, "highpass"); [60, 67, 72, 79].forEach((m) => voice(o, t + 0.25, midi(m), 1.2, "sine", 0.1)); return; // Egg of Aeons: a crack, an ancient chord
    case 78: voice(o, t, 60, 1.0, "sawtooth", 0.06); voice(o, t + 0.5, 2000, 0.4, "square", 0.04, 4000); return; // Glaring Obelisk: a hum, a glare
    case 160: for (let k = 0; k < 3; k++) drum(o, "block", t + k * 0.14); chime(o, t + 0.45, [84, 88, 91, 96]); return; // The Last 3 Acorns: knock, knock, knock
    // Foods: crunches and swallows, then each one's flavour.
    case 80: munch(o, t, 4, 1100); chime(o, t + 0.45, [72, 76, 79, 84, 88]); return; // Kaiju Cookies: a big happy heal
    case 81: munch(o, t, 3, 1500); for (let k = 0; k < 3; k++) voice(o, t + 0.35 + k * 0.07, 600 + k * 120, 0.05, "sine", 0.08, 1200); return; // Bubble Crab Chips: crisp, and bubbles
    case 82: munch(o, t, 3, 700); tone(o, t + 0.35, midi(76), 0.5, "sine", 0.07, { from: midi(70), vib: 0.4 }); return; // Howler Bar: a little howl
    case 83: hiss(o, t, 0.4, 0.15, 2500, "bandpass", 1); munch(o, t + 0.3, 2); hiss(o, t + 0.55, 0.5, 0.15, 3500, "highpass"); return; // Spicy Swoodlez: a slurp, the sizzle of spice
    case 84: munch(o, t, 3, 600); [60, 64, 67, 72].forEach((m, k) => voice(o, t + 0.35 + k * 0.05, midi(m), 0.12, "square", 0.07)); return; // Shroom Burger: a power-up
    case 85: munch(o, t, 2); hiss(o, t + 0.25, 0.3, 0.2, 900, "lowpass"); voice(o, t + 0.5, midi(84), 0.2, "triangle", 0.15); return; // Clown Shark Taiyaki: a splash
    case 86: hiss(o, t, 0.5, 0.12, 4000, "highpass"); munch(o, t + 0.3, 4, 1000); chime(o, t + 0.75, [67, 72, 76, 79, 84], 0.07, "square", 0.07); return; // Fried Bubble Crab: the fryer, a fanfare
    // Items.
    case 87: tone(o, t, 300, 0.35, "saw", 0.05, { from: 120 }); drum(o, "metal", t + 0.35); voice(o, t + 0.36, 120, 0.2, "square", 0.15, 70); return; // Ralph's Arm: servos and a clank
    case 88: for (let k = 0; k < 2; k++) voice(o, t + k * 0.2, 1000, 0.08, "square", 0.08); hiss(o, t + 0.45, 0.15, 0.15, 3000, "bandpass", 1); return; // Med-kit: monitor beeps, a zip
    case 89: growl(o, t, 0.5, 330, 330, 0.18, 30, 3000); return; // Megaphone: a blare
    case 90: voice(o, t, 200, 0.3, "sine", 0.25, 90); growl(o, t + 0.3, 0.5, 220, 130, 0.2, 10, 1400); return; // Dino Blood: a gulp, a roar
    case 91: chime(o, t, [91, 95, 98, 103], 0.04, "square", 0.04); drum(o, "metal", t + 0.2); return; // Dragon Scale: scales clink
    case 92: hiss(o, t, 0.5, 0.2, 5500, "highpass"); return; // Snake Skin: a hiss
    case 93: drum(o, "kick", t); drum(o, "kick", t + 0.16); drum(o, "kick", t + 0.6); drum(o, "kick", t + 0.76); return; // Strong Heart: a heartbeat
    case 94: for (let k = 0; k < 4; k++) hiss(o, t + k * 0.1, 0.08, 0.2, 1000, "bandpass", 0.8); return; // Feather Wings: wingbeats
    case 95: drum(o, "block", t); drum(o, "block", t + 0.12); chime(o, t + 0.3, [67, 71, 74], 0.1, "triangle", 0.12); return; // Grandpa Acorn: knocks and an old tune
    case 96: hiss(o, t, 0.9, 0.3, 700, "lowpass"); tone(o, t, 600, 0.9, "saw", 0.04, { from: 100 }); return; // Rocket Pack: ignition
    case 97: tone(o, t, midi(84), 0.6, "sine", 0.08, { from: midi(72), vib: 0.6 }); voice(o, t + 0.2, midi(91), 0.3, "triangle", 0.06); return; // Zoe's Holo Ring: a hologram
    case 98: drum(o, "metal", t); drum(o, "kick", t); voice(o, t, 150, 0.3, "sine", 0.4, 60); drum(o, "metal", t + 0.2); return; // Dino Gauntlets: clang
    case 99: hiss(o, t, 0.15, 0.25, 6000, "highpass"); hiss(o, t + 0.18, 0.2, 0.25, 7000, "highpass"); voice(o, t + 0.2, 3000, 0.2, "triangle", 0.05); return; // Chef's Knife: sharpened, shing
    case 100: voice(o, t, 700, 0.7, "sawtooth", 0.06, 1100); hiss(o, t, 0.7, 0.1, 3500, "bandpass", 2); return; // Saw Blade: a buzzing saw
    case 101: tone(o, t, midi(84), 0.4, "p25", 0.07, { from: midi(60) }); chime(o, t + 0.4, [96, 91, 88, 84], 0.04, "sine", 0.1); return; // Belmonti's Scepter: a warp
    case 102: hiss(o, t, 0.5, 0.12, 2500, "bandpass", 0.5); for (let k = 0; k < 5; k++) voice(o, t + 0.1 + k * 0.07, 400 + Math.random() * 600, 0.05, "square", 0.04); return; // Chatterbox: radio chatter
    case 103: voice(o, t, 300, 0.05, "square", 0.2, 100); hiss(o, t + 0.05, 1.0, 0.25, 1200, "lowpass"); return; // Smoke Shell: a pop, smoke
    // Events.
    case 104: [0, 0.4, 0.7, 0.9, 1.05, 1.17].forEach((d) => drum(o, "kick", t + d)); tone(o, t + 0.5, midi(84), 0.7, "p25", 0.06, { from: midi(60) }); return; // Adrenaline Rush: the heart races
    case 105: for (let k = 0; k < 3; k++) hiss(o, t + k * 0.12, 0.08, 0.15, 3000, "bandpass", 1); for (let k = 0; k < 6; k++) voice(o, t + 0.4 + k * 0.05, midi(84 + ((k * 7) % 12)), 0.04, "square", 0.04); return; // Rampant Research: pages, typing
    case 106: tone(o, t, 80, 1.0, "saw", 0.06, { from: 1200 }); chime(o, t, [96, 91, 86, 79, 74], 0.15, "sine", 0.06); drum(o, "kick", t + 1.0); hiss(o, t + 1.0, 0.6, 0.3, 300, "lowpass"); return; // Cosmic Banishment: a portal swallows
    case 107: hiss(o, t, 0.06, 0.4, 2000, "bandpass", 0.8); hiss(o, t + 0.2, 0.3, 0.2, 1500, "bandpass", 1); chime(o, t + 0.35, [72, 79], 0.1, "square", 0.08); return; // Tag Team: a high five, a swap
    // Sectors: the place's own sound when its line fires.
    case 108: chime(o, t, [81, 84, 88, 93], 0.08, "sine", 0.1); return;
    case 109: for (let k = 0; k < 4; k++) voice(o, t + k * 0.06, midi(84 + ((k * 5) % 12)), 0.05, "square", 0.05); return;
    case 110: hiss(o, t, 0.05, 0.15, 4000, "bandpass", 2); voice(o, t + 0.06, midi(96), 0.6, "triangle", 0.12); return;
    case 111: drum(o, "metal", t); drum(o, "metal", t + 0.15); return;
    case 112: hiss(o, t, 0.25, 0.2, 2000, "bandpass", 2); hiss(o, t + 0.25, 0.1, 0.3, 6000, "highpass"); return;
    case 113: for (let k = 0; k < 5; k++) voice(o, t + k * 0.05, 2500 + Math.random() * 1500, 0.05, "triangle", 0.05); return;
    case 114: hiss(o, t, 0.8, 0.08, 1200, "bandpass", 0.6); chime(o, t + 0.2, [65, 69, 72], 0.12, "triangle", 0.12); return;
    case 115: voice(o, t, 700, 0.5, "sawtooth", 0.05, 1000); drum(o, "block", t + 0.5); return;
    case 116: hiss(o, t, 0.08, 0.35, 4000, "highpass"); hiss(o, t + 0.05, 1.2, 0.3, 180, "lowpass"); voice(o, t + 0.05, 55, 0.9, "sine", 0.25, 32); return;
    case 117: voice(o, t, 140, 0.09, "square", 0.08, 110); voice(o, t + 0.13, 150, 0.09, "square", 0.08, 115); hiss(o, t + 0.25, 0.3, 0.1, 600, "lowpass"); return;
    case 118: growl(o, t, 0.6, 70, 60, 0.12, 28, 400); hiss(o, t + 0.4, 0.1, 0.2, 5000, "highpass"); return;
    case 119: chime(o, t, [84, 91, 88, 96], 0.12, "sine", 0.08); return;
    case 120: for (let k = 0; k < 4; k++) voice(o, t + k * 0.05, 2600 + Math.random() * 1200, 0.05, "triangle", 0.05); for (let k = 0; k < 2; k++) voice(o, t + 0.3 + k * 0.18, 1900, 0.14, "triangle", 0.05, 1300); return;
    case 121: voice(o, t, midi(88), 1.2, "sine", 0.08); for (let k = 0; k < 3; k++) voice(o, t + 0.2 + k * 0.1, 500, 0.06, "sine", 0.06, 1100); return;
    case 122: hiss(o, t, 0.1, 0.4, 1200, "bandpass", 0.6); hiss(o, t + 0.1, 0.5, 0.25, 800, "lowpass"); return;
    case 123: tone(o, t, midi(84), 0.4, "tri", 0.12, { from: midi(96) }); voice(o, t + 0.4, 3000, 0.1, "square", 0.04); return;
    case 124: hiss(o, t, 0.1, 0.4, 5000, "highpass"); voice(o, t, 2600, 0.4, "triangle", 0.06, 1800); return;
    case 125: hiss(o, t, 1.0, 0.3, 200, "lowpass"); for (let k = 0; k < 4; k++) voice(o, t + k * 0.13, 90 - k * 10, 0.2, "sine", 0.3, 50); return;
    case 126: hiss(o, t, 0.08, 0.4, 4500, "highpass"); for (let k = 0; k < 6; k++) voice(o, t + k * 0.03, 800 + Math.random() * 1600, 0.03, "square", 0.06); hiss(o, t + 0.1, 1.0, 0.3, 160, "lowpass"); return;
    case 127: hiss(o, t, 1.0, 0.1, 600, "bandpass", 4); for (let k = 0; k < 4; k++) drum(o, "block", t + 0.2 + k * 0.08, k % 2 === 0); return;
    case 128: chime(o, t, [88, 95, 100, 107], 0.05, "sine", 0.08); return;
    case 129: voice(o, t, 2400, 0.06, "square", 0.08, 1200); voice(o, t + 0.1, 220, 0.35, "square", 0.06, 800); return;
    case 130: for (let k = 0; k < 14; k++) hiss(o, t + k * 0.022, 0.015, 0.12, 7000, "highpass"); hiss(o, t + 0.35, 0.4, 0.15, 5500, "highpass"); return;
  }
  // The characters: a cry in their own voice (voices.ts).
  const cry = voiceOf(cardId);
  if (cry) {
    cry.cry(kitFor(o), t);
    return;
  }
  const st = attackStyle(cardId);
  const p = pitchOf(cardId);
  switch (st.kind) {
    case "bite": case "slash": case "tackle": case "punch":
      growl(o, t, 0.3, 260 * p, 180 * p, 0.14, 10, 1500);
      break;
    case "zap": case "beam": case "shot":
      [0, 4, 7, 12].forEach((d, k) => voice(o, t + k * 0.04, midi(72 + d) * p, 0.06, "square", 0.06));
      break;
    case "flame":
      hiss(o, t, 0.35, 0.2, 800, "lowpass");
      growl(o, t, 0.3, 150 * p, 110 * p, 0.12, 16, 900);
      break;
    case "wave":
      for (let k = 0; k < 3; k++) voice(o, t + k * 0.07, (500 + k * 160) * p, 0.06, "sine", 0.12, 1000 * p);
      break;
    case "frost":
      chime(o, t, [88, 93, 98].map((m) => m + Math.round(12 * Math.log2(p))), 0.05, "triangle", 0.08);
      break;
    case "magic":
      chime(o, t, [76, 81, 84, 88].map((m) => m + Math.round(12 * Math.log2(p))), 0.05, "sine", 0.1);
      break;
    case "sting":
      growl(o, t, 0.35, 220 * p, 260 * p, 0.06, 45, 2500);
      break;
    case "quake":
      voice(o, t, 80 * p, 0.4, "sine", 0.4, 45);
      hiss(o, t, 0.3, 0.2, 220, "lowpass");
      break;
    case "sonic":
      voice(o, t, 1400 * p, 0.12, "square", 0.06, 2600 * p);
      break;
    case "wail":
      tone(o, t, 600 * p, 0.5, "sine", 0.09, { from: 800 * p, vib: 0.6 });
      break;
  }
  if (st.boss) growl(o, t + 0.2, 0.6, 140, 70, 0.2, 7, 900);
}
