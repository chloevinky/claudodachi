const { v4: uuidv4 } = require('crypto');
const { callApi } = require('./api');
const {
  getSessionTranscript, saveSessionSummary, getMilestones,
  saveMilestone, getMilestoneCount, deleteMilestone,
  updateInterest, getThresholdInterests, saveCreation, getSetting
} = require('../memory/messages');

let currentSessionId = null;
let idleTimer = null;
let lastMessageTime = Date.now();
const IDLE_TIMEOUT = 30 * 60 * 1000; // 30 minutes

function generateSessionId() {
  const bytes = require('crypto').randomBytes(16);
  return bytes.toString('hex');
}

function getSessionId() {
  if (!currentSessionId) {
    currentSessionId = generateSessionId();
  }
  return currentSessionId;
}

function resetIdleTimer() {
  lastMessageTime = Date.now();
}

function checkIdle() {
  return (Date.now() - lastMessageTime) > IDLE_TIMEOUT;
}

async function endSession() {
  if (!currentSessionId) return;

  const apiKey = getSetting('api_key');
  if (!apiKey) {
    currentSessionId = null;
    return;
  }

  const transcript = getSessionTranscript(currentSessionId);
  if (transcript.length < 2) {
    currentSessionId = null;
    return;
  }

  const transcriptText = transcript.map(m => `${m.role}: ${m.content}`).join('\n');

  try {
    // Generate session summary
    const summary = await callApi(
      'You are a helpful summarizer.',
      [{
        role: 'user',
        content: `Summarize this conversation in 2-3 sentences. Note the user's mood, key topics discussed, any promises made, and how the pet felt.\n\n${transcriptText}`
      }]
    );
    saveSessionSummary(currentSessionId, summary);

    // Check for milestones
    const existingMilestones = getMilestones();
    const milestonesText = existingMilestones.map(m => `[${m.type}] ${m.description}`).join('\n') || 'None yet';
    const milestoneResponse = await callApi(
      'You return only valid JSON arrays. No other text.',
      [{
        role: 'user',
        content: `Given this conversation and these existing milestones, identify any new emotional milestones worth remembering permanently. Return JSON array of {type, description} or empty array []. Types: first_meeting, neglect_event, inside_joke, emotional_peak, emotional_low, creative_milestone.\n\nExisting milestones:\n${milestonesText}\n\nConversation:\n${transcriptText}`
      }]
    );

    try {
      const jsonMatch = milestoneResponse.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const newMilestones = JSON.parse(jsonMatch[0]);
        for (const m of newMilestones) {
          if (m.type && m.description) {
            saveMilestone(m.type, m.description);
          }
        }
      }
    } catch (e) {
      // Ignore parse errors
    }

    // Prune milestones if over 50
    if (getMilestoneCount() > 50) {
      const allMilestones = getMilestones();
      const pruneResponse = await callApi(
        'You return only valid JSON arrays. No other text.',
        [{
          role: 'user',
          content: `These are milestones from a pet's memory. Rank them and return the descriptions of the 10 least significant ones to remove as a JSON array of strings.\n\n${allMilestones.map(m => `[${m.type}] ${m.description}`).join('\n')}`
        }]
      );
      try {
        const jsonMatch = pruneResponse.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          const toRemove = JSON.parse(jsonMatch[0]);
          for (const desc of toRemove) {
            deleteMilestone(desc);
          }
        }
      } catch (e) { /* ignore */ }
    }

    // Track interests
    const topicsResponse = await callApi(
      'You return only valid JSON arrays of strings. No other text.',
      [{
        role: 'user',
        content: `List the top 3 topics discussed in this conversation as single lowercase words. Return as JSON array of strings.\n\n${transcriptText}`
      }]
    );
    try {
      const jsonMatch = topicsResponse.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        const topics = JSON.parse(jsonMatch[0]);
        for (const topic of topics) {
          if (typeof topic === 'string') {
            updateInterest(topic);
          }
        }
      }
    } catch (e) { /* ignore */ }
  } catch (e) {
    console.error('Error ending session:', e.message);
  }

  currentSessionId = null;
}

async function checkCreativeEvent() {
  const apiKey = getSetting('api_key');
  if (!apiKey) return null;

  const interests = getThresholdInterests(5);
  if (interests.length === 0) return null;

  const topic = interests[0].topic;
  try {
    const response = await callApi(
      'You return only valid JSON. No other text.',
      [{
        role: 'user',
        content: `The pet has become very interested in "${topic}". Generate a creative artifact it made: a short poem (4 lines max), a song description (what it sounds like, not lyrics), or a description of a drawing it made. Format as JSON: {"type": "poem"|"song"|"drawing", "content": "string", "title": "string"}`
      }]
    );
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const creation = JSON.parse(jsonMatch[0]);
      if (creation.type && creation.content && creation.title) {
        saveCreation(creation.type, creation.title, creation.content, topic);
        return creation;
      }
    }
  } catch (e) {
    console.error('Creative event error:', e.message);
  }
  return null;
}

module.exports = { getSessionId, resetIdleTimer, checkIdle, endSession, checkCreativeEvent };
