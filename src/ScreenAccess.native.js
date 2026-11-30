import {
  addScreenRecordingListener,
  requestScreenRecordingConsent,
  startGlobalRecording,
  stopGlobalRecording,
} from 'react-native-nitro-screen-recorder';

export async function startScreenAccess(onError) {
  const approved = await requestScreenRecordingConsent();
  if (!approved) return false;
  startGlobalRecording({
    options: { enableMic: false, usePreparedConsent: true },
    onRecordingError: onError,
  });
  return true;
}

export async function stopScreenAccess() {
  const recording = await stopGlobalRecording({ settledTimeMs: 900 });
  return recording?.path || null;
}

export function subscribeScreenAccess(onChange) {
  return addScreenRecordingListener({
    listener: (event) => {
      if (event.type === 'global') onChange(event.reason === 'began');
    },
  });
}
