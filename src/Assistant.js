const copy = {
  English: {
    hello: 'Hello! I’m here to help you feel at home with your phone. What would you like to learn today?',
    bill: 'Of course. We can find your electricity bill together. Would you like to learn each step, or have me guide the simulated phone with your permission?',
    next: 'You’re doing well. Look for the button with the small green highlight. Take your time; you can ask me to explain again.',
    where: 'I’ve highlighted the place to tap on the simulated phone. It is safe to explore here; this is a practice screen.',
    why: 'This practice phone is separate from your real apps. Permission lets me guide actions inside this demonstration only.',
    again: 'Let’s take it one step at a time. Read the small note above the highlighted button, then tap it when you’re ready.',
    stop: 'Stopped. Nothing is running in the background. You can start again whenever you feel ready.',
    safety: 'A message asking for your OTP, PIN, or urgent payment may be a scam. Never share your secret codes. Let’s inspect this example together.',
    youtube: 'To open YouTube, go to your phone’s home screen and tap the YouTube app. If you can’t find it, swipe up to see all apps and use the search box. I can guide you through a practice version, or share a screen snapshot if you want help finding it on your phone.',
    screen: 'I can help with what is on your screen, but I need a screen snapshot first. Tap “Share your screen”, choose the app or tab, then tap “Add snapshot to chat”.',
    choice: 'Sure. Would you like me to teach you step by step, or guide you through a practice version?',
    generic: 'I can help with phone tasks like opening an app, finding a setting, or checking a suspicious message. What are you trying to do? If you want help with the screen in front of you, share a screen snapshot first.'
  },
  Hindi: {
    hello: 'नमस्ते! मैं आपके फ़ोन को समझने में मदद करूँगा। आज आप क्या सीखना चाहेंगे?',
    bill: 'ज़रूर। हम बिजली का बिल साथ में ढूँढ़ेंगे। क्या आप हर कदम सीखना चाहेंगे, या अनुमति देकर अभ्यास वाले फ़ोन में मेरी मदद लेना चाहेंगे?',
    next: 'आप अच्छा कर रहे हैं। हरे रंग से दिखाए गए बटन को देखें। आराम से करें; फिर से समझाने के लिए कह सकते हैं।',
    where: 'अभ्यास वाले फ़ोन में सही जगह दिखाई गई है। यह केवल सीखने का अभ्यास है।',
    why: 'यह अभ्यास वाला फ़ोन आपके असली ऐप से अलग है। अनुमति केवल इस प्रदर्शन में मार्गदर्शन के लिए है।',
    again: 'आइए एक बार में एक कदम करें। हरे बटन के ऊपर दिया गया संदेश पढ़ें, फिर तैयार होने पर दबाएँ।',
    stop: 'रोक दिया गया है। पीछे कुछ भी नहीं चल रहा। जब चाहें फिर से शुरू करें।',
    safety: 'OTP, PIN या तुरंत पैसे माँगने वाला संदेश धोखा हो सकता है। अपना गुप्त कोड कभी न बताएं।',
    youtube: 'YouTube खोलने के लिए फ़ोन की होम स्क्रीन पर जाएँ और YouTube ऐप दबाएँ। न मिले तो ऊपर स्वाइप करके ऐप की सूची और खोज बॉक्स देखें। चाहें तो मैं अभ्यास वाले फ़ोन में रास्ता दिखा सकता हूँ।',
    screen: 'आपकी स्क्रीन के बारे में बताने के लिए मुझे उसका स्क्रीनशॉट चाहिए। “Share your screen” दबाएँ, ऐप या टैब चुनें, फिर “Add snapshot to chat” दबाएँ।',
    choice: 'ज़रूर। आप हर कदम सीखना चाहेंगे, या अभ्यास वाले फ़ोन में मेरा मार्गदर्शन चाहेंगे?',
    generic: 'मैं ऐप खोलने, सेटिंग ढूँढ़ने या संदिग्ध संदेश समझने में मदद कर सकता हूँ। आप क्या करना चाहते हैं? अभी की स्क्रीन पर मदद के लिए पहले स्क्रीनशॉट साझा करें।'
  },
  Odia: {
    hello: 'ନମସ୍କାର! ଆପଣଙ୍କ ଫୋନ୍ ବୁଝିବାରେ ମୁଁ ସାହାଯ୍ୟ କରିବି। ଆଜି କଣ ଶିଖିବାକୁ ଚାହାଁନ୍ତି?',
    bill: 'ନିଶ୍ଚୟ। ଆମେ ଏକାଠି ବିଦ୍ୟୁତ୍ ବିଲ୍ ଖୋଜିବା। ପ୍ରତ୍ୟେକ ପଦକ୍ଷେପ ଶିଖିବେ, ନା ଅଭ୍ୟାସ ଫୋନ୍‌ରେ ମୋତେ ସାହାଯ୍ୟ କରିବାକୁ ଅନୁମତି ଦେବେ?',
    next: 'ଆପଣ ଭଲ କରୁଛନ୍ତି। ସବୁଜ ରଙ୍ଗରେ ଦେଖାଯାଇଥିବା ବଟନ୍‌ଟି ଦେଖନ୍ତୁ।',
    where: 'ଅଭ୍ୟାସ ଫୋନ୍‌ରେ ଠିକ୍ ସ୍ଥାନଟି ଦେଖାଇଛି।',
    why: 'ଏହା ଅଭ୍ୟାସ ଫୋନ୍, ଆପଣଙ୍କ ପ୍ରକୃତ ଆପ୍‌ଠାରୁ ଅଲଗା। ଅନୁମତି କେବଳ ଏହି ଅଭ୍ୟାସ ପାଇଁ।',
    again: 'ଆସନ୍ତୁ ଗୋଟିଏ ପରେ ଗୋଟିଏ ପଦକ୍ଷେପ କରିବା।',
    stop: 'ବନ୍ଦ କରାଗଲା। ପଛରେ କିଛି ଚାଲୁ ନାହିଁ।',
    safety: 'OTP, PIN କିମ୍ବା ତୁରନ୍ତ ଟଙ୍କା ମାଗୁଥିବା ବାର୍ତ୍ତା ଠକେଇ ହୋଇପାରେ।',
    youtube: 'YouTube ଖୋଲିବାକୁ ଫୋନର ହୋମ୍ ସ୍କ୍ରିନ୍‌କୁ ଯାଇ YouTube ଆପ୍‌କୁ ଟ୍ୟାପ୍ କରନ୍ତୁ। ନ ମିଳିଲେ ଉପରକୁ ସ୍ୱାଇପ୍ କରି ଆପ୍ ତାଲିକାରେ ଖୋଜନ୍ତୁ।',
    screen: 'ଆପଣଙ୍କ ସ୍କ୍ରିନ୍ ବିଷୟରେ କହିବାକୁ ମୋତେ ଏହାର ଏକ ଛବି ଦରକାର। “Share your screen” ଟ୍ୟାପ୍ କରନ୍ତୁ, ତାପରେ “Add snapshot to chat” ଟ୍ୟାପ୍ କରନ୍ତୁ।',
    choice: 'ନିଶ୍ଚୟ। ଆପଣ ପ୍ରତ୍ୟେକ ପଦକ୍ଷେପ ଶିଖିବେ, ନା ଅଭ୍ୟାସ ଫୋନ୍‌ରେ ମୋର ମାର୍ଗଦର୍ଶନ ଚାହାଁନ୍ତି?',
    generic: 'ଆପ୍ ଖୋଲିବା, ସେଟିଂ ଖୋଜିବା କିମ୍ବା ସନ୍ଦେହଜନକ ବାର୍ତ୍ତା ବୁଝିବାରେ ମୁଁ ସାହାଯ୍ୟ କରିପାରିବି। ଆପଣ କଣ କରିବାକୁ ଚାହାଁନ୍ତି?'
  }
};

