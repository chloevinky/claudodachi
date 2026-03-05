// Initialize pet renderer
const canvas = document.getElementById('pet-canvas');
const petRenderer = new PetRenderer(canvas);
let isStreaming = false;
let currentAssistantMsg = null;

// DOM elements
const hungerBar = document.getElementById('hunger-bar');
const happinessBar = document.getElementById('happiness-bar');
const energyBar = document.getElementById('energy-bar');
const hungerVal = document.getElementById('hunger-val');
const happinessVal = document.getElementById('happiness-val');
const energyVal = document.getElementById('energy-val');
const chatMessages = document.getElementById('chat-messages');
const chatInput = document.getElementById('chat-input');
const chatSend = document.getElementById('chat-send');
const btnFeed = document.getElementById('btn-feed');
const btnPlay = document.getElementById('btn-play');
const btnSleep = document.getElementById('btn-sleep');
const btnCreations = document.getElementById('btn-creations');
const btnSettings = document.getElementById('btn-settings');
const btnMinimize = document.getElementById('btn-minimize');
const btnClose = document.getElementById('btn-close');

// Overlays
const firstRunOverlay = document.getElementById('first-run-overlay');
const settingsOverlay = document.getElementById('settings-overlay');
const creationsOverlay = document.getElementById('creations-overlay');

// Update stat display
function updateStats(data) {
  const { stats, mood } = data;
  const h = Math.round(stats.hunger);
  const ha = Math.round(stats.happiness);
  const e = Math.round(stats.energy);

  hungerBar.style.width = h + '%';
  happinessBar.style.width = ha + '%';
  energyBar.style.width = e + '%';
  hungerVal.textContent = h;
  happinessVal.textContent = ha;
  energyVal.textContent = e;

  petRenderer.setMood(mood);
}

// Chat helpers
function addMessage(role, content) {
  const div = document.createElement('div');
  div.className = `chat-msg ${role}`;
  div.textContent = content;
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return div;
}

function startAssistantMessage() {
  const div = document.createElement('div');
  div.className = 'chat-msg assistant';
  div.textContent = '';
  chatMessages.appendChild(div);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return div;
}

function setActionsEnabled(enabled) {
  btnFeed.disabled = !enabled;
  btnPlay.disabled = !enabled;
  btnSleep.disabled = !enabled;
  chatSend.disabled = !enabled;
  chatInput.disabled = !enabled;
}

// Send chat message
async function sendMessage() {
  const text = chatInput.value.trim();
  if (!text || isStreaming) return;

  chatInput.value = '';
  addMessage('user', text);
  isStreaming = true;
  setActionsEnabled(false);

  currentAssistantMsg = startAssistantMessage();
  petRenderer.triggerBounce();

  try {
    await window.api.sendMessage(text);
  } catch (e) {
    currentAssistantMsg.textContent = 'Something went wrong...';
  }

  isStreaming = false;
  currentAssistantMsg = null;
  setActionsEnabled(true);
  chatInput.focus();
}

// Action handlers
async function doAction(action, apiFn) {
  if (isStreaming) return;
  isStreaming = true;
  setActionsEnabled(false);

  const data = await apiFn();
  updateStats(data);
  petRenderer.triggerBounce();

  currentAssistantMsg = startAssistantMessage();

  try {
    await window.api.sendAction(action);
  } catch (e) {
    currentAssistantMsg.textContent = '*wiggles*';
  }

  isStreaming = false;
  currentAssistantMsg = null;
  setActionsEnabled(true);
}

// Event listeners
chatSend.addEventListener('click', sendMessage);
chatInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendMessage();
});

btnFeed.addEventListener('click', () => doAction('feed', window.api.feed));
btnPlay.addEventListener('click', () => doAction('play', window.api.play));
btnSleep.addEventListener('click', () => doAction('sleep', window.api.sleep));

btnMinimize.addEventListener('click', () => window.api.minimizeWindow());
btnClose.addEventListener('click', () => window.api.closeWindow());

// Settings
btnSettings.addEventListener('click', async () => {
  const settings = await window.api.getSettings();
  document.getElementById('settings-api-key').value = settings.apiKey;
  document.getElementById('settings-always-on-top').checked = settings.alwaysOnTop === 'true';
  document.getElementById('settings-screen-capture').checked = settings.screenCaptureEnabled === 'true';
  document.getElementById('settings-screen-interval').value = Math.round(parseInt(settings.screenInterval) / 60000);
  document.getElementById('settings-blacklist').value = settings.blacklistWindows;
  settingsOverlay.classList.remove('hidden');
});

document.getElementById('settings-save').addEventListener('click', async () => {
  await window.api.saveSettings({
    apiKey: document.getElementById('settings-api-key').value,
    alwaysOnTop: document.getElementById('settings-always-on-top').checked ? 'true' : 'false',
    screenCaptureEnabled: document.getElementById('settings-screen-capture').checked ? 'true' : 'false',
    screenInterval: String(parseInt(document.getElementById('settings-screen-interval').value) * 60000),
    blacklistWindows: document.getElementById('settings-blacklist').value
  });
  settingsOverlay.classList.add('hidden');
});

document.getElementById('settings-cancel').addEventListener('click', () => {
  settingsOverlay.classList.add('hidden');
});

// Creations
btnCreations.addEventListener('click', async () => {
  const creations = await window.api.getCreations();
  const list = document.getElementById('creations-list');
  list.innerHTML = '';
  if (creations.length === 0) {
    list.innerHTML = '<p style="font-size:10px;color:#999;">No creations yet. Chat more and your pet will make things!</p>';
  } else {
    for (const c of creations) {
      const div = document.createElement('div');
      div.className = 'creation-item';
      div.innerHTML = `
        <div class="type">${c.type}</div>
        <div class="title">${c.title}</div>
        <div class="content">${c.content}</div>
      `;
      list.appendChild(div);
    }
  }
  creationsOverlay.classList.remove('hidden');
});

document.getElementById('creations-close').addEventListener('click', () => {
  creationsOverlay.classList.add('hidden');
});

// First run
document.getElementById('first-run-start').addEventListener('click', async () => {
  const apiKey = document.getElementById('first-run-api-key').value.trim();
  if (!apiKey) {
    alert('Please enter your API key.');
    return;
  }
  const screenCapture = document.getElementById('first-run-screen-capture').checked;
  await window.api.saveSettings({
    apiKey,
    screenCaptureEnabled: screenCapture ? 'true' : 'false',
    firstRunComplete: 'true'
  });
  firstRunOverlay.classList.add('hidden');
  addMessage('system', 'Your pet has arrived! Say hello!');
});

// IPC listeners
window.api.onStatsUpdate((data) => updateStats(data));

window.api.onChatChunk((chunk) => {
  if (currentAssistantMsg) {
    currentAssistantMsg.textContent += chunk;
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
});

window.api.onChatDone(() => {
  // streaming complete
});

window.api.onRoutineMessage((msg) => {
  addMessage('assistant', msg);
  petRenderer.triggerBounce();
});

window.api.onNewCreation((creation) => {
  addMessage('system', `Your pet made something! A ${creation.type}: "${creation.title}"`);
  petRenderer.triggerBounce();
});

window.api.onOpenSettings(() => {
  btnSettings.click();
});

// Init
async function init() {
  const settings = await window.api.getSettings();
  if (settings.firstRunComplete !== 'true') {
    firstRunOverlay.classList.remove('hidden');
  }

  const data = await window.api.getStats();
  updateStats(data);
}

init();
