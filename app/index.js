import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, AppState, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../src/AppContext';
import { assistantReply, classifyRequest, isModeChoicePending, isScreenQuestion, screenContextReply } from '../src/Assistant';
import { C, R } from '../src/theme';
import { startScreenAccess as beginScreenAccess, stopScreenAccess as endScreenAccess, subscribeScreenAccess } from '../src/ScreenAccess';
import { analyzeScreen, isVisionAssistantConfigured } from '../src/visionAssistant';
import { askAssistant, isAssistantConfigured } from '../src/assistantService';
import AndroidCompanion from '../modules/sahisuno-accessibility/src';

const LANGS = ['English', 'हिन्दी', 'ଓଡ଼ିଆ'];
const langValue = { English: 'English', 'हिन्दी': 'Hindi', 'ଓଡ଼ିଆ': 'Odia' };
const flows = {
  electricity: { title: 'Electricity bill', icon: 'flash-outline', steps: ['Open Electricity Services', 'Choose View Bill', 'Enter a sample consumer number', 'Review your bill', 'Download your bill'], expl: ['We are opening a practice utility app. This screen is simulated.', 'View Bill shows the amount due before you choose what to do.', 'This sample number is made up. Never enter a real account number here.', 'Check the example amount and due date before continuing.', 'You have reached the end. The sample bill stays inside this demo.'] },
  document: { title: 'Find a government document', icon: 'document-text-outline', steps: ['Open Document Services', 'Choose Find a document', 'Select an example document', 'Review the details'], expl: ['We are opening a practice document service.', 'Choose the document finder to see available examples.', 'Select a sample document. This demo does not access government records.', 'Review what information a real service might ask for.'] },
  appointment: { title: 'Book an appointment', icon: 'calendar-outline', steps: ['Open Appointment Services', 'Choose a service', 'Select a sample time', 'Review before confirming'], expl: ['This practice service lets us explore appointment booking.', 'Pick the kind of service in this example.', 'Choose a sample time to see how selection works.', 'Review the details. No appointment will be booked.'] },
  explore: { title: 'Explore a new app', icon: 'compass-outline', steps: ['Open the sample app', 'Look through the home screen', 'Choose a menu item', 'Return to the home screen'], expl: ['We are opening a made-up app for practice.', 'Notice the labels and icons. Apps often place common actions here.', 'Choose a menu item to see a typical next screen.', 'You found your way around. Apps usually have a back button like this.'] }
};

function Fade({ children, style, delay = 0 }) {
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(fade, { toValue: 1, duration: 480, delay, useNativeDriver: Platform.OS !== 'web' }).start(); }, [fade, delay]);
  return <Animated.View style={[style, { opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>;
}
function Press({ children, onPress, style, accessibilityLabel, disabled }) {
  const scale = useRef(new Animated.Value(1)).current;
  return <Animated.View style={{ transform: [{ scale }] }}><Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} disabled={disabled} onPress={onPress} onPressIn={() => Animated.spring(scale, { toValue: 0.975, useNativeDriver: Platform.OS !== 'web', speed: 30 }).start()} onPressOut={() => Animated.spring(scale, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 26 }).start()} style={style}>{children}</Pressable></Animated.View>;
}
function TextLabel({ children, size = 16, color = C.ink, weight = '400', style, ...props }) { return <Text {...props} style={[{ fontSize: size, color, fontWeight: weight, lineHeight: Math.round(size * 1.42) }, style]}>{children}</Text>; }
function Button({ title, onPress, icon, secondary = false, small = false, danger = false }) {
  return <Press onPress={onPress} style={[styles.button, small && styles.smallButton, secondary && styles.secondaryButton, danger && styles.dangerButton]}><View style={styles.buttonInner}>{icon && <Ionicons name={icon} size={19} color={danger ? C.red : secondary ? C.green : C.white} />}<TextLabel size={small ? 14 : 16} weight="700" color={danger ? C.red : secondary ? C.green : C.white}>{title}</TextLabel></View></Press>;
}
function Card({ children, style }) { return <View style={[styles.card, style]}>{children}</View>; }
function Header({ title, back, right }) { return <View style={styles.header}>{back ? <Press onPress={back} style={styles.iconButton}><Ionicons name="arrow-back" size={22} color={C.ink} /></Press> : <View style={styles.brandMark}><TextLabel size={16} weight="800" color={C.white}>S</TextLabel></View>}<TextLabel size={19} weight="750" style={{ flex: 1, marginLeft: 12 }}>{title}</TextLabel>{right}</View>; }
function androidScreenPermissionReminder(language) {
  if (language === 'Hindi') return 'स्क्रीन इस डिवाइस पर सुरक्षित है। ऊपर “Share screen with AI when I ask” चालू करें, फिर अपना सवाल पूछें। चालू किए बिना स्क्रीन कहीं नहीं भेजी जाएगी।';
  if (language === 'Odia') return 'ସ୍କ୍ରିନ୍ ଏହି ଡିଭାଇସ୍‌ରେ ରହିଛି। ଉପରେ “Share screen with AI when I ask” ଚାଲୁ କରି ପୁଣି ପଚାରନ୍ତୁ। ଏହା ଚାଲୁ ନକଲେ ସ୍କ୍ରିନ୍ ପଠାଯିବ ନାହିଁ।';
  return 'I have the screen saved on this device. Turn on “Share screen with AI when I ask” above, then ask again. I will not send the screen until you turn that on.';
}
function androidHandoffGreeting(language) {
  if (language === 'Hindi') return 'मैंने आपकी स्क्रीन देख ली है। स्क्रीन को AI से साझा करने वाला स्विच चालू करें, फिर बताइए कि किसमें मदद चाहिए।';
  if (language === 'Odia') return 'ମୁଁ ଆପଣଙ୍କ ସ୍କ୍ରିନ୍‌ଟି ନେଇଛି। ସ୍କ୍ରିନ୍‌କୁ AI ସହ ସେୟାର୍ କରିବା ସ୍ୱିଚ୍ ଚାଲୁ କରନ୍ତୁ, ତାପରେ କେଉଁଥିରେ ସାହାଯ୍ୟ ଦରକାର କୁହନ୍ତୁ।';
  return 'I have the screen you asked about. Turn on “Share screen with AI when I ask”, then tell me what you need help with.';
}

