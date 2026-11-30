const recognitionSupport = window.SpeechRecognition || window.webkitSpeechRecognition;
const languageSelect = document.querySelector('#language');
const messagesRoot = document.querySelector('#messages');
const statusLabel = document.querySelector('#voice-status');
const heardFeedback = document.querySelector('#heard-feedback');
const micButton = document.querySelector('#mic-button');
const floatMicButton = document.querySelector('#float-mic');
const typedForm = document.querySelector('#typed-form');
const typedInput = document.querySelector('#typed-input');
const shareButton = document.querySelector('#share-screen');
const stopButton = document.querySelector('#stop-screen');
const screenVideo = document.querySelector('#screen-preview');
const screenPlaceholder = document.querySelector('#screen-placeholder');
const screenStage = document.querySelector('#screen-stage');
const screenBadge = document.querySelector('#screen-badge');
const screenTitle = document.querySelector('#screen-title');
const screenStatus = document.querySelector('#screen-status');
const screenDetail = document.querySelector('#screen-detail');
const screenOverlay = document.querySelector('#screen-overlay');
const coachActions = document.querySelector('#coach-actions');
const privacyDialog = document.querySelector('#privacy-dialog');
const saveHistoryToggle = document.querySelector('#save-history');
const HISTORY_KEY = 'sahisuno.demo.chat.v1';
const HISTORY_PREF_KEY = 'sahisuno.demo.save-history.v1';
const LANGUAGE_KEY = 'sahisuno.demo.language.v1';
const VISION_RATE_WINDOW_MS = 60_000;
// Qwen vision charges a fixed 2,048 input tokens for each image. Two checks
// per minute leaves room under the demo's 7K input-token quota for prompt text.
const MAX_VISION_REQUESTS_PER_MINUTE = 2;
const LANGUAGE_NAMES = {
  'en-US': 'English', 'hi-IN': 'Hindi', 'or-IN': 'Odia', 'bn-IN': 'Bengali',
  'ta-IN': 'Tamil', 'te-IN': 'Telugu', 'kn-IN': 'Kannada', 'ml-IN': 'Malayalam',
  'mr-IN': 'Marathi', 'gu-IN': 'Gujarati', 'pa-IN': 'Punjabi', 'as-IN': 'Assamese', 'ur-IN': 'Urdu',
};