export function assistantReply(language, key) { return (copy[language] || copy.English)[key] || copy.English[key] || 'I can help you learn this step by step.'; }
export function isScreenQuestion(input) {
  return /what.{0,20}(on|in|showing).{0,15}screen|screen.{0,20}(show|display|say)|what do you see|read.{0,15}screen|screen पर|स्क्रीन|ପରଦା/i.test(input);
}

export function isModeChoicePending(history = []) {
  const lastAssistant = [...history].reverse().find((message) => message.from === 'assistant')?.text || '';
  return /would you like.{0,100}(learn|guide)|teach you step by step.{0,100}guide|क्या आप हर कदम|ପ୍ରତ୍ୟେକ ପଦକ୍ଷେପ/i.test(lastAssistant);
}

export function classifyRequest(input, language, history = []) {
  const q = input.toLowerCase();
  if (isScreenQuestion(q)) return assistantReply(language, 'screen');
  if (/stop|रोक|ବନ୍ଦ/.test(q)) return assistantReply(language, 'stop');
  if (/^(yes|yeah|yep|ok|okay|sure|haan|han|हाँ|हां|ହଁ)[.! ]*$/i.test(q) && isModeChoicePending(history)) return language === 'Hindi' ? 'ठीक है। अब नीचे से “हर कदम सीखें” या “मार्गदर्शन लें” चुनें।' : language === 'Odia' ? 'ଠିକ୍ ଅଛି। ତଳୁ “ପ୍ରତ୍ୟେକ ପଦକ୍ଷେପ ଶିଖନ୍ତୁ” କିମ୍ବା “ମାର୍ଗଦର୍ଶନ ନିଅନ୍ତୁ” ବାଛନ୍ତୁ।' : 'Great. Choose “Learn by doing” or “Guided navigation” below and we’ll start.';
  if (/electric|bill|बिल|ବିଲ୍/.test(q)) return assistantReply(language, 'bill');
  if (/scam|link|suspicious|otp|धोख|ठगी|ଠକେଇ/.test(q)) return assistantReply(language, 'safety');
  if (/where|कहाँ|କେଉଁଠି/.test(q)) return assistantReply(language, 'where');
  if (/youtube|यूट्यूब|ୟୁଟ୍ୟୁବ/.test(q)) return assistantReply(language, 'youtube');
  if (/what next|next step|अब क्या|ପରେ କଣ/i.test(q)) return assistantReply(language, 'next');
  return assistantReply(language, 'generic');
}

