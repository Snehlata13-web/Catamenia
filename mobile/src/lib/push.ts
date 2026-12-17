import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { api } from './api';

/**
 * Registers this phone for the morning and period reminders the backend sends through Expo push.
 * Push needs a real build with an EAS project id (not the web app or Expo Go on Android), so
 * anywhere else this quietly does nothing.
 */
export async function registerForReminders() {
  if (Platform.OS === 'web') return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) return;
  try {
    const Notifications = await import('expo-notifications');
    if (Platform.OS === 'android') {
      // Android 13+ only shows the permission prompt once a channel exists.
      await Notifications.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
    }
    const current = await Notifications.getPermissionsAsync();
    const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
    if (!permission.granted) return;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api.savePushToken(token);
  } catch (error) {
    console.warn('Could not register for reminders', error);
  }
}
