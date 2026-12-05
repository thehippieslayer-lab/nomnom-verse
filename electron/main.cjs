/**
 * NomNom Verse, the desktop app (Electron).
 *
 * - Serves the game's static build (dist/client, copied to ./web) from a private local server on 127.0.0.1, and opens
 *   it in a window, starting on the table.
 * - Updates itself from this repository's GitHub Releases (electron-updater): at launch and from Help > Check for
 *   updates it looks for a newer version, downloads it in the background, and offers to restart into it. The whole app
 *   updates, the rules kernel with it.
 * - The repository is private: a read-only token (fine-grained, Contents: read, this repository only) is written into
 *   ./update-token.json at build time from the UPDATE_TOKEN secret (owner's choice, 2026-12-03). Without it the app
 *   runs but cannot update.
 */
const { app, BrowserWindow, Menu, dialog, shell, ipcMain } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { autoUpdater } = require("electron-updater");
const { serve } = require("./serve.cjs");
const patches = require("./patch.cjs");
const os = require("node:os");
const { startServer } = require("../server/online.ts");

const OWNER = "thehippieslayer-lab";
const REPO = "nomnom-verse";
const WEB = path.join(__dirname, "web");

let win = null;

/** This build: when it was made, and what a patch must match (scripts/desktop-build.mjs writes them). */
const BUILD = (() => {
  try {
    const p = JSON.parse(fs.readFileSync(path.join(__dirname, "package.json"), "utf8"));
    return { built: p.nnBuilt ?? "", shell: p.nnShell ?? "", cards: p.nnCards ?? "" };
  } catch {
    return { built: "", shell: "", cards: "" };
  }
})();
const patchRoot = () => path.join(app.getPath("userData"), "patch");
let patch = null;

/** Help > Install a patch…: the zip from Actions > Artifacts (NomNom-Verse-Patch-<date>.zip), as downloaded. */
async function installPatch() {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: "Install a NomNom Verse patch",
    buttonLabel: "Install",
    filters: [{ name: "NomNom Verse patch", extensions: ["zip"] }],
    properties: ["openFile"],
  });
  if (canceled || !filePaths[0]) return;
  let p;
  try {
    p = patches.readPatch(fs.readFileSync(filePaths[0]));
  } catch (err) {
    return dialog.showMessageBox(win, { type: "warning", message: "That file cannot be installed.", detail: String(err?.message ?? err) });
  }
  const why = patches.misfit(p.manifest, BUILD);
  if (why) return dialog.showMessageBox(win, { type: "warning", message: "This patch does not fit this app.", detail: why });
  const have = patch?.manifest.built ?? BUILD.built;
  if (p.manifest.built <= have) {
    const { response } = await dialog.showMessageBox(win, {
      type: "question",
      buttons: ["Cancel", "Install anyway"],
      defaultId: 0,
      message: "This patch is not newer than what you have.",
      detail: `The patch was made ${patches.shown(p.manifest.built)}; you have the game from ${patches.shown(have)}.`,
    });
    if (response !== 1) return;
    // An older patch than the installer: it would be dropped at the next start, so it cannot go back that far.
    if (p.manifest.built <= BUILD.built) return dialog.showMessageBox(win, { type: "info", message: "The app's own game is newer than this patch, so the patch would not be used." });
  }
  try {
    patches.install(patchRoot(), p);
  } catch (err) {
    return dialog.showMessageBox(win, { type: "error", message: "The patch could not be written.", detail: String(err?.message ?? err) });
  }
  await dialog.showMessageBox(win, { type: "info", message: `Patch from ${patches.shown(p.manifest.built)} installed.`, detail: "NomNom Verse restarts now to use it. A match in progress is not kept." });
  app.relaunch();
  app.exit(0);
}

async function removePatch() {
  const { response } = await dialog.showMessageBox(win, {
    type: "question",
    buttons: ["Cancel", "Remove and restart"],
    defaultId: 0,
    message: "Go back to the game this app was installed with?",
    detail: `The patch from ${patches.shown(patch?.manifest.built)} is removed; the game from ${patches.shown(BUILD.built)} is used.`,
  });
  if (response !== 1) return;
  patches.remove(patchRoot());
  app.relaunch();
  app.exit(0);
}

