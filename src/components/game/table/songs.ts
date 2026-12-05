/**
 * A chiptune song for every Sector, and the title theme (owner, 2026-12-05: "make a chiptune song that matches the vibe
 * of each sector and its art"). Each is written by hand from its Sector's illustration and flavor text, and from the
 * lore where it says something (thenomnomicon.com, Lore): its tempo, mode, instruments, beat, melody and the sounds of
 * the place. `audio.ts` plays them.
 *
 * Notation:
 * - `melody`: one token an eighth note (two steps), bars split by `|` for reading. A number is a degree of `scale` from
 *   the key (0 the tonic; 7 an octave up in a seven-note scale; -1 the note under the tonic), `#`/`b` raise or lower it a
 *   semitone, `_` holds the note before, `.` is a rest, `a:b` two sixteenths.
 * - `bass` and layer patterns: one character a step (16 a bar, or 12 in 6/8). In the bass, a digit is scale steps above
 *   the bar's chord root (0 root, 2 third, 4 fifth), `o` its octave, `.` nothing. In an `arp`/`roll` layer a digit picks
 *   a chord tone (0 root, 1 third, 2 fifth, 3 octave, 4 the tenth); a `stab` plays the chord on `x` (softer on `o`); a
 *   `pad` holds the chord through each bar.
 * - `kit`: a drum's hits, one character a step (`x` hard, `o` soft).
 * - `fx`: [sound, every n bars, on bar, at step]: the place's own noises (rain, gulls, a howl, a cash register…).
 */
export type Wave = "sq" | "p25" | "p12" | "tri" | "saw" | "sine";
export type DrumKey = "kick" | "low" | "mid" | "high" | "shaker" | "clap" | "block" | "snare" | "hat" | "metal" | "timp";
export type FxKey =
  | "rain" | "wind" | "surf" | "fire" | "bubbles" | "thunder" | "howl" | "gull" | "drip" | "frog" | "ding" | "sonar" | "chatter"
  | "rattle" | "roar" | "zap" | "chant" | "saw" | "sparkle" | "whisper" | "boing" | "creak" | "rumble" | "bleep" | "bell" | "tick";
