// Each character's own attack and fall (owner, 2026-12-05: "give each card a unique attack animation based on the
// character; Bosses should have a special attack sound, e.g. Big Daddy Battleship a monster roaring and a fog horn").
import assert from "node:assert/strict";
import { test } from "node:test";
import { CARDS } from "../data/cards.ts";
import { attackStyle } from "../components/game/table/attackFx.ts";

test("every Champion, Nomster, Boss and Transformation has its own attack style, and every Boss its own sound", () => {
  const chars = CARDS.filter((c) => ["champion", "nomster", "boss", "transformation"].includes(c.type) && !c.virtual);
  const plain = attackStyle("ks-bs-0");
  for (const c of chars) {
    const st = attackStyle(c.id);
    assert.notDeepEqual(st, plain, `${c.name} (${c.id}) has a style of its own`);
    if (c.type === "boss") assert.ok(st.boss, `${c.name} has a Boss sound`);
  }
  assert.equal(attackStyle("ks-bs-18").boss, "battleship", "Big Daddy Battleship roars and sounds its fog horn");
  assert.equal(attackStyle("ks-bs-157-alt").boss, "battleship", "its alt art too");
});

// Owner, 2026-12-05: "Does each card have its own unique sound effects… Zoe has a rocket launcher, Ralph has a chainsaw
// sword, Rain Master plays a banjo, Voltaraptor is an electric dinosaur."
test("every character has a voice of its own, an alternate art its card's, and the four the owner named fit their art", async () => {
  const { voiceOf, VOICED } = await import("../components/game/table/voices.ts");
  const chars = CARDS.filter((c) => ["champion", "nomster", "boss", "transformation"].includes(c.type) && !c.virtual);
  for (const c of chars) assert.ok(voiceOf(c.id), `${c.name} (${c.id}) has a voice`);
  // Played into a recording kit: no two characters make the same sounds.
  const heard = new Map<string, number>();
  for (const n of VOICED) {
    const calls: string[] = [];
    const rec = (name: string) => (...args: unknown[]) => void calls.push(name + JSON.stringify(args.map((x) => (typeof x === "number" ? Math.round(x * 100) / 100 : x))));
    const kit = { m: (x: number) => 440 * 2 ** ((x - 69) / 12), v: rec("v"), n: rec("n"), g: rec("g"), t: rec("t"), d: rec("d"), chop: rec("chop") };
    const real = Math.random;
    Math.random = () => 0.5;
    try {
      voiceOf(`ks-bs-${n}`)!.attack(kit, 0);
      voiceOf(`ks-bs-${n}`)!.cry(kit, 0);
    } finally {
      Math.random = real;
    }
    const key = calls.join("|");
    assert.ok(!heard.has(key), `card ${n} sounds just like card ${heard.get(key)}`);
    heard.set(key, n);
  }
  assert.equal(voiceOf("ks-bs-162-alt"), voiceOf("ks-bs-1"), "Ralph's alt art speaks with Ralph's voice");
  assert.equal(attackStyle("ks-bs-6").kind, "rocket", "Zoe fires a rocket");
  assert.ok(attackStyle("ks-bs-6").blast, "and it explodes");
  assert.equal(attackStyle("ks-bs-1").kind, "chainsaw", "Ralph swings a chainsaw sword");
  assert.equal(attackStyle("ks-bs-28").kind, "notes", "Rain Master plays the banjo");
  assert.equal(attackStyle("ks-bs-37").kind, "zap", "Voltaraptor is electric");
});

// Owner, 2026-12-05: "New attack drawings: did you do this for all cards?"
test("every character's Attack draws something of its own: an emblem from its art, or a whole drawing", () => {
  const own = new Set(["rocket", "chainsaw", "notes"]);
  const chars = CARDS.filter((c) => ["champion", "nomster", "boss", "transformation"].includes(c.type) && !c.virtual);
  const seen = new Map<string, string>();
  for (const c of chars) {
    const st = attackStyle(c.id);
    assert.ok(st.token || own.has(st.kind), `${c.name} (${c.id}) draws something of its own`);
    const base = c.id.replace(/-alt$/, "");
    const mark = `${st.kind}|${st.token ?? ""}|${st.hue ?? ""}`;
    if (seen.has(mark) && seen.get(mark) !== c.name) assert.fail(`${c.name} draws just like ${seen.get(mark)}`);
    seen.set(mark, c.name);
    void base;
  }
  assert.equal(attackStyle("ks-bs-156-alt").token, attackStyle("ks-bs-37").token, "an alt art keeps its card's emblem");
});
