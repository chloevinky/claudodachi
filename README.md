# Claudodachi — Claude Code Build Prompts

---

## 1. Desktop Shell

Create an Electron app called "claudodachi." Small fixed window (300x450), always-on-top optional, system tray icon. The window contains a pet sprite area (top half), stat bars (middle), action buttons (feed/play/sleep), and a chat input (bottom). Use a dark theme. Store all user data in a local SQLite database at `~/.claudodachi/data.db`. Add a settings panel accessible from the tray icon for configuring API key, screen capture interval, and blacklisted windows.

---

## 2. Core Pet Loop

Add a stat system: hunger, happiness, energy. Each is 0-100. Decay rates: hunger -1/min, happiness -0.5/min, energy -0.7/min. Feed adds +25 hunger. Play adds +20 happiness, costs -10 energy. Sleep adds +35 energy, costs -5 happiness. When any stat hits 0, pet enters "critical" state and becomes visibly distressed — it pleads for attention and refuses to chat about anything else until the stat recovers. Persist stats to SQLite. On app launch, calculate elapsed decay since last session and apply it. Cap decay so the pet can survive ~8 hours offline without hitting critical.

---

## 3. Pet Rendering

Render the pet as an animated sprite or procedural character in a canvas element. Define mood states: happy, sad, hungry, sleepy, excited, critical. Map mood from current stats (lowest stat dominates). Each mood has an idle animation loop (floating, swaying, shaking, etc). Add a bounce animation triggered on any user action. Add ambient particles or effects per mood (musical notes when happy, storm clouds when sad, zzz when sleepy). Keep it simple — no sprite sheets, use shapes and CSS/canvas drawing.

---

## 4. Chat & AI Personality

Wire the chat input to the Anthropic messages API. Use claude-sonnet-4-20250514. Build a system prompt that injects current stats, current mood, time of day, and session history. Personality rules: short responses (1-3 sentences), never breaks character, reacts to actions (feeding, playing, sleeping), tone shifts with mood. Store all messages in SQLite with timestamps. On each API call, include the last 20 messages as conversation history plus a summary block (see memory feature). Stream responses and display them character by character in the chat area.

---

## 5. Memory — Short Term

Store every message (user and pet) in SQLite table `messages` with columns: id, role, content, timestamp, session_id. Generate a new session_id each app launch. On each API call, pull the last 20 messages from the current session and include them in the messages array. This is the working context window.

---

## 6. Memory — Medium Term

At the end of each session (app close or after 30 min idle), call the API with the full session transcript and this prompt: "Summarize this conversation in 2-3 sentences. Note the user's mood, key topics discussed, any promises made, and how the pet felt." Store the summary in SQLite table `session_summaries` with columns: id, session_id, summary, timestamp. On each new session start, pull the last 10 session summaries and inject them into the system prompt under a "Recent history" heading.

---

## 7. Memory — Long Term

Create SQLite table `milestones` with columns: id, type, description, timestamp. Define milestone types: first_meeting, neglect_event (gone >24h), inside_joke, emotional_peak (happiness >95), emotional_low (happiness <10), creative_milestone (first creation). On session end, call the API with the session transcript plus existing milestones and prompt: "Given this conversation and these existing milestones, identify any new emotional milestones worth remembering permanently. Return JSON array of {type, description} or empty array." Parse and store results. Inject all milestones into the system prompt under "Things I remember forever." Cap at 50 milestones — when full, call API to rank and prune least significant.

---

## 8. Routine Breakers

Create a background timer that fires every 30-90 minutes (randomized). When it fires, call the API with current stats, time of day, recent session summaries, and milestones, with the prompt: "Generate a short spontaneous message from the pet. It could be: discovering something in its room, a random thought, a dream it had, a question for the user, a reaction to the time of day. Be specific and surprising. One sentence." Display the result as an unprompted chat message and trigger the bounce animation. Add a notification if the app is minimized. Suppress interruptions if energy <20 (pet is too tired) or if the last interruption was <20 minutes ago.

---

## 9. Creative Expression

Track conversation topics using the API. On each session end, call with transcript: "List the top 3 topics discussed in this conversation as single words." Store in SQLite table `interests` with frequency counts. When an interest crosses a threshold (discussed 5+ times), trigger a creative event on next session. Call the API with the interest and prompt: "The pet has become interested in {topic}. Generate a creative artifact it made: a short poem (4 lines max), a song description (what it sounds like, not lyrics), or a description of a drawing it made. Format as JSON: {type: poem|song|drawing, content: string, title: string}." For drawings, pass the description to an image generation API if available, otherwise display the text description. Store artifacts in SQLite table `creations`. Display them in the pet's room as small icons that can be clicked to view.

---

## 10. Screen Awareness

Use Electron's `desktopCapturer` API to grab a screenshot of the primary display. Resize to 1024px wide for token efficiency. Convert to base64. Send to the API as an image message with the prompt: "You are a small pet glancing at your owner's screen. Describe what you see in one short, casual observation. Don't list everything — pick one thing that catches your eye. Be curious, not creepy." Frequency: every 5 minutes by default, configurable in settings. Store observations in SQLite table `screen_observations` with timestamp. Inject the last 5 observations into the system prompt so the pet can reference them in conversation. Add a blacklist: user can specify window titles or app names to exclude — if the active window matches a blacklist entry, skip the capture. Never store the screenshot itself — only the pet's text observation.

---

## 11. Privacy & Data

All data stays in `~/.claudodachi/data.db`. No telemetry. No cloud sync. Screenshots are discarded after the API call returns. Add an export function (JSON dump of all tables) and a full reset function (deletes db, starts fresh). Display a first-run privacy notice explaining: screen captures are sent to the Anthropic API for processing, no images are stored locally, the user can disable screen capture entirely. Require explicit opt-in for screen capture on first run.
