# SahiSuno

SahiSuno is a multilingual, voice-first digital independence companion. It has a Chrome side panel for laptop tasks and an Android Accessibility Service companion that can be summoned over other apps.

> **Prototype boundary:** the practice phone and service flows are simulated. On Android, the user can explicitly enable screen reading and an optional floating shortcut. SahiSuno does not type or tap through real apps.

## Quick demo for your video

This voice-first visual demo uses the Groq vision API. Keep `.env` local and never paste the key into browser code or a screenshot.

1. Double-click `Open-SahiSuno-Demo.bat` in this project folder, or run `npm run demo` in a terminal.
2. The launcher opens the demo. When using the terminal, open the URL printed there (normally `http://127.0.0.1:4176`). If that port is busy, the server tries the next available port and prints its URL.
3. Click **Share my screen**, choose a screen or app window, and approve the browser prompt. SahiSuno watches for meaningful changes locally and queues AI checks at a conservative maximum of two screen requests per minute for the demo's default Groq input-token quota. If a limit is reached, sharing and the microphone stay on while the latest question waits for a retry.
4. Tap the microphone and ask a question aloud, or type it in the fallback box. The answer is based on the current shared screen and is spoken back.
5. Click **Stop sharing** to stop capture and analysis. Change the language selector to English, Hindi, Odia, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Assamese, or Urdu.

In the live demo, press **M** to start or stop the microphone while the SahiSuno page is active. Use **Float mic** to keep a small always-on-top microphone control visible while working in another window. For the Chrome side panel, **Alt+Shift+M** toggles the microphone while the panel is open, including when another browser tab has focus. Reload the unpacked extension after updating it; the shortcut can be changed at `chrome://extensions/shortcuts`.

The browser requires an explicit screen choice and permission each time; the app cannot silently start capture. Screen frames are sent to the configured AI service only while sharing is active, and are not saved by this demo. Recent chat text is saved in this browser on this device by default to preserve context; use **History & privacy** to turn saving off or erase history. Recent context may be sent with screen analysis for contextual answers. Continuous visual analysis can incur API usage charges. Voice recognition and speech playback use Chrome or Edge speech services, whose language availability can vary by device.

## Run the app

1. Install Node.js 22.13 or newer and npm (Expo SDK 58).
2. From this project folder, run `npm install`.
3. For the native Expo app, run `npm run web`. For the separate voice-first screen demo, run `npm run demo` or double-click `Open-SahiSuno-Demo.bat`. For mobile, run `npm run android` or `npm run ios` to generate and launch a development build.

The project uses Expo Router, AsyncStorage for local preferences and learning progress, Expo Speech for spoken responses, and speech recognition for hands-free voice turns. Android screen reading is a local Expo module and needs a native development build; Expo Go cannot load it.

## Deployment

The standalone web screen guide can run as a Node web service with `npm ci` and `npm run demo`. Set `NODE_ENV=production` and `GROQ_API_KEY` in the host environment; the service uses the host-provided `PORT` and binds to `0.0.0.0`. Read [docs/deployment.md](docs/deployment.md) before publishing a public link, especially its API abuse and quota protections.

## Voice and live screen coaching

1. Copy `.env.example` to `.env` and replace `your-groq-api-key` with your Groq API key. The key stays in the Node backend.
2. `npm run demo` starts both the local demo and its AI backend. For other app surfaces, start the backend with `npm run assistant-server`.
3. The live browser demo uses the browser screen picker and checks changed frames. For Android, set `EXPO_PUBLIC_ASSISTANT_API_URL` to an address reachable from your device, then build and install with `npm run android`.
4. In the live screen demo, choose **Share my screen** and approve the browser's screen picker. The assistant observes visual changes and gives a spoken explanation; tap the microphone to ask a follow-up question.
5. Click **Stop sharing** to stop the capture, visual checks, and microphone session immediately.

Live AI help requires internet access and an API key and may incur model usage charges. Do not share screens containing passwords, PINs, OTPs, payment information, or private conversations. The recognizer and speech playback use device speech services rather than a single full-duplex real-time audio model.

## Android companion

1. Build and install the custom development build with `npm run android` (Android SDK/JDK required).
2. In SahiSuno chat, choose **Share your screen**, open Android Accessibility settings, and enable **SahiSuno screen companion**. Android requires this step because screen text and screenshots are sensitive.
3. Return to SahiSuno and turn on **Floating Ask SahiSuno shortcut**. A small bubble appears over apps. Tap it on the screen you need help with; SahiSuno captures that screen and opens the voice chat with the captured context.
4. Turn on **Share screen with AI when I ask** to allow that captured image and visible labels to be sent with your next question. Without this switch, screen content stays on the device. Tap **Stop using screen access** to stop using the feature; disable the service in Android Settings to revoke its system capability.

