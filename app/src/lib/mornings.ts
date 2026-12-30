import AsyncStorage from '@react-native-async-storage/async-storage';
import { ask } from '../api/asks';
import { have, peek } from '../api/store';
import type { Game } from '../api/types';
import { picksReady } from '../store/picks';
import { isDone, isPre } from './game';
import { MORNING, mornings } from './morning';
import { gamesChannel } from './remind';

type N = typeof import('expo-notifications');
const FRESH = 3600_000, TRIED = 'try-morning-1';

async function coming(favs: number[], starred: number[]): Promise<Game[]> {
  const known = starred.filter((id) => { const g = peek<Game | null>(ask.game(id).key); return !g || !isDone(g); });
  const [teams, games] = await Promise.all([
    Promise.all(favs.map((id) => have({ ...ask.fixtures('competitors', id), fresh: FRESH }, true))),
    Promise.all(known.map((id) => have({ ...ask.game(id), fresh: FRESH }, true))),
  ]);
  return [...teams.flatMap((a) => a.games ?? []), ...games.filter((g): g is Game => !!g)].filter(isPre);
}
/** The phone keeps the coming mornings itself, so they ring without the app. When a question fails, what was set stays. */
async function plan(n: N, on: boolean): Promise<void> {
  const mine = await picksReady(), now = new Date();
  const list = on ? mornings(await coming(mine.favs, mine.games), mine.favs, mine.games, now) : [];
  const set = (await n.getAllScheduledNotificationsAsync()).map((r) => r.identifier).filter((id) => id.startsWith(MORNING));
  await Promise.all(set.filter((id) => !list.some((m) => m.id === id)).map((id) => n.cancelScheduledNotificationAsync(id)));
  if (list.length) await gamesChannel(n);
  for (const m of list) await n.scheduleNotificationAsync({ identifier: m.id, content: { title: m.title, body: m.body }, trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: m.at, channelId: 'games' } });
  // Once on each phone: the nearest list, a minute after the first open, to see that it rings while the app is closed.
  const [m] = list;
  if (!m || await AsyncStorage.getItem(TRIED)) return;
  await n.scheduleNotificationAsync({ identifier: TRIED, content: { title: `בדיקה: ${m.title.replace('היום', `ב־${m.at.getDate()}.${m.at.getMonth() + 1}`)}`, body: m.body }, trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: new Date(Date.now() + 60_000), channelId: 'games' } });
  await AsyncStorage.setItem(TRIED, '1');
}
let line: Promise<void> = Promise.resolve();
/** One at a time, so an older list never lands on a newer one. */
export const setMornings = (n: N, on: boolean): Promise<void> => (line = line.then(() => plan(n, on)).catch(() => {}));