function readLocal(key, fallback = null) {
  try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
function writeLocal(key, value) {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}
function removeLocal(key) { try { localStorage.removeItem(key); } catch {} }

const state = {
  stream: null,
  recognition: null,
  voiceMode: false,
  speaking: false,
  processing: false,
  visionReady: false,
  scanTimer: null,
  autoObserveTimer: null,
  retryTimer: null,
  pendingRetry: null,
  lastAutoRequestAt: 0,
  visionRequestTimes: [],
  lastSignature: null,
  lastAnswer: '',
  lastError: '',
  lastErrorShown: false,
  turns: [],
  saveHistory: readLocal(HISTORY_PREF_KEY, 'true') === 'true',
  taskFollowupUntil: 0,
  micPip: null,
};

function language() { return languageSelect.value; }
function languageName() { return LANGUAGE_NAMES[language()] || 'English'; }
function phrase(en, hi, or) { return language() === 'hi-IN' ? hi : language() === 'or-IN' ? or : en; }

function syncMicPip() {
  const pip = state.micPip;
  if (!pip || pip.window.closed) { state.micPip = null; return; }
  pip.button.textContent = state.voiceMode ? 'Stop listening' : 'Start listening';
  pip.button.classList.toggle('active', state.voiceMode);
  pip.button.setAttribute('aria-label', state.voiceMode ? 'Stop microphone' : 'Start microphone');
  pip.status.textContent = state.processing ? 'Checking the shared screen…'
    : state.speaking ? 'SahiSuno is speaking…'
      : state.voiceMode ? 'Listening · speak your question'
        : state.stream ? 'Mic off · screen sharing is active' : 'Share a screen first';
}

async function openMicPip() {
  if (!('documentPictureInPicture' in window)) {
    statusLabel.textContent = 'Floating mic needs a recent Chrome or Edge browser.';
    return;
  }
  try {
    if (state.micPip && !state.micPip.window.closed) {
      state.micPip.window.focus();
      return;
    }
    const pipWindow = await window.documentPictureInPicture.requestWindow({ width: 260, height: 112 });
    const style = pipWindow.document.createElement('style');
    style.textContent = 'body{margin:0;padding:12px;background:#f7f5ef;color:#19362f;font:13px Arial,sans-serif}.row{display:flex;align-items:center;gap:11px}.mark{width:34px;height:34px;border-radius:12px;background:#e4f0e9;color:#247c69;display:grid;place-items:center;font-size:18px}.copy{flex:1}.copy strong,.copy small{display:block}.copy small{margin-top:4px;color:#74847e;font-size:11px}.toggle{width:100%;margin-top:10px;padding:10px;border:0;border-radius:12px;background:#247c69;color:white;font-weight:700;cursor:pointer}.toggle.active{background:#a14c46}';
    const row = pipWindow.document.createElement('div');
    row.className = 'row';
    const mark = pipWindow.document.createElement('div');
    mark.className = 'mark';
    mark.textContent = '✦';
    const copy = pipWindow.document.createElement('div');
    copy.className = 'copy';
    const title = pipWindow.document.createElement('strong');
    title.textContent = 'SahiSuno mic';
    const status = pipWindow.document.createElement('small');
    copy.append(title, status);
    row.append(mark, copy);
    const button = pipWindow.document.createElement('button');
    button.className = 'toggle';
    button.type = 'button';
    button.addEventListener('click', () => state.voiceMode ? stopVoice() : startVoice());
    pipWindow.document.head.append(style);
    pipWindow.document.body.append(row, button);
    state.micPip = { window: pipWindow, button, status };
    pipWindow.addEventListener('pagehide', () => {
      if (state.micPip?.window === pipWindow) {
        state.micPip = null;
        if (state.voiceMode) stopVoice();
      }
    });
    syncMicPip();
  } catch {
    statusLabel.textContent = 'Could not open the floating mic. Allow pop-up windows and try again.';
  }
}

const savedLanguage = readLocal(LANGUAGE_KEY, 'en-US');
if ([...languageSelect.options].some((option) => option.value === savedLanguage)) languageSelect.value = savedLanguage;
saveHistoryToggle.checked = state.saveHistory;
document.documentElement.lang = language();
messagesRoot.dir = language() === 'ur-IN' ? 'rtl' : 'ltr';
typedInput.dir = language() === 'ur-IN' ? 'rtl' : 'ltr';

function appendInline(parent, text) {
  const tokens = String(text).split(/(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`)/g);
  for (const token of tokens) {
    if (!token) continue;
    if ((token.startsWith('**') && token.endsWith('**')) || (token.startsWith('__') && token.endsWith('__'))) {
      const strong = document.createElement('strong');
      strong.textContent = token.slice(2, -2);
      parent.append(strong);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      const code = document.createElement('code');
      code.textContent = token.slice(1, -1);
      parent.append(code);
    } else parent.append(document.createTextNode(token));
  }
}

function renderFormattedText(container, text) {
  let paragraph = [];
  let list = null;
  const flushParagraph = () => {
    if (!paragraph.length) return;
    const p = document.createElement('p');
    appendInline(p, paragraph.join(' '));
    container.append(p);
    paragraph = [];
  };
  const flushList = () => { list = null; };
  for (const rawLine of String(text).replace(/\r/g, '').split('\n')) {
    const line = rawLine.trim();
    if (!line) { flushParagraph(); flushList(); continue; }
    const heading = line.match(/^#{1,3}\s+(.+)$/);
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);
    const bullet = line.match(/^[-*•]\s+(.+)$/);
    if (heading) {
      flushParagraph(); flushList();
      const h = document.createElement('h4');
      appendInline(h, heading[1]);
      container.append(h);
    } else if (numbered || bullet) {
      flushParagraph();
      const kind = numbered ? 'ol' : 'ul';
      if (!list || list.tagName.toLowerCase() !== kind) {
        flushList();
        list = document.createElement(kind);
        container.append(list);
      }
      const li = document.createElement('li');
      appendInline(li, (numbered || bullet)[1]);
      list.append(li);
    } else {
      flushList();
      paragraph.push(line.replace(/^>\s?/, ''));
    }
  }
  flushParagraph();
}

function plainSpeech(text) {
  return String(text).replace(/^#{1,3}\s+/gm, '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]*)`/g, '$1').replace(/^\s*\d+[.)]\s+/gm, '').replace(/^\s*[-*•]\s+/gm, '').replace(/\n+/g, '. ');
}

function addMessage(from, text, speak = false) {
  const row = document.createElement('div');
  row.className = `message-row ${from}`;
  if (from === 'assistant') {
    const mark = document.createElement('span');
    mark.className = 'message-mark';
    mark.textContent = '✦';
    row.append(mark);
  }
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  if (from === 'assistant') renderFormattedText(bubble, text);
  else bubble.textContent = text;
  if (from === 'assistant') {
    const listenAgain = document.createElement('button');
    listenAgain.className = 'speak-again';
    listenAgain.type = 'button';
    listenAgain.textContent = '▶ Listen again';
    listenAgain.addEventListener('click', () => speakText(text, state.voiceMode));
    bubble.append(listenAgain);
  }
  row.append(bubble);
  messagesRoot.append(row);
  messagesRoot.scrollTop = messagesRoot.scrollHeight;
  if (speak) speakText(text, state.voiceMode);
}

function rememberTurn(from, text) {
  state.turns.push({ from, text });
  if (state.turns.length > 16) state.turns.splice(0, state.turns.length - 16);
  if (state.saveHistory) writeLocal(HISTORY_KEY, JSON.stringify(state.turns));
}

function restoreChat() {
  if (!state.saveHistory) return false;
  try {
    const saved = JSON.parse(readLocal(HISTORY_KEY, '[]'));
    if (!Array.isArray(saved)) return false;
    state.turns = saved.filter((turn) => turn && ['assistant', 'user'].includes(turn.from) && typeof turn.text === 'string').slice(-16);
    for (const turn of state.turns) addMessage(turn.from, turn.text);
    return state.turns.length > 0;
  } catch {
    removeLocal(HISTORY_KEY);
    state.turns = [];
    return false;
  }
}

function eraseChatHistory() {
  state.turns = [];
  state.lastAnswer = '';
  messagesRoot.innerHTML = '';
  removeLocal(HISTORY_KEY);
  const welcome = state.stream
    ? phrase('I’m watching the screen you chose. Tell me what you would like help with.', 'आपकी चुनी हुई स्क्रीन देख रहा हूँ। बताइए किसमें मदद चाहिए।', 'ଆପଣ ବାଛିଥିବା ସ୍କ୍ରିନ୍ ଦେଖୁଛି। କଣ ସାହାଯ୍ୟ ଦରକାର କୁହନ୍ତୁ।')
    : 'I’m here. Choose Share my screen, then ask your question by voice. I’ll look at the screen you selected and guide you from what is visible.';
  addMessage('assistant', welcome);
}

function stopRecognition() {
  if (state.recognition) {
    const current = state.recognition;
    state.recognition = null;
    try { current.stop(); } catch {}
  }
}

function speakText(text, resume = true) {
  if (!('speechSynthesis' in window) || !text) return;
  window.speechSynthesis.cancel();
  stopRecognition();
  state.speaking = true;
  syncMicPip();
  heardFeedback.textContent = phrase('SahiSuno is speaking…', 'SahiSuno बोल रहा है…', 'SahiSuno କହୁଛି…');
  statusLabel.textContent = phrase('Speaking…', 'बोल रहा हूँ…', 'କହୁଛି…');
  const utterance = new SpeechSynthesisUtterance(plainSpeech(text));
  utterance.lang = language();
  utterance.rate = 0.9;
  utterance.pitch = 1.02;
  utterance.onend = () => {
    state.speaking = false;
    updateVoiceStatus();
    if (resume && state.voiceMode) startRecognition();
  };
  utterance.onerror = () => {
    state.speaking = false;
    updateVoiceStatus();
    if (resume && state.voiceMode) startRecognition();
  };
  window.speechSynthesis.speak(utterance);
}

function updateVoiceStatus() {
  syncMicPip();
  if (state.speaking) return;
  if (state.processing) {
    statusLabel.textContent = phrase('Looking at your screen…', 'आपकी स्क्रीन देख रहा हूँ…', 'ଆପଣଙ୍କ ସ୍କ୍ରିନ୍ ଦେଖୁଛି…');
    heardFeedback.textContent = phrase('I heard you · checking the shared screen now', 'आपकी बात सुनी · साझा स्क्रीन देख रहा हूँ', 'ଆପଣଙ୍କ କଥା ଶୁଣିଲି · ସେୟାର୍ ସ୍କ୍ରିନ୍ ଦେଖୁଛି');
  } else if (state.voiceMode) {
    statusLabel.textContent = phrase('Listening… ask naturally, or say “stop sharing”.', 'सुन रहा हूँ… सहजता से पूछें या “शेयरिंग रोकें” कहें।', 'ଶୁଣୁଛି… ସହଜରେ ପଚାରନ୍ତୁ କିମ୍ବା “ସେୟାର ବନ୍ଦ” କୁହନ୍ତୁ।');
    heardFeedback.textContent = phrase('Microphone is on · speak now', 'माइक्रोफ़ोन चालू है · अब बोलें', 'ମାଇକ୍ ଚାଲୁ ଅଛି · ଏବେ କୁହନ୍ତୁ');
  } else if (state.stream) {
    statusLabel.textContent = phrase('Watching your shared screen for changes.', 'आपकी साझा स्क्रीन में बदलाव देख रहा हूँ।', 'ଆପଣଙ୍କ ସେୟାର୍ ସ୍କ୍ରିନ୍‌ରେ ପରିବର୍ତ୍ତନ ଦେଖୁଛି।');
    heardFeedback.textContent = phrase('Microphone off · tap the mic to ask', 'माइक्रोफ़ोन बंद · पूछने के लिए माइक दबाएँ', 'ମାଇକ୍ ବନ୍ଦ · ପଚାରିବାକୁ ମାଇକ୍ ଟ୍ୟାପ୍ କରନ୍ତୁ');
  } else {
    statusLabel.textContent = phrase('Share a screen, then tap the microphone to talk.', 'स्क्रीन साझा करें, फिर बात करने के लिए माइक दबाएँ।', 'ସ୍କ୍ରିନ୍ ସେୟାର୍ କରନ୍ତୁ, ତାପରେ କଥା ହେବାକୁ ମାଇକ୍ ଟ୍ୟାପ୍ କରନ୍ତୁ।');
    heardFeedback.textContent = phrase('Microphone off · tap the mic to start', 'माइक्रोफ़ोन बंद · शुरू करने के लिए माइक दबाएँ', 'ମାଇକ୍ ବନ୍ଦ · ଆରମ୍ଭ କରିବାକୁ ମାଇକ୍ ଟ୍ୟାପ୍ କରନ୍ତୁ');
  }
}

function startRecognition() {
  if (!recognitionSupport || !state.voiceMode || state.speaking || state.processing || !state.stream) return;
  try {
    const recognition = new recognitionSupport();
    recognition.lang = language();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onstart = updateVoiceStatus;
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const words = event.results[i][0]?.transcript?.trim();
        if (!words) continue;
        if (event.results[i].isFinal && !state.processing) {
          heardFeedback.textContent = phrase(`I heard: “${words}” · checking now`, `मैंने सुना: “${words}” · अभी देख रहा हूँ`, `ମୁଁ ଶୁଣିଲି: “${words}” · ଏବେ ଦେଖୁଛି`);
          handleVoiceRequest(words);
        } else if (!event.results[i].isFinal) {
          heardFeedback.textContent = phrase(`Hearing: “${words}”`, `सुन रहा हूँ: “${words}”`, `ଶୁଣୁଛି: “${words}”`);
        }
      }
    };
    recognition.onerror = (event) => {
      if (event.error === 'no-speech') {
        heardFeedback.textContent = phrase('I didn’t hear speech yet · try speaking a little louder', 'आवाज़ नहीं सुनाई दी · थोड़ा ज़ोर से बोलें', 'କଥା ଶୁଣିହେଲା ନାହିଁ · ଟିକେ ଜୋରରେ କୁହନ୍ତୁ');
      } else if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        state.voiceMode = false;
        micButton.classList.remove('active');
        micButton.setAttribute('aria-label', 'Start voice conversation');
        statusLabel.textContent = phrase('Allow microphone access in your browser, then tap the microphone again.', 'ब्राउज़र में माइक्रोफ़ोन की अनुमति दें, फिर माइक दबाएँ।', 'ବ୍ରାଉଜର୍‌ରେ ମାଇକ୍ ଅନୁମତି ଦିଅନ୍ତୁ, ତାପରେ ମାଇକ୍ ଟ୍ୟାପ୍ କରନ୍ତୁ।');
        heardFeedback.textContent = phrase('Microphone permission is blocked', 'माइक्रोफ़ोन की अनुमति बंद है', 'ମାଇକ୍ ଅନୁମତି ବନ୍ଦ ଅଛି');
      } else if (event.error !== 'aborted') {
        state.voiceMode = false;
        micButton.classList.remove('active');
        micButton.setAttribute('aria-label', 'Start voice conversation');
        statusLabel.textContent = phrase('Voice recognition stopped. Check your connection and try again.', 'आवाज़ पहचान रुक गई। कनेक्शन जाँचकर फिर कोशिश करें।', 'ଭଏସ୍ ଚିହ୍ନଟ ବନ୍ଦ ହେଲା। କନେକ୍ସନ୍ ଯାଞ୍ଚ କରି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।');
        heardFeedback.textContent = `Voice error: ${event.error}`;
      }
    };
    recognition.onend = () => {
      if (state.recognition === recognition) state.recognition = null;
      if (state.voiceMode && !state.speaking && !state.processing) setTimeout(startRecognition, 250);
    };
    state.recognition = recognition;
    recognition.start();
  } catch {
    statusLabel.textContent = phrase('Could not start voice input. Check microphone permission.', 'आवाज़ शुरू नहीं हुई। माइक्रोफ़ोन की अनुमति जाँचें।', 'ଭଏସ୍ ଆରମ୍ଭ ହେଲା ନାହିଁ। ମାଇକ୍ ଅନୁମତି ଯାଞ୍ଚ କରନ୍ତୁ।');
  }
}