export default function Index() {
  const { profile, update, ready } = useApp();
  const [page, setPage] = useState('home');
  const [tab, setTab] = useState('home');
  const [flowKey, setFlowKey] = useState('electricity');
  const [step, setStep] = useState(0);
  const [flowHints, setFlowHints] = useState(0);
  const [consumerNo, setConsumerNo] = useState('12345678');
  const [mode, setMode] = useState('learn');
  const [messages, setMessages] = useState([]);
  const [modeChoiceOpen, setModeChoiceOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [sharePrompt, setSharePrompt] = useState(false);
  const [screenStream, setScreenStream] = useState(null);
  const [screenSharing, setScreenSharing] = useState(false);
  const [screenError, setScreenError] = useState('');
  const [screenFrame, setScreenFrame] = useState(null);
  const [visionConsent, setVisionConsent] = useState(false);
  const [liveScreenNote, setLiveScreenNote] = useState('');
  const [screenRecordingPath, setScreenRecordingPath] = useState(null);
  const [androidAccessEnabled, setAndroidAccessEnabled] = useState(false);
  const [androidBubbleEnabled, setAndroidBubbleEnabled] = useState(false);
  const [androidScreenContext, setAndroidScreenContext] = useState(null);
  const [busy, setBusy] = useState(false);
  const [speed, setSpeed] = useState(profile.speechRate || 0.88);
  const [safetyExpanded, setSafetyExpanded] = useState(false);
  const scrollRef = useRef(null);
  const screenVideoRef = useRef(null);
  const voiceModeRef = useRef(false);
  const voiceTurnRef = useRef(null);
  const lastLiveNoteRef = useRef('');
  const latestLiveFrameRef = useRef(null);
  const screenObserverInFlightRef = useRef(false);
  const lastCoachSpeechAtRef = useRef(0);
  const lastUserSpeechAtRef = useRef(0);
  const lang = langValue[profile.language] || profile.language || 'English';
  const langRef = useRef(lang);
  const startListeningRef = useRef(null);
  langRef.current = lang;
  const flow = flows[flowKey];
  const say = (text, resumeVoice = false) => {
    if (voiceModeRef.current) { try { ExpoSpeechRecognitionModule.stop(); } catch {} }
    Speech.stop();
    setSpeaking(true);
    Speech.speak(text, { language: lang === 'Hindi' ? 'hi-IN' : lang === 'Odia' ? 'or-IN' : 'en-US', rate: speed, pitch: 1.02, onDone: () => { setSpeaking(false); if (resumeVoice && voiceModeRef.current) startRecognition(); }, onStopped: () => setSpeaking(false), onError: () => setSpeaking(false) });
  };
  useSpeechRecognitionEvent('start', () => { setListening(true); setVoiceError(''); });
  useSpeechRecognitionEvent('end', () => setListening(false));
  useSpeechRecognitionEvent('result', (event) => {
    const recognized = event.results?.[event.results.length - 1]?.transcript;
    if (recognized) {
      lastUserSpeechAtRef.current = Date.now();
      setDraft(recognized);
      if (event.isFinal && voiceModeRef.current) voiceTurnRef.current?.(recognized);
    }
  });
  useSpeechRecognitionEvent('error', (event) => { setListening(false); setVoiceError(event.message || event.error || 'Speech recognition stopped.'); });
  const startRecognition = () => {
    if (!voiceModeRef.current) return;
    try { ExpoSpeechRecognitionModule.start({ lang: lang === 'Hindi' ? 'hi-IN' : lang === 'Odia' ? 'or-IN' : 'en-US', interimResults: true, continuous: true, maxAlternatives: 1 }); }
    catch (error) { setVoiceError(error?.message || 'Speech recognition is unavailable on this device.'); }
  };
  const startListening = async (greeting = assistantReply(lang, 'hello')) => {
    try {
      setVoiceError('');
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) { setVoiceError('Microphone or speech permission was not granted. You can type instead.'); return; }
      voiceModeRef.current = true;
      setVoiceMode(true);
      say(greeting, true);
    } catch (error) { setVoiceError(error?.message || 'Speech recognition is unavailable on this device.'); }
  };
  startListeningRef.current = startListening;
  const stopListening = () => { voiceModeRef.current = false; setVoiceMode(false); setSpeaking(false); Speech.stop(); try { ExpoSpeechRecognitionModule.stop(); } catch { setListening(false); } };
  const startScreenShare = async () => {
    setSharePrompt(false);
    setScreenError('');
    setScreenRecordingPath(null);
    setLiveScreenNote('');
    lastLiveNoteRef.current = '';
    lastCoachSpeechAtRef.current = 0;
    latestLiveFrameRef.current = null;
    try {
      if (Platform.OS === 'android') {
        const enabled = AndroidCompanion?.isEnabled() || false;
        setAndroidAccessEnabled(enabled);
        if (!enabled) {
          await AndroidCompanion?.openSettings();
          setScreenError('In Android Accessibility settings, turn on “SahiSuno screen companion”, then return here. Your screen is read only when you ask for help.');
          return;
        }
        setScreenSharing(true);
        setScreenError('');
        return;
      }
      if (Platform.OS === 'web') {
        const stream = await beginScreenAccess();
        const track = stream.getVideoTracks()[0];
        if (track) track.addEventListener('ended', () => { setScreenStream(null); setScreenSharing(false); });
        setScreenStream(stream);
        setScreenSharing(true);
      } else {
        const started = await beginScreenAccess((error) => setScreenError(error?.message || 'Screen sharing stopped unexpectedly.'));
        setScreenSharing(started);
      }
    } catch (error) { setScreenError(error?.message || 'Screen sharing could not start.'); }
  };
  const stopScreenShare = async () => {
    if (Platform.OS === 'android') {
      AndroidCompanion?.setBubbleEnabled(false);
      setAndroidBubbleEnabled(false);
      setScreenSharing(false);
      setVisionConsent(false);
      setAndroidScreenContext(null);
      latestLiveFrameRef.current = null;
      return;
    }
    try {
      const path = await endScreenAccess(screenStream);
      if (path) setScreenRecordingPath(path);
    } catch (error) { setScreenError(error?.message || 'Screen sharing stopped.'); }
    setScreenStream(null);
    setScreenSharing(false);
    setScreenFrame(null);
    setVisionConsent(false);
    latestLiveFrameRef.current = null;
  };
  const captureScreenFrame = () => {
    const video = screenVideoRef.current;
    if (!video?.videoWidth || !video?.videoHeight) { setScreenError('Wait for the shared screen preview to appear, then try again.'); return; }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const image = canvas.toDataURL('image/jpeg', 0.84);
    setScreenFrame(image);
    setMessages((current) => [...current, { from: 'user', text: 'Screen snapshot attached for this conversation.', image }]);
  };

  useEffect(() => { if (ready && !profile.onboarded) setPage('welcome'); }, [ready, profile.onboarded]);
  useEffect(() => { if (page === 'chat' && messages.length === 0) setMessages([{ from: 'assistant', text: assistantReply(lang, 'hello') }]); }, [page, lang, messages.length]);
  useEffect(() => { if (!['chat', 'phone', 'consent', 'complete'].includes(page)) { voiceModeRef.current = false; setVoiceMode(false); setSpeaking(false); Speech.stop(); try { ExpoSpeechRecognitionModule.stop(); } catch {} } }, [page]);
  useEffect(() => { scrollRef.current?.scrollToEnd({ animated: true }); }, [messages]);

  const startFlow = (key, pickedMode = 'learn') => { setBusy(false); setDraft(''); setModeChoiceOpen(false); setFlowKey(key); setStep(0); setFlowHints(0); setConsumerNo('12345678'); setMode(pickedMode); update({ attempts: profile.attempts + 1 }); setPage('phone'); if (voiceModeRef.current) say(flows[key].expl[0], true); };
  const advance = () => {
    if (step < flow.steps.length - 1) setStep(step + 1);
    else { update({ completed: profile.completed + 1, independent: profile.independent + (flowHints === 0 && mode === 'learn' ? 1 : 0) }); setPage('complete'); }
  };
  const askPrompt = (key) => { const answer = assistantReply(lang, key); const styled = profile.style === 'brief' && profile.completed > 0 ? answer.split(/[.!?।]/)[0] : answer; setMessages((m) => [...m, { from: 'user', text: ({ next: 'What next?', where: 'Where is this option?', again: 'Explain again', why: 'Why do I need this?', stop: 'Stop' })[key] || 'I got stuck' }, { from: 'assistant', text: styled }]); };
  const sendMessage = async () => {
    const text = draft.trim(); if (!text) return;
    Keyboard.dismiss(); setDraft(''); setBusy(true);
    setMessages((m) => [...m, { from: 'user', text }]);
    if (page === 'chat' && modeChoiceOpen && /^(yes|yeah|yep|ok|okay|sure|haan|han|हाँ|हां|ହଁ)[.! ]*$/i.test(text)) {
      setMessages((m) => [...m, { from: 'assistant', text: lang === 'Hindi' ? 'कृपया नीचे दिए गए दो विकल्पों में से एक चुनें।' : lang === 'Odia' ? 'ଦୟାକରି ତଳର ଦୁଇଟି ବିକଳ୍ପରୁ ଗୋଟିଏ ବାଛନ୍ତୁ।' : 'Please tap one of the two learning choices below.' }]);
      setBusy(false);
      return;
    }
    if (page === 'chat' && modeChoiceOpen && /learn|teach|step by step|सीख|हर कदम|ଶିଖ/i.test(text)) { startFlow('electricity', 'learn'); return; }
    if (page === 'chat' && modeChoiceOpen && /guide|guided|मार्गदर्शन|ମାର୍ଗଦର୍ଶନ/i.test(text)) { setBusy(false); setModeChoiceOpen(false); setFlowKey('electricity'); setPage('consent'); return; }
    if (page === 'chat' && isModeChoicePending(messages) && /^(yes|yeah|yep|ok|okay|sure|haan|han|हाँ|हां|ହଁ)[.! ]*$/i.test(text)) {
      setModeChoiceOpen(true);
      setMessages((m) => [...m, { from: 'assistant', text: lang === 'Hindi' ? 'ठीक है। नीचे से सीखने का तरीका चुनें।' : lang === 'Odia' ? 'ଠିକ୍ ଅଛି। ତଳୁ ଶିଖିବାର ପଦ୍ଧତି ବାଛନ୍ତୁ।' : 'Great. Choose how you’d like to learn below.' }]);
      setBusy(false);
      return;
    }
    const image = visionConsent ? (Platform.OS === 'android' ? androidScreenContext?.image : screenFrame || latestLiveFrameRef.current) : null;
    const requestText = Platform.OS === 'android' && visionConsent && androidScreenContext?.text
      ? `${text}\n\nCurrent screen labels (read from ${androidScreenContext.app || 'the shared screen'}): ${androidScreenContext.text}`
      : text;
    const hasAndroidContext = Platform.OS === 'android' && visionConsent && Boolean(androidScreenContext?.text);
    if (isScreenQuestion(text) && !image && !hasAndroidContext) {
      const answer = Platform.OS === 'android' && androidScreenContext
        ? androidScreenPermissionReminder(lang)
        : screenContextReply(lang, { platform: Platform.OS, sharing: Boolean(screenStream || screenSharing), snapshot: false });
      setMessages((m) => [...m, { from: 'assistant', text: answer }]);
      setBusy(false);
      return;
    }
    if (isAssistantConfigured()) {
      askAssistant({ question: requestText, language: lang, conversation: messages, image }).then((answer) => {
        setMessages((m) => [...m, { from: 'assistant', text: answer || classifyRequest(text, lang) }]);
      }).catch((error) => {
        setMessages((m) => [...m, { from: 'assistant', text: `${error?.message || 'I could not reach the assistant.'} You can keep going with a short question.` }]);
      }).finally(() => setBusy(false));
      return;
    }
    if (image && isVisionAssistantConfigured()) {
      analyzeScreen({ image, question: text, language: lang }).then((answer) => {
        setMessages((m) => [...m, { from: 'assistant', text: answer || 'I could not read that screen clearly. Tell me which button or label you are looking at.' }]);
      }).catch((error) => setMessages((m) => [...m, { from: 'assistant', text: error?.message || 'Screen analysis failed.' }])).finally(() => setBusy(false));
      return;
    }
    if (screenFrame) {
      setMessages((m) => [...m, { from: 'assistant', text: isVisionAssistantConfigured() ? 'Your screenshot stays on this device. Turn on “Send screenshots for AI help” above if you want me to analyze it.' : 'Your screenshot stays on this device. Screen-aware answers are unavailable until a vision endpoint is configured; tell me what text or button is confusing.' }]);
      setBusy(false);
      return;
    }
    setTimeout(() => { const answer = classifyRequest(text, lang, messages); setMessages((m) => [...m, { from: 'assistant', text: answer }]); setBusy(false); }, 350);
  };
  const handleVoiceTurn = async (raw) => {
    const text = raw.trim();
    if (!text || busy) return;
    try { ExpoSpeechRecognitionModule.stop(); } catch {}
    setBusy(true);
    setMessages((m) => [...m, { from: 'user', text }]);
    const deliver = (answer) => {
      const response = answer || classifyRequest(text, lang);
      setMessages((m) => [...m, { from: 'assistant', text: response }]);
      setBusy(false);
      setDraft('');
      say(response, true);
    };
    if (/^(stop|stop now|stop everything|stop listening|रोक|बंद|ବନ୍ଦ)[.! ]*$/i.test(text)) {
      if (screenStream || screenSharing) await stopScreenShare();
      const answer = assistantReply(lang, 'stop');
      setMessages((m) => [...m, { from: 'assistant', text: answer }]);
      setBusy(false);
      if (page === 'phone') setPage('home');
      stopListening();
      say(answer, false);
      return;
    }
    if (/share (my )?screen|show (you )?my screen|let you see my screen|ସ୍କ୍ରିନ୍.*ଦେଖ|स्क्रीन.*दिखा/i.test(text)) {
      setSharePrompt(true);
      deliver(lang === 'Hindi' ? 'स्क्रीन चुनने के लिए नीचे Continue दबाएँ। स्क्रीन दिखाने से पहले आपका डिवाइस अनुमति माँगेगा।' : lang === 'Odia' ? 'ସ୍କ୍ରିନ୍ ବାଛିବାକୁ Continue ଟ୍ୟାପ୍ କରନ୍ତୁ। ଆପଣଙ୍କ ଡିଭାଇସ୍ ପ୍ରଥମେ ଅନୁମତି ମାଗିବ।' : 'Tap Continue to choose what to share. Your device will ask you to approve screen access.');
      return;
    }
    if (/stop (sharing|screen)|screen.*stop/i.test(text)) {
      await stopScreenShare();
      deliver(lang === 'Hindi' ? 'स्क्रीन साझा करना रोक दिया है।' : lang === 'Odia' ? 'ସ୍କ୍ରିନ୍ ସେୟାର ବନ୍ଦ କରାଗଲା।' : 'Screen sharing is stopped.');
      return;
    }
    if (page === 'consent' && /^(yes|yeah|yep|ok|okay|sure|continue|हाँ|हां|ହଁ)[.! ]*$/i.test(text)) {
      update({ consent: true });
      startFlow(flowKey, 'assisted');
      return;
    }
    if (page === 'phone') {
      if (/next|continue|done|finished|आगे|अगला|ହେଲା|ଆଗକୁ/i.test(text)) {
        const nextStep = step + 1;
        advance();
        deliver(nextStep < flow.steps.length ? flow.expl[nextStep] : (lang === 'Hindi' ? 'बहुत अच्छा। यह अभ्यास पूरा हुआ।' : lang === 'Odia' ? 'ବହୁତ ଭଲ। ଅଭ୍ୟାସ ସମ୍ପୂର୍ଣ୍ଣ ହେଲା।' : 'Well done. You completed this practice.'));
        return;
      }
      if (/where|what.*tap|which.*button|explain|again|why|screen|कहाँ|कौन सा|समझ|କେଉଁଠି|କେଉଁ ବଟନ୍/i.test(text)) {
        deliver(flow.expl[step]);
        return;
      }
      if (isAssistantConfigured()) {
        try { deliver(await askAssistant({ question: `Practice task: ${flow.title}. Current screen: ${flow.steps[step]}. Current explanation: ${flow.expl[step]}. Learner asks: ${text}`, language: lang, conversation: messages })); }
        catch { deliver(flow.expl[step]); }
      } else deliver(flow.expl[step]);
      return;
    }
    if (page === 'chat' && (modeChoiceOpen || isModeChoicePending(messages))) {
      if (/learn|teach|step by step|ସବୁ.*ଶିଖ|सीख|हर कदम/i.test(text)) {
        startFlow('electricity', 'learn');
        return;
      }
      if (/guide|guided|help me do|ମାର୍ଗଦର୍ଶନ|मार्गदर्शन|मेरी मदद/i.test(text)) {
        setFlowKey('electricity');
        setPage('consent');
        deliver(lang === 'Hindi' ? 'अभ्यास में आगे बढ़ने के लिए “I understand” दबाएँ।' : lang === 'Odia' ? 'ଅଭ୍ୟାସ ଆରମ୍ଭ ପାଇଁ “I understand” ଟ୍ୟାପ୍ କରନ୍ତୁ।' : 'Tap “I understand” to start guided practice.');
        return;
      }
      if (/^(yes|yeah|yep|ok|okay|sure|haan|han|हाँ|हां|ହଁ)[.! ]*$/i.test(text)) {
        setModeChoiceOpen(true);
        deliver(lang === 'Hindi' ? 'नीचे से सीखने का तरीका चुनें।' : lang === 'Odia' ? 'ତଳୁ ଶିଖିବାର ପଦ୍ଧତି ବାଛନ୍ତୁ।' : 'Choose a learning path using the buttons on screen.');
        return;
      }
    }
    const availableImage = visionConsent ? screenFrame || latestLiveFrameRef.current : null;
    const hasAndroidContext = Platform.OS === 'android' && visionConsent && Boolean(androidScreenContext?.text);
    if (isScreenQuestion(text) && !availableImage && !hasAndroidContext) {
      deliver(Platform.OS === 'android' && androidScreenContext
        ? androidScreenPermissionReminder(lang)
        : screenContextReply(lang, { platform: Platform.OS, sharing: Boolean(screenStream || screenSharing), snapshot: false }));
      return;
    }
    const image = visionConsent ? (Platform.OS === 'android' ? androidScreenContext?.image : screenFrame || latestLiveFrameRef.current) : null;
    const requestText = Platform.OS === 'android' && visionConsent && androidScreenContext?.text
      ? `${text}\n\nCurrent screen labels (read from ${androidScreenContext.app || 'the shared screen'}): ${androidScreenContext.text}`
      : text;
    if (isAssistantConfigured()) {
      try { deliver(await askAssistant({ question: requestText, language: lang, conversation: messages, image })); }
      catch (error) { deliver(`${error?.message || 'Assistant request failed.'} You can keep talking, or tell me what you see.`); }
      return;
    }
    if (availableImage && isVisionAssistantConfigured()) {
      try { deliver(await analyzeScreen({ image: availableImage, question: text, language: lang })); }
      catch (error) { deliver(`${error?.message || 'Screen analysis failed.'} Tell me which label or button is confusing.`); }
      return;
    }
    if (isScreenQuestion(text)) {
      deliver(screenContextReply(lang, { platform: Platform.OS, sharing: Boolean(screenStream || screenSharing), snapshot: Boolean(screenFrame) }));
      return;
    }
    setTimeout(() => deliver(classifyRequest(text, lang, messages)), 350);
  };
  voiceTurnRef.current = handleVoiceTurn;
  const requestHint = (key = 'next') => { if (key === 'stop') { Speech.stop(); setPage('home'); return; } update({ hints: profile.hints + 1, ...(key === 'stuck' ? { mistakes: profile.mistakes + 1 } : {}) }); setFlowHints((n) => n + 1); askPrompt(key === 'stuck' ? 'again' : key); };

  useEffect(() => subscribeScreenAccess((active) => setScreenSharing(active)), []);
  useEffect(() => {
    if (Platform.OS !== 'android' || !AndroidCompanion) return undefined;
    let alive = true;
    const refreshAndroidCompanion = async () => {
      try {
        const enabled = AndroidCompanion.isEnabled();
        if (alive) setAndroidAccessEnabled(enabled);
        if (alive) setAndroidBubbleEnabled(AndroidCompanion.isBubbleEnabled());
        const handoff = await AndroidCompanion.consumeHandoff();
        if (alive && handoff) {
          setAndroidScreenContext(handoff);
          setScreenSharing(true);
          setPage('chat');
          const greeting = androidHandoffGreeting(langRef.current);
          setMessages((current) => [...current, { from: 'assistant', text: greeting }]);
          setTimeout(() => { if (alive) startListeningRef.current?.(greeting); }, 650);
        }
      } catch (error) {
        if (alive) setScreenError(error?.message || 'Could not read the current screen.');
      }
    };
    refreshAndroidCompanion();
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') refreshAndroidCompanion(); });
    return () => { alive = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    const video = screenVideoRef.current;
    if (video && screenStream) {
      video.srcObject = screenStream;
      video.play?.().catch?.(() => {});
    }
  }, [screenStream]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !screenStream || !visionConsent || !isVisionAssistantConfigured()) return undefined;
    let active = true;
    const timer = setInterval(async () => {
      const video = screenVideoRef.current;
      if (!video?.videoWidth || !video?.videoHeight || busy || screenObserverInFlightRef.current) return;
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(video.videoWidth, 960);
      canvas.height = Math.round(video.videoHeight * canvas.width / video.videoWidth);
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      const image = canvas.toDataURL('image/jpeg', 0.68);
      latestLiveFrameRef.current = image;
      screenObserverInFlightRef.current = true;
      try {
        const note = await analyzeScreen({ image, question: `You are watching a live screen for a novice. Describe only the visible interface and give one safe next step. Previous observation: ${lastLiveNoteRef.current || 'none'}. If the screen is unchanged, reply exactly SAME. Keep the instruction short and do not claim to tap or control anything.`, language: lang });
        if (active && note && note !== 'SAME' && note !== lastLiveNoteRef.current) {
          lastLiveNoteRef.current = note;
          setLiveScreenNote(note);
          setMessages((m) => [...m, { from: 'assistant', text: note }]);
          if (voiceModeRef.current && Date.now() - lastCoachSpeechAtRef.current > 12000 && Date.now() - lastUserSpeechAtRef.current > 5000) {
            lastCoachSpeechAtRef.current = Date.now();
            try { ExpoSpeechRecognitionModule.stop(); } catch {}
            say(note, true);
          }
        }
      } catch (error) { if (active) setScreenError(error?.message || 'Live screen understanding paused.'); }
      finally { screenObserverInFlightRef.current = false; }
    }, 5000);
    return () => { active = false; clearInterval(timer); };
  }, [screenStream, visionConsent, lang, busy]);

  if (!ready) return <SafeAreaView style={styles.safe}><View style={styles.loading}><ActivityIndicator color={C.green} /><TextLabel color={C.muted}>Getting things ready…</TextLabel></View></SafeAreaView>;
  if (page === 'welcome') return <SafeAreaView style={styles.safe}><View style={styles.onboard}><Fade><View style={styles.orb}><View style={styles.orbSmall}><Ionicons name="sparkles" color={C.green} size={31} /></View></View><TextLabel size={17} weight="800" color={C.green} style={{ letterSpacing: 1.5 }}>SAHISUNO</TextLabel><TextLabel size={34} weight="750" style={styles.welcomeTitle}>Technology samjho,{ '\n' }khud se karo.</TextLabel><TextLabel color={C.muted} size={17} style={styles.centerText}>A friendly guide to help you feel confident using your phone, one small step at a time.</TextLabel><View style={styles.trustRow}><Ionicons name="shield-checkmark-outline" size={18} color={C.green} /><TextLabel size={14} color={C.muted}>Private by design · Learn at your pace</TextLabel></View></Fade><View style={{ width: '100%' }}><Button title="Let’s begin" icon="arrow-forward" onPress={() => setPage('language')} /><TextLabel size={12} color={C.muted} style={styles.centerText}>A practice experience. Your real apps are never controlled.</TextLabel></View></View></SafeAreaView>;
  if (page === 'language') return <SafeAreaView style={styles.safe}><Header title="Choose your language" back={() => setPage('welcome')} /><View style={styles.content}><Fade><TextLabel size={28} weight="750">Which language feels{ '\n' }most comfortable?</TextLabel><TextLabel color={C.muted} style={{ marginTop: 8, marginBottom: 22 }}>You can change this any time.</TextLabel>{LANGS.map((name, i) => <Press key={name} onPress={() => update({ language: ['English', 'Hindi', 'Odia'][i] })} style={[styles.languageOption, profile.language === ['English', 'Hindi', 'Odia'][i] && styles.languageSelected]}><View style={styles.languageGlyph}><TextLabel size={19} weight="700" color={C.green}>{['A', 'अ', 'ଓ'][i]}</TextLabel></View><TextLabel size={17} weight="650" style={{ flex: 1 }}>{name}</TextLabel><Ionicons name={profile.language === ['English', 'Hindi', 'Odia'][i] ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={C.green} /></Press>)}</Fade></View><View style={styles.bottom}><Button title="Continue" onPress={() => { update({ onboarded: true }); setPage('home'); }} /></View></SafeAreaView>;

  if (page === 'phone') return <SafeAreaView style={styles.safe}><Header title="Guided practice" back={() => setPage('home')} right={<Press onPress={() => requestHint('stop')} style={styles.stopPill}><Ionicons name="stop-circle-outline" size={17} color={C.red} /><TextLabel size={13} color={C.red} weight="700">Stop</TextLabel></Press>} /><ScrollView contentContainerStyle={styles.content}>
    <Fade><View style={styles.practiceBanner}><Ionicons name="information-circle-outline" color={C.green} size={20} /><TextLabel size={13} color={C.deep} style={{ flex: 1 }}>Practice phone · This is a safe simulation, not a real app.</TextLabel></View>{voiceMode && <TextLabel size={12} color={C.green} style={{ marginTop: 8 }}>Voice guide is on. Say next, explain again, or stop.</TextLabel>}<View style={styles.progressTop}><TextLabel size={14} color={C.muted}>Step {step + 1} of {flow.steps.length}</TextLabel><TextLabel size={14} weight="700" color={C.green}>{mode === 'learn' ? 'Learn by doing' : 'Guided mode'}</TextLabel></View><View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${((step + 1) / flow.steps.length) * 100}%` }]} /></View>
    <Card style={styles.instruction}><View style={styles.stepDot}><TextLabel size={15} weight="800" color={C.green}>{step + 1}</TextLabel></View><View style={{ flex: 1 }}><TextLabel size={17} weight="750">{flow.steps[step]}</TextLabel><TextLabel size={14} color={C.muted} style={{ marginTop: 5 }}>{flow.expl[step]}</TextLabel></View><Press onPress={() => say(flow.expl[step])} style={styles.audioSmall}><Ionicons name="volume-high-outline" size={20} color={C.green} /></Press></Card>
    <View style={styles.phoneOuter}><View style={styles.phoneSpeaker} /><View style={styles.phoneScreen}><View style={styles.phoneStatus}><TextLabel size={11} weight="700">9:41</TextLabel><View style={{ flexDirection: 'row', gap: 4 }}><Ionicons name="cellular" size={12} color={C.ink} /><Ionicons name="wifi" size={12} color={C.ink} /><Ionicons name="battery-full" size={13} color={C.ink} /></View></View><View style={styles.phoneAppHead}><View style={styles.utilityLogo}><Ionicons name={flow.icon} size={23} color={C.green} /></View><View><TextLabel size={12} color={C.muted}>DEMO SERVICE</TextLabel><TextLabel size={16} weight="750">{flowKey === 'electricity' ? 'Electricity Services' : flow.title}</TextLabel></View><Ionicons name="help-circle-outline" size={20} color={C.muted} /></View><View style={styles.phoneContent}>
      {flowKey === 'electricity' && step === 0 && <><TextLabel size={17} weight="750">How can we help?</TextLabel><TextLabel size={12} color={C.muted} style={{ marginTop: 4 }}>Choose a service to continue</TextLabel><Press onPress={advance} style={styles.simOption}><View style={styles.simIcon}><Ionicons name="receipt-outline" size={19} color={C.green} /></View><View style={{ flex: 1 }}><TextLabel size={14} weight="700">Electricity Services</TextLabel><TextLabel size={11} color={C.muted}>Bills, payments and more</TextLabel></View><Ionicons name="chevron-forward" size={18} color={C.green} /></Press></>}
      {flowKey === 'electricity' && step === 1 && <><TextLabel size={17} weight="750">Electricity Services</TextLabel><Press onPress={advance} style={[styles.simOption, styles.simHighlighted]}><View style={styles.simIcon}><Ionicons name="document-text-outline" size={19} color={C.green} /></View><View style={{ flex: 1 }}><TextLabel size={14} weight="700">View Bill</TextLabel><TextLabel size={11} color={C.muted}>See your latest bill details</TextLabel></View><Ionicons name="chevron-forward" size={18} color={C.green} /></Press><TextLabel size={11} color={C.muted} style={{ textAlign: 'center', marginTop: 16 }}>Other services · Pay bill · Usage history</TextLabel></>}
      {flowKey === 'electricity' && step === 2 && <><TextLabel size={17} weight="750">Find your bill</TextLabel><TextLabel size={12} color={C.muted} style={{ marginTop: 5 }}>Enter this sample consumer number</TextLabel><TextInput value={consumerNo} onChangeText={setConsumerNo} keyboardType="number-pad" maxLength={12} style={styles.fakeInput} accessibilityLabel="Sample consumer number" /><Press onPress={advance} style={styles.simPrimary}><TextLabel size={13} weight="700" color={C.white}>Continue</TextLabel></Press></>}
      {flowKey === 'electricity' && step >= 3 && <><View style={styles.billIcon}><Ionicons name={step === 4 ? 'checkmark-circle' : 'receipt'} size={30} color={C.green} /></View><TextLabel size={17} weight="750" style={{ textAlign: 'center', marginTop: 10 }}>{step === 4 ? 'Sample bill ready' : 'Your sample bill'}</TextLabel><View style={styles.billSummary}><View><TextLabel size={11} color={C.muted}>AMOUNT DUE</TextLabel><TextLabel size={25} weight="800" style={{ marginTop: 3 }}>₹ 840</TextLabel></View><View style={styles.dueTag}><TextLabel size={10} color={C.green} weight="700">DUE 15 DEC</TextLabel></View></View>{step === 3 && <Press onPress={advance} style={[styles.simPrimary, { flexDirection: 'row', gap: 7 }]}><Ionicons name="download-outline" size={16} color={C.white} /><TextLabel size={13} weight="700" color={C.white}>Download bill</TextLabel></Press>}{step === 4 && <View style={styles.downloadDone}><Ionicons name="download-outline" size={20} color={C.green} /><TextLabel size={13} weight="700" color={C.green}>Downloaded in this demo</TextLabel></View>}</>}
      {flowKey !== 'electricity' && <><View style={styles.billIcon}><Ionicons name={flow.icon} size={28} color={C.green} /></View><TextLabel size={17} weight="750" style={{ textAlign: 'center', marginTop: 10 }}>{flow.steps[step]}</TextLabel><TextLabel size={12} color={C.muted} style={{ textAlign: 'center', marginTop: 6 }}>This is an example screen for practice.</TextLabel><Press onPress={advance} style={[styles.simPrimary, { marginTop: 19 }]}><TextLabel size={13} weight="700" color={C.white}>Continue</TextLabel></Press></>}
    </View><View style={styles.phoneNav}><View /><View style={styles.phoneHomeBar} /><View /></View></View><TextLabel size={11} color={C.muted} style={{ textAlign: 'center', marginTop: 10 }}>Example interface · no real information is used</TextLabel></View>
    <View style={styles.promptWrap}><TextLabel size={14} weight="700" style={{ marginBottom: 9 }}>{profile.completed >= 3 ? 'Try it your way first' : 'Need a hand?'}</TextLabel>{profile.completed >= 3 ? <Press onPress={() => requestHint('again')} style={[styles.promptChip, { alignSelf: 'flex-start' }]}><TextLabel size={12} color={C.deep} weight="650">Ask for a hint</TextLabel></Press> : <View style={styles.promptGrid}>{[['What next?', 'next'], ['Where is it?', 'where'], ['Explain again', 'again'], ['I got stuck', 'stuck'], ['Why?', 'why']].filter((_, i) => profile.completed < 1 || [0, 2, 3].includes(i)).map(([label, key]) => <Press key={key} onPress={() => requestHint(key)} style={styles.promptChip}><TextLabel size={12} color={C.deep} weight="650">{label}</TextLabel></Press>)}</View>}</View>
    <Button title={mode === 'assisted' ? (step === flow.steps.length - 1 ? 'Confirm final step' : 'Approve this step') : (step === flow.steps.length - 1 ? 'Finish practice' : 'I’ve done this · Continue')} icon={step === flow.steps.length - 1 ? 'checkmark' : 'arrow-forward'} onPress={advance} /><TextLabel size={12} color={C.muted} style={{ textAlign: 'center', marginTop: 10 }}>You are always in control. Stop any time.</TextLabel>
    </Fade></ScrollView></SafeAreaView>;

  if (page === 'complete') return <SafeAreaView style={styles.safe}><Header title="Practice complete" back={() => setPage('home')} /><View style={styles.completeView}><Fade><View style={styles.completeOrb}><Ionicons name="sparkles" size={37} color={C.green} /></View><TextLabel size={29} weight="750" style={styles.centerText}>You did it, step by step.</TextLabel><TextLabel color={C.muted} size={16} style={[styles.centerText, { marginTop: 10 }]}>The more you practice, the more familiar these screens will feel.</TextLabel><Card style={styles.learnCard}><Ionicons name="trending-up-outline" size={22} color={C.green} /><View style={{ flex: 1, marginLeft: 12 }}><TextLabel size={15} weight="700">Your confidence is growing</TextLabel><TextLabel size={13} color={C.muted}>This practice has been added to your progress.</TextLabel></View></Card><Button title="Back to home" icon="home-outline" onPress={() => setPage('home')} /></Fade></View></SafeAreaView>;

  if (page === 'chat') return <SafeAreaView style={styles.safe}><Header title="SahiSuno assistant" back={() => setPage('home')} right={<Press onPress={() => setPage('language')} style={styles.langTag}><TextLabel size={12} weight="700" color={C.green}>{lang}</TextLabel></Press>} /><View style={styles.chatIntro}><TextLabel size={13} color={C.muted}>A patient guide, at your pace</TextLabel><TextLabel size={12} color={voiceError ? C.red : listening ? C.green : C.muted} style={{ marginTop: 3 }}>{voiceError || (speaking ? 'Speaking…' : listening ? 'Listening… speak now' : voiceMode ? 'Voice conversation ready' : 'Tap the microphone to start talking.')}</TextLabel></View>{!screenSharing && !screenStream && !sharePrompt && <Press onPress={() => setSharePrompt(true)} style={styles.screenShareButton}><View style={styles.screenShareIcon}><Ionicons name="scan-outline" size={20} color={C.green} /></View><View style={{ flex: 1 }}><TextLabel size={14} weight="700">Share your screen</TextLabel><TextLabel size={11} color={C.muted}>{Platform.OS === 'web' ? 'Choose a screen and ask about it' : Platform.OS === 'android' ? 'Ask about the app you are using' : 'Choose a screen to share'}</TextLabel></View><Ionicons name="chevron-forward" size={18} color={C.green} /></Press>}{sharePrompt && <Card style={styles.screenAccessCard}><TextLabel size={15} weight="700">{Platform.OS === 'android' ? 'Use SahiSuno over your apps' : 'Choose what to share'}</TextLabel><TextLabel size={12} color={C.muted} style={{ marginTop: 5 }}>{Platform.OS === 'web' ? 'Choose a tab or window. SahiSuno can follow the live screen after you enable Live screen coaching.' : Platform.OS === 'android' ? 'Enable SahiSuno screen companion in Android Accessibility settings. It reads screen labels only when you ask. Screenshot sharing with AI has a separate switch.' : 'Your device will ask before sharing. SahiSuno cannot inspect a screen until you enable screen access.'}</TextLabel><Button title={Platform.OS === 'android' && androidAccessEnabled ? 'Use screen access' : Platform.OS === 'android' ? 'Open Accessibility settings' : 'Continue to screen picker'} icon="scan-outline" onPress={startScreenShare} small /><Button title="Cancel" onPress={() => setSharePrompt(false)} secondary small /></Card>}{screenStream && <Card style={styles.screenAccessCard}><View style={styles.shareStatus}><View style={styles.liveDot} /><TextLabel size={13} weight="700" color={C.green}>Screen sharing is on</TextLabel></View><View style={styles.screenPreview}>{React.createElement('video', { ref: screenVideoRef, autoPlay: true, muted: true, playsInline: true, style: { width: '100%', height: 160, objectFit: 'contain' } })}</View><View style={styles.shareActions}><Button title="Add snapshot to chat" icon="image-outline" onPress={captureScreenFrame} small /><Button title="Stop sharing" icon="stop-circle-outline" danger onPress={stopScreenShare} small /></View><TextLabel size={11} color={C.muted} style={{ marginTop: 5 }}>The preview stays on this device. Tap Stop to end capture immediately.</TextLabel></Card>}{((screenStream && Platform.OS === 'web') || (screenFrame && isVisionAssistantConfigured()) || (Platform.OS === 'android' && screenSharing)) && <Card style={styles.screenAccessCard}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ flex: 1 }}><TextLabel size={13} weight="700">{Platform.OS === 'android' ? 'Share screen with AI when I ask' : 'Live screen coaching'}</TextLabel><TextLabel size={11} color={C.muted}>{Platform.OS === 'android' ? 'The floating Ask SahiSuno bubble captures the screen you are on. Enable this to send its screenshot and visible labels to your AI service with your question.' : isVisionAssistantConfigured() ? 'When enabled, SahiSuno checks the shared screen every five seconds and speaks one next step. Frames go to your configured AI service; avoid sharing private information.' : 'Connect a vision endpoint in .env to enable live screen understanding.'}</TextLabel></View><Switch disabled={Platform.OS !== 'android' && !isVisionAssistantConfigured()} value={visionConsent} onValueChange={setVisionConsent} trackColor={{ false: '#D9E0D9', true: '#9CC9AA' }} thumbColor={visionConsent ? C.green : '#FFFFFF'} accessibilityLabel="Allow screen information to be sent to the configured AI service" /></View>{Platform.OS === 'android' && androidScreenContext?.text && <TextLabel size={11} color={C.green} style={{ marginTop: 6 }}>Screen ready · {androidScreenContext.text.slice(0, 150)}{androidScreenContext.text.length > 150 ? '…' : ''}</TextLabel>}{Platform.OS === 'android' && <View style={{ marginTop: 8 }}><TextLabel size={12} weight="650">Floating Ask SahiSuno shortcut</TextLabel><TextLabel size={11} color={C.muted}>Show a small bubble over your apps. Tap it to bring the current screen into this chat.</TextLabel><Switch value={androidBubbleEnabled} onValueChange={(value) => { setAndroidBubbleEnabled(value); AndroidCompanion?.setBubbleEnabled(value); }} trackColor={{ false: '#D9E0D9', true: '#9CC9AA' }} thumbColor={androidBubbleEnabled ? C.green : '#FFFFFF'} accessibilityLabel="Show the floating Ask SahiSuno shortcut over other apps" /></View>}</Card>}{liveScreenNote && <TextLabel size={12} color={C.green} style={{ paddingHorizontal: 16, marginBottom: 5 }}>Latest screen cue: {liveScreenNote}</TextLabel>}{screenSharing && !screenStream && Platform.OS !== 'android' && <Card style={styles.screenAccessCard}><View style={styles.shareStatus}><View style={styles.liveDot} /><TextLabel size={13} weight="700" color={C.green}>Device screen recording is on</TextLabel></View><TextLabel size={12} color={C.muted} style={{ marginTop: 5 }}>A system recorder is saving a clip on this device. SahiSuno does not view or analyze the native recording live. Microphone audio is off.</TextLabel><Button title="Stop screen access" icon="stop-circle-outline" danger onPress={stopScreenShare} small /></Card>}{Platform.OS === 'android' && screenSharing && <Card style={styles.screenAccessCard}><View style={styles.shareStatus}><View style={styles.liveDot} /><TextLabel size={13} weight="700" color={C.green}>Android screen companion ready</TextLabel></View><TextLabel size={12} color={C.muted} style={{ marginTop: 5 }}>{androidAccessEnabled ? 'Use the floating bubble to capture another app, then ask by voice or text. SahiSuno reads only when you tap the bubble.' : 'Return to Accessibility settings and enable SahiSuno screen companion.'}</TextLabel><Button title="Stop using screen access" icon="stop-circle-outline" danger onPress={stopScreenShare} small /></Card>}{screenRecordingPath && <TextLabel size={12} color={C.green} style={{ paddingHorizontal: 16, marginBottom: 4 }}>Screen clip saved on this device.</TextLabel>}{screenError ? <TextLabel size={12} color={C.red} style={{ paddingHorizontal: 16, marginBottom: 4 }}>{screenError}</TextLabel> : null}{modeChoiceOpen && <Card style={styles.screenAccessCard}><TextLabel size={15} weight="700">Choose a learning path</TextLabel><TextLabel size={12} color={C.muted} style={{ marginTop: 3 }}>Select one to begin the electricity bill practice.</TextLabel><Button title="Learn by doing" icon="school-outline" onPress={() => startFlow("electricity", "learn")} small /><Button title="Guided navigation" icon="navigate-outline" secondary onPress={() => { setModeChoiceOpen(false); setFlowKey("electricity"); setPage("consent"); }} small /></Card>}<ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={styles.chatMessages}>{messages.map((m, i) => <View key={`${i}-${m.from}`} style={[styles.messageRow, m.from === 'user' && { justifyContent: 'flex-end' }]}>{m.from === 'assistant' && <View style={styles.miniBrand}><Ionicons name="sparkles" color={C.green} size={15} /></View>}<View style={[styles.bubble, m.from === 'user' ? styles.userBubble : styles.assistantBubble]}><TextLabel size={15} color={m.from === 'user' ? C.white : C.ink}>{m.text}</TextLabel>{m.image && <Image source={{ uri: m.image }} style={styles.attachedScreen} resizeMode="contain" />}{m.from === 'assistant' && <Press onPress={() => say(m.text)} style={{ alignSelf: 'flex-end', marginTop: 7 }}><Ionicons name="volume-high-outline" size={17} color={C.green} /></Press>}</View></View>)}{busy && <ActivityIndicator color={C.green} style={{ alignSelf: 'flex-start', margin: 12 }} />}</ScrollView><View style={styles.quickReplies}>{[['Electricity bill', 'bill'], ['Scam or link?', 'safety']].map(([label, key]) => <Press key={key} onPress={() => setMessages((m) => [...m, { from: 'user', text: label }, { from: 'assistant', text: assistantReply(lang, key) }])} style={styles.quickChip}><TextLabel size={12} color={C.green} weight="650">{label}</TextLabel></Press>)}</View><KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}><View style={styles.inputBar}><Press onPress={voiceMode ? stopListening : startListening} style={[styles.micButton, voiceMode && styles.micActive]} accessibilityLabel={voiceMode ? 'Stop voice conversation' : 'Start voice conversation'}><Ionicons name={voiceMode ? 'stop' : 'mic-outline'} size={21} color={voiceMode ? C.red : C.green} /></Press><TextInput value={draft} onChangeText={setDraft} placeholder="Type or ask me anything…" placeholderTextColor="#92A099" style={styles.chatInput} returnKeyType="send" onSubmitEditing={sendMessage} accessibilityLabel="Message SahiSuno" /><Press onPress={sendMessage} style={styles.sendButton}><Ionicons name="arrow-up" size={21} color={C.white} /></Press></View></KeyboardAvoidingView></SafeAreaView>;

  if (page === 'privacy') return <SafeAreaView style={styles.safe}><Header title="Your privacy" back={() => setPage('home')} /><ScrollView contentContainerStyle={styles.content}><Fade><View style={styles.privacyHero}><View style={styles.privacyIcon}><Ionicons name="shield-checkmark" size={34} color={C.green} /></View><TextLabel size={25} weight="750">You’re in control.</TextLabel><TextLabel size={15} color={C.muted} style={{ textAlign: 'center', marginTop: 7 }}>SahiSuno is designed to teach without taking over.</TextLabel></View>{[['lock-closed-outline', 'You decide what leaves this device', 'Language and learning progress stay local. Screen snapshots are sent to a configured AI service only after you turn on the separate opt-in.'], ['hand-left-outline', 'You choose when to share access', 'Screen sharing starts only after you grant system permission. Web previews stay on this device; mobile recordings are saved locally.'], ['key-outline', 'Secrets stay secret', 'Never share passwords, PINs, or OTPs. SahiSuno will never ask for them.'], ['stop-circle-outline', 'Stop whenever you want', 'Stopping ends the current practice immediately. Nothing resumes automatically.']].map(([icon, title, desc]) => <Card key={title} style={styles.privacyCard}><Ionicons name={icon} size={22} color={C.green} /><View style={{ flex: 1, marginLeft: 13 }}><TextLabel size={15} weight="700">{title}</TextLabel><TextLabel size={13} color={C.muted} style={{ marginTop: 3 }}>{desc}</TextLabel></View></Card>)}<Button title="I understand" onPress={() => setPage('home')} /></Fade></ScrollView></SafeAreaView>;

  if (page === 'safety') return <SafeAreaView style={styles.safe}><Header title="Digital safety" back={() => setPage('home')} /><ScrollView contentContainerStyle={styles.content}><Fade><View style={styles.safetyHero}><View style={styles.safetyIcon}><Ionicons name="shield-half-outline" size={31} color={C.red} /></View><TextLabel size={27} weight="750">Pause before you tap.</TextLabel><TextLabel size={15} color={C.muted} style={{ marginTop: 7 }}>We can look at suspicious messages together. This example is made up; we never access your private messages.</TextLabel></View><Card style={styles.exampleMessage}><View style={styles.messageHeader}><View style={styles.senderAvatar}><TextLabel size={13} weight="800" color={C.red}>?</TextLabel></View><View><TextLabel size={14} weight="700">Unknown sender</TextLabel><TextLabel size={11} color={C.muted}>Example message · not real</TextLabel></View><Ionicons name="ellipsis-horizontal" size={19} color={C.muted} style={{ marginLeft: 'auto' }} /></View><TextLabel size={15} style={{ marginTop: 16 }}>URGENT! Your electricity connection will be disconnected today. Pay now at bit.ly/example and send your OTP to confirm.</TextLabel><Press onPress={() => setSafetyExpanded(!safetyExpanded)} style={styles.warningButton}><Ionicons name="warning-outline" size={19} color={C.red} /><TextLabel size={14} weight="700" color={C.red}>Is this suspicious?</TextLabel><Ionicons name={safetyExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={C.red} style={{ marginLeft: 'auto' }} /></Press>{safetyExpanded && <View style={styles.analysis}><TextLabel size={14} weight="700" color={C.red}>Good instinct to pause.</TextLabel><TextLabel size={13} color={C.ink} style={{ marginTop: 6 }}>• It creates urgency and threatens disconnection.{ '\n' }• It uses a shortened link you cannot inspect.{ '\n' }• It asks for an OTP. Never share one.{ '\n' }{ '\n' }Contact your provider using the number on an old bill or its official app.</TextLabel></View>}</Card><Button title="Ask SahiSuno to explain" icon="chatbubble-ellipses-outline" onPress={() => { setPage('chat'); setMessages((m) => [...m, { from: 'user', text: 'Is this example suspicious?' }, { from: 'assistant', text: assistantReply(lang, 'safety') }]); }} /></Fade></ScrollView></SafeAreaView>;

  if (page === 'settings') return <SafeAreaView style={styles.safe}><Header title="Settings" back={() => setPage('home')} /><ScrollView contentContainerStyle={styles.content}><Fade><TextLabel size={28} weight="750">Make it yours.</TextLabel><TextLabel size={14} color={C.muted} style={{ marginTop: 6, marginBottom: 20 }}>Small adjustments for a comfortable experience.</TextLabel><Card style={styles.settingCard}><View style={styles.settingTitle}><Ionicons name="language-outline" size={21} color={C.green} /><TextLabel size={16} weight="700" style={{ flex: 1, marginLeft: 11 }}>Preferred language</TextLabel></View><View style={styles.settingChoices}>{[['English', 'English'], ['हिन्दी', 'Hindi'], ['ଓଡ଼ିଆ', 'Odia']].map(([label, value]) => <Press key={value} onPress={() => update({ language: value })} style={[styles.settingChoice, lang === value && styles.settingChoiceActive]}><TextLabel size={13} weight="650" color={lang === value ? C.white : C.ink}>{label}</TextLabel></Press>)}</View></Card><Card style={styles.settingCard}><View style={styles.settingTitle}><Ionicons name="volume-high-outline" size={21} color={C.green} /><TextLabel size={16} weight="700" style={{ flex: 1, marginLeft: 11 }}>Speaking speed</TextLabel></View><View style={styles.settingChoices}><Press onPress={() => { setSpeed(0.7); update({ speechRate: 0.7 }); }} style={[styles.settingChoice, speed === 0.7 && styles.settingChoiceActive]}><TextLabel size={13} weight="650" color={speed === 0.7 ? C.white : C.ink}>Slower</TextLabel></Press><Press onPress={() => { setSpeed(0.88); update({ speechRate: 0.88 }); }} style={[styles.settingChoice, speed === 0.88 && styles.settingChoiceActive]}><TextLabel size={13} weight="650" color={speed === 0.88 ? C.white : C.ink}>Comfortable</TextLabel></Press><Press onPress={() => say('This is how I sound at your selected speed.')} style={styles.testSpeech}><Ionicons name="play" size={14} color={C.green} /><TextLabel size={12} weight="650" color={C.green}>Try it</TextLabel></Press></View></Card><Card style={styles.settingCard}><View style={styles.settingTitle}><Ionicons name="person-circle-outline" size={22} color={C.green} /><TextLabel size={16} weight="700" style={{ marginLeft: 11 }}>Explanation style</TextLabel></View><TextLabel size={13} color={C.muted} style={{ marginTop: 7 }}>Choose how you like guidance to feel. Your choice is saved on this device.</TextLabel><View style={styles.settingChoices}><Press onPress={() => update({ style: 'step-by-step' })} style={[styles.settingChoice, profile.style === 'step-by-step' && styles.settingChoiceActive]}><TextLabel size={12} weight="650" color={profile.style === 'step-by-step' ? C.white : C.ink}>Step by step</TextLabel></Press><Press onPress={() => update({ style: 'brief' })} style={[styles.settingChoice, profile.style === 'brief' && styles.settingChoiceActive]}><TextLabel size={12} weight="650" color={profile.style === 'brief' ? C.white : C.ink}>Short cues</TextLabel></Press></View></Card><Button title="Privacy dashboard" icon="shield-checkmark-outline" secondary onPress={() => setPage('privacy')} /><Press onPress={() => { update({ attempts: 0, completed: 0, independent: 0, hints: 0, mistakes: 0 }); }} style={{ padding: 14, alignItems: 'center' }}><TextLabel size={13} color={C.muted}>Reset learning progress</TextLabel></Press></Fade></ScrollView></SafeAreaView>;

  if (page === 'progress') return <SafeAreaView style={styles.safe}><Header title="Your progress" back={() => setPage('home')} /><ScrollView contentContainerStyle={styles.content}><Fade><TextLabel size={29} weight="750">Look how far you’ve come.</TextLabel><TextLabel size={14} color={C.muted} style={{ marginTop: 6 }}>Every practice makes the next one a little easier.</TextLabel><View style={styles.statRow}><Card style={styles.statCard}><TextLabel size={29} weight="800" color={C.green}>{profile.completed}</TextLabel><TextLabel size={12} color={C.muted}>Practices{ '\n' }completed</TextLabel></Card><Card style={styles.statCard}><TextLabel size={29} weight="800" color={C.green}>{profile.independent}</TextLabel><TextLabel size={12} color={C.muted}>On your{ '\n'}own</TextLabel></Card><Card style={styles.statCard}><TextLabel size={29} weight="800" color={C.green}>{profile.attempts}</TextLabel><TextLabel size={12} color={C.muted}>Times{ '\n'}you tried</TextLabel></Card></View><Card style={styles.privacyCard}><Ionicons name="bulb-outline" size={21} color={C.green} /><View style={{ flex: 1, marginLeft: 12 }}><TextLabel size={14} weight="700">Learning at your pace</TextLabel><TextLabel size={12} color={C.muted}>Hints used: {profile.hints} · Stuck moments: {profile.mistakes}</TextLabel></View></Card><Card style={styles.recommend}><View style={styles.recommendIcon}><Ionicons name="sparkles-outline" size={21} color={C.green} /></View><View style={{ flex: 1 }}><TextLabel size={15} weight="700">A good next step</TextLabel><TextLabel size={13} color={C.muted} style={{ marginTop: 3 }}>{profile.completed > 0 ? 'Try the government document practice next.' : 'Practice one more time. Repetition builds confidence.'}</TextLabel></View></Card><TextLabel size={18} weight="750" style={{ marginTop: 22, marginBottom: 11 }}>Practice activities</TextLabel>{Object.entries(flows).map(([key, item]) => <Press key={key} onPress={() => { setFlowKey(key); setPage('home'); }} style={styles.activityRow}><View style={styles.activityIcon}><Ionicons name={item.icon} size={19} color={C.green} /></View><TextLabel size={14} weight="650" style={{ flex: 1 }}>{item.title}</TextLabel><Ionicons name="chevron-forward" size={17} color={C.muted} /></Press>)}</Fade></ScrollView></SafeAreaView>;

  if (page === 'consent') return <SafeAreaView style={styles.safe}><Header title="Your choice comes first" back={() => setPage('home')} /><View style={styles.content}><View style={styles.privacyIcon}><Ionicons name="hand-left-outline" size={34} color={C.green} /></View><TextLabel size={27} weight="750" style={{ marginTop: 18 }}>A quick note before we begin</TextLabel><TextLabel size={15} color={C.muted} style={{ marginTop: 9 }}>This lesson uses a simulated phone for practice. It is separate from Share your screen in the assistant, which opens your device screen permission prompt. You can stop this practice at any point.</TextLabel><View style={{ flex: 1 }} /><Button title="I understand · Continue" onPress={() => { update({ consent: true }); startFlow(flowKey, 'assisted'); }} /><Button title="Go back" secondary onPress={() => setPage('home')} /></View></SafeAreaView>;

  return <SafeAreaView style={styles.safe}><View style={styles.homeHeader}><View style={styles.headerBrand}><View style={styles.brandMark}><TextLabel size={16} weight="800" color={C.white}>S</TextLabel></View><View style={{ marginLeft: 10 }}><TextLabel size={18} weight="800">SahiSuno</TextLabel><TextLabel size={11} color={C.muted}>Technology samjho, khud se karo.</TextLabel></View></View><Press onPress={() => setPage('settings')} style={styles.profileButton}><Ionicons name="person-outline" size={21} color={C.green} /></Press></View><ScrollView contentContainerStyle={styles.homeScroll}>
    <Fade><View style={styles.greeting}><View><TextLabel size={14} color={C.muted}>A little practice goes a long way</TextLabel><TextLabel size={28} weight="750" style={{ marginTop: 4 }}>{lang === 'Hindi' ? 'नमस्ते।' : lang === 'Odia' ? 'ନମସ୍କାର।' : 'Hello.'}{ '\n' }{lang === 'Hindi' ? 'आज क्या सीखें?' : lang === 'Odia' ? 'ଆଜି କଣ ଶିଖିବା?' : 'What shall we learn?'}</TextLabel></View><View style={styles.greetingArt}><View style={styles.artSpark}><Ionicons name="sparkles" size={22} color={C.gold} /></View><View style={styles.artCircle}><Ionicons name="hand-left-outline" size={32} color={C.green} /></View></View></View><View style={styles.homeActions}><Press onPress={() => setPage('chat')} style={styles.voiceCard}><View style={styles.voiceOrb}><Ionicons name="mic-outline" size={22} color={C.white} /></View><View style={{ flex: 1 }}><TextLabel size={17} weight="750" color={C.white}>Talk to SahiSuno</TextLabel><TextLabel size={12} color="#E0F1E9">Ask in {lang} · type or listen</TextLabel></View><Ionicons name="arrow-forward" size={19} color={C.white} /></Press><View style={styles.tinyNote}><Ionicons name="volume-medium-outline" size={15} color={C.green} /><TextLabel size={12} color={C.muted}>I can speak answers aloud when you tap the speaker.</TextLabel></View></View>
    <View style={styles.sectionHead}><TextLabel size={19} weight="750">Practice together</TextLabel><Press onPress={() => setPage('progress')}><TextLabel size={13} color={C.green} weight="700">See progress</TextLabel></Press></View><TextLabel size={13} color={C.muted} style={{ marginTop: -3, marginBottom: 12 }}>Pick a task. We’ll take it one step at a time.</TextLabel>{Object.entries(flows).map(([key, item], ix) => <Press key={key} onPress={() => { setFlowKey(key); setPage(key === 'electricity' ? 'chooseMode' : 'permission'); }} style={styles.taskRow}><View style={[styles.taskIcon, ix === 1 && { backgroundColor: C.blue }, ix === 2 && { backgroundColor: C.peach }]}><Ionicons name={item.icon} size={22} color={C.green} /></View><View style={{ flex: 1 }}><TextLabel size={15} weight="700">{item.title}</TextLabel><TextLabel size={12} color={C.muted} style={{ marginTop: 2 }}>{ix === 0 ? 'Learn to view and download a bill' : ix === 1 ? 'Explore an example service safely' : ix === 2 ? 'Try a booking from start to finish' : 'Get comfortable with app layouts'}</TextLabel></View><Ionicons name="chevron-forward" size={19} color={C.muted} /></Press>)}
    <Card style={styles.safetyCard}><View style={styles.safeShield}><Ionicons name="shield-checkmark" size={23} color={C.green} /></View><View style={{ flex: 1 }}><TextLabel size={15} weight="700">Stay safe online</TextLabel><TextLabel size={12} color={C.muted} style={{ marginTop: 2 }}>Learn to spot a suspicious message.</TextLabel></View><Press onPress={() => setPage('safety')}><Ionicons name="arrow-forward-circle" size={26} color={C.green} /></Press></Card><Press onPress={() => setPage('privacy')} style={styles.privacyLink}><Ionicons name="lock-closed-outline" size={15} color={C.muted} /><TextLabel size={12} color={C.muted}>Your privacy, explained</TextLabel></Press></Fade></ScrollView><View style={styles.tabBar}>{[['home', 'Home', 'home'], ['progress', 'Progress', 'stats-chart'], ['safety', 'Safety', 'shield-checkmark'], ['settings', 'Settings', 'settings-outline']].map(([dest, label, icon]) => <Press key={dest} onPress={() => setPage(dest === 'home' ? 'home' : dest)} style={styles.tabItem}><Ionicons name={icon} size={20} color={page === dest || (page === 'home' && dest === 'home') ? C.green : '#8E9A94'} /><TextLabel size={10} weight={page === dest || (page === 'home' && dest === 'home') ? '700' : '500'} color={page === dest || (page === 'home' && dest === 'home') ? C.green : C.muted}>{label}</TextLabel></Press>)}</View>
    {page === 'chooseMode' && <View style={styles.modalScrim}><Fade style={styles.modeSheet}><Press onPress={() => setPage('home')} style={styles.sheetClose}><Ionicons name="close" size={22} color={C.muted} /></Press><View style={styles.sheetHandle} /><TextLabel size={23} weight="750">How would you like to learn?</TextLabel><TextLabel size={14} color={C.muted} style={{ marginTop: 5 }}>Either way, you stay in control.</TextLabel><Press onPress={() => startFlow('electricity', 'learn')} style={styles.modeOption}><View style={styles.modeIcon}><Ionicons name="school-outline" size={22} color={C.green} /></View><View style={{ flex: 1 }}><TextLabel size={15} weight="700">Learn by doing</TextLabel><TextLabel size={12} color={C.muted}>You tap. I explain each step.</TextLabel></View><Ionicons name="chevron-forward" size={18} color={C.muted} /></Press><Press onPress={() => { setFlowKey('electricity'); setPage('consent'); }} style={[styles.modeOption, { marginBottom: 12 }]}><View style={[styles.modeIcon, { backgroundColor: C.blue }]}><Ionicons name="navigate-outline" size={22} color={C.green} /></View><View style={{ flex: 1 }}><TextLabel size={15} weight="700">Guided navigation</TextLabel><TextLabel size={12} color={C.muted}>I explain. You approve each step.</TextLabel></View><Ionicons name="chevron-forward" size={18} color={C.muted} /></Press><TextLabel size={11} color={C.muted} style={{ textAlign: 'center', marginBottom: 12 }}>Simulated demonstration only. No real app access.</TextLabel></Fade></View>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center', backgroundColor: C.paper }, loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  header: { height: 58, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center' }, brandMark: { width: 36, height: 36, borderRadius: 13, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }, iconButton: { width: 38, height: 38, borderRadius: 14, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 22, paddingBottom: 34 }, bottom: { padding: 22, marginTop: 'auto' }, button: { minHeight: 54, borderRadius: R.button, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, marginTop: 12 }, buttonInner: { flexDirection: 'row', gap: 9, alignItems: 'center' }, secondaryButton: { backgroundColor: C.mint }, smallButton: { minHeight: 43 }, dangerButton: { backgroundColor: C.paleRed }, card: { backgroundColor: C.white, borderRadius: R.card, padding: 17, borderWidth: 1, borderColor: '#EBECE5', shadowColor: C.shadow, shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  onboard: { flex: 1, paddingHorizontal: 28, paddingTop: 50, paddingBottom: 25, justifyContent: 'space-between', alignItems: 'center' }, orb: { width: 172, height: 172, borderRadius: 86, backgroundColor: '#EAF2E9', alignItems: 'center', justifyContent: 'center', marginBottom: 36 }, orbSmall: { width: 110, height: 110, backgroundColor: '#F9FBF6', borderRadius: 55, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#DDE9DA' }, welcomeTitle: { textAlign: 'center', marginTop: 22, lineHeight: 42 }, centerText: { textAlign: 'center', marginTop: 12 }, trustRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 23 }, languageOption: { minHeight: 70, backgroundColor: C.white, borderRadius: 18, marginBottom: 11, padding: 13, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.line, gap: 12 }, languageSelected: { borderColor: C.green, backgroundColor: '#F0F7F2' }, languageGlyph: { width: 42, height: 42, borderRadius: 15, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' },
  homeHeader: { minHeight: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }, headerBrand: { flexDirection: 'row', alignItems: 'center' }, profileButton: { width: 40, height: 40, borderRadius: 15, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }, homeScroll: { paddingHorizontal: 20, paddingBottom: 23 }, greeting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 17 }, greetingArt: { width: 76, height: 76, alignItems: 'center', justifyContent: 'center' }, artCircle: { width: 66, height: 66, borderRadius: 24, backgroundColor: '#E7F1E7', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] }, artSpark: { position: 'absolute', top: -2, right: -3, zIndex: 2 }, homeActions: { marginBottom: 23 }, voiceCard: { backgroundColor: C.deep, minHeight: 76, borderRadius: 22, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 13 }, voiceOrb: { width: 43, height: 43, borderRadius: 16, backgroundColor: '#ffffff24', alignItems: 'center', justifyContent: 'center' }, tinyNote: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 9, paddingHorizontal: 4 }, sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }, taskRow: { minHeight: 74, flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderRadius: 19, padding: 12, marginBottom: 9, gap: 12, borderWidth: 1, borderColor: '#EBECE5' }, taskIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }, safetyCard: { flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 9, padding: 14 }, safeShield: { width: 44, height: 44, borderRadius: 15, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }, privacyLink: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 15 }, tabBar: { minHeight: 63, paddingBottom: 3, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.white, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }, tabItem: { width: '24%', alignItems: 'center', gap: 2 },
  modalScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: '#152E2752', justifyContent: 'flex-end' }, modeSheet: { backgroundColor: C.paper, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 23, paddingTop: 15, paddingBottom: 29 }, sheetHandle: { width: 39, height: 4, borderRadius: 3, backgroundColor: '#D1D7D0', alignSelf: 'center', marginBottom: 17 }, sheetClose: { position: 'absolute', right: 18, top: 15, zIndex: 2, padding: 7 }, modeOption: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white, padding: 13, borderRadius: 18, marginTop: 12, minHeight: 68 }, modeIcon: { width: 42, height: 42, borderRadius: 15, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 }, progressTrack: { height: 5, backgroundColor: '#E3E7DF', borderRadius: 5, marginTop: 9, marginBottom: 14 }, progressFill: { height: 5, backgroundColor: C.green, borderRadius: 5 }, practiceBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.mint, padding: 11, borderRadius: 13 }, instruction: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, marginBottom: 15 }, stepDot: { width: 34, height: 34, borderRadius: 13, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }, audioSmall: { padding: 8 }, phoneOuter: { alignSelf: 'center', width: '86%', maxWidth: 340, borderRadius: 32, backgroundColor: '#26352F', padding: 7, paddingTop: 8 }, phoneSpeaker: { width: 44, height: 4, backgroundColor: '#76837C', borderRadius: 4, alignSelf: 'center', marginBottom: 6 }, phoneScreen: { borderRadius: 26, backgroundColor: '#FBFCF9', overflow: 'hidden', minHeight: 330 }, phoneStatus: { height: 29, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, phoneAppHead: { height: 59, backgroundColor: C.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 9, borderBottomWidth: 1, borderColor: C.line }, utilityLogo: { width: 35, height: 35, borderRadius: 12, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }, phoneContent: { minHeight: 210, padding: 15, paddingTop: 17 }, simOption: { flexDirection: 'row', alignItems: 'center', gap: 9, padding: 10, borderRadius: 14, backgroundColor: C.white, borderWidth: 1, borderColor: C.line, marginTop: 16 }, simHighlighted: { backgroundColor: '#F1F8F2', borderColor: C.green }, simIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }, simPrimary: { height: 39, borderRadius: 12, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', marginTop: 13 }, fakeInput: { borderWidth: 1, borderColor: '#CFD9CF', backgroundColor: C.white, padding: 11, borderRadius: 12, marginTop: 15 }, billIcon: { width: 51, height: 51, borderRadius: 18, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 4 }, billSummary: { marginTop: 17, padding: 13, borderRadius: 15, backgroundColor: C.white, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: C.line }, dueTag: { backgroundColor: C.mint, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 }, downloadDone: { marginTop: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, backgroundColor: C.mint, borderRadius: 10, padding: 8 }, phoneNav: { height: 24, backgroundColor: '#FBFCF9', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, phoneHomeBar: { width: 73, height: 4, borderRadius: 4, backgroundColor: '#54615A' }, stopPill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.paleRed, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 7 }, promptWrap: { marginTop: 18 }, promptGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 }, promptChip: { paddingVertical: 9, paddingHorizontal: 12, backgroundColor: C.mint, borderRadius: 14 },
  completeView: { flex: 1, padding: 24, justifyContent: 'center' }, completeOrb: { width: 92, height: 92, borderRadius: 34, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 23 }, learnCard: { flexDirection: 'row', alignItems: 'center', marginVertical: 26 },
  chatIntro: { alignItems: 'center', paddingVertical: 6 }, screenShareButton: { marginHorizontal: 16, marginBottom: 8, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, backgroundColor: C.mint }, screenShareIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }, screenAccessCard: { marginHorizontal: 14, marginBottom: 8, padding: 12 }, shareStatus: { flexDirection: 'row', alignItems: 'center', gap: 7 }, liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.green }, screenPreview: { marginTop: 9, backgroundColor: '#172822', borderRadius: 13, overflow: 'hidden' }, shareActions: { flexDirection: 'row', gap: 7 }, attachedScreen: { width: 240, height: 170, marginTop: 8, borderRadius: 12, backgroundColor: '#192A24' }, chatMessages: { padding: 16, paddingBottom: 12 }, messageRow: { flexDirection: 'row', alignItems: 'flex-end', marginVertical: 6, gap: 7 }, miniBrand: { width: 27, height: 27, borderRadius: 10, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }, bubble: { maxWidth: '82%', borderRadius: 19, padding: 13 }, assistantBubble: { backgroundColor: C.white, borderBottomLeftRadius: 6 }, userBubble: { backgroundColor: C.green, borderBottomRightRadius: 6 }, quickReplies: { flexDirection: 'row', gap: 8, paddingHorizontal: 15, paddingVertical: 8 }, quickChip: { borderWidth: 1, borderColor: '#C7DCCE', borderRadius: 14, paddingHorizontal: 11, paddingVertical: 8, backgroundColor: C.white }, inputBar: { minHeight: 62, backgroundColor: C.white, borderTopWidth: 1, borderColor: C.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8 }, micButton: { width: 39, height: 39, backgroundColor: C.mint, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, micActive: { backgroundColor: C.paleRed }, chatInput: { flex: 1, minHeight: 43, fontSize: 15, color: C.ink }, sendButton: { width: 39, height: 39, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: C.green }, langTag: { paddingHorizontal: 10, paddingVertical: 7, backgroundColor: C.mint, borderRadius: 12 },
  privacyHero: { alignItems: 'center', marginBottom: 19 }, privacyIcon: { width: 75, height: 75, borderRadius: 27, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center', marginBottom: 15 }, privacyCard: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 9, padding: 14 }, safetyHero: { marginBottom: 17 }, safetyIcon: { width: 65, height: 65, borderRadius: 24, backgroundColor: C.paleRed, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }, exampleMessage: { padding: 16, marginBottom: 8 }, messageHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 }, senderAvatar: { width: 35, height: 35, borderRadius: 13, backgroundColor: C.paleRed, alignItems: 'center', justifyContent: 'center' }, warningButton: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 15, padding: 11, backgroundColor: C.paleRed, borderRadius: 13 }, analysis: { borderTopWidth: 1, borderColor: '#EAD7D3', marginTop: 12, paddingTop: 12 },
  settingCard: { marginBottom: 11 }, settingTitle: { flexDirection: 'row', alignItems: 'center' }, settingChoices: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 13 }, settingChoice: { backgroundColor: C.paper, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 9 }, settingChoiceActive: { backgroundColor: C.green }, testSpeech: { flexDirection: 'row', gap: 3, alignItems: 'center', marginLeft: 'auto' }, statRow: { flexDirection: 'row', gap: 9, marginTop: 20 }, statCard: { flex: 1, padding: 13, alignItems: 'center' }, recommend: { marginTop: 14, flexDirection: 'row', gap: 12, alignItems: 'center' }, recommendIcon: { width: 41, height: 41, borderRadius: 15, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }, activityRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.line }, activityIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center' }
});
