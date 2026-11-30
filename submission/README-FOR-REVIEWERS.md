# SahiSuno submission notes

SahiSuno is a voice-first guide for everyday digital tasks. It combines speech, the screen the learner explicitly chooses to share, contextual explanations, and a one-step-at-a-time coaching approach.

## Start the demo

1. Install Node.js 22.13 or newer.
2. Clone this public repository and run `npm install`.
3. Run `npm run demo` and open the URL printed by the terminal. The launcher tries another local port if its default is busy.
4. The interface and practice experience start without a secret key. For live AI screen answers, copy `.env.example` to `.env`, add a Groq API key locally, then restart the demo. Never commit or share `.env`.
5. Select **Share my screen** and choose a tab or window in the browser permission dialog. Ask by voice or type. Stop sharing to end screen capture.

The browser speech recognizer uses the browser/device speech service, which may require internet access and has device-dependent language support. Live visual answers also require internet access and a configured Groq key. Requests may incur provider charges.

## What is implemented

- Voice and text conversation, with screen guidance in the browser demo.
- User-selected screen sharing and analysis while sharing is active.
- Local chat history controls and an explicit stop-sharing action.
- A practice-phone simulation for demonstrating guided tasks.
- An Android Accessibility Service module that requires a native development build and explicit permission.
- A Chrome side-panel extension that asks permission for the active tab and can request confirmation before a supported action.

This is a prototype, not a production assistive product. The practice phone is simulated. The assistant does not operate real Android apps, and browser/Android screen access is permission-gated. Do not use it with passwords, PINs, one-time codes, payment details, or private conversations.

## Submission assets

- Pitch deck: `submission/SahiSuno-pitch.pdf` (to be added after PDF export)
- Video outline: `submission/DEMO-VIDEO-SCRIPT.md`
- Main project setup and architecture: `README.md`