function startVoice() {
  if (!state.stream) {
    addMessage('assistant', phrase('Share your screen first. Then I can see what you are asking about.', 'पहले अपनी स्क्रीन साझा करें। फिर मैं देख पाऊँगा कि आप किस बारे में पूछ रहे हैं।', 'ପ୍ରଥମେ ସ୍କ୍ରିନ୍ ସେୟାର୍ କରନ୍ତୁ। ତାପରେ ଆପଣ କାହା ବିଷୟରେ ପଚାରୁଛନ୍ତି ମୁଁ ଦେଖିପାରିବି।'));
    return;
  }
  if (!recognitionSupport) {
    addMessage('assistant', 'Voice recognition needs a recent version of Chrome or Edge.');
    return;
  }
  state.voiceMode = true;
  micButton.classList.add('active');
  micButton.setAttribute('aria-label', 'Stop voice conversation');
  heardFeedback.textContent = phrase('Starting microphone…', 'माइक्रोफ़ोन शुरू हो रहा है…', 'ମାଇକ୍ ଆରମ୍ଭ ହେଉଛି…');
  const greeting = phrase('I’m listening. Ask me what is on the screen, or tell me what you would like to do.', 'मैं सुन रहा हूँ। स्क्रीन के बारे में पूछें या बताइए कि आप क्या करना चाहते हैं।', 'ମୁଁ ଶୁଣୁଛି। ସ୍କ୍ରିନ୍‌ରେ କଣ ଅଛି ପଚାରନ୍ତୁ, କିମ୍ବା କଣ କରିବାକୁ ଚାହୁଁଛନ୍ତି କୁହନ୍ତୁ।');
  addMessage('assistant', greeting, true);
  rememberTurn('assistant', greeting);
}

