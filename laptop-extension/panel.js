const DEFAULT_SERVER = 'http://localhost:8787';
const $ = (id) => document.getElementById(id);
const statusPill = $('status-pill');
const permissionCard = $('permission-card');
const latestCard = $('latest-card');
const latestAnswer = $('latest-answer');
const actionButton = $('do-action');
const conversation = $('conversation');
const errorBanner = $('error-banner');
const toggleLive = $('toggle-live');
const voiceButton = $('voice-button');
const askInput = $('ask-input');

let active = false;
let voiceActive = false;
let activeTabId = null;
let serverUrl = DEFAULT_SERVER;
let language = 'English';
let goal = '';
let timer = null;
let requestBusy = false;
let currentTargetText = null;
let lastObservation = '';
let lastCoachAnswer = '';
let voiceRecognizer = null;
let speaking = false;
const history = [];
const blockedClickWords = /pay|payment|purchase|buy|checkout|submit|send|delete|remove|transfer|confirm|password|passcode|otp|pin|sign.?out|log.?out|unsubscribe|place order/i;

function setStatus(text, on = false) {
  statusPill.textContent = text;
  statusPill.classList.toggle('on', on);
}

function showError(message) {
  errorBanner.textContent = message;
  errorBanner.classList.remove('hidden');
}

function clearError() {
  errorBanner.textContent = '';
  errorBanner.classList.add('hidden');
}

function addBubble(text, from) {
  const bubble = document.createElement('div');
  bubble.className = `bubble ${from}`;
  bubble.textContent = text;
  conversation.appendChild(bubble);
  conversation.scrollTop = conversation.scrollHeight;
  history.push({ from: from === 'user' ? 'user' : 'assistant', text });
  if (history.length > 12) history.splice(0, history.length - 12);
}

function speak(text, resume = false) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  if (voiceRecognizer && voiceActive) voiceRecognizer.stop();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language === 'Hindi' ? 'hi-IN' : language === 'Odia' ? 'or-IN' : 'en-US';
  utterance.rate = 0.92;
  speaking = true;
  setStatus('Speaking', active);
  utterance.onend = () => {
    speaking = false;
    if (resume && voiceActive) startRecognition();
    else setStatus(active ? 'Watching this tab' : 'Ready', active);
  };
  utterance.onerror = () => {
    speaking = false;
    setStatus(active ? 'Watching this tab' : 'Ready', active);
  };
  window.speechSynthesis.speak(utterance);
}

function makeRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;
  const recognizer = new SpeechRecognition();
  recognizer.lang = language === 'Hindi' ? 'hi-IN' : language === 'Odia' ? 'or-IN' : 'en-US';
  recognizer.continuous = true;
  recognizer.interimResults = true;
  recognizer.onresult = (event) => {
    const result = event.results[event.results.length - 1];
    const transcript = result?.[0]?.transcript?.trim();
    if (!transcript) return;
    askInput.value = transcript;
    if (result.isFinal) submitQuestion(transcript, true);
  };
  recognizer.onerror = (event) => {
    if (event.error !== 'no-speech' && event.error !== 'aborted') showError(`Voice recognition: ${event.error}. You can type instead.`);
  };
  recognizer.onend = () => {
    if (voiceActive && !speaking) setTimeout(startRecognition, 250);
  };
  return recognizer;
}

function startRecognition() {
  if (!voiceActive || speaking) return;
  if (!voiceRecognizer) voiceRecognizer = makeRecognition();
  if (!voiceRecognizer) {
    showError('This browser does not support speech recognition. You can type instead.');
    voiceActive = false;
    voiceButton.classList.remove('active');
    return;
  }
  try { voiceRecognizer.start(); } catch {}
  setStatus('Listening', active);
}

async function currentTab() {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab?.id || !tab.windowId) throw new Error('Open a normal browser tab to start the companion.');
  return tab;
}

function readPageContext() {
  const visible = (element) => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none';
  };
  const controls = [...document.querySelectorAll('button, a, [role="button"], input[type="button"], input[type="submit"]')]
    .filter(visible)
    .map((element) => (element.innerText || element.getAttribute('aria-label') || element.getAttribute('title') || element.value || '').trim().replace(/\s+/g, ' '))
    .filter((text) => text && text.length < 100)
    .slice(0, 80);
  return {
    title: document.title,
    url: location.origin + location.pathname,
    visibleText: (document.body?.innerText || '').slice(0, 9000),
    controls,
  };
}

