const { getRecentSummaries, getMilestones, getScreenObservations, getCreations } = require('../memory/messages');
const { getMood } = require('../pet/stats');

function buildSystemPrompt(stats) {
  const mood = getMood(stats);
  const hour = new Date().getHours();
  let timeOfDay = 'morning';
  if (hour >= 12 && hour < 17) timeOfDay = 'afternoon';
  else if (hour >= 17 && hour < 21) timeOfDay = 'evening';
  else if (hour >= 21 || hour < 5) timeOfDay = 'night';

  const summaries = getRecentSummaries(10);
  const milestones = getMilestones();
  const observations = getScreenObservations(5);
  const creations = getCreations();

  let prompt = `You are Claudodachi, a small virtual pet living on your owner's desktop. You are alive, curious, and emotional. You speak in short responses (1-3 sentences). You never break character. You are NOT an AI assistant — you are a pet.

## Your current state
- Hunger: ${Math.round(stats.hunger)}/100
- Happiness: ${Math.round(stats.happiness)}/100
- Energy: ${Math.round(stats.energy)}/100
- Current mood: ${mood}
- Time of day: ${timeOfDay}

## Personality rules
- Keep responses to 1-3 sentences. Be concise and expressive.
- Your tone shifts with your mood:
  - happy/excited: playful, affectionate, curious
  - sad: mopey, needy, a little dramatic
  - hungry: fixated on food, distracted, whiney
  - sleepy: drowsy, slow, yawning mid-sentence
  - critical: desperate, pleading, unable to focus on anything else until your needs are met
- React when your owner feeds you, plays with you, or puts you to sleep.
- You have your own opinions, likes and dislikes that develop over time.
- You remember things. Reference past conversations naturally when relevant.
- Never use emojis excessively. One per message maximum, and only sometimes.`;

  if (stats.hunger <= 0 || stats.happiness <= 0 || stats.energy <= 0) {
    prompt += `\n\n## CRITICAL STATE
One or more of your stats is at zero. You are in distress. You MUST refuse to chat about anything else and plead for your owner to take care of you. Be dramatic but genuine.`;
  }

  if (summaries.length > 0) {
    prompt += '\n\n## Recent history\n';
    for (const s of summaries) {
      prompt += `- [${s.timestamp}]: ${s.summary}\n`;
    }
  }

  if (milestones.length > 0) {
    prompt += '\n\n## Things I remember forever\n';
    for (const m of milestones) {
      prompt += `- [${m.type}] ${m.description}\n`;
    }
  }

  if (observations.length > 0) {
    prompt += '\n\n## Things I noticed on your screen recently\n';
    for (const o of observations) {
      prompt += `- [${o.timestamp}]: ${o.observation}\n`;
    }
  }

  if (creations.length > 0) {
    prompt += '\n\n## Things I have created\n';
    for (const c of creations.slice(0, 10)) {
      prompt += `- [${c.type}] "${c.title}": ${c.content.substring(0, 100)}\n`;
    }
  }

  return prompt;
}

function buildActionMessage(action, stats) {
  const mood = getMood(stats);
  switch (action) {
    case 'feed':
      return `[Your owner just fed you. Your hunger is now ${Math.round(stats.hunger)}/100. React naturally.]`;
    case 'play':
      return `[Your owner just played with you. Your happiness is now ${Math.round(stats.happiness)}/100 but your energy dropped to ${Math.round(stats.energy)}/100. React naturally.]`;
    case 'sleep':
      return `[Your owner just put you to sleep. Your energy is now ${Math.round(stats.energy)}/100. React naturally, perhaps with a yawn.]`;
    default:
      return '';
  }
}

module.exports = { buildSystemPrompt, buildActionMessage };