function stopVoice() {
  state.voiceMode = false;
  state.speaking = false;
  stopRecognition();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  micButton.classList.remove('active');
  micButton.setAttribute('aria-label', 'Start voice conversation');
  updateVoiceStatus();
}

function captureFrame() {
  if (!state.stream || screenVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !screenVideo.videoWidth) return null;
  const maxWidth = 1280;
  const scale = Math.min(1, maxWidth / screenVideo.videoWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(screenVideo.videoWidth * scale);
  canvas.height = Math.round(screenVideo.videoHeight * scale);
  const context = canvas.getContext('2d', { alpha: false });
  context.drawImage(screenVideo, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.74);
}

function screenSignature() {
  if (!state.stream || screenVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !screenVideo.videoWidth) return null;
  const canvas = document.createElement('canvas');
  canvas.width = 24;
  canvas.height = 14;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(screenVideo, 0, 0, canvas.width, canvas.height);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const signature = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0, p = 0; i < pixels.length; i += 4, p++) signature[p] = (pixels[i] * 3 + pixels[i + 1] * 6 + pixels[i + 2]) / 10;
  return signature;
}

function screenChanged(signature) {
  if (!signature) return false;
  if (!state.lastSignature) { state.lastSignature = signature; return true; }
  let changedPixels = 0;
  for (let i = 0; i < signature.length; i++) {
    if (Math.abs(signature[i] - state.lastSignature[i]) >= 24) changedPixels++;
  }
  const changed = changedPixels / signature.length >= 0.018;
  if (changed) state.lastSignature = signature;
  return changed;
}