/**
 * The AI logs (owner, 2026-12-04): one file a match, in the app's own folder (Windows: %APPDATA%/NomNom Verse/ai-logs).
 * The page sends a file name and its text; only a plain name is accepted, and only inside that folder. The oldest
 * files go once there are more than 200.
 */
const aiLogsDir = () => path.join(app.getPath("userData"), "ai-logs");
ipcMain.handle("nn:ai-log", (_e, name, text) => {
  const safe = String(name).replace(/[^A-Za-z0-9 _.-]/g, "").slice(0, 120);
  if (!safe.endsWith(".md") || typeof text !== "string" || text.length > 20_000_000) return false;
  const dir = aiLogsDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, safe), text, "utf8");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md")).sort();
  for (const old of files.slice(0, Math.max(0, files.length - 200))) fs.rmSync(path.join(dir, old), { force: true });
  return true;
});
ipcMain.handle("nn:open-ai-logs", () => {
  fs.mkdirSync(aiLogsDir(), { recursive: true });
  return shell.openPath(aiLogsDir());
});
ipcMain.handle("nn:ai-logs-folder", () => aiLogsDir());

const label = () => `NomNom Verse ${app.getVersion()}${patch ? ` (patch ${patch.manifest.built.slice(0, 10)})` : ""}${hosting ? ` · hosting on port ${hosting.port}` : ""}`;
function setStatus(text) {
  if (win && !win.isDestroyed()) win.setTitle(text ? `${label()} — ${text}` : label());
}

/** The read-only token baked in at build time, if any. */
function updateToken() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, "update-token.json"), "utf8")).token || null;
  } catch {
    return null;
  }
}

let manual = false;

function setUpUpdates() {
  const token = updateToken();
  if (!token || !app.isPackaged) return false;
  autoUpdater.setFeedURL({ provider: "github", owner: OWNER, repo: REPO, private: true, token });
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on("checking-for-update", () => setStatus("checking for updates…"));
  autoUpdater.on("update-not-available", () => {
    setStatus("");
    if (manual) dialog.showMessageBox(win, { type: "info", message: "You have the latest version.", detail: `NomNom Verse ${app.getVersion()}` });
    manual = false;
  });
  autoUpdater.on("update-available", (info) => setStatus(`downloading ${info.version}…`));
  autoUpdater.on("download-progress", (p) => setStatus(`downloading update ${Math.round(p.percent)}%`));
  autoUpdater.on("update-downloaded", async (info) => {
    setStatus(`${info.version} ready`);
    const { response } = await dialog.showMessageBox(win, {
      type: "info",
      buttons: ["Restart now", "Later"],
      defaultId: 0,
      message: `NomNom Verse ${info.version} is ready.`,
      detail: "Restart to play the new version. If you choose Later, it installs the next time you close the app.",
    });
    if (response === 0) autoUpdater.quitAndInstall();
  });
  autoUpdater.on("error", (err) => {
    setStatus("");
    if (manual) dialog.showMessageBox(win, { type: "warning", message: "Could not check for updates.", detail: String(err?.message ?? err) });
    manual = false;
  });
  return true;
}

function checkNow() {
  manual = true;
  if (!setUpUpdates.done) {
    dialog.showMessageBox(win, { type: "info", message: "Updates are not set up in this build.", detail: "It was built without an update token, or it is running from source." });
    manual = false;
    return;
  }
  autoUpdater.checkForUpdates().catch(() => undefined);
}

