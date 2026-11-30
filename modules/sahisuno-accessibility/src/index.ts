import { Platform } from 'react-native';
import { requireNativeModule } from 'expo-modules-core';

type ScreenSnapshot = { text: string; image: string | null; app: string | null };
type SahiSunoAccessibilityNative = {
  isEnabled(): boolean;
  openSettings(): Promise<void>;
  getSnapshot(): Promise<ScreenSnapshot>;
  consumeHandoff(): Promise<ScreenSnapshot | null>;
  isBubbleEnabled(): boolean;
  setBubbleEnabled(enabled: boolean): void;
};

export default Platform.OS === 'android'
  ? requireNativeModule<SahiSunoAccessibilityNative>('SahiSunoAccessibility')
  : null;