function pruneVisionRequestTimes(now = Date.now()) {
  state.visionRequestTimes = state.visionRequestTimes.filter((time) => now - time < VISION_RATE_WINDOW_MS);
}

function queueVisionRetry(question, observeOnly, waitMs) {
  if (state.retryTimer) clearTimeout(state.retryTimer);
  const waitSeconds = Math.max(1, Math.ceil(waitMs / 1000));
  state.pendingRetry = { question, observeOnly };
  state.retryDueAt = Date.now() + waitSeconds * 1000;
  state.lastSignature = null;
  screenStatus.textContent = phrase(`AI is pacing screen checks · next check in about ${waitSeconds}s`, `AI स्क्रीन जाँच को धीमा कर रहा है · लगभग ${waitSeconds} सेकंड में अगली जाँच`, `AI ସ୍କ୍ରିନ୍ ଯାଞ୍ଚକୁ ଧୀର କରୁଛି · ପ୍ରାୟ ${waitSeconds} ସେକେଣ୍ଡରେ ପରବର୍ତ୍ତୀ ଯାଞ୍ଚ`);
  screenDetail.textContent = phrase('Screen sharing and the microphone stay on. Your latest question is queued.', 'स्क्रीन साझा करना और माइक चालू रहेंगे। आपका नया सवाल कतार में है।', 'ସ୍କ୍ରିନ୍ ସେୟାର୍ ଏବଂ ମାଇକ୍ ଚାଲୁ ରହିବ। ଆପଣଙ୍କ ନୂଆ ପ୍ରଶ୍ନ ଅପେକ୍ଷାରେ ଅଛି।');
  state.retryTimer = setTimeout(() => {
    state.retryTimer = null;
    state.retryDueAt = 0;
    const pending = state.pendingRetry;
    state.pendingRetry = null;
    if (!state.stream || !pending) return;
    if (pending.observeOnly) askVision('Check this screen for progress. Give one next step if it changed; reply SAME if it did not.', true);
    else askVision(pending.question, false);
  }, waitSeconds * 1000);
  if (state.voiceMode && !state.speaking && !state.processing && !state.recognition) startRecognition();
}

