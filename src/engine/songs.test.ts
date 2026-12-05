// A chiptune song for every Sector (owner, 2026-12-05: "make a chiptune song that matches the vibe of each sector and
// its art"): every Sector of the set has its own, and each is well formed (eight bars of melody, one bar per pattern).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS } from "../data/cards.ts";
import { SONGS, TITLE_SONG, arrangement, songSeconds, type Song } from "../components/game/table/songs.ts";

const eighths = (melody: string) =>
  melody.split(/\s+/).filter((t) => t && t !== "|").length;

function check(where: string, s: Song) {
  const per = s.steps ?? 16;
  assert.equal(eighths(s.melody), (per / 2) * 8, `${where}: the melody fills eight bars`);
  assert.equal(s.chords.length, 8, `${where}: a chord for each of eight bars`);
  // Owner, 2026-12-05: "rework all the songs": each has a chorus of its own, eight bars over its own chords.
  assert.ok(s.melodyB && s.chordsB, `${where} has a chorus`);
  assert.equal(eighths(s.melodyB!), (per / 2) * 8, `${where}: the chorus fills eight bars`);
  assert.equal(s.chordsB!.length, 8, `${where}: the chorus has a chord for each bar`);
  for (const tok of s.melodyB!.split(/\s+/).filter((t) => t && t !== "|"))
    for (const p of tok.split(":")) assert.match(p, /^(_|\.|-?\d+[#b]?)$/, `${where} chorus: "${p}" is a note, a hold or a rest`);
  assert.equal(s.bass.pattern.length, per, `${where}: the bass pattern is one bar`);
  for (const L of s.layers ?? []) if (L.pattern) assert.equal(L.pattern.length, per, `${where}: a ${L.kind} pattern is one bar`);
  for (const [d, p] of Object.entries(s.kit)) assert.equal(p!.length, per, `${where}: the ${d} pattern is one bar`);
  for (const tok of s.melody.split(/\s+/).filter((t) => t && t !== "|"))
    for (const p of tok.split(":")) assert.match(p, /^(_|\.|-?\d+[#b]?)$/, `${where}: "${p}" is a note, a hold or a rest`);
}

test("every Sector of the set has its own song, and every song is well formed", () => {
  const sectors = CARDS.filter((c) => c.type === "sector" && !c.virtual);
  assert.equal(sectors.length, 23);
  const names = new Set<string>();
  for (const c of sectors) {
    const n = Number(/ks-bs-(\d+)/.exec(c.id)![1]);
    const s = SONGS[n];
    assert.ok(s, `${c.name} has a song`);
    check(c.name, s);
    names.add(s.melody);
  }
  assert.equal(names.size, 23, "no two Sectors share a melody");
  check("the title", TITLE_SONG);
});

test("every song runs 90 to 120 seconds, from an intro to an outro (owner, 2026-12-05)", () => {
  for (const s of [...Object.values(SONGS), TITLE_SONG]) {
    const sec = songSeconds(s);
    assert.ok(sec >= 90 && sec <= 120, `${s.name}: ${Math.round(sec)} s`);
    const a = arrangement(s);
    assert.equal(a[0]!.section, "intro", `${s.name} starts with its intro`);
    assert.equal(a[a.length - 1]!.section, "outro", `${s.name} ends with its outro`);
    assert.ok(a.some((b) => b.section === "B"), `${s.name} has a middle part`);
  }
});