On Android 11 and newer, the service can request a screenshot through Android's AccessibilityService API. Older versions can still share visible accessibility labels, but do not support this screenshot path. Secure app screens may refuse screenshots. The service reads UI labels only on demand; it ignores editable and password fields, and it does not click controls. The floating shortcut is optional.

For a USB-connected Android device using the local backend, run `adb reverse tcp:8787 tcp:8787` before starting the app. The emulator can generally use `http://10.0.2.2:8787/assistant/answer`. A physical device may need a reachable HTTPS backend configured in `.env`.

## Laptop browser extension

The browser side panel is the laptop-first version of SahiSuno. It stays beside the active tab, can inspect visible page text and an image of that tab only while enabled, supports voice questions, and can offer a single safe button click for the user to approve.

1. Configure `.env` and start the assistant server as above.
2. In Chrome, open `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked**.
3. Select this project's `laptop-extension` folder. Click the SahiSuno toolbar icon to open the side panel.
4. Turn on **Stay with this tab**, ask a task by voice or text, then approve any **Do this step** button yourself. Turn the companion off to stop screen observation.

The extension uses `activeTab` permission instead of broad access to every site. Its AI calls go to the configured local server. The model key is never placed in the extension. The extension works on a laptop Chrome browser; it is not a phone extension.

## Included experience

- Welcome and language setup for English, Hindi, Odia, Bengali, Tamil, Telugu, Kannada, Malayalam, Marathi, Gujarati, Punjabi, Assamese, and Urdu; the demo language preference is saved locally.
- Home, voice-first conversation with text fallback, task practice, privacy, learning progress, digital safety, and settings.
- A simulated electricity-bill journey: open services, view a bill, enter a sample consumer number, review the sample bill, and see the simulated download confirmation.
- Practice examples for government documents, appointments, and unfamiliar apps.
- Step-by-step learning and guided navigation choices, explicit consent before guided practice, and a persistent Stop action during practice.
- Hands-free voice turns: the assistant greets aloud, listens continuously, speaks each reply, then resumes listening. Text input remains available.
- The live screen demo adds a learn-by-doing loop: ask about a shared screen, try one step, then use **I tried it** or **I’m stuck** so the guide can check the current screen and continue or recover in context.

- User-started screen access is the main assistant context flow: browser builds use the system screen picker; Android builds use the system Accessibility settings, an optional floating bubble, and explicit per-question AI sharing.
- On web, the user can share a tab/window and opt in to live screen coaching. The assistant checks frames periodically and speaks a single next step when the visible screen changes. On Android, the optional bubble captures the current app and carries its text/image into the voice chat; a separate toggle controls whether that context is sent to AI.
- Adaptive hinting is represented by locally stored attempts, completion, and hint counts. This is a deterministic prototype signal, not a trained reinforcement-learning model.
- Sample scam message analysis. The example is fictional; private messages are never accessed.

## Architecture and integration points

- `app/` contains Expo Router routes. The interactive prototype currently keeps its demonstration screens in `app/index.js`.
- `src/AppContext.js` owns preferences and progress and persists them with AsyncStorage.
- `src/Assistant.js` is the local fallback. `src/assistantService.js` connects conversation turns and recent context to the backend. `modules/sahisuno-accessibility/` contains the Android screen companion service.
- `server/assistant-server.js` is a small Node HTTP bridge to Groq Chat Completions for conversation and image input. Model keys stay on the server.
- `src/theme.js` contains the shared visual tokens.
- `app/_layout.js` wires the app provider and router.

LangGraph is not integrated. In the laptop extension, a reduced screenshot and visible page context are sent only while the user has switched the companion on; any supported click needs separate confirmation. Android uses an Accessibility Service that the user must explicitly enable. iPhone apps are sandboxed, so the same cross-app shortcut is not available there. Expo Go does not include the native Android module; mobile needs a development build. Never store passwords, PINs, or OTPs.

## Accessibility and privacy

Controls use large touch targets, readable contrast, labels, and text input as a voice fallback. Preferences and progress are stored on device. Stop exits a practice immediately; tasks never resume automatically. Screen labels are read locally on demand. Sending screen content to AI requires a separate in-app switch. Screen audio is disabled.