async function askVision(question, observeOnly = false) {
  if (!state.stream || state.processing || !state.visionReady) return;
  const now = Date.now();
  pruneVisionRequestTimes(now);
  if (state.visionRequestTimes.length >= MAX_VISION_REQUESTS_PER_MINUTE) {
    const waitMs = Math.max(1000, state.visionRequestTimes[0] + VISION_RATE_WINDOW_MS + 500 - now);
    queueVisionRetry(question, observeOnly, waitMs);
    return;
  }
  const image = captureFrame();
  if (!image) return;
  state.processing = true;
  state.lastAutoRequestAt = Date.now();
  state.visionRequestTimes.push(Date.now());
  updateVoiceStatus();
  screenStatus.textContent = observeOnly ? phrase('Checking a screen change…', 'स्क्रीन में बदलाव देख रहा हूँ…', 'ସ୍କ୍ରିନ୍ ପରିବର୍ତ୍ତନ ଯାଞ୍ଚ କରୁଛି…') : phrase('Answering from your screen…', 'आपकी स्क्रीन देखकर जवाब दे रहा हूँ…', 'ଆପଣଙ୍କ ସ୍କ୍ରିନ୍ ଦେଖି ଉତ୍ତର ଦେଉଛି…');
  try {
    const response = await fetch('/api/screen/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: observeOnly
          ? 'Check this screen for progress on the active task. If it changed, name what changed and give one safe next step using its visible label. Reply SAME only if nothing relevant changed.'
          : question,
        observeOnly,
        learningMode: !observeOnly,
        language: languageName(),
        conversation: state.turns.slice(-4).map((turn) => ({ ...turn, text: String(turn.text || '').slice(0, 260) })),
        image,
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      const error = new Error(payload.error || `Screen guide returned ${response.status}.`);
      error.status = response.status;
      error.retryAfterSeconds = Number(payload.retryAfterSeconds) || 0;
      throw error;
    }
    const answer = String(payload.answer || '').trim();
    if (answer && answer.toUpperCase() !== 'SAME' && answer !== state.lastAnswer && state.stream) {
      state.lastAnswer = answer;
      addMessage('assistant', answer, true);
      rememberTurn('assistant', answer);
      if (!observeOnly) coachActions.hidden = false;
    } else if (!observeOnly && !answer) {
      const emptyReply = phrase('I didn’t get a clear answer from the screen yet. Please ask me once more.', 'स्क्रीन से साफ़ जवाब नहीं मिला। कृपया एक बार फिर पूछें।', 'ସ୍କ୍ରିନ୍‌ରୁ ସ୍ପଷ୍ଟ ଉତ୍ତର ମିଳିଲା ନାହିଁ। ଦୟାକରି ପୁଣି ପଚାରନ୍ତୁ।');
      addMessage('assistant', emptyReply, true);
      rememberTurn('assistant', emptyReply);
    }
    state.lastError = '';
    state.lastErrorShown = false;
    screenStatus.textContent = phrase('Watching for the next change', 'अगले बदलाव को देख रहा हूँ', 'ପରବର୍ତ୍ତୀ ପରିବର୍ତ୍ତନକୁ ଦେଖୁଛି');
  } catch (error) {
    if (error.status === 429) {
      const waitSeconds = Math.min(90, Math.max(3, Math.ceil(error.retryAfterSeconds || 5) + 1));
      queueVisionRetry(question, observeOnly, waitSeconds * 1000);
    } else if (error.status === 401 || error.status === 403) {
      state.visionReady = false;
      const speakAuthError = state.voiceMode;
      if (state.scanTimer) clearInterval(state.scanTimer);
      state.scanTimer = null;
      stopScreenShare(false);
      const reply = error.status === 401
        ? 'Groq rejected the API key (401 Unauthorized). Replace GROQ_API_KEY in the project .env with your Groq API key, then restart the demo. Do not paste the key into chat.'
        : 'The API key is not allowed to use this model (403). Check the key or project permissions, then restart the demo.';
      state.lastError = reply;
      screenStatus.textContent = error.status === 401 ? 'API key rejected · screen sharing stopped' : 'API access denied · screen sharing stopped';
      screenDetail.textContent = reply;
      addMessage('assistant', reply, speakAuthError);
      rememberTurn('assistant', reply);
    } else if (state.lastError !== error.message) {
      state.lastError = error.message;
      screenStatus.textContent = phrase('The screen guide could not answer just now.', 'स्क्रीन गाइड अभी जवाब नहीं दे पाया।', 'ସ୍କ୍ରିନ୍ ଗାଇଡ୍ ଏବେ ଉତ୍ତର ଦେଇପାରିଲା ନାହିଁ।');
      const reply = phrase('I couldn’t read that screen just now. Please try again in a moment.', 'मैं अभी यह स्क्रीन पढ़ नहीं पाया। कृपया थोड़ी देर में फिर कोशिश करें।', 'ମୁଁ ଏବେ ଏହି ସ୍କ୍ରିନ୍ ପଢ଼ିପାରିଲି ନାହିଁ। ଦୟାକରି ଟିକେ ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।');
      if (!observeOnly || !state.lastErrorShown) addMessage('assistant', reply, !observeOnly && state.voiceMode);
      state.lastErrorShown = true;
      rememberTurn('assistant', reply);
    }
  } finally {
    state.processing = false;
    updateVoiceStatus();
    if (state.voiceMode && !state.speaking) startRecognition();
  }
}

async function observeIfChanged() {
  if (!state.stream || state.processing || state.retryTimer) return;
  const signature = screenSignature();
  if (!screenChanged(signature)) return;
  const minimumGapMs = Date.now() < state.taskFollowupUntil ? 10000 : 20000;
  const waitMs = minimumGapMs - (Date.now() - state.lastAutoRequestAt);
  if (waitMs > 0) {
    if (!state.autoObserveTimer) {
      screenStatus.textContent = phrase(`New screen change · checking in ${Math.ceil(waitMs / 1000)}s`, `स्क्रीन बदली · ${Math.ceil(waitMs / 1000)} सेकंड में जाँच`, `ସ୍କ୍ରିନ୍ ବଦଳିଲା · ${Math.ceil(waitMs / 1000)} ସେକେଣ୍ଡରେ ଯାଞ୍ଚ`);
      state.autoObserveTimer = setTimeout(() => {
        state.autoObserveTimer = null;
        state.lastSignature = null;
        observeIfChanged();
      }, waitMs);
    }
    return;
  }
  await askVision('Observe the shared screen.', true);
}