function menu() {
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { label: "Game", submenu: [{ label: "Title screen", click: () => win?.loadURL(`${base}/`) }, { label: "Play", click: () => win?.loadURL(`${base}/play`) }, { label: "Tutorial", click: () => win?.loadURL(`${base}/play?tutorial=1`) }, { label: "Two players (hot-seat)", click: () => win?.loadURL(`${base}/play?hotseat=1`) }, { label: "Online", click: () => win?.loadURL(`${base}/online`) }, { label: "Decks", click: () => win?.loadURL(`${base}/decks`) }, { label: "Train the AI", click: () => win?.loadURL(`${base}/train`) }, { label: "Replays", click: () => win?.loadURL(`${base}/replay`) }, { label: "Card sandbox", click: () => win?.loadURL(`${base}/sandbox`) }, { label: "Rules", click: () => win?.loadURL(`${base}/rules`) }, { type: "separator" }, { role: "quit" }] },
      {
        label: "Online",
        submenu: [
          { label: hosting ? `Hosting on port ${hosting.port}: show the address` : "Host a game (this network, or online)…", click: hostGame },
          { label: "Stop hosting", enabled: !!hosting, click: stopHosting },
          { type: "separator" },
          { label: "Join a game…", click: () => win?.loadURL(`${base}/online`) },
        ],
      },
      { label: "View", submenu: [{ role: "reload" }, { role: "togglefullscreen" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "toggleDevTools" }] },
      { label: "Help", submenu: [{ label: "Check for updates", click: checkNow }, { label: "Open the AI logs folder", click: () => (fs.mkdirSync(aiLogsDir(), { recursive: true }), shell.openPath(aiLogsDir())) }, { label: "Credits", click: () => win?.loadURL(`${base}/credits`) }, { type: "separator" }, { label: "Install a patch…", click: installPatch }, { label: "Remove the patch", enabled: !!patch, click: removePatch }, { label: `Version ${app.getVersion()}, built ${patches.shown(BUILD.built)}`, enabled: false }, ...(patch ? [{ label: `Patched: ${patches.shown(patch.manifest.built)}`, enabled: false }] : [])] },
    ]),
  );
}

let base = "";

/**
 * Hosting (owner, 2026-12-05: "local host and hosting online play"): the online server (server/online.ts) runs inside
 * the app, on port 8787 of every address this computer has. Players on the same network open the address it shows, in
 * a browser or the app (Online > Join a game). Players elsewhere reach it only if the router forwards that port to this
 * computer. The rules engine runs here, as on any server: each player sees only their own view.
 */
let hosting = null;
const HOST_PORT = 8787;
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list ?? []) if (a.family === "IPv4" && !a.internal) out.push(a.address);
  return out;
}
async function hostGame() {
  if (!hosting) {
    const pages = patch ? [patch.web, WEB] : WEB;
    try {
      hosting = await startServer(HOST_PORT, pages, { handler: require("./serve.cjs").handler });
    } catch {
      try {
        hosting = await startServer(0, pages, { handler: require("./serve.cjs").handler });
      } catch (err) {
        return dialog.showMessageBox(win, { type: "error", message: "Could not start hosting.", detail: String(err?.message ?? err) });
      }
    }
    menu();
    setStatus("hosting");
  }
  const addrs = lanAddresses().map((a) => `http://${a}${hosting.port === 80 ? "" : `:${hosting.port}`}`);
  await dialog.showMessageBox(win, {
    type: "info",
    message: `Hosting on port ${hosting.port}.`,
    detail: [
      addrs.length ? `Players on this network open:\n${addrs.join("\n")}\n(in a browser, or in the app: Online > Join a game, then that address)` : "This computer is on no network.",
      "",
      `Players elsewhere: forward port ${hosting.port} (TCP) on your router to this computer, then share your public address with the port.`,
      "",
      "Windows may ask whether to let NomNom Verse use the network: allow it on private networks.",
      "Hosting stops when the app closes, or from Online > Stop hosting.",
    ].join("\n"),
  });
  win?.loadURL(`${base}/online?server=${encodeURIComponent(`ws://127.0.0.1:${hosting.port}/ws`)}`);
}
function stopHosting() {
  hosting?.close();
  hosting = null;
  setStatus("");
  menu();
}

async function start() {
  try {
    patch = patches.current(patchRoot(), BUILD);
  } catch {
    patch = null;
  }
  const port = await serve(patch ? [patch.web, WEB] : WEB);
  base = `http://127.0.0.1:${port}`;
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#0a1f14",
    title: label(),
    autoHideMenuBar: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, "preload.cjs") },
  });
  // The page's own title would replace the window's: keep the version showing.
  win.on("page-title-updated", (e) => e.preventDefault());
  // Links out of the game open in the browser; the window stays on the game.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!url.startsWith(base)) shell.openExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!url.startsWith(base)) {
      e.preventDefault();
      shell.openExternal(url);
    }
  });
  menu();
  await win.loadURL(`${base}/`);
  setUpUpdates.done = setUpUpdates();
  if (setUpUpdates.done) autoUpdater.checkForUpdates().catch(() => undefined);
}

// One copy at a time: a second launch brings the first window forward.
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  app.whenReady().then(start);
  app.on("window-all-closed", () => app.quit());
}
