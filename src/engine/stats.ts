/**
 * Derived stats: one layer stack for every stat question (docs/nomnom/ENGINE_BLUEPRINT.md §7).
 *
 *   1 printed face (hearts start from the instance, which carries level gains)
 *   3 attachments equipped (Item mods)
 *   4 self statics (abilities on the card or its equipped Items, scope "self")
 *   5 auras from other cards in play (the legacy `aura` field until K6)
 *   6 Regional Effects of the Sector the card stands in, unless it is immune
 *   8 attack-only bonuses, when the stat is asked for an Attack
 *   9 clamps: a modifier with `min` never takes the stat below it; nothing goes below 0
 *
 *   7 timed effects ("+3 power until the end of turn", effects.ts)
 *
 * Level lines (2) arrive with K6.
 */
import { card } from "../data/cards.ts";
import { sectorOf } from "./board.ts";
import { timedMod } from "./effects.ts";
import { activeGenes, nimbleExtra } from "./genes.ts";
import type { Ability, CardDef, GameState, GeneticId, Inst, Keyword, Scope, StatKey } from "./types.ts";

export type Part = { source: string; amount: number; min?: number };

const IN_PLAY = new Set<Inst["loc"]>(["party", "nomster", "boss"]);

function defOf(i: Inst): CardDef {
  return card(i.cardId);
}

/** Abilities printed on the card and on what it has equipped. */
function carried(i: Inst): { from: CardDef; a: Ability }[] {
  const out: { from: CardDef; a: Ability }[] = [];
  for (const c of [defOf(i), ...i.attached.map((id) => card(id))]) for (const a of c.abilities ?? []) out.push({ from: c, a });
  return out;
}

function fits(scope: Scope, i: Inst): boolean {
  const c = defOf(i);
  if (scope.type) {
    const t = scope.type.toLowerCase();
    if (!c.classTypes.some((x) => x === t || x.split(" ").includes(t))) return false;
  }
  if (scope.synergy && c.synergy !== scope.synergy) return false;
  if (scope.notSynergy && c.synergy === scope.notSynergy) return false;
  return true;
}

/** Level lines and "while in X Sectors" conditions. */
function gateOpen(s: GameState | null, i: Inst, a: Ability): boolean {
  if (a.level != null && i.level < a.level) return false;
  if (a.inSynergy != null && (!s || sectorSynergy(s, i) !== a.inSynergy)) return false;
  return true;
}

function selfAbilities(i: Inst, s: GameState | null = null): { from: CardDef; a: Ability }[] {
  return carried(i).filter(({ a }) => a.scope.who === "self" && fits({ ...a.scope, who: "self" }, i) && gateOpen(s, i, a));
}

export function immuneRegional(i: Inst): boolean {
  return selfAbilities(i).some(({ a }) => a.kind === "keyword" && a.keyword === "immune-regional");
}

/** The Regional Effects that reach this card where it stands. */
export function regional(s: GameState, i: Inst): { from: CardDef; a: Ability }[] {
  if (!IN_PLAY.has(i.loc) || immuneRegional(i)) return [];
  const sec = sectorOf(s, i);
  if (!sec) return [];
  const sector = card(sec.cardId);
  return (sector.abilities ?? [])
    .filter((a) => a.scope.where === "local" && a.scope.who === "all" && fits(a.scope, i))
    .map((a) => ({ from: sector, a }));
}

export function sectorSynergy(s: GameState, i: Inst): string | undefined {
  const sec = sectorOf(s, i);
  return sec ? card(sec.cardId).synergy : undefined;
}

