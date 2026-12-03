// T1: every board in the scenario library draws on the table from both seats: each card in play that the seat may see
// has its card in its slot and, standing on the Dungeon, its marker on its space; a Relic its marker; no page errors.
// Needs the dev server (npm run dev) and Playwright:  node --experimental-strip-types scripts/table-check.mjs [base]
import { chromium } from "playwright";
const at = (p) => new URL("../src/" + p, import.meta.url).href;
const { SCENARIOS } = await import(at("engine/scenarios.ts"));
const { scenario } = await import(at("engine/scenario.ts"));
const { Kernel } = await import(at("engine/kernel.ts"));
const { card } = await import(at("data/cards.ts"));

const base = process.argv[2] ?? "http://localhost:8080";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
let errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let bad = 0;
let boards = 0;
for (const sc of SCENARIOS) {
  for (const seat of [0, 1]) {
    const v = Kernel.view(scenario(sc), seat);
    const expected = v.inst.filter((i) => ["party", "nomster", "boss", "relic"].includes(i.loc));
    errors = [];
    await page.goto(`${base}/play?scenario=${encodeURIComponent(sc.name)}&seat=${seat ? "B" : "A"}&paused=1`, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    const missing = [];
    for (const i of expected) {
      const key = `inst:${i.id}`;
      const kinds = await page.$$eval(`[data-key="${key}"]`, (els) => els.map((e) => e.getAttribute("data-kind")));
      const name = card(i.cardId).name;
      if (i.loc === "relic") {
        if (!kinds.includes("marker")) missing.push(`${name} (Relic marker)`);
        continue;
      }
      if (!kinds.includes("card")) missing.push(`${name} (card in its slot)`);
      if (i.loc !== "boss" && !kinds.includes("marker")) missing.push(`${name} (marker on its space)`);
    }
    boards++;
    if (missing.length || errors.length) {
      bad++;
      console.log(`✗ ${sc.name}, seat ${seat ? "B" : "A"}: ${[...missing, ...errors].join("; ")}`);
    }
  }
}
await browser.close();
console.log(`${boards - bad} of ${boards} boards draw every card from their seat.`);
process.exit(bad ? 1 : 0);
