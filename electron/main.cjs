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

const OWNER = "thehippieslayer-lab";
const REPO = "nomnom-verse";
const WEB = path.join(__dirname, "web");

let win = null;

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

function setStatus(text) {
  if (win && !win.isDestroyed()) win.setTitle(text ? `NomNom Verse ${app.getVersion()} — ${text}` : `NomNom Verse ${app.getVersion()}`);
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
      { label: "View", submenu: [{ role: "reload" }, { role: "togglefullscreen" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "toggleDevTools" }] },
      { label: "Help", submenu: [{ label: "Check for updates", click: checkNow }, { label: "Open the AI logs folder", click: () => (fs.mkdirSync(aiLogsDir(), { recursive: true }), shell.openPath(aiLogsDir())) }, { label: "Credits", click: () => win?.loadURL(`${base}/credits`) }, { label: `Version ${app.getVersion()}`, enabled: false }] },
    ]),
  );
}

let base = "";

async function start() {
  const port = await serve(WEB);
  base = `http://127.0.0.1:${port}`;
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#0a1f14",
    title: `NomNom Verse ${app.getVersion()}`,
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
