const { getDb } = require('../database/db');

const DECAY_RATES = {
  hunger: -1,       // per minute
  happiness: -0.5,  // per minute
  energy: -0.7      // per minute
};

// Cap offline decay at ~8 hours (480 minutes)
const MAX_OFFLINE_MINUTES = 480;

function clamp(val) {
  return Math.max(0, Math.min(100, val));
}

function getStats() {
  const db = getDb();
  return db.prepare('SELECT * FROM pet_stats WHERE id = 1').get();
}

function applyElapsedDecay() {
  const stats = getStats();
  const lastUpdated = new Date(stats.last_updated + 'Z');
  const now = new Date();
  const elapsedMs = now - lastUpdated;
  const elapsedMinutes = Math.min(elapsedMs / 60000, MAX_OFFLINE_MINUTES);

  if (elapsedMinutes < 0.5) return stats;

  const newHunger = clamp(stats.hunger + DECAY_RATES.hunger * elapsedMinutes);
  const newHappiness = clamp(stats.happiness + DECAY_RATES.happiness * elapsedMinutes);
  const newEnergy = clamp(stats.energy + DECAY_RATES.energy * elapsedMinutes);

  updateStats(newHunger, newHappiness, newEnergy);
  return getStats();
}

function updateStats(hunger, happiness, energy) {
  const db = getDb();
  db.prepare(`
    UPDATE pet_stats SET hunger = ?, happiness = ?, energy = ?, last_updated = datetime('now')
    WHERE id = 1
  `).run(clamp(hunger), clamp(happiness), clamp(energy));
}

function feed() {
  const stats = getStats();
  updateStats(stats.hunger + 25, stats.happiness, stats.energy);
  return getStats();
}

function play() {
  const stats = getStats();
  updateStats(stats.hunger, stats.happiness + 20, stats.energy - 10);
  return getStats();
}

function sleep() {
  const stats = getStats();
  updateStats(stats.hunger, stats.happiness - 5, stats.energy + 35);
  return getStats();
}

function tickDecay() {
  const stats = getStats();
  updateStats(
    stats.hunger + DECAY_RATES.hunger,
    stats.happiness + DECAY_RATES.happiness,
    stats.energy + DECAY_RATES.energy
  );
  return getStats();
}

function getMood(stats) {
  if (stats.hunger <= 0 || stats.happiness <= 0 || stats.energy <= 0) return 'critical';

  const lowest = Math.min(stats.hunger, stats.happiness, stats.energy);
  if (lowest < 20) {
    if (stats.hunger === lowest) return 'hungry';
    if (stats.energy === lowest) return 'sleepy';
    return 'sad';
  }
  if (stats.happiness > 80 && stats.hunger > 60 && stats.energy > 60) return 'excited';
  if (stats.happiness > 50) return 'happy';
  return 'sad';
}

function isCritical(stats) {
  return stats.hunger <= 0 || stats.happiness <= 0 || stats.energy <= 0;
}

module.exports = { getStats, applyElapsedDecay, feed, play, sleep, tickDecay, getMood, isCritical, clamp };
