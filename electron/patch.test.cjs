// Desktop patches (owner, 2026-12-05): a patch zip is read, checked against the app, installed beside it, and served
// before the app's own files.
const assert = require("node:assert/strict");
const { test } = require("node:test");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { zipSync, strToU8 } = require("fflate");
const patches = require("./patch.cjs");
const { handler } = require("./serve.cjs");

const APP = { built: "2026-12-01_1200", shell: "s1", cards: "c1" };
const manifest = (m = {}) => ({ app: "nomnom-verse", built: "2026-12-05_0041", version: "0.1.0", commit: "abc", shell: "s1", cards: "c1", ...m });
const zip = (files) => Buffer.from(zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, typeof v === "string" ? strToU8(v) : v]))));
const good = (m) => zip({ "patch.json": JSON.stringify(manifest(m)), "web/_shell.html": "<p>patched</p>", "web/assets/new.js": "new" });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "nn-patch-"));
const get = (port, p) => new Promise((ok) => http.get(`http://127.0.0.1:${port}${p}`, (r) => { let b = ""; r.on("data", (d) => (b += d)); r.on("end", () => ok(b)); }));

test("a patch zip is read as GitHub's artifact download gives it, or inside one folder", () => {
  assert.equal(patches.readPatch(good()).manifest.built, "2026-12-05_0041");
  const nested = zip({ "p/patch.json": JSON.stringify(manifest()), "p/web/_shell.html": "x" });
  assert.deepEqual(Object.keys(patches.readPatch(nested).files), ["_shell.html"]);
});

test("anything else is refused, with why", () => {
  assert.throws(() => patches.readPatch(Buffer.from("hello")), /not a zip/);
  assert.throws(() => patches.readPatch(zip({ "web/_shell.html": "x" })), /no patch.json/);
  assert.throws(() => patches.readPatch(zip({ "patch.json": JSON.stringify({ app: "other" }), "web/_shell.html": "x" })), /not a NomNom Verse patch/);
  assert.throws(() => patches.readPatch(zip({ "patch.json": JSON.stringify(manifest()), "web/_shell.html": "x", "web/../evil.js": "x" })), /bad name/);
  assert.throws(() => patches.readPatch(zip({ "patch.json": JSON.stringify(manifest()) })), /no game/);
});

test("a patch fits only the shell and card pictures it was made for", () => {
  assert.equal(patches.misfit(manifest(), APP), null);
  assert.match(patches.misfit(manifest({ shell: "s2" }), APP), /full installer/);
  assert.match(patches.misfit(manifest({ cards: "c2" }), APP), /card pictures/);
});

test("installed, a patch is served before the app's own files, and an outdated one is dropped", async () => {
  const root = path.join(tmp(), "patch");
  const own = tmp();
  fs.writeFileSync(path.join(own, "_shell.html"), "<p>own</p>");
  fs.mkdirSync(path.join(own, "cards"));
  fs.writeFileSync(path.join(own, "cards", "a.webp"), "card");
  patches.install(root, patches.readPatch(good()));
  const cur = patches.current(root, APP);
  assert.ok(cur);
  const server = http.createServer(handler([cur.web, own]));
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const port = server.address().port;
  assert.equal(await get(port, "/play"), "<p>patched</p>", "the patch's game");
  assert.equal(await get(port, "/assets/new.js"), "new");
  assert.equal(await get(port, "/cards/a.webp"), "card", "the app's own card pictures");
  assert.equal(await get(port, "/../../etc/passwd"), "<p>patched</p>", "nothing outside the folders");
  server.closeAllConnections();
  server.close();
  // A newer installer, or one with another shell: the patch is not used, and goes.
  assert.equal(patches.current(root, { ...APP, built: "2026-12-06_0000" }), null);
  assert.equal(fs.existsSync(root), false);
});