async function captureFrame() {
  if (!active || activeTabId === null) return null;
  const tab = await currentTab();
  if (tab.id !== activeTabId) {
    stopCompanion();
    throw new Error('The active tab changed. Start SahiSuno again on the tab you want help with.');
  }
  return chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 58 });
}

async function getPageContext() {
  const tab = await currentTab();
  if (tab.id !== activeTabId) throw new Error('The active tab changed. Start SahiSuno again on the tab you want help with.');
  const [result] = await chrome.scripting.executeScript({ target: { tabId: activeTabId }, func: readPageContext });
  return result?.result || {};
}

async function askCoach(question, { speakAnswer = false, showInChat = false, observation = false } = {}) {
  if (!active || requestBusy) return;
  requestBusy = true;
  setStatus('Reading the page', true);
  try {
    const [image, pageContext] = await Promise.all([captureFrame(), getPageContext()]);
    const response = await fetch(`${serverUrl}/browser/coach`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        language,
        image,
        pageContext: JSON.stringify(pageContext),
        conversation: history.slice(-8),
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || `The assistant returned ${response.status}.`);
    const answer = (result.answer || 'I could not read that page clearly. Tell me what you are trying to do.').trim();
    currentTargetText = isSafeTarget(result.targetText) ? result.targetText.trim() : null;
    latestAnswer.textContent = answer;
    latestCard.classList.remove('hidden');
    actionButton.classList.toggle('hidden', !currentTargetText);
    if (currentTargetText) actionButton.textContent = `Do this step: ${currentTargetText}`;
    if (showInChat) addBubble(answer, 'assistant');
    if (!observation) {
      lastCoachAnswer = answer;
      lastObservation = `${answer}|${currentTargetText || ''}`;
    }
    clearError();
    setStatus(voiceActive && speakAnswer ? 'Speaking' : 'Watching this tab', true);
    if (speakAnswer && voiceActive) speak(answer, true);
    return { answer, targetText: currentTargetText };
  } catch (error) {
    showError(`${error.message} Check that the SahiSuno assistant server is running.`);
    setStatus('Connection needed', false);
    return null;
  } finally {
    requestBusy = false;
  }
}

function isSafeTarget(target) {
  if (typeof target !== 'string' || !target.trim() || target.length > 90) return false;
  return !blockedClickWords.test(target);
}

async function doSuggestedAction() {
  if (!active || !currentTargetText || !isSafeTarget(currentTargetText)) return;
  const label = currentTargetText;
  actionButton.disabled = true;
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: activeTabId },
      func: (targetLabel) => {
        const normalize = (value) => (value || '').trim().replace(/\s+/g, ' ').toLowerCase();
        const wanted = normalize(targetLabel);
        const controls = [...document.querySelectorAll('button, a, [role="button"]')].filter((element) => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none' && !element.disabled;
        });
        const matches = controls.filter((element) => {
          const label = normalize(element.innerText || element.getAttribute('aria-label') || element.getAttribute('title'));
          return label === wanted;
        });
        if (matches.length !== 1) return { ok: false, reason: matches.length ? 'More than one matching control is visible.' : 'That control is no longer visible.' };
        matches[0].click();
        return { ok: true };
      },
      args: [label],
    });
    if (!result?.result?.ok) throw new Error(result?.result?.reason || 'Could not find that control.');
    addBubble(`I clicked “${label}” after you approved it.`, 'assistant');
    currentTargetText = null;
    actionButton.classList.add('hidden');
    await new Promise((resolve) => setTimeout(resolve, 800));
    await askCoach(goal || 'Check the page after the action and tell me the next safe step.', { speakAnswer: voiceActive, showInChat: true });
  } catch (error) {
    showError(error.message || 'Could not use that control.');
  } finally {
    actionButton.disabled = false;
  }
}

async function submitQuestion(text, spoken = false) {
  const question = text.trim();
  if (!question || !active || requestBusy) return;
  askInput.value = '';
  goal = question;
  addBubble(question, 'user');
  await askCoach(question, { speakAnswer: spoken, showInChat: true });
}

