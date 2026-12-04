// Soak test (owner, 2026-12-04: "test for memory leaks and using too many resources; it needs to run on almost any
// computer"). Serves the production build as the desktop app does, opens a match the AI plays on both seats
// (/play?watch=1), starts a new match whenever one ends, and every 20 s records the browser's memory (resident, all its
// processes, from the operating system), the page's JavaScript heap, its DOM nodes and event listeners, and the main
// thread's long tasks (over 50 ms). CPU=4 slows the CPU 4× (a weak computer).
//   npm run online:build && node scripts/soak.cjs [minutes=6] [path=/play?watch=1] > soak.txt
const { serve } = require("../electron/serve.cjs");
const { chromium } = require("playwright");
const { execSync } = require("node:child_process");
const MIN = Number(process.argv[2] ?? 6);
const PATH = process.argv[3] ?? "/play?watch=1";
const CPU = Number(process.env.CPU ?? 1);
const rssMB = () => {
  try {
    const out = execSync("ps -eo rss,comm", { encoding: "utf8" });
    return Math.round(out.split("\n").filter((l) => /chrom|headless_shell/.test(l)).reduce((s, l) => s + Number(l.trim().split(/\s+/)[0] || 0), 0) / 1024);
  } catch {
    return -1;
  }
};
(async () => {
  const port = await serve(require("node:path").resolve(__dirname, "../dist/client"));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.__long = [];
    try {
      new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(e.duration))).observe({ type: "longtask", buffered: true });
    } catch {}
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  if (CPU > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU });
  await page.goto(`http://127.0.0.1:${port}${PATH}`);
  // Faster AI pace, so more of the match is played.
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: /^1×$/ }).click().catch(() => {});
  let games = 0;
  const t0 = Date.now();
  console.log(`# Soak: ${PATH}, ${MIN} min, CPU ${CPU}×\n\nmin | browser MB | JS heap MB | DOM nodes | listeners | long tasks (max ms) | games done | turn`);
  console.log("---|---|---|---|---|---|---|---");
  while (Date.now() - t0 < MIN * 60000) {
    await page.waitForTimeout(20000);
    // A match over: the next one.
    const again = page.getByRole("button", { name: /^New game$/ }).last();
    if (await page.getByText(/YOU WIN!|GAME OVER/).count()) {
      games++;
      await again.click().catch(() => {});
    }
    const m = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
    const long = await page.evaluate(() => { const l = window.__long; window.__long = []; return l; });
    const turn = await page.locator("text=/TURN \\d+/").first().innerText().catch(() => "?");
    console.log(`${((Date.now() - t0) / 60000).toFixed(1)} | ${rssMB()} | ${(m.JSHeapUsedSize / 1048576).toFixed(1)} | ${m.Nodes} | ${m.JSEventListeners} | ${long.length} (${Math.round(Math.max(0, ...long))}) | ${games} | ${turn.replace(/\s+/g, " ")}`);
  }
  console.log(`\nErrors: ${errors.length ? errors.slice(0, 5).join(" | ") : "none"}`);
  await browser.close();
  process.exit(0);
})();
