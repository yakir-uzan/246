import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import * as TaskManager from 'expo-task-manager';
import { ask } from '../api/asks';
import { fill } from '../api/fill';
import { ageOf, have } from '../api/store';
import { picksReady } from '../store/picks';
import { eventLinks, hasInlineBroadcast } from '../streaming/events';
import { filmOf } from '../video/film';
import { due, mark } from './due';
import { isDone, isLive } from './game';
import { gamesChannel } from './remind';

const TOLD = 'told-1', OFF = 'alerts-off', TASK = 'films';
export const alertsOn = async () => (await AsyncStorage.getItem(OFF).catch(() => null)) !== '1';
export const setAlerts = (on: boolean) => { void AsyncStorage.setItem(OFF, on ? '0' : '1').then(() => (on ? look() : undefined)).catch(() => {}); };

let busy = false;
/** Rings once for each game of a favourite team when its official broadcast opens, and once when its recap is up. */
async function look(): Promise<void> {
  if (busy || Platform.OS === 'web') return;
  busy = true;
  try {
    if (!(await alertsOn())) return;
    const N = await import('expo-notifications');
    if (!(await N.requestPermissionsAsync()).granted) return;
    const mine = await picksReady(), now = Date.now();
    const days = await Promise.all([new Date(now), new Date(now - 864e5)].map((d) => have(ask.day(d), true)));
    const told = JSON.parse((await AsyncStorage.getItem(TOLD)) ?? '[]') as string[];
    for (const { g, k } of due(days.flatMap((d) => d.games ?? []), mine.favs, mine.games, told, (x) => (isDone(x) ? 'recap' : isLive(x) ? 'live' : null), now)) {
      if (k === 'live') {
        const primary = await have(ask.nextbet).catch(() => undefined);
        const direct = primary && ageOf(ask.nextbet.key) < 2 * ask.nextbet.fresh ? eventLinks(g, [primary])[0] : undefined;
        let ready = !!primary && !!direct &&
          await hasInlineBroadcast([direct], () => have(ask.nextbetEvents(g, primary, direct.url)));
        if (!ready) {
          const q = ask.schedules(), data = await have(q).catch(() => []);
          if (ageOf(q.key) >= 2 * q.fresh) continue;
          const rest = data.filter(s => s.page !== '1nextbet7.tv' &&
            (!direct || !s.entries.some(e => e.feed === direct.url)));
          ready = await hasInlineBroadcast(eventLinks(g, rest), () => have(ask.events(g, rest)));
        }
        if (!ready) continue;
      } else if (!await filmOf(g).catch(() => null)) continue;
      told.push(mark(g.id, k));
      await AsyncStorage.setItem(TOLD, JSON.stringify(told.slice(-200)));
      await gamesChannel(N);
      await N.scheduleNotificationAsync({ identifier: mark(g.id, k), content: { title: `${g.homeCompetitor.name} - ${g.awayCompetitor.name}`, body: k === 'live' ? 'נמצא מקור מתאים לנגן, הניגון טרם אומת' : 'התקציר עלה לאפליקציה', data: { game: g.id } }, trigger: Platform.OS === 'android' ? { channelId: 'games' } : null });
    }
  } catch { /* the next look tries again */ } finally { busy = false; }
}
// Works only in the installed app: Expo Go has no work in the background, so there it looks only while it is open.
if (Platform.OS !== 'web') { try { TaskManager.defineTask(TASK, async () => { await look(); await fill(true); return 1; }); } catch { /* not available here */ } }

export function startAlerts(): () => void {
  if (Platform.OS === 'web') return () => {};
  let tap: { remove: () => void } | undefined, over = false;
  const open = (data?: Record<string, unknown>) => { const id = Number(data?.game); if (Number.isInteger(id) && id > 0) router.push(`/match/${id}`); };
  void (async () => {
    const N = await import('expo-notifications');
    N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
    if (over) return;
    tap = N.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data));
    const first = N.getLastNotificationResponse();
    if (first) { N.clearLastNotificationResponse(); open(first.notification.request.content.data); }
    const B = await import('expo-background-task');
    if ((await B.getStatusAsync()) === B.BackgroundTaskStatus.Available) await B.registerTaskAsync(TASK, { minimumInterval: 15 });
  })().catch(() => {});
  const soon = setTimeout(() => void look(), 6000), every = setInterval(() => { if (AppState.currentState === 'active') void look(); }, 240_000);
  const back = AppState.addEventListener('change', (s) => { if (s === 'active') void look(); });
  return () => { over = true; tap?.remove(); back.remove(); clearTimeout(soon); clearInterval(every); };
}