async function startCompanion() {
  clearError();
  try {
    const tab = await currentTab();
    activeTabId = tab.id;
    const firstFrame = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 45 });
    if (!firstFrame) throw new Error('Could not capture this tab. Try a regular webpage.');
    active = true;
    toggleLive.setAttribute('aria-checked', 'true');
    toggleLive.setAttribute('aria-label', 'Stop screen companion');
    latestCard.classList.remove('hidden');
    permissionCard.classList.add('active');
    setStatus('Watching this tab', true);
    lastObservation = '';
    lastCoachAnswer = '';
    goal = '';
    await askCoach('You are accompanying a person on this page. Briefly describe what kind of page it is, then ask what they are trying to do. Do not assume their goal.', { showInChat: true });
    timer = setInterval(async () => {
      if (!active || !goal || requestBusy) return;
      const result = await askCoach(`The user is working on this goal: “${goal}”. Previous instruction: “${lastCoachAnswer || 'none'}”. Review the current page for a change. If a new safe next step is visible, explain only that one step. If nothing changed, reply exactly SAME.`, { showInChat: false, observation: true });
      if (!result || !active) return;
      if (result.answer === 'SAME') {
        latestAnswer.textContent = lastCoachAnswer || 'I’m keeping an eye on this step.';
        latestCard.classList.add('quiet');
        actionButton.classList.add('hidden');
        return;
      }
      latestCard.classList.remove('quiet');
      const observation = `${result.answer}|${result.targetText || ''}`;
      if (observation !== lastObservation) {
        lastObservation = observation;
        lastCoachAnswer = result.answer;
        addBubble(result.answer, 'assistant');
        if (voiceActive) speak(result.answer, true);
      }
    }, 6000);
  } catch (error) {
    stopCompanion();
    showError(`${error.message} The screen is not being shared.`);
  }
}

function stopCompanion() {
  active = false;
  activeTabId = null;
  currentTargetText = null;
  if (timer) clearInterval(timer);
  timer = null;
  if (voiceRecognizer) { try { voiceRecognizer.stop(); } catch {} }
  voiceActive = false;
  voiceButton.classList.remove('active');
  voiceButton.setAttribute('aria-label', 'Start voice conversation');
  toggleLive.setAttribute('aria-checked', 'false');
  toggleLive.setAttribute('aria-label', 'Start screen companion');
  permissionCard.classList.remove('active');
  actionButton.classList.add('hidden');
  latestCard.classList.add('hidden');
  window.speechSynthesis?.cancel();
  setStatus('Ready', false);
}

toggleLive.addEventListener('click', () => active ? stopCompanion() : startCompanion());
actionButton.addEventListener('click', doSuggestedAction);
voiceButton.addEventListener('click', () => {
  toggleVoice();
});

function toggleVoice() {
  if (!active) { showError('Start the screen companion first so I know which page you mean.'); return; }
  if (voiceActive) {
    voiceActive = false;
    try { voiceRecognizer?.stop(); } catch {}
    window.speechSynthesis?.cancel();
    voiceButton.classList.remove('active');
    voiceButton.setAttribute('aria-label', 'Start voice conversation');
    setStatus('Watching this tab', true);
    return;
  }
  voiceActive = true;
  voiceButton.classList.add('active');
  voiceButton.setAttribute('aria-label', 'Stop voice conversation');
  if (!voiceRecognizer) voiceRecognizer = makeRecognition();
  if (!voiceRecognizer) {
    voiceActive = false;
    voiceButton.classList.remove('active');
    showError('Speech recognition is not available in this browser. You can type instead.');
    return;
  }
  speak('I’m here. Tell me what you want to do on this page.', true);
}

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === 'sahisuno-toggle-microphone' && !document.hidden) toggleVoice();
});
$('send-button').addEventListener('click', () => submitQuestion(askInput.value));
askInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submitQuestion(askInput.value); }
});

chrome.storage.local.get({ serverUrl: DEFAULT_SERVER, language: 'English' }, (settings) => {
  serverUrl = String(settings.serverUrl || DEFAULT_SERVER).replace(/\/$/, '');
  language = settings.language || 'English';
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  if (active && tabId !== activeTabId) stopCompanion();
});

window.addEventListener('beforeunload', () => {
  if (timer) clearInterval(timer);
  window.speechSynthesis?.cancel();
});
