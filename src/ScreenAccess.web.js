export async function startScreenAccess() {
  if (!globalThis.navigator?.mediaDevices?.getDisplayMedia) {
    throw new Error('Screen sharing is unavailable in this browser. Try Chrome or Edge on desktop.');
  }
  return globalThis.navigator.mediaDevices.getDisplayMedia({
    video: { frameRate: 10 },
    audio: false,
  });
}

export async function stopScreenAccess(stream) {
  stream?.getTracks?.().forEach((track) => track.stop());
  return null;
}

export function subscribeScreenAccess() {
  return () => {};
}