export type Layer = { kind: "arp" | "roll" | "stab" | "pad"; wave: Wave; vol: number; pattern?: string; oct?: number };
export type Song = {
  name: string;
  bpm: number;
  /** Steps a bar: 16 (4/4) or 12 (6/8). */
  steps?: 12 | 16;
  /** The bass's key note (MIDI); the lead plays two octaves up unless `lead.oct` says otherwise. */
  root: number;
  scale: number[];
  /** Eight bars, a chord a bar, as scale degrees. */
  chords: number[];
  swing?: number;
  lead: { wave: Wave; vol: number; oct?: number; vib?: number; slide?: boolean; echo?: boolean; staccato?: boolean };
  melody: string;
  /** The chorus: a second melody, over its own eight chords, for the middle part (else the theme a fourth up). */
  melodyB?: string;
  chordsB?: number[];
  bass: { wave: Wave; vol: number; pattern: string };
  layers?: Layer[];
  kit: Partial<Record<DrumKey, string>>;
  fx?: [FxKey, number, number, number][];
};

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MIXO = [0, 2, 4, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const HARMONIC = [0, 2, 3, 5, 7, 8, 11];
const PHRYG_DOM = [0, 1, 4, 5, 7, 8, 10];
const DOUBLE_HARM = [0, 1, 4, 5, 7, 8, 11];
const LOCRIAN = [0, 1, 3, 5, 6, 8, 10];

export const SONGS: Record<number, Song> = {
  // Belmonti's Arcanum: "part Mystical Oracle, part Mechanical Artificiary" (lore). A music box over clockwork, a
  // harmonic-minor waltz of secrets in deep blue.
  108: {
    name: "Secrets of the Deep Past", bpm: 112, root: 45, scale: HARMONIC, chords: [0, 0, 5, 5, 3, 3, 4, 4],
    lead: { wave: "p12", vol: 0.06, vib: 0.25, echo: true },
    melody: "4 _ 3 2 3 _ _ . | 2 _ 1 0 -1 _ _ . | 0 2 4 7 5 _ 4 . | 3 _ 2 1 2 _ _ . | 4 _ 5 4 3 _ 2 3 | 4 _ 7 _ 6 _ 5 . | 4 3 2 1 0 _ -1 _ | 0 _ _ _ . . . .",
    melodyB: "9 _ 8 7 8 _ 9 _ | 10 _ _ _ 7 _ . . | 8 _ 7 6 7 _ 8 _ | 6 _ _ _ 4 _ . . | 7 _ 6 5 6 _ 7 _ | 8 _ 6 _ 4 _ . . | 4 4:5 6 7 6 _ 5 _ | 4 _ _ _ . . . .",
    chordsB: [5, 5, 3, 3, 1, 1, 4, 4],
    bass: { wave: "tri", vol: 0.3, pattern: "0.......4......." },
    layers: [{ kind: "roll", wave: "sine", vol: 0.05, oct: 3, pattern: "3.1.2.4.3.2.1.2." }],
    kit: { block: "x...o...x...o...", hat: "..o.......o....." },
    fx: [["sparkle", 2, 1, 8]],
  },
  // Cliffview Labs: "Mt. City's premiere device research facility". Clean lydian sci-fi, a running arpeggiator, bleeps,
  // sea spray at the foot of the cliffs.
  109: {
    name: "Premiere Research", bpm: 128, root: 41, scale: LYDIAN, chords: [0, 0, 1, 1, 4, 4, 3, 1],
    lead: { wave: "sq", vol: 0.045, echo: true },
    melody: "4 _ _ 3 4 _ 6 _ | 7 _ _ _ 6 4 2 _ | 3 _ _ 2 3 _ 4 _ | 1 _ _ _ . . 0 1 | 2 _ 4 _ 6 _ 7 _ | 8 _ 7 6 7 _ 4 _ | 3 _ 4 6 5 _ 4 3 | 4 _ _ _ . . . .",
    melodyB: "8 _ 7 8 10 _ 8 _ | 7 _ 5 _ 3 _ . . | 9 _ 8 9 11 _ 9 _ | 8 _ 6 _ 4 _ . . | 9 _ 9 8 9 _ 11 _ | 12 _ 11 _ 9 _ . . | 8 _ 7 _ 6 _ 4 _ | 4 _ _ _ . . . .",
    chordsB: [3, 3, 4, 4, 5, 5, 1, 4],
    bass: { wave: "tri", vol: 0.32, pattern: "0...0...0.4.0..." },
    layers: [{ kind: "arp", wave: "p25", vol: 0.03, oct: 2, pattern: "0124012401240124" }],
    kit: { kick: "x...x...x...x...", hat: "..x...x...x...x.", snare: "....o.......o..." },
    fx: [["bleep", 1, 0, 14], ["surf", 4, 0, 0]],
  },
  // Dino Mart: "one-stop-shop for all things DINO!". A bouncy shop jingle with a walking bass, off-beat stabs and the
  // till ringing.
  110: {
    name: "All Things Dino", bpm: 134, root: 43, scale: MAJOR, chords: [0, 0, 3, 4, 0, 5, 3, 4], swing: 0.12,
    lead: { wave: "sq", vol: 0.05, staccato: true },
    melody: "4 4 5 4 2 _ 0 _ | 1 2 3 _ 4 _ . . | 5 5 6 5 3 _ 1 _ | 2 3 4 _ 5 _ . . | 7 _ 6 5 4 _ 2 _ | 5 _ 4 3 2 _ 0 _ | 1 _ 2 _ 3 _ 4 _ | 7 _ 4 _ 0 _ . .",
    melodyB: "5 _ 5 6 7 _ 5 _ | 4 _ 2 _ 0 _ . . | 4 _ 4 5 7 _ 9 _ | 7 _ _ _ . . . . | 8 _ 8 7 6 _ 5 _ | 4 _ 5 _ 6 _ . . | 7 _ 6 _ 5 _ 4 _ | 2 _ 3 _ 4 _ . .",
    chordsB: [3, 3, 0, 0, 1, 1, 4, 4],
    bass: { wave: "tri", vol: 0.32, pattern: "0...2...4...5..." },
    layers: [{ kind: "arp", wave: "p25", vol: 0.022, oct: 2, pattern: "0124212401242124" }, { kind: "stab", wave: "p25", vol: 0.03, pattern: "..x...x...x...x." }],
    kit: { kick: "x...x...x...x...", snare: "....x.......x...", hat: "o.o.o.o.o.o.o.o." },
    fx: [["ding", 8, 7, 12]],
  },
  // Zoe's Garage: an artifact repair shop in the Southern Slums, Kaiju Hunting House #037 (lore): "You break it, I
  // remake it". Mixolydian workshop funk, slap bass, metal clanks.
  111: {
    name: "You Break It, I Remake It", bpm: 128, root: 38, scale: MIXO, chords: [0, 0, 6, 6, 3, 3, 0, 4],
    lead: { wave: "p25", vol: 0.05, staccato: true },
    melody: ". 4 . 4 6 _ 4 2 | 3 _ 2 0 . . 0 _ | . 4 . 4 6 _ 7 _ | 8 _ 7 6 4 _ . . | 7 _ 6 _ 4 _ 3 4 | 6 _ _ 4 3 _ 2 _ | 0 _ 2 3 4 _ 6 _ | 7 _ 6 4 0 _ . .",
    melodyB: "7 _ 7 6 7 _ 9 _ | 10 _ 9 _ 7 _ . . | 8 _ 8 7 8 _ 10 _ | 11 _ 10 _ 8 _ . . | 9 _ 8 _ 6 _ 4 _ | 6 _ 7 _ 8 _ . . | 7 _ 6 _ 5 _ 4 _ | 4 _ _ _ . . . .",
    chordsB: [3, 3, 4, 4, 6, 6, 4, 4],
    bass: { wave: "tri", vol: 0.34, pattern: "0..o0..o..0.o.4." },
    layers: [{ kind: "arp", wave: "p25", vol: 0.022, oct: 2, pattern: "0124212401242124" }, { kind: "stab", wave: "p25", vol: 0.03, pattern: "....x..x....x.x." }],
    kit: { kick: "x.....x...x.....", snare: "....x.......x..o", hat: "oooooooooooooooo", metal: "..x.......x....." },
    fx: [["zap", 8, 3, 12]],
  },
  // Hush Street Alley: "Watch yourself, the shadows bite back that way." Noir: a swung walking bass, a muted lead with a
  // blue note, rimshots, a drip.
  112: {
    name: "The Shadows Bite Back", bpm: 92, root: 40, scale: DORIAN, chords: [0, 0, 3, 3, 0, 0, 4, 4], swing: 0.2,
    lead: { wave: "p12", vol: 0.06, vib: 0.2 },
    melody: "0 _ 2 3 3# 4 _ . | 3 _ 2 0 . . . . | 4 _ 6 7 6 4 3 _ | 2 _ _ _ . . . . | 7 _ 6 4 3# 3 2 _ | 0 _ _ 2 . 3 . 4 | 6 _ 4 _ 3 _ 2 _ | 0 _ _ _ . . . .",
    melodyB: "7 _ 6 _ 4 _ 3# _ | 3 _ _ _ . . . . | 6 _ 4 _ 3 _ 2 _ | 0 _ _ _ . . . . | 4 _ 6 _ 7 _ 9 _ | 8 _ 7 _ 6 _ . . | 4 _ 3# _ 3 _ 2 _ | 0 _ _ _ . . . .",
    chordsB: [5, 5, 4, 4, 3, 3, 4, 4],
    bass: { wave: "tri", vol: 0.32, pattern: "0...2...4...5..." },
    layers: [{ kind: "pad", wave: "sine", vol: 0.025 }],
    kit: { kick: "x.......x.......", block: "....o.......o...", hat: "o.o.o.o.o.o.o.o." },
    fx: [["drip", 2, 1, 6]],
  },
  // Street Top Marketplace: "Mutations? Of course my friend, this way please..." Buskers in the plazas (lore): a dorian
  // bazaar tune, oom-pah bass, accordion stabs, clapping, the crowd.
  113: {
    name: "This Way, Please", bpm: 130, root: 43, scale: DORIAN, chords: [0, 0, 3, 3, 6, 6, 4, 4],
    lead: { wave: "sq", vol: 0.05 },
    melody: "0 2 3 4 3 2 0 _ | 4 _ 4 _ 3 2 3 _ | 6 _ 4 _ 3 _ 2 _ | 3 4 3 2 0 _ . . | 7 _ 6 4 6 _ 4 3 | 4 _ 3 2 3 _ 2 0 | 2 3 4 6 7 _ 6 4 | 3 _ 2 _ 0 _ . .",
    melodyB: "3 _ 4 6 7 _ 6 4 | 6 _ 7 _ 8 _ . . | 7 _ 6 4 3 _ 4 6 | 4 _ _ _ . . . . | 6 _ 7 8 9 _ 8 7 | 8 _ 7 _ 6 _ 4 _ | 3 _ 4 _ 2 _ 1 _ | 0 _ _ _ . . . .",
    chordsB: [3, 3, 4, 4, 6, 6, 0, 0],
    bass: { wave: "tri", vol: 0.32, pattern: "0...4...0...4..." },
    layers: [{ kind: "arp", wave: "p25", vol: 0.022, oct: 2, pattern: "0124212401242124" }, { kind: "stab", wave: "saw", vol: 0.022, pattern: "..x...x...x...x." }],
    kit: { kick: "x...x...x...x...", clap: "....x.......x...", hat: "..o...o...o...o." },
    fx: [["chatter", 4, 2, 0]],
  },
  // Restful Bonfire: "Everyone needs a break every now and then." A campfire lullaby: a picked guitar, a soft triangle
  // tune, the fire crackling, no drums.
  114: {
    name: "A Break Now and Then", bpm: 82, root: 41, scale: MAJOR, chords: [0, 0, 3, 3, 5, 5, 4, 4],
    lead: { wave: "tri", vol: 0.1, echo: true },
    melody: "4 _ _ 2 4 _ 5 _ | 4 _ _ _ 2 _ _ . | 3 _ _ 4 5 _ 7 _ | 5 _ _ _ 4 _ _ . | 2 _ _ 4 5 _ 4 _ | 2 _ _ 0 2 _ _ . | 1 _ 2 _ 4 _ 2 _ | 0 _ _ _ _ _ . .",
    melodyB: "3 _ _ 5 7 _ 5 _ | 4 _ _ _ 2 _ _ . | 3 _ _ 4 5 _ 4 _ | 2 _ _ _ _ _ . . | 5 _ _ 7 8 _ 7 _ | 5 _ _ _ 4 _ _ . | 3 _ 2 _ 1 _ 2 _ | 0 _ _ _ _ _ . .",
    chordsB: [3, 3, 0, 0, 5, 5, 4, 4],
    bass: { wave: "tri", vol: 0.26, pattern: "0.......4......." },
    layers: [{ kind: "roll", wave: "p25", vol: 0.03, oct: 1, pattern: "0.2.3.1.0.2.3.2." }],
    kit: { shaker: "..o...o...o...o." },
    fx: [["fire", 1, 0, 0]],
  },
  // Hunger's Edge Lumber Co.: "The jungle consumes all in its path... 'til it meets me saw!" The mills hold the jungle
  // back with Scytheratops (lore). A work song: log drums, axe chops, a saw's zing, HEY!
  115: {
    name: "'Til It Meets Me Saw", bpm: 120, root: 40, scale: MIXO, chords: [0, 0, 6, 6, 0, 0, 3, 4],
    lead: { wave: "sq", vol: 0.05 },
    melody: "0 _ 0 2 4 _ 4 _ | 6 _ 4 _ 2 _ . . | 0 _ 0 2 4 _ 6 _ | 7 _ _ _ . . . . | 7 _ 6 4 6 _ 4 2 | 4 _ 2 0 2 _ . . | 0 _ 2 _ 4 _ 6 _ | 7 _ 4 _ 0 _ . .",
    melodyB: "3 _ 3 4 5 _ 5 _ | 7 _ 5 _ 3 _ . . | 4 _ 4 5 6 _ 6 _ | 7 _ _ _ . . . . | 6 _ 6 7 8 _ 7 6 | 7 _ 6 _ 4 _ . . | 2 _ 4 _ 6 _ 4 _ | 0 _ _ _ . . . .",
    chordsB: [3, 3, 0, 0, 6, 6, 4, 4],
    bass: { wave: "tri", vol: 0.34, pattern: "0..0..0.4..4..4." },
    layers: [{ kind: "arp", wave: "p25", vol: 0.022, oct: 2, pattern: "0124212401242124" }, { kind: "stab", wave: "p25", vol: 0.03, pattern: "x.......x......." }],
    kit: { kick: "x...x...x...x...", low: "x.....x.x.....x.", block: "....x.......x..." },
    fx: [["chant", 4, 3, 8], ["saw", 8, 6, 0]],
  },
  // Rain Master's Canopy: "His banjo licks may lead you to safety or call the storms..." Bluegrass in the jungle: banjo
  // rolls, a twangy lead, the rain, now and then thunder.
  116: {
    name: "Banjo Licks and Storms", bpm: 132, root: 43, scale: MAJOR, chords: [0, 0, 3, 0, 0, 0, 4, 0],
    lead: { wave: "p25", vol: 0.05, slide: true },
    melody: "4 4:5 4 2 0 _ 2 _ | 4 _ 5 _ 4 2 0 . | 3 3:4 3 1 -1 _ 1 _ | 3 _ 4 _ 3 1 -1 . | 4 _ 7 _ 6:7 6 4 _ | 5 _ 4 2 0 _ 2 _ | 4 2 4 5 6 _ 4 _ | 7 _ 4 _ 0 _ . .",
    melodyB: "5 5:6 5 3 1 _ 3 _ | 5 _ 6 _ 7 _ . . | 4 4:5 4 2 0 _ 2 _ | 4 _ 5 _ 4 _ . . | 6 6:7 6 4 1 _ 4 _ | 6 _ 7 _ 8 _ . . | 7 _ 4 _ 2 _ 1 _ | 0 _ _ _ . . . .",
    chordsB: [3, 3, 0, 0, 4, 4, 0, 0],
    bass: { wave: "tri", vol: 0.3, pattern: "0...4...0...4..." },
    layers: [{ kind: "roll", wave: "p25", vol: 0.035, oct: 2, pattern: "0231023102310231" }],
    kit: { kick: "x.......x.......", snare: "....o.......o..." },
    fx: [["rain", 1, 0, 0], ["thunder", 8, 7, 4]],
  },
  // Whispering Swamplands: "beyond the reach of the city lights" (lore). An eerie minor drift, a wavering lead, frogs,
  // bubbles, whispers.
  117: {
    name: "Whispers in the Reeds", bpm: 90, root: 38, scale: MINOR, chords: [0, 0, 1, 1, 0, 0, 5, 4],
    lead: { wave: "sine", vol: 0.09, vib: 0.5, echo: true },
    melody: "4 _ _ 3 4 _ _ . | 5 _ 4 _ 3 _ _ . | 2 _ _ 3 2 _ 0 _ | -1 _ _ _ . . . . | 7 _ _ 5 4 _ 5 _ | 3 _ _ _ 2 _ 3 _ | 4 _ 3 _ 1 _ 0 _ | 0 _ _ _ . . . .",
    melodyB: "7 _ _ _ 8 _ 7 _ | 5 _ _ _ . . . . | 6 _ _ _ 7 _ 6 _ | 4 _ _ _ . . . . | 5 _ _ 4 5 _ 6 _ | 7 _ _ _ 6 _ _ . | 4 _ 3 _ 1 _ -1 _ | 0 _ _ _ . . . .",
    chordsB: [5, 5, 4, 4, 3, 3, 4, 4],
    bass: { wave: "tri", vol: 0.28, pattern: "0.......4......." },
    layers: [{ kind: "pad", wave: "tri", vol: 0.03 }],
    kit: { kick: "x.......x......." },
    fx: [["frog", 1, 0, 6], ["bubbles", 2, 1, 0], ["whisper", 4, 3, 0]],
  },
  // Tangleroot Ravine: "Hey boss, I uh, I think we may have lost the trail..." Phrygian and tense: a pulsing ostinato,
  // low toms, a melody that wanders and doubles back, creaking roots.
  118: {
    name: "Lost the Trail", bpm: 112, root: 40, scale: PHRYGIAN, chords: [0, 0, 1, 1, 0, 0, 6, 1],
    lead: { wave: "sq", vol: 0.045 },
    melody: "0 _ 1 _ 0 _ -1 _ | 0 _ _ _ . . 3 _ | 4 _ 3 _ 1 _ 0 _ | 1 _ _ _ . . . . | 4 _ 5 _ 4 3 1 _ | 3 _ 4 _ 5 _ 7 _ | 8 _ 7 5 4 _ 3 1 | 0 _ _ _ . . . .",
    melodyB: "7 _ 8 _ 7 _ 5 _ | 4 _ _ _ . . 5 _ | 6 _ 7 _ 6 _ 4 _ | 3 _ _ _ . . . . | 1 _ 3 _ 4 _ 5 _ | 7 _ 5 _ 4 _ 3 _ | 1 _ 0 _ 1 _ 3 _ | 0 _ _ _ . . . .",
    chordsB: [5, 5, 6, 6, 1, 1, 0, 0],
    bass: { wave: "tri", vol: 0.32, pattern: "0..0..0.0..0..1." },
    layers: [{ kind: "roll", wave: "p12", vol: 0.03, oct: 2, pattern: "0.1.0.2.0.1.0.3." }],
    kit: { low: "x..x..x...x..x..", mid: "..........x....x" },
    fx: [["creak", 4, 1, 4]],
  },
  // Grove of Silence: "My compass is spinning, yet I feel so at peace..." The Dawn Tree's ancient grove (lore). Slow
  // lydian, bells, a held chord, sparkles drifting.
  119: {
    name: "So at Peace", bpm: 72, root: 41, scale: LYDIAN, chords: [0, 0, 1, 1, 0, 0, 4, 1],
    lead: { wave: "tri", vol: 0.1, echo: true },
    melody: "7 _ _ _ 6 _ 4 _ | 3 _ _ _ 4 _ _ . | 2 _ _ 3 4 _ 6 _ | 4 _ _ _ _ _ . . | 7 _ _ 8 9 _ 8 _ | 7 _ _ _ 6 _ 4 _ | 3 _ 4 _ 6 _ 4 _ | 0 _ _ _ _ _ . .",
    melodyB: "6 _ _ _ 7 _ 8 _ | 7 _ _ _ 6 _ _ . | 8 _ _ _ 9 _ 10 _ | 9 _ _ _ 8 _ _ . | 7 _ _ 8 9 _ 8 _ | 7 _ _ _ 6 _ 4 _ | 3 _ _ _ 4 _ _ _ | 4 _ _ _ _ _ . .",
    chordsB: [3, 3, 4, 4, 5, 5, 1, 1],
    bass: { wave: "tri", vol: 0.24, pattern: "0..............." },
    layers: [{ kind: "pad", wave: "sine", vol: 0.03 }, { kind: "roll", wave: "sine", vol: 0.04, oct: 3, pattern: "3...2...4...2..." }],
    kit: { shaker: "........o......." },
    fx: [["sparkle", 2, 0, 4]],
  },
  // Dock City Market: "A bustling market where the city meets the sea..." A 6/8 sea shanty with an accordion, gulls and a
  // ship's bell.
  120: {
    name: "Where the City Meets the Sea", bpm: 156, steps: 12, root: 43, scale: MAJOR, chords: [0, 3, 0, 4, 0, 3, 4, 0],
    lead: { wave: "sq", vol: 0.05 },
    melody: "0 _ 0 0 _ 2 | 4 _ 2 0 _ . | 4 _ 4 4 _ 5 | 6 _ 5 4 _ . | 7 _ 6 5 _ 4 | 3 _ 5 4 _ 2 | 1 _ 2 3 _ 1 | 0 _ _ _ . .",
    melodyB: "5 _ 5 6 _ 5 | 4 _ 2 0 _ . | 3 _ 3 4 _ 5 | 6 _ 4 2 _ . | 7 _ 7 8 _ 7 | 6 _ 4 5 _ 6 | 4 _ 2 1 _ 2 | 0 _ _ _ . .",
    chordsB: [3, 3, 0, 0, 1, 4, 4, 0],
    bass: { wave: "tri", vol: 0.32, pattern: "0.....4....." },
    layers: [{ kind: "stab", wave: "saw", vol: 0.022, pattern: "..x.x...x.x." }],
    kit: { kick: "x.....x.....", hat: "..o.o...o.o." },
    fx: [["gull", 4, 1, 0], ["bell", 8, 7, 6]],
  },
  // The Dark and Deep: "And then it had me; pulling me down into the dark." Slow and cold: a heartbeat, sonar pings,
  // bubbles, a locrian lead lost in its echo.
  121: {
    name: "Down into the Dark", bpm: 66, root: 36, scale: LOCRIAN, chords: [0, 0, 1, 1, 0, 0, 4, 4],
    lead: { wave: "sine", vol: 0.09, vib: 0.3, echo: true },
    melody: ". . . . 4 _ _ _ | 3 _ _ _ 1 _ _ . | . . . . 0 _ 1 _ | -2 _ _ _ _ _ . . | . . 4 _ 6 _ 5 _ | 4 _ _ _ 3 _ _ . | 1 _ _ 0 1 _ 3 _ | 0 _ _ _ _ _ _ .",
    melodyB: ". . . . 7 _ _ _ | 8 _ _ _ 7 _ _ . | . . . . 6 _ 5 _ | 4 _ _ _ _ _ . . | . . 3 _ 4 _ 5 _ | 4 _ _ _ 1 _ _ . | 0 _ _ 1 0 _ -2 _ | 0 _ _ _ _ _ _ .",
    chordsB: [5, 5, 4, 4, 1, 1, 0, 0],
    bass: { wave: "tri", vol: 0.3, pattern: "0..............." },
    layers: [{ kind: "pad", wave: "tri", vol: 0.025 }],
    kit: { kick: "x..o............" },
    fx: [["sonar", 2, 0, 0], ["bubbles", 1, 0, 10]],
  },
  // The Dockside Kraken: "The chef's special tonight is 'Fried Bubblecrab'!" A rowdy minor shanty in a tavern on a ship in
  // a kraken's grip: accordion, stomps, the beast's roar.
  122: {
    name: "Fried Bubblecrab Tonight", bpm: 164, steps: 12, root: 38, scale: MINOR, chords: [0, 0, 6, 6, 5, 5, 4, 4],
    lead: { wave: "sq", vol: 0.05 },
    melody: "0 _ 0 2 _ 3 | 4 _ 3 2 _ 0 | -1 _ -1 1 _ 2 | 3 _ 2 1 _ . | 4 _ 4 5 _ 6 | 7 _ 6 5 _ 4 | 3 _ 1 2 _ 4 | 0 _ _ _ . .",
    melodyB: "7 _ 7 8 _ 9 | 10 _ 9 8 _ 7 | 6 _ 6 7 _ 8 | 9 _ 8 7 _ . | 7 _ 7 9 _ 11 | 10 _ 9 8 _ 7 | 8 _ 6 4 _ 6 | 7 _ _ _ . .",
    chordsB: [5, 5, 6, 6, 0, 0, 4, 4],
    bass: { wave: "tri", vol: 0.34, pattern: "0.....4....." },
    layers: [{ kind: "stab", wave: "saw", vol: 0.024, pattern: "..x.x...x.x." }],
    kit: { kick: "x.....x.....", low: "......x.....", hat: "..o.o...o.o." },
    fx: [["roar", 8, 3, 0], ["bell", 8, 7, 0]],
  },
  // Slippery Caverns: "Slippery when frozen; frozen 90% of the year." Glassy bells, a lead that slides from note to note,
  // drips echoing in the ice.
  123: {
    name: "Frozen Ninety Percent", bpm: 126, root: 40, scale: MINOR, chords: [0, 0, 5, 5, 2, 2, 6, 4],
    lead: { wave: "p25", vol: 0.05, slide: true, echo: true },
    melody: "7 _ 6 _ 4 _ 2 _ | 4 _ _ 3 2 _ _ . | 0 _ 2 _ 4 _ 6 _ | 7 _ _ _ 9 _ _ . | 8 _ 7 _ 6 _ 4 _ | 5 _ _ 4 3 _ _ . | 2 _ 3 _ 4 _ 6 5 | 4 _ _ _ . . . .",
    melodyB: "3 _ 4 _ 5 _ 7 _ | 8 _ _ 7 5 _ _ . | 5 _ 6 _ 7 _ 9 _ | 10 _ _ 9 7 _ _ . | 6 _ 7 _ 8 _ 10 _ | 11 _ 10 _ 8 _ 6 _ | 4 _ 6 _ 5 _ 4 _ | 4 _ _ _ . . . .",
    chordsB: [3, 3, 5, 5, 6, 6, 4, 4],
    bass: { wave: "tri", vol: 0.3, pattern: "0.....0...4....." },
    layers: [{ kind: "roll", wave: "sine", vol: 0.035, oct: 3, pattern: "3.4.2.4.3.4.2.4." }],
    kit: { kick: "x.....x...x.....", hat: "..o...o...o...o." },
    fx: [["drip", 1, 0, 9]],
  },
  // Northstar Barrier: "The great wall separating the city and the Tundra..." A cold march: timpani, a brass lead, the
  // wind, and the Mist Howlers, "more musical than a wolf" (lore).
  124: {
    name: "The Great Wall", bpm: 100, root: 38, scale: MINOR, chords: [0, 0, 5, 5, 6, 6, 0, 0],
    lead: { wave: "saw", vol: 0.035, vib: 0.15 },
    melody: "0 _ _ 0 4 _ _ _ | 3 _ 2 _ 3 _ 4 _ | 2 _ _ 2 5 _ _ _ | 4 _ _ _ . . . . | 7 _ _ 6 5 _ 4 _ | 5 _ 6 _ 7 _ _ _ | 6 _ 4 _ 5 _ 3 _ | 4 _ _ _ . . . .",
    melodyB: "3 _ _ 3 5 _ _ _ | 7 _ 5 _ 3 _ _ _ | 4 _ _ 4 6 _ _ _ | 8 _ 6 _ 4 _ _ _ | 5 _ _ 7 9 _ 8 _ | 7 _ 5 _ 7 _ _ _ | 6 _ 8 _ 10 _ 9 _ | 8 _ _ _ . . . .",
    chordsB: [3, 3, 4, 4, 5, 5, 6, 6],
    bass: { wave: "tri", vol: 0.3, pattern: "0.......0...4..." },
    layers: [{ kind: "arp", wave: "p25", vol: 0.022, oct: 2, pattern: "0124212401242124" }, { kind: "pad", wave: "tri", vol: 0.03 }],
    kit: { timp: "x.......x...x.x.", snare: "....o.......o..." },
    fx: [["howl", 4, 1, 0], ["wind", 2, 0, 0]],
  },
  // Rockslide Pass: "If Luck could be saved, this would be the place to spend it." A galloping chase under the moon,
  // rocks tumbling.
  125: {
    name: "Spend Your Luck", bpm: 140, root: 40, scale: DORIAN, chords: [0, 0, 3, 3, 6, 6, 4, 4],
    lead: { wave: "sq", vol: 0.05 },
    melody: "4 _ 3 4 6 _ 4 _ | 3 _ 2 0 2 _ . . | 4 _ 3 4 7 _ 6 _ | 4 _ _ _ . . . . | 7 _ 6 _ 4 _ 6 _ | 7 _ 8 _ 7 _ 6 4 | 3 _ 4 _ 2 _ 0 _ | -1 _ 0 _ . . . .",
    melodyB: "3 _ 5 _ 7 _ 5 3 | 4 _ 6 _ 8 _ . . | 4 _ 6 _ 8 _ 6 4 | 5 _ 7 _ 9 _ . . | 5 _ 7 _ 9 _ 7 5 | 6 _ 8 _ 10 _ 8 6 | 7 _ _ _ 9 _ 8 _ | 7 _ _ _ . . . .",
    chordsB: [3, 3, 4, 4, 5, 5, 6, 6],
    bass: { wave: "tri", vol: 0.32, pattern: "0.00.00.00.00.0." },
    layers: [{ kind: "arp", wave: "p25", vol: 0.022, oct: 2, pattern: "0124212401242124" }],
    kit: { kick: "x..x..x.x..x..x.", snare: "....x.......x...", hat: "o.o.o.o.o.o.o.o." },
    fx: [["rumble", 4, 3, 8]],
  },
  // Lightning Jaw Chasm: a raging thunderstorm in the Spine (lore), lightning between the jaws. Heavy metal: power-chord
  // chugs, a screaming lead, thunder.
  126: {
    name: "Thunder in the Jaws", bpm: 156, root: 40, scale: PHRYGIAN, chords: [0, 0, 1, 0, 5, 5, 6, 1],
    lead: { wave: "saw", vol: 0.04, vib: 0.3 },
    melody: "7 _ 8 _ 7 _ 5 4 | 5 _ 4 _ 1 _ 0 _ | 7 _ 8 _ 10 _ 8 7 | 8 _ _ _ . . . . | 4 5 7 8 7 5 4 5 | 7 _ _ 5 4 _ 1 _ | 0 1 4 5 7 8 10 11 | 12 _ _ _ . . . .",
    melodyB: "5 _ 7 _ 8 _ 10 _ | 12 _ 10 _ 8 _ 7 _ | 6 _ 8 _ 10 _ 12 _ | 13 _ 12 _ 10 _ . . | 7 8 10 12 10 8 7 8 | 10 _ _ 8 7 _ 5 _ | 8 7 5 4 5 7 8 10 | 7 _ _ _ . . . .",
    chordsB: [5, 5, 6, 6, 0, 0, 1, 1],
    bass: { wave: "tri", vol: 0.34, pattern: "000.000.000.0.0." },
    layers: [{ kind: "stab", wave: "saw", vol: 0.03, oct: 0, pattern: "xxx.xxx.xxx.x.x." }],
    kit: { kick: "x.x.x.x.x.x.x.x.", snare: "....x.......x...", hat: "xoxoxoxoxoxoxoxo" },
    fx: [["thunder", 4, 3, 0], ["zap", 2, 1, 12]],
  },
  // Drakkenspear Peak: "One part Mountain, one part ancient skeleton." An epic climb in minor: big toms, a heroic lead,
  // the wind, and once in a while the old dragon's roar.
  127: {
    name: "One Part Skeleton", bpm: 112, root: 36, scale: MINOR, chords: [0, 0, 5, 5, 2, 2, 6, 6],
    lead: { wave: "sq", vol: 0.05, vib: 0.1 },
    melody: "0 _ _ 4 _ _ 3 _ | 2 _ _ 3 4 _ _ . | 5 _ _ 4 _ _ 2 _ | 4 _ _ _ _ _ . . | 7 _ _ 6 _ _ 5 _ | 4 _ 5 6 7 _ _ . | 9 _ 8 _ 7 _ 6 _ | 7 _ _ _ . . . .",
    melodyB: "9 _ _ 8 7 _ _ _ | 5 _ 7 _ 9 _ _ . | 10 _ _ 9 8 _ _ _ | 6 _ 8 _ 10 _ _ . | 11 _ _ 10 9 _ 7 _ | 9 _ 11 _ 14 _ _ . | 13 _ 12 _ 11 _ 9 _ | 11 _ _ _ . . . .",
    chordsB: [5, 5, 6, 6, 0, 0, 4, 4],
    bass: { wave: "tri", vol: 0.32, pattern: "0.....0.4......." },
    layers: [{ kind: "arp", wave: "p25", vol: 0.022, oct: 2, pattern: "0124212401242124" }, { kind: "pad", wave: "saw", vol: 0.016 }],
    kit: { low: "x.....x.x.......", kick: "x.......x.......", mid: "....x.......x.xx" },
    fx: [["wind", 1, 0, 0], ["roar", 8, 5, 0]],
  },
  // Gemstone Oasis: "A myth among the traveling caravans of the sands..." A shimmering double-harmonic tune on a plucked
  // oud, a darbuka, the water's sparkle.
  128: {
    name: "Myth of the Caravans", bpm: 110, root: 41, scale: DOUBLE_HARM, chords: [0, 0, 1, 1, 0, 0, 4, 0],
    lead: { wave: "tri", vol: 0.1, echo: true, staccato: true },
    melody: "4 _ 5 4 3 _ 2 1 | 2 _ _ 1 0 _ _ . | 4 5 6 7 6 _ 5 4 | 5 _ _ _ . . . . | 7 _ 8 7 6 _ 5 4 | 5 _ 4 3 4 _ _ . | 2 _ 1 _ 2 _ 3 _ | 0 _ _ _ . . . .",
    melodyB: "8 _ 7 6 5 _ 4 3 | 4 _ _ 3 1 _ _ . | 7 _ 6 5 4 _ 3 1 | 2 _ _ _ . . . . | 4 5 6 7 8 _ 7 6 | 7 _ 6 5 4 _ _ . | 3 _ 4 _ 3 _ 1 _ | 0 _ _ _ . . . .",
    chordsB: [3, 3, 1, 1, 4, 4, 0, 0],
    bass: { wave: "tri", vol: 0.28, pattern: "0.......0...4..." },
    layers: [{ kind: "roll", wave: "p25", vol: 0.03, oct: 1, pattern: "0...2.3.0...2.3." }],
    kit: { high: "x..x..x.x.x.....", shaker: "o.o.o.o.o.o.o.o." },
    fx: [["sparkle", 2, 1, 0]],
  },
  // Spiny Gardens: "Today I learned that I hate cactuses." A comic western: clip-clop, boom-chick, a twangy lead, and a
  // boing when someone sits on one.
  129: {
    name: "I Hate Cactuses", bpm: 128, root: 41, scale: MIXO, chords: [0, 0, 3, 3, 0, 0, 4, 0],
    lead: { wave: "sq", vol: 0.05, slide: true },
    melody: "0 _ 2 4 7 _ 6 _ | 4 _ 2 _ 4 _ . . | 3 _ 4 3 2 _ 0 _ | 2 _ _ _ . . . . | 4 _ 6 _ 7 _ 9 _ | 7 _ 6 4 2 _ 4 _ | 3 2 1 0 -1 _ 1 _ | 0 _ _ _ . . . .",
    melodyB: "3 _ 5 7 10 _ 9 _ | 7 _ 5 _ 7 _ . . | 4 _ 6 7 9 _ 7 _ | 6 _ _ _ . . . . | 4 _ 6 _ 8 _ 11 _ | 10 _ 8 6 4 _ 6 _ | 7 6 5 4 3 _ 1 _ | 0 _ _ _ . . . .",
    chordsB: [3, 3, 0, 0, 4, 4, 0, 0],
    bass: { wave: "tri", vol: 0.32, pattern: "0...4...0...4..." },
    layers: [{ kind: "stab", wave: "p25", vol: 0.03, pattern: "..x...x...x...x." }],
    kit: { block: "x..x..x.x..x..x.", kick: "x.......x......." },
    fx: [["boing", 8, 7, 8]],
  },
  // Serpent's Ruins: "Ditch the sandals and get some boots." A snake charmer in phrygian dominant: a wailing pungi, a
  // darbuka, the rattle in the stones.
  130: {
    name: "Get Some Boots", bpm: 116, root: 40, scale: PHRYG_DOM, chords: [0, 0, 1, 1, 0, 0, 6, 1],
    lead: { wave: "p12", vol: 0.06, vib: 0.45, slide: true },
    melody: "4 _ 5 4 3 _ 4 _ | 1 _ _ _ 0 _ _ . | 4 5 6 5 4 _ 3 4 | 5 _ _ _ . . . . | 7 _ 8 7 6 _ 5 4 | 5 _ 4 3 2 _ 1 _ | 4 _ 3 _ 1 _ 0 1 | 0 _ _ _ . . . .",
    melodyB: "8 _ 9 8 7 _ 8 _ | 5 _ _ _ 4 _ _ . | 8 9 10 9 8 _ 7 8 | 9 _ _ _ . . . . | 11 _ 12 11 10 _ 9 8 | 9 _ 8 7 6 _ 5 _ | 8 _ 7 _ 5 _ 4 5 | 4 _ _ _ . . . .",
    chordsB: [3, 3, 1, 1, 0, 0, 1, 0],
    bass: { wave: "tri", vol: 0.3, pattern: "0...0...0.1.0..." },
    layers: [{ kind: "arp", wave: "p25", vol: 0.022, oct: 2, pattern: "0124212401242124" }],
    kit: { high: "x..x..x.x..x..x.", low: "x.....x...x....." },
    fx: [["rattle", 2, 1, 4]],
  },
};

/** The title screen: a heroic hunt in mixolydian with big toms (owner, 2026-12-05: "the main menu needs music"). */
export const TITLE_SONG: Song = {
  // A kaiju hunters' anthem in A minor: "Quitting isn't in my vocabulary!" (Ralph); the chorus climbs over VI, VII, i.
  name: "NomNom Verse", bpm: 138, root: 45, scale: MINOR, chords: [0, 0, 5, 5, 3, 3, 4, 4],
  lead: { wave: "sq", vol: 0.05, vib: 0.15 },
  melody: "4 _ 4 4 7 _ 6 4 | 5 _ 4 _ 2 _ . . | 4 _ 4 4 7 _ 9 _ | 8 _ 7 _ 5 _ . . | 5 _ 5 5 8 _ 7 5 | 4 _ 2 _ 0 _ . . | 1 _ 2 _ 3 _ 4 5 | 4 _ _ _ . . . .",
  melodyB: "7 _ _ 8 9 _ 8 7 | 8 _ 7 _ 5 _ . . | 6 _ _ 7 8 _ 7 6 | 7 _ 4 _ . . 4 5 | 7 _ _ 9 11 _ 9 7 | 9 _ 7 _ 4 _ . . | 6 _ 6 7 8 _ 6 _ | 7 _ _ _ _ _ . .",
  chordsB: [5, 5, 6, 6, 0, 0, 4, 4],
  bass: { wave: "tri", vol: 0.34, pattern: "0...0...0...0..." },
  layers: [{ kind: "arp", wave: "p25", vol: 0.024, oct: 2, pattern: "0123210301232103" }],
  kit: { kick: "x...x...x...x...", snare: "....x.......x...", hat: "o.x.o.x.o.x.o.x.", low: "..............x." },
  fx: [["chant", 8, 7, 8]],
};

/** When no Sector is known: a song of the region. */
export const REGION_SONG: Record<string, number> = { city: 110, jungle: 116, water: 122, tundra: 124, mountain: 127, desert: 130 };

/**
 * How a song runs from start to end, 90 to 120 seconds (owner, 2026-12-05: "each song needs to be about 90-120 seconds
 * long"), made from its eight bars: an intro (the beat and the bass), the theme, the theme again in harmony, a middle
 * part (the theme a fourth up, other chords and a lighter beat), now and then a drum break, the theme again, and an
 * outro that winds down.
 */
export type Section = "intro" | "A" | "A2" | "B" | "break" | "outro";
export type ArrangedBar = { section: Section; bar: number };

const arranged = new Map<Song, ArrangedBar[]>();
export function arrangement(song: Song): ArrangedBar[] {
  const hit = arranged.get(song);
  if (hit) return hit;
  const barSec = ((song.steps ?? 16) * 60) / song.bpm / 4;
  const target = Math.round(100 / barSec);
  const cycle: [Section, number][] = [["A", 8], ["B", 8], ["A2", 8], ["break", 4], ["A", 8], ["A2", 8], ["B", 8], ["A2", 8]];
  const out: ArrangedBar[] = [];
  const add = (section: Section, n: number) => {
    for (let b = 0; b < n; b++) out.push({ section, bar: b % 8 });
  };
  add("intro", 4);
  for (let k = 0; out.length + 4 < target || k === 0; k++) {
    const [sec, n] = cycle[k % cycle.length]!;
    // Never end on a break or a middle part: the theme comes back before the outro.
    if (out.length + n + 4 >= target && (sec === "break" || sec === "B")) {
      add("A2", 8);
      break;
    }
    add(sec, n);
  }
  add("outro", 4);
  arranged.set(song, out);
  return out;
}

/** A song's length in seconds. */
export function songSeconds(song: Song): number {
  return (arrangement(song).length * (song.steps ?? 16) * 60) / song.bpm / 4;
}
