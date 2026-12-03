// Structured stats from a FACE_READS.md header ("Kaiju Hunter, Key. Cost 2 green. Hearts 8. AP 3. ...").
// The face is the truth; the knowledge web shows these first and the record only where it differs.

const GENE_IDS = {
  "boost": "boost", "defense mechanism": "defense-mechanism", "digger": "digger", "focus": "focus",
  "flying": "flying", "genius": "genius", "hunter": "hunter", "imposing": "imposing",
  "long range": "long-range", "nimble": "nimble", "quick reflex": "quick-reflexes",
  "quick reflexes": "quick-reflexes", "reach": "reach", "siphon": "siphon", "tough skin": "tough-skin",
};

const RELIC = /^(Golden Idol|Structure|Ancient Egg|Ancient Database|Ancient Myth)\b/;
const ITEM = /^(?:Food:|(?:Combat Mod|Medical Mod|Weapon Mod|Mutation|Artifact)\b)/;

/** A number, the printed "X", or undefined. */
const val = (s) => (s === undefined ? undefined : s === "X" ? "X" : +s);

export function faceStats(head) {
  const t = head.join(" ");
  const get = (re) => t.match(re)?.[1];
  const f = {};
  const cls = head[0]?.split(/\.(\s|$)/)[0] ?? "";

  if (/^Synergy: \w+\. Region:/.test(t)) f.type = "sector";
  else if (/^No cost printed/.test(t)) f.type = "event";
  else if (/^Boss\b/.test(t)) f.type = "boss";
  else if (/^Transform:/.test(t)) f.type = "transformation";
  else if (RELIC.test(t)) f.type = "relic";
  else if (ITEM.test(t)) f.type = "item";
  else if (/Type icon: person/.test(t) || /\/ Pack \d/.test(t)) f.type = "champion";
  else if (/Type icon: egg/.test(t) || /\/ XP \d/.test(t)) f.type = "nomster";

  if (f.type !== "sector" && f.type !== "event" && f.type !== "boss") {
    f.unique = /,\s*Key\b/.test(cls);
  }
  const cost = t.match(/\bCost (\d+)(?: (green|red|yellow))?/);
  if (cost) {
    f.cost = +cost[1];
    // Uncoloured "Cost N" headers are the Champions read before colours were noted: green.
    f.color = cost[2] ?? "green";
  }
  if (f.color === "yellow") f.pathfinder = true;
  f.hearts = val(get(/\bHearts (\d+|X)\b/));
  f.ap = val(get(/\bAP (\d+)\b/));
  f.move = val(get(/\bMove (\d+|X)\b/));
  f.power = val(get(/\bPower (\d+|X)\b/));
  f.utility = val(get(/\bPack (\d+)\b/));
  f.xpPrize = val(get(/\/ XP (\d+)\b/));
  f.rarity = get(/\bRarity ([A-Z]+)\b/);
  f.synergy = get(/\bSynergy: (\w+)/);
  f.region = get(/\bRegion: (.+?)\. Spaces:/);
  f.spaces = val(get(/\bSpaces: (\d+) per side/));
  const genes = get(/\b(?:Genes|Gene strip): ([^.]*)\./);
  if (genes !== undefined) {
    f.genes = /^none/.test(genes) ? [] : genes.split(/,\s*/).map((g) => GENE_IDS[g.trim().toLowerCase()] ?? `?${g.trim()}`);
  } else if (/No genes/.test(t) || ["item", "relic", "event", "sector"].includes(f.type)) {
    f.genes = [];
  }
  for (const k of Object.keys(f)) if (f[k] === undefined) delete f[k];
  return f;
}

/** Record fields named like the face fields. */
export function recordStats(c) {
  return {
    type: c.type, unique: c.unique, pathfinder: c.pathfinder, cost: c.callingCost, color: c.callingColor,
    hearts: c.hearts, ap: c.baseAP, move: c.move, power: c.power, utility: c.utility, xpPrize: c.xpWhenKilled,
    synergy: c.synergy, region: c.region, spaces: c.spaces, genes: c.genetics,
  };
}

/** Fields where the record does not say what the face says. "X" on the face must be unset in the record. */
export function statDiffs(face, rec) {
  const out = [];
  for (const k of Object.keys(face)) {
    if (k === "rarity") continue;
    // A Pathfinder is played as either; its type icon only says which way it is printed.
    if (k === "type" && face.pathfinder) continue;
    if (k === "pathfinder" && !face.pathfinder) continue;
    let fv = face[k];
    let rv = rec[k];
    if (fv === "X") fv = undefined;
    if (k === "genes") {
      fv = [...(fv ?? [])].sort().join(", ");
      rv = [...(rv ?? [])].sort().join(", ");
    }
    if (k === "region" && typeof rv === "string" && typeof fv === "string" && rv.replace(/\.$/, "") === fv.replace(/\.$/, "")) continue;
    if (fv !== rv) out.push({ field: k, record: rec[k], face: face[k] });
  }
  return out;
}
