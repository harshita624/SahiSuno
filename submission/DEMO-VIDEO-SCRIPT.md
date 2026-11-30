# SahiSuno — 3-minute demo video

## Before recording

- Use a clean browser profile and a non-sensitive demo file. Do not show personal Drive files, passwords, messages, or API keys.
- Start the project with `npm run demo` and open the exact URL printed in the terminal. If a port is busy, use the fallback URL printed by the launcher.
- Check `.env` locally. Never show it in the recording. The public repo contains `.env.example`, not the real key.
- Test the microphone, screen picker, and one complete screen-guidance turn before recording. Browser speech recognition and Groq responses need internet access.
- If a live screen turn does not complete reliably, record the working practice-phone flow and explain that real screen guidance is an opt-in prototype. Do not stage a response as live AI.

## Timed recording plan (about 2:45)

**0:00–0:15 — The problem**  
“A familiar task can become confusing as soon as the screen changes. SahiSuno is a patient, voice-first guide that helps people understand the screen they choose and learn one step at a time.”

**0:15–0:35 — Start and consent**  
Show the SahiSuno demo. Start screen sharing and select a safe browser tab or window. Say: “The learner chooses what to share and can stop sharing at any time.” Keep the browser permission prompt visible long enough to show that sharing is explicit.

**0:35–1:35 — Demonstrate one task**  
Tap the microphone and ask: “Help me upload this sample file to Google Drive.” Show the assistant’s response to the actual screen. Follow the suggested step yourself. After the screen changes, wait for the guide to respond or ask “What changed?” If the automatic change check is unavailable, use the visible “I tried it” control and say that the learner can explicitly ask the guide to re-check.

**1:35–2:05 — Teach and recover**  
Ask “Why do I choose this?” to show the explanation. If available in the live build, use “I’m stuck” and show a recovery hint based on the current screen. Avoid repeating a scripted answer if the model does not produce it.

**2:05–2:25 — Accessibility and privacy**  
Show the language selector and text fallback. Point out the stop-sharing control and explain: “Screen frames are analyzed while sharing and aren’t saved by this demo. Recent chat history is stored locally and can be erased. Screen content is sent to the configured AI provider for analysis.”

**2:25–2:45 — Close**  
“SahiSuno is a working prototype. Next, I’d test whether learners can repeat a task independently, recover after a wrong turn, and need fewer repeated hints. Android screen access requires an explicit Accessibility permission and a development build.”

## Final checks

- Keep the finished upload public or unlisted and under 3 minutes.
- Make sure the video shows actual product behavior, legible text, and no private data or secrets.
- If any feature fails during recording, remove that claim from the narration and describe it as planned work instead.
