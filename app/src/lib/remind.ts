import { LogBox, Platform } from 'react-native';
import type { Game } from '../api/types';

LogBox.ignoreLogs([/expo-notifications/]);
/** Every ring of the app comes through this one channel. */
export async function gamesChannel(N: typeof import('expo-notifications')): Promise<void> {
  if (Platform.OS === 'android') await N.setNotificationChannelAsync('games', { name: 'משחקים', importance: N.AndroidImportance.HIGH });
}
/** A starred game rings on the phone ten minutes before it starts; removing the star removes it. Silent when it cannot. */
export async function remind(g: Game, on: boolean): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const N = await import('expo-notifications');
    const identifier = `game-${g.id}`;
    await N.cancelScheduledNotificationAsync(identifier);
    const at = Date.parse(g.startTime) - 600_000;
    if (!on || at < Date.now() || !(await N.requestPermissionsAsync()).granted) return;
    await gamesChannel(N);
    await N.scheduleNotificationAsync({ identifier, content: { title: `${g.homeCompetitor.name} - ${g.awayCompetitor.name}`, body: 'מתחיל בעוד 10 דקות', data: { game: g.id } }, trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'games' } });
  } catch { /* not available here */ }
}
