# Deploying the SahiSuno screen-guide demo

This project has multiple surfaces. `npm run demo` deploys the standalone browser screen-guide and its Node API on one web service. It does not deploy the Expo practice-phone app, Android Accessibility Service, or Chrome extension.

## Generic Node web-service settings

- Runtime: Node.js 22 or newer
- Install/build command: `npm ci`
- Start command: `npm run demo`
- Health-check path: `/api/health`
- Set `NODE_ENV=production`
- Set `GROQ_API_KEY` as a secret environment variable in the hosting dashboard. Optionally set `GROQ_MODEL`.
- Let the host provide `PORT`. The demo uses it and binds to `0.0.0.0` in production.
- Do not upload `.env`; use `.env.example` only as a variable-name reference.
- Serve over HTTPS. Browser screen capture and microphone access require a secure origin (localhost is allowed for local development).

## Vercel

The repository now includes a Vercel configuration: it serves `demo/` at the site root and exposes the health and screen-answer API routes as Node.js Functions. Vercel's Node runtime discovers functions under the root `api/` directory; the regular local `npm run demo` listener is not the Vercel entry point.

In the Vercel project settings:

1. Set the **Root Directory** to the repository root, not `demo/`.
2. Set the framework preset to **Other**. The checked-in `vercel.json` selects the static `demo/` output and configures the API functions.
3. Add `GROQ_API_KEY` as an encrypted environment variable. Add `GROQ_MODEL` only if you want to override the default.
4. Redeploy after saving the settings.

The API route files are `api/health.js` and `api/screen/answer.js`. Vercel functions use the `GROQ_API_KEY` environment variable at runtime; no key belongs in client code or Git.

For a separate Android or extension client, set its backend URL to the deployed HTTPS service and add the exact client origin to `CORS_ORIGINS` as a comma-separated list. Do not use `*` for production origins.

## Required before making the link public

The screen-answer endpoint calls Groq with the server's key. It has no user sign-in, and CORS is not authentication: a caller can bypass browser CORS and send API requests directly. Before publishing an open link, configure request and spend limits at the hosting/provider level or add server-side access control and per-user quotas. The two-requests-per-minute UI pacing is for user experience and can be bypassed by direct requests.

The interface discloses that chosen screen frames and recent conversation context may be sent to Groq while sharing is active. Keep that notice visible, use HTTPS, and do not demonstrate with private screens. Chat history stays in the user's browser unless the implementation is changed.

## Scope and release boundary

- The web screen-guide demo is a prototype, not a production assistive service.
- The root Expo app is a separate development experience; it is not served by `npm run demo`.
- The laptop extension currently defaults to a local assistant URL and needs a deployed endpoint/configuration before it can work off-device.
- Android screen access still needs a native development build, explicit accessibility permission, a reachable HTTPS backend, and device testing.