/** Genes in force: printed, plus granted, minus disabled. Stun turns them all off. */
export function genes(s: GameState, i: Inst): string[] {
  const granted: string[] = [];
  for (const c of i.attached.map((id) => card(id))) granted.push(...(c.mods?.genetics ?? []));
  const all = [...selfAbilities(i, s), ...regional(s, i)].map((x) => x.a);
  for (const a of all) if (a.kind === "genes") granted.push(...(a.grant ?? []));
  let out = activeGenes(i.stunned, defOf(i).genetics, granted);
  for (const a of all) {
    if (a.kind !== "genes" || !a.disable) continue;
    const off = a.disable;
    out = off === "all" ? [] : out.filter((g) => !off.includes(g as GeneticId));
  }
  return [...new Set(out)];
}

export function hasKeyword(s: GameState, i: Inst, k: Keyword): boolean {
  if (k === "piercing" && defOf(i).piercing === true) return true;
  return [...selfAbilities(i, s), ...regional(s, i)].some(({ a }) => a.kind === "keyword" && a.keyword === k);
}

function auraPower(s: GameState, i: Inst): number {
  const name = defOf(i).name;
  let n = 0;
  for (const other of s.inst) {
    if (other.owner !== i.owner || !IN_PLAY.has(other.loc) || hearts(s, other) <= 0) continue;
    const aura = defOf(other).aura;
    if (aura && aura.match === name) n += aura.power;
  }
  return n;
}

function isKaiju(c: CardDef): boolean {
  return (c.classLine || "").toLowerCase().includes("kaiju") || c.classTypes.join(" ").includes("kaiju");
}

/** Every layer that touched one stat, in order. `vs` makes it an Attack on that card. */
export function explain(s: GameState, i: Inst, key: StatKey, vs?: Inst): Part[] {
  const c = defOf(i);
  const gear = i.attached.map((id) => card(id));
  const parts: Part[] = [];
  const add = (source: string, amount: number | undefined, min?: number) => {
    if (amount) parts.push(min === undefined ? { source, amount } : { source, amount, min });
  };

  if (key === "hearts") parts.push({ source: "printed", amount: i.hearts });
  else if (key === "ap") parts.push({ source: "printed", amount: c.baseAP ?? 0 });
  else if (key === "utility") parts.push({ source: "printed", amount: c.utility ?? 0 });
  else parts.push({ source: "printed", amount: c[key] ?? 0 });

  for (const g of gear) {
    if (key === "hearts" || key === "move" || key === "power") add(g.name, g.mods?.[key]);
    if (key === "power" && sectorSynergy(s, i) === "Jungle") add(`${g.name} (Jungle)`, g.mods?.powerJungle);
  }
  for (const { from, a } of selfAbilities(i, s)) if (a.kind === "static") add(from.name, a.mod[key], a.min);
  if (key === "move") add("Nimble", nimbleExtra(genes(s, i), sectorSynergy(s, i)));
  if (key === "power") add("aura", auraPower(s, i));
  for (const { from, a } of regional(s, i)) if (a.kind === "static") add(from.name, a.mod[key], a.min);
  for (const t of timedMod(s, i, key)) add(t.source, t.amount);

  if (vs && key === "power") {
    const demolishing = c.demolishing === true || gear.some((g) => g.mods?.demolishing);
    if (demolishing && i.attacksDeclared === 0) add("Demolishing Strike", 2);
    if (isKaiju(defOf(vs))) for (const g of gear) add(`${g.name} (vs Kaiju)`, g.mods?.powerVsKaiju);
  }
  return parts;
}

/** Sum the parts. A modifier with `min` stops at that floor (and does nothing if already below it). */
export function total(parts: Part[]): number {
  let v = 0;
  for (const p of parts) if (p.min === undefined) v += p.amount;
  for (const p of parts) {
    if (p.min === undefined || v <= p.min) continue;
    v = Math.max(p.min, v + p.amount);
  }
  return Math.max(0, v);
}

export function stat(s: GameState, i: Inst, key: StatKey, vs?: Inst): number {
  return total(explain(s, i, key, vs));
}

/** Hearts left: the hearts stat less damage taken. */
export function hearts(s: GameState, i: Inst): number {
  return Math.max(0, stat(s, i, "hearts") - i.damage);
}
