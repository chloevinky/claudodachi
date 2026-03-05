const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getStats: () => ipcRenderer.invoke('get-stats'),
  feed: () => ipcRenderer.invoke('feed'),
  play: () => ipcRenderer.invoke('play'),
  sleep: () => ipcRenderer.invoke('sleep'),
  sendMessage: (text) => ipcRenderer.invoke('send-message', text),
  sendAction: (action) => ipcRenderer.invoke('send-action', action),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings) => ipcRenderer.invoke('save-settings', settings),
  getCreations: () => ipcRenderer.invoke('get-creations'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  onStatsUpdate: (callback) => ipcRenderer.on('stats-update', (_, data) => callback(data)),
  onChatChunk: (callback) => ipcRenderer.on('chat-chunk', (_, chunk) => callback(chunk)),
  onChatDone: (callback) => ipcRenderer.on('chat-done', () => callback()),
  onRoutineMessage: (callback) => ipcRenderer.on('routine-message', (_, msg) => callback(msg)),
  onNewCreation: (callback) => ipcRenderer.on('new-creation', (_, creation) => callback(creation)),
  onOpenSettings: (callback) => ipcRenderer.on('open-settings', () => callback())
});