async function startScreenShare() {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    addMessage('assistant', 'Screen sharing needs a recent version of Chrome or Edge.');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 2, max: 5 } }, audio: false });
    state.stream = stream;
    screenVideo.srcObject = stream;
    screenVideo.hidden = false;
    screenPlaceholder.hidden = true;
    screenStage.classList.add('sharing');
    screenBadge.classList.add('live');
    screenBadge.innerHTML = '<i></i> Sharing';
    screenTitle.textContent = 'SahiSuno can see this screen';
    screenStatus.textContent = 'Screen is live';
    screenDetail.textContent = 'Screen checks are paced gently; SahiSuno speaks when it notices a meaningful change.';
    screenOverlay.hidden = false;
    shareButton.hidden = true;
    stopButton.hidden = false;
    state.lastSignature = null;
    state.lastAnswer = '';
    state.lastError = '';
    screenVideo.onloadedmetadata = () => { screenVideo.play().catch(() => {}); };
    stream.getVideoTracks()[0]?.addEventListener('ended', () => stopScreenShare(false), { once: true });
    const hello = phrase('I can see your shared screen now. I’ll speak when I notice something useful. Tap the microphone to ask me anything about it.', 'अब मैं आपकी साझा स्क्रीन देख सकता हूँ। कुछ उपयोगी दिखने पर बताऊँगा। इसके बारे में पूछने के लिए माइक दबाएँ।', 'ଏବେ ମୁଁ ଆପଣଙ୍କ ସେୟାର୍ ସ୍କ୍ରିନ୍ ଦେଖିପାରୁଛି। ଉପଯୋଗୀ କିଛି ଦେଖିଲେ କହିବି। ଏହା ବିଷୟରେ ପଚାରିବାକୁ ମାଇକ୍ ଟ୍ୟାପ୍ କରନ୍ତୁ।');
    addMessage('assistant', hello, true);
    rememberTurn('assistant', hello);
    state.scanTimer = setInterval(observeIfChanged, 2200);
    setTimeout(observeIfChanged, 900);
    checkAssistant();
  } catch (error) {
    if (error.name !== 'NotAllowedError') addMessage('assistant', error.message || 'Could not start screen sharing.');
    screenStatus.textContent = error.name === 'NotAllowedError' ? phrase('Screen sharing was cancelled.', 'स्क्रीन साझा करना रद्द किया गया।', 'ସ୍କ୍ରିନ୍ ସେୟାର୍ ବାତିଲ୍ ହେଲା।') : (error.message || 'Could not start screen sharing.');
  }
}

function stopScreenShare(announce = true) {
  if (state.scanTimer) clearInterval(state.scanTimer);
  if (state.autoObserveTimer) clearTimeout(state.autoObserveTimer);
  if (state.retryTimer) clearTimeout(state.retryTimer);
  state.scanTimer = null;
  state.autoObserveTimer = null;
  state.retryTimer = null;
  state.retryDueAt = 0;
  state.pendingRetry = null;
  if (state.stream) state.stream.getTracks().forEach((track) => track.stop());
  state.stream = null;
  state.lastSignature = null;
  screenVideo.pause();
  screenVideo.srcObject = null;
  screenVideo.hidden = true;
  screenPlaceholder.hidden = false;
  screenStage.classList.remove('sharing');
  screenBadge.classList.remove('live');
  screenBadge.innerHTML = '<i></i> Not sharing';
  screenTitle.textContent = 'Nothing is being shared';
  screenStatus.textContent = 'Ready when you are';
  screenDetail.textContent = 'Choose a screen, then SahiSuno will watch for changes.';
  screenOverlay.hidden = true;
  coachActions.hidden = true;
  shareButton.hidden = false;
  stopButton.hidden = true;
  stopVoice();
  if (announce) addMessage('assistant', phrase('Screen sharing and screen checks have stopped.', 'स्क्रीन साझा करना और जाँच बंद हो गई है।', 'ସ୍କ୍ରିନ୍ ସେୟାର୍ ଏବଂ ଯାଞ୍ଚ ବନ୍ଦ ହୋଇଛି।'));
}

