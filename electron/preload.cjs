// The page's one door into the desktop app (owner, 2026-12-04: a full log of what the AI does and why, all the time):
// it can hand over an AI log to keep, and ask to open the folder the logs are in. Nothing else.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("nnDesktop", {
  saveAiLog: (name, text) => ipcRenderer.invoke("nn:ai-log", String(name), String(text)),
  openAiLogs: () => ipcRenderer.invoke("nn:open-ai-logs"),
  aiLogsFolder: () => ipcRenderer.invoke("nn:ai-logs-folder"),
});