export function screenContextReply(language, { platform, sharing, snapshot }) {
  if (platform === 'web') {
    if (sharing && !snapshot) {
      if (language === 'Hindi') return assistantReply(language, 'screen') + ' लाइव प्रीव्यू आपके डिवाइस पर रहता है। तैयार होने पर snapshot जोड़ें।';
      if (language === 'Odia') return assistantReply(language, 'screen') + ' ଲାଇଭ୍ ପ୍ରିଭ୍ୟୁ ଆପଣଙ୍କ ଡିଭାଇସ୍‌ରେ ରହେ। ପ୍ରସ୍ତୁତ ହେଲେ ଏକ ଛବି ଯୋଡ଼ନ୍ତୁ।';
      return assistantReply(language, 'screen') + ' The live preview stays on your device; add a snapshot when you are ready.';
    }
    if (language === 'Hindi') return assistantReply(language, 'screen') + ' AI विश्लेषण के लिए तस्वीर भेजने से पहले अलग अनुमति ज़रूरी है।';
    if (language === 'Odia') return assistantReply(language, 'screen') + ' AI ବିଶ୍ଳେଷଣ ପାଇଁ ଛବି ପଠାଇବା ପୂର୍ବରୁ ଅଲଗା ଅନୁମତି ଦରକାର।';
    return assistantReply(language, 'screen') + ' Turn on Live screen coaching to let the configured AI service follow the shared screen.';
  }
  if (language === 'Hindi') return 'इस मोबाइल बिल्ड में मैं स्क्रीन को लाइव पढ़ नहीं सकता। स्क्रीन रिकॉर्डिंग आपके डिवाइस पर रहती है। आप स्क्रीन पर दिख रहा टेक्स्ट या बटन बता दें, मैं मदद करूँगा।';
  if (language === 'Odia') return 'ଏହି ମୋବାଇଲ୍ ବିଲ୍ଡରେ ମୁଁ ସ୍କ୍ରିନ୍‌କୁ ସିଧାସଳଖ ପଢ଼ିପାରିବି ନାହିଁ। ରେକର୍ଡିଂ ଆପଣଙ୍କ ଡିଭାଇସ୍‌ରେ ରହେ। ସ୍କ୍ରିନ୍‌ରେ ଥିବା ଲେଖା କିମ୍ବା ବଟନ୍‌ଟି କହନ୍ତୁ, ମୁଁ ସାହାଯ୍ୟ କରିବି।';
  return 'I can’t inspect a live screen in this mobile build yet. Screen recording stays on your device. Tell me the text or button you see and I’ll help.';
}