async function handleVoiceRequest(raw) {
  const text = raw.trim();
  if (!text || state.processing) return;
  state.processing = true;
  coachActions.hidden = true;
  stopRecognition();
  addMessage('user', text);
  rememberTurn('user', text);
  const normalized = text.toLowerCase();
  if (/\b(stop sharing|stop screen|stop now|stop watching|screen off)\b|शेयर.*बंद|स्क्रीन.*रोक|ସେୟାର.*ବନ୍ଦ|ସ୍କ୍ରିନ୍.*ବନ୍ଦ/.test(normalized)) {
    state.processing = false;
    stopScreenShare();
    return;
  }
  if (/\b(stop listening|stop voice|mute)\b|सुनना बंद|माइक बंद|ଶୁଣିବା ବନ୍ଦ/.test(normalized)) {
    state.processing = false;
    stopVoice();
    return;
  }
  if (state.stream) state.taskFollowupUntil = Date.now() + 120000;
  if (state.autoObserveTimer) {
    clearTimeout(state.autoObserveTimer);
    state.autoObserveTimer = null;
  }
  if (state.retryTimer && state.stream) {
    state.pendingRetry = { question: text, observeOnly: false };
    const waitSeconds = Math.max(1, Math.ceil(((state.retryDueAt || Date.now() + 3000) - Date.now()) / 1000));
    screenStatus.textContent = phrase(`Got it · I’ll answer in about ${waitSeconds}s`, `समझ गया · लगभग ${waitSeconds} सेकंड में जवाब दूँगा`, `ବୁଝିଲି · ପ୍ରାୟ ${waitSeconds} ସେକେଣ୍ଡରେ ଉତ୍ତର ଦେବି`);
    state.processing = false;
    updateVoiceStatus();
    if (state.voiceMode) startRecognition();
    return;
  }
  if (!state.stream) {
    state.processing = false;
    const answer = phrase('Share a screen first, so I can answer by looking at it.', 'पहले स्क्रीन साझा करें, ताकि मैं देखकर जवाब दे सकूँ।', 'ପ୍ରଥମେ ସ୍କ୍ରିନ୍ ସେୟାର୍ କରନ୍ତୁ, ଯାହାଦ୍ୱାରା ଦେଖି ଉତ୍ତର ଦେଇପାରିବି।');
    addMessage('assistant', answer, true);
    rememberTurn('assistant', answer);
    return;
  }
  if (!state.visionReady) {
    state.processing = false;
    const answer = state.lastError || 'The AI screen guide is not connected. Check the API key and restart the demo.';
    addMessage('assistant', answer, state.voiceMode);
    rememberTurn('assistant', answer);
    return;
  }
  state.processing = false;
  await askVision(text, false);
}

async function checkAssistant() {
  try {
    const response = await fetch('/api/health');
    const result = await response.json();
    state.visionReady = Boolean(result.ready);
    if (!state.visionReady) {
      screenDetail.textContent = 'Add GROQ_API_KEY to the project .env file, then restart the demo.';
    } else if (state.stream) {
      state.lastSignature = null;
      observeIfChanged();
    }
  } catch {
    state.visionReady = false;
    screenDetail.textContent = 'AI server is not running. Restart the demo with Open-SahiSuno-Demo.bat.';
  }
}

shareButton.addEventListener('click', startScreenShare);
stopButton.addEventListener('click', () => stopScreenShare());
micButton.addEventListener('click', () => state.voiceMode ? stopVoice() : startVoice());
floatMicButton.hidden = !('documentPictureInPicture' in window);
floatMicButton.addEventListener('click', openMicPip);
window.addEventListener('keydown', (event) => {
  const target = event.target;
  const typing = target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
  if (typing || privacyDialog.open || event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.key.toLowerCase() !== 'm') return;
  event.preventDefault();
  state.voiceMode ? stopVoice() : startVoice();
});
typedForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const question = typedInput.value.trim();
  if (!question) return;
  typedInput.value = '';
  handleVoiceRequest(question);
});
document.querySelector('#clear-chat').addEventListener('click', () => privacyDialog.showModal());
document.querySelector('#erase-history').addEventListener('click', eraseChatHistory);
document.querySelector('#tried-step').addEventListener('click', () => {
  handleVoiceRequest('I tried the last step. Check the shared screen to see whether it worked. If it did, acknowledge that and give just the next step. If you cannot tell, say so and ask me to confirm.');
});
document.querySelector('#stuck-step').addEventListener('click', () => {
  handleVoiceRequest('I’m stuck on the last step. Look at the current screen, figure out what may have gone wrong, and give me one safe recovery step. Do not repeat the same instruction.');
});
saveHistoryToggle.addEventListener('change', () => {
  state.saveHistory = saveHistoryToggle.checked;
  writeLocal(HISTORY_PREF_KEY, String(state.saveHistory));
  if (state.saveHistory) writeLocal(HISTORY_KEY, JSON.stringify(state.turns));
  else {
    removeLocal(HISTORY_KEY);
    state.turns = [];
  }
});
languageSelect.addEventListener('change', () => {
  writeLocal(LANGUAGE_KEY, language());
  document.documentElement.lang = language();
  messagesRoot.dir = language() === 'ur-IN' ? 'rtl' : 'ltr';
  typedInput.dir = language() === 'ur-IN' ? 'rtl' : 'ltr';
  if (state.voiceMode) {
    stopRecognition();
    if (!state.speaking) setTimeout(startRecognition, 250);
  }
});

if (!restoreChat()) {
  const welcome = 'I’m here. Choose Share my screen, then ask your question by voice. I’ll look at the screen you selected and guide you from what is visible.';
  addMessage('assistant', welcome);
}
checkAssistant();
