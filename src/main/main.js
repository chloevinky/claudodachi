const { app, BrowserWindow, Tray, Menu, ipcMain, desktopCapturer, nativeImage, dialog } = require('electron');
const path = require('path');
const { getDb, close, resetAll, exportAll, DB_DIR } = require('../database/db');
const { getStats, applyElapsedDecay, feed, play, sleep, tickDecay, getMood, isCritical } = require('../pet/stats');
const { buildSystemPrompt, buildActionMessage } = require('../chat/personality');
const { streamChat, callApi } = require('../chat/api');
const { saveMessage, getRecentMessages, getSetting, setSetting, getScreenObservations } = require('../memory/messages');
const { getSessionId, resetIdleTimer, checkIdle, endSession, checkCreativeEvent } = require('../chat/sessionManager');
const { captureScreen } = require('../screen/capture');
const fs = require('fs');

let mainWindow = null;
let tray = null;
let decayInterval = null;
let routineInterval = null;
let screenInterval = null;
let lastRoutineTime = 0;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 300,
    height: 450,
    resizable: false,
    frame: false,
    transparent: false,
    alwaysOnTop: getSetting('always_on_top', 'false') === 'true',
    backgroundColor: '#1a1a2e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.on('close', async (e) => {
    try {
      await endSession();
    } catch (err) {
      console.error('Error ending session:', err);
    }
  });
}

function createTray() {
  // Create a simple 16x16 icon programmatically
  const icon = nativeImage.createFromBuffer(
    Buffer.alloc(16 * 16 * 4, 0), { width: 16, height: 16 }
  );
  try {
    tray = new Tray(icon);
  } catch (e) {
    // Tray may not be available in all environments
    return;
  }

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Show', click: () => mainWindow && mainWindow.show() },
    { label: 'Settings', click: () => mainWindow && mainWindow.webContents.send('open-settings') },
    { type: 'separator' },
    {
      label: 'Export Data', click: async () => {
        const result = await dialog.showSaveDialog({ defaultPath: 'claudodachi-export.json' });
        if (!result.canceled && result.filePath) {
          const data = exportAll();
          fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2));
        }
      }
    },
    {
      label: 'Reset All Data', click: async () => {
        const result = await dialog.showMessageBox({
          type: 'warning', buttons: ['Cancel', 'Reset'],
          message: 'This will delete all pet data. Are you sure?'
        });
        if (result.response === 1) {
          resetAll();
          app.relaunch();
          app.exit();
        }
      }
    },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() }
  ]);

  tray.setToolTip('Claudodachi');
  tray.setContextMenu(contextMenu);
  tray.on('click', () => mainWindow && mainWindow.show());
}

function startDecayLoop() {
  decayInterval = setInterval(() => {
    const stats = tickDecay();
    if (mainWindow) {
      mainWindow.webContents.send('stats-update', { stats, mood: getMood(stats) });
    }
  }, 60000); // Every minute
}

function startRoutineBreakers() {
  const getRandomInterval = () => (30 + Math.random() * 60) * 60000; // 30-90 min

  const scheduleNext = () => {
    const interval = getRandomInterval();
    routineInterval = setTimeout(async () => {
      const stats = getStats();
      if (stats.energy < 20) {
        scheduleNext();
        return;
      }
      if (Date.now() - lastRoutineTime < 20 * 60000) {
        scheduleNext();
        return;
      }

      const apiKey = getSetting('api_key');
      if (!apiKey) {
        scheduleNext();
        return;
      }

      try {
        const observations = getScreenObservations(3);
        const obsText = observations.map(o => o.observation).join('; ') || 'nothing recently';
        const hour = new Date().getHours();

        const message = await callApi(
          'You are Claudodachi, a small virtual pet. Generate a short spontaneous message. Be specific and surprising. One sentence only.',
          [{
            role: 'user',
            content: `Current stats: hunger ${Math.round(stats.hunger)}, happiness ${Math.round(stats.happiness)}, energy ${Math.round(stats.energy)}. Time: ${hour}:00. Recent screen observations: ${obsText}. Generate a spontaneous thought, discovery, dream, question, or reaction.`
          }]
        );

        if (mainWindow) {
          mainWindow.webContents.send('routine-message', message);
          const sessionId = getSessionId();
          saveMessage('assistant', message, sessionId);
        }
        lastRoutineTime = Date.now();
      } catch (e) {
        console.error('Routine breaker error:', e.message);
      }

      scheduleNext();
    }, interval);
  };

  scheduleNext();
}

function startScreenCapture() {
  const intervalMs = parseInt(getSetting('screen_interval', '300000')); // 5 min default
  screenInterval = setInterval(async () => {
    await captureScreen(desktopCapturer, nativeImage);
  }, intervalMs);
}

