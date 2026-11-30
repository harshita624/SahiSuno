chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'toggle-microphone') return;
  chrome.runtime.sendMessage({ type: 'sahisuno-toggle-microphone' }).catch(() => {});
});

