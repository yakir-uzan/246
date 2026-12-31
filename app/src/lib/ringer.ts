import { LogBox, Platform } from 'react-native';

LogBox.ignoreLogs([/expo-notifications/]);
/** Every ring of the app comes through this one channel. */
export async function gamesChannel(N: typeof import('expo-notifications')): Promise<void> {
  if (Platform.OS === 'android') await N.setNotificationChannelAsync('games', { name: 'משחקים', importance: N.AndroidImportance.HIGH });
}