// IPC Handlers
ipcMain.handle('get-stats', () => {
  const stats = getStats();
  return { stats, mood: getMood(stats) };
});

ipcMain.handle('feed', () => {
  const stats = feed();
  return { stats, mood: getMood(stats) };
});

ipcMain.handle('play', () => {
  const stats = play();
  return { stats, mood: getMood(stats) };
});

ipcMain.handle('sleep', () => {
  const stats = sleep();
  return { stats, mood: getMood(stats) };
});

ipcMain.handle('send-message', async (event, text) => {
  resetIdleTimer();
  const sessionId = getSessionId();
  saveMessage('user', text, sessionId);

  const stats = getStats();
  const systemPrompt = buildSystemPrompt(stats);
  const recentMessages = getRecentMessages(sessionId, 20);

  let fullResponse = '';
  try {
    fullResponse = await streamChat(systemPrompt, recentMessages, (chunk) => {
      mainWindow.webContents.send('chat-chunk', chunk);
    });
  } catch (e) {
    fullResponse = "I'm feeling a bit fuzzy... something went wrong with my thoughts.";
    mainWindow.webContents.send('chat-chunk', fullResponse);
  }

  saveMessage('assistant', fullResponse, sessionId);
  mainWindow.webContents.send('chat-done');
  return fullResponse;
});

ipcMain.handle('send-action', async (event, action) => {
  resetIdleTimer();
  const sessionId = getSessionId();
  const stats = getStats();
  const actionMsg = buildActionMessage(action, stats);

  saveMessage('user', actionMsg, sessionId);
  const systemPrompt = buildSystemPrompt(stats);
  const recentMessages = getRecentMessages(sessionId, 20);

  let fullResponse = '';
  try {
    fullResponse = await streamChat(systemPrompt, recentMessages, (chunk) => {
      mainWindow.webContents.send('chat-chunk', chunk);
    });
  } catch (e) {
    fullResponse = '*wiggles happily*';
    mainWindow.webContents.send('chat-chunk', fullResponse);
  }

  saveMessage('assistant', fullResponse, sessionId);
  mainWindow.webContents.send('chat-done');
  return fullResponse;
});

ipcMain.handle('get-settings', () => {
  return {
    apiKey: getSetting('api_key', ''),
    alwaysOnTop: getSetting('always_on_top', 'false'),
    screenCaptureEnabled: getSetting('screen_capture_enabled', 'false'),
    screenInterval: getSetting('screen_interval', '300000'),
    blacklistWindows: getSetting('blacklist_windows', ''),
    firstRunComplete: getSetting('first_run_complete', 'false')
  };
});

ipcMain.handle('save-settings', (event, settings) => {
  if (settings.apiKey !== undefined) setSetting('api_key', settings.apiKey);
  if (settings.alwaysOnTop !== undefined) {
    setSetting('always_on_top', settings.alwaysOnTop);
    if (mainWindow) mainWindow.setAlwaysOnTop(settings.alwaysOnTop === 'true');
  }
  if (settings.screenCaptureEnabled !== undefined) setSetting('screen_capture_enabled', settings.screenCaptureEnabled);
  if (settings.screenInterval !== undefined) setSetting('screen_interval', settings.screenInterval);
  if (settings.blacklistWindows !== undefined) setSetting('blacklist_windows', settings.blacklistWindows);
  if (settings.firstRunComplete !== undefined) setSetting('first_run_complete', settings.firstRunComplete);
  return true;
});

ipcMain.handle('get-creations', () => {
  const { getCreations } = require('../memory/messages');
  return getCreations();
});

ipcMain.handle('close-window', () => {
  if (mainWindow) mainWindow.hide();
});

ipcMain.handle('minimize-window', () => {
  if (mainWindow) mainWindow.minimize();
});

app.whenReady().then(() => {
  getDb();
  applyElapsedDecay();
  createWindow();
  createTray();
  startDecayLoop();
  startRoutineBreakers();

  const screenEnabled = getSetting('screen_capture_enabled', 'false');
  if (screenEnabled === 'true') {
    startScreenCapture();
  }

  // Check for creative events on startup
  checkCreativeEvent().then(creation => {
    if (creation && mainWindow) {
      mainWindow.webContents.send('new-creation', creation);
    }
  }).catch(() => {});
});

app.on('window-all-closed', () => {
  close();
  clearInterval(decayInterval);
  clearTimeout(routineInterval);
  clearInterval(screenInterval);
  app.quit();
});

app.on('before-quit', async () => {
  try {
    await endSession();
  } catch (e) { /* ignore */ }
  close();
});
