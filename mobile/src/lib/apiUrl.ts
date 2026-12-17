import Constants from 'expo-constants';
import { Platform } from 'react-native';

const API_PORT = 4000;

/**
 * Release builds (APK / store) must be given the hosted API with EXPO_PUBLIC_API_URL. In development the
 * API runs on the same machine as the Expo dev server, so its LAN address is reused.
 */
function resolveApiUrl() {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL.replace(/\/+$/, '');
  if (!__DEV__) throw new Error('EXPO_PUBLIC_API_URL is not set for this release build (the ApiUrl output of sam deploy)');
  return `http://${devHost()}:${API_PORT}/api`;
}

/** The machine running the dev servers, as this device can reach it. */
export function devHost() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.hostname;
  return Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
}

export const API_URL = resolveApiUrl();
