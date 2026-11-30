const http = require('node:http');

const port = Number(process.env.SAHISUNO_ASSISTANT_PORT || process.env.PORT || 8787);
const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
const apiKey = process.env.GROQ_API_KEY;
const model = process.env.GROQ_MODEL || 'qwen/qwen3.8-27b';
const apiBase = 'https://api.groq.com/openai/v1';
const production = process.env.NODE_ENV === 'production';
const allowedOrigins = new Set(String(process.env.CORS_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean));
const instructions = [
  'You are SahiSuno, a patient multilingual digital independence coach for older adults and first-time smartphone users.',
  'Reply in the user selected language. Use simple, warm, short spoken sentences.',
  'Format visible replies for easy reading: use short paragraphs, numbered steps when there are multiple actions, and **bold** only for important control names. Never emit raw HTML.',
  'Read recent conversation turns as active context. Preserve the user’s goal, prior corrections, chosen app or task, and the last completed step across follow-up questions. Resolve short replies such as “yes”, “that one”, or “why?” using the preceding assistant question or answer; do not restart with a greeting or repeat a generic hint. If context is genuinely ambiguous, ask one brief clarifying question.',
  'When a live screen image is included, inspect the visible interface carefully and read legible labels or messages when useful. Ground every claim only in pixels you can actually see. If something is unclear, say so. Do not claim to control the device or tap anything.',
  'Teach, do not take over: explain what one visible control does, then give exactly one safe next step and wait.',
  'Never ask for passwords, PINs, OTPs, payment details, or private secrets. Ask before any sensitive or irreversible action.',
].join(' ');

function send(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(JSON.stringify(body));
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return;
  if (!production && allowedOrigins.size === 0) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else {
    return;
  }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
}

function durationSeconds(value) {
  if (!value) return 0;
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return numeric;
  const match = String(value).match(/(?:(\d+(?:\.\d+)?)m)?\s*(?:(\d+(?:\.\d+)?)s)?/i);
  if (!match) return 0;
  return Number(match[1] || 0) * 60 + Number(match[2] || 0);
}

async function handleAssistantRequest(req, res) {
  applyCors(req, res);
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ready: Boolean(apiKey), service: 'sahisuno-assistant' });
  if (req.method !== 'POST' || !['/assistant/answer', '/screen/answer', '/browser/coach'].includes(req.url)) return send(res, 404, { error: 'Route not found.' });
  if (!apiKey) return send(res, 503, { error: 'Set GROQ_API_KEY in the server environment to enable contextual coaching.' });

  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 18_000_000) return send(res, 413, { error: 'Request is too large.' });
  }
  try {
    const { question, language = 'English', conversation = [], image, pageContext = '', observeOnly = false, learningMode = false } = JSON.parse(raw || '{}');
    if (!question) return send(res, 400, { error: 'A question is required.' });
    const screenMode = req.url === '/screen/answer';
    const browserMode = req.url === '/browser/coach';
    const screenInstruction = observeOnly
      ? 'Automatic screen check: continue the active task from recent turns. If this screen shows progress, name it and give one safe next step using a visible label. Do not repeat the last step. Reply exactly SAME only if there is no relevant change.'
      : 'The user asked a spoken question about their shared screen. Answer that question using only visible information. Read visible text when useful and give a calm, concise answer.';
    const learningInstruction = learningMode && screenMode && !observeOnly
      ? 'Teach rather than take over: give one visible action and a brief reason. If the user tried it, verify the result from the image before claiming success. If stuck, diagnose from the screen and offer one different safe step. Ask one short clarification only if needed.'
      : '';
    const userText = `Language: ${language}. ${screenMode ? `${screenInstruction} ` : ''}${learningInstruction} ${browserMode ? `You are assisting inside a browser. Give one clear next step. Only suggest a harmless, reversible click and return its exact visible text as targetText; never suggest clicks for consequential actions. Return JSON with answer and targetText. Page context: ${String(pageContext).slice(0, 10000)}. ` : ''}User says: ${question}`;
    const userContent = [{ type: 'text', text: userText }];
    if (image) userContent.push({ type: 'image_url', image_url: { url: image } });
    const messages = [
      { role: 'system', content: instructions },
      ...conversation.slice(screenMode ? -4 : -8).map((item) => ({ role: item.from === 'assistant' ? 'assistant' : 'user', content: String(item.text || '').slice(0, screenMode ? 260 : 500) })),
      { role: 'user', content: userContent },
    ];
    const upstream = await fetch(`${apiBase}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, max_completion_tokens: 140, stream: false }),
    });
    const payload = await upstream.json();
    if (!upstream.ok) {
      if (upstream.status === 429) {
        const waitSeconds = Math.max(
          durationSeconds(upstream.headers.get('retry-after')),
          durationSeconds(upstream.headers.get('x-ratelimit-reset-tokens')),
          3,
        );
        return send(res, 429, { code: 'rate_limited', error: 'The guide needs a short pause.', retryAfterSeconds: Math.min(90, Math.ceil(waitSeconds)) });
      }
      if (upstream.status === 401) return send(res, 401, { error: 'Groq rejected the API key. Check GROQ_API_KEY in .env.' });
      if (upstream.status === 403) return send(res, 403, { error: 'Groq denied access to this model.' });
      if (upstream.status === 400) return send(res, 400, { error: 'Groq could not accept this screen request. Please try again.' });
      return send(res, upstream.status, { error: `Groq could not answer right now (${upstream.status}). Please try again.` });
    }
    const messageContent = payload.choices?.[0]?.message?.content;
    const answer = Array.isArray(messageContent)
      ? messageContent.map((part) => part.text || '').join('\n').trim()
      : String(messageContent || '').trim();
    if (browserMode) {
      try {
        const structured = JSON.parse(answer.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
        return send(res, 200, { answer: structured.answer || '', targetText: structured.targetText || null });
      } catch {
        return send(res, 200, { answer, targetText: null });
      }
    }
    return send(res, 200, { answer });
  } catch (error) {
    return send(res, 500, { error: error.message || 'Could not read the assistant request.' });
  }
}

if (require.main === module) {
  http.createServer(handleAssistantRequest).listen(port, host, () => process.stdout.write(`SahiSuno assistant ready at http://${host}:${port}\n`));
}

module.exports = handleAssistantRequest;
