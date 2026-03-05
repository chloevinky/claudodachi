const { getSetting, saveScreenObservation } = require('../memory/messages');
const { callApiWithImage } = require('../chat/api');

let captureInterval = null;
let lastCapture = 0;

async function captureScreen(desktopCapturer, nativeImage) {
  const screenCaptureEnabled = getSetting('screen_capture_enabled', 'false');
  if (screenCaptureEnabled !== 'true') return null;

  const blacklist = getSetting('blacklist_windows', '');
  const blacklistItems = blacklist.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 1024, height: 768 }
    });

    if (sources.length === 0) return null;

    // Check active window against blacklist
    if (blacklistItems.length > 0) {
      const windowSources = await desktopCapturer.getSources({ types: ['window'] });
      for (const ws of windowSources) {
        const title = ws.name.toLowerCase();
        if (blacklistItems.some(b => title.includes(b))) {
          return null; // Active window is blacklisted
        }
      }
    }

    const screenshot = sources[0].thumbnail;
    const base64 = screenshot.toPNG().toString('base64');

    const observation = await callApiWithImage(
      'You are a small pet glancing at your owner\'s screen. Be curious, not creepy.',
      base64,
      'Describe what you see in one short, casual observation. Don\'t list everything — pick one thing that catches your eye.'
    );

    saveScreenObservation(observation);
    lastCapture = Date.now();
    return observation;
  } catch (e) {
    console.error('Screen capture error:', e.message);
    return null;
  }
}

function getLastCaptureTime() {
  return lastCapture;
}

module.exports = { captureScreen, getLastCaptureTime };
