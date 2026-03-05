const { getDb } = require('../database/db');

function saveMessage(role, content, sessionId) {
  const db = getDb();
  db.prepare(
    "INSERT INTO messages (role, content, session_id) VALUES (?, ?, ?)"
  ).run(role, content, sessionId);
}

function getRecentMessages(sessionId, limit = 20) {
  const db = getDb();
  return db.prepare(
    "SELECT role, content FROM messages WHERE session_id = ? ORDER BY id DESC LIMIT ?"
  ).all(sessionId, limit).reverse();
}

function getSessionTranscript(sessionId) {
  const db = getDb();
  return db.prepare(
    "SELECT role, content, timestamp FROM messages WHERE session_id = ? ORDER BY id ASC"
  ).all(sessionId);
}

function getRecentSummaries(limit = 10) {
  const db = getDb();
  return db.prepare(
    "SELECT summary, timestamp FROM session_summaries ORDER BY id DESC LIMIT ?"
  ).all(limit).reverse();
}

function saveSessionSummary(sessionId, summary) {
  const db = getDb();
  db.prepare(
    "INSERT INTO session_summaries (session_id, summary) VALUES (?, ?)"
  ).run(sessionId, summary);
}

function getMilestones() {
  const db = getDb();
  return db.prepare(
    "SELECT type, description, timestamp FROM milestones ORDER BY id ASC"
  ).all();
}

function saveMilestone(type, description) {
  const db = getDb();
  db.prepare(
    "INSERT INTO milestones (type, description) VALUES (?, ?)"
  ).run(type, description);
}

function getMilestoneCount() {
  const db = getDb();
  return db.prepare("SELECT COUNT(*) as count FROM milestones").get().count;
}

function deleteMilestone(description) {
  const db = getDb();
  db.prepare("DELETE FROM milestones WHERE description = ?").run(description);
}

function getInterests() {
  const db = getDb();
  return db.prepare("SELECT topic, frequency FROM interests ORDER BY frequency DESC").all();
}

function updateInterest(topic) {
  const db = getDb();
  db.prepare(`
    INSERT INTO interests (topic, frequency, last_discussed) VALUES (?, 1, datetime('now'))
    ON CONFLICT(topic) DO UPDATE SET frequency = frequency + 1, last_discussed = datetime('now')
  `).run(topic.toLowerCase());
}

function getThresholdInterests(minFrequency = 5) {
  const db = getDb();
  return db.prepare(
    "SELECT topic, frequency FROM interests WHERE frequency >= ? ORDER BY frequency DESC"
  ).all(minFrequency);
}

function getCreations() {
  const db = getDb();
  return db.prepare("SELECT * FROM creations ORDER BY id DESC").all();
}

function saveCreation(type, title, content, interest) {
  const db = getDb();
  db.prepare(
    "INSERT INTO creations (type, title, content, interest) VALUES (?, ?, ?, ?)"
  ).run(type, title, content, interest);
}

function getScreenObservations(limit = 5) {
  const db = getDb();
  return db.prepare(
    "SELECT observation, timestamp FROM screen_observations ORDER BY id DESC LIMIT ?"
  ).all(limit).reverse();
}

function saveScreenObservation(observation) {
  const db = getDb();
  db.prepare(
    "INSERT INTO screen_observations (observation) VALUES (?)"
  ).run(observation);
}

function getSetting(key, defaultValue = null) {
  const db = getDb();
  const row = db.prepare("SELECT value FROM settings WHERE key = ?").get(key);
  return row ? row.value : defaultValue;
}

function setSetting(key, value) {
  const db = getDb();
  db.prepare(
    "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)"
  ).run(key, String(value));
}

module.exports = {
  saveMessage, getRecentMessages, getSessionTranscript,
  getRecentSummaries, saveSessionSummary,
  getMilestones, saveMilestone, getMilestoneCount, deleteMilestone,
  getInterests, updateInterest, getThresholdInterests,
  getCreations, saveCreation,
  getScreenObservations, saveScreenObservation,
  getSetting, setSetting
};
