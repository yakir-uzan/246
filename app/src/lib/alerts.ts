import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import * as TaskManager from 'expo-task-manager';
import { ask } from '../api/asks';
import { fill } from '../api/fill';
import { have } from '../api/store';
import { onPicked, picksReady } from '../store/picks';
import { eventLinks } from '../streaming/events';
import { filmOf } from '../video/film';
import { readOff, type Ring } from './bells';
import { due, mark, rings } from './due';
import { isDone, isLive } from './game';
import { setBells } from './mornings';
import { wantsRecap } from './recaps';
import { gamesChannel } from './ringer';

const TOLD = 'told-1', OFF = 'alerts-off', KINDS_OFF = 'alerts-kinds-off', TASK = 'films';
export const alertsOn = async () => (await AsyncStorage.getItem(OFF).catch(() => null)) !== '1';
export const setAlerts = (on: boolean) => { void AsyncStorage.setItem(OFF, on ? '0' : '1').then(() => Promise.all([on ? look() : undefined, plan()])).catch(() => {}); };
/** The kinds that were turned off, each by itself. */
export const kindsOff = async (): Promise<Ring[]> => readOff(await AsyncStorage.getItem(KINDS_OFF).catch(() => null));
export const setKindsOff = (l: Ring[]) => { void AsyncStorage.setItem(KINDS_OFF, JSON.stringify(l)).then(() => Promise.all([look(), plan()])).catch(() => {}); };

type N = typeof import('expo-notifications');
/** Asks only while the app is open: the phone cannot show the question when it woke the app by itself. */
const allowed = async (n: N) => (await n.getPermissionsAsync()).granted || (isOpen() && (await n.requestPermissionsAsync()).granted);
/** Sets what the phone rings by itself (the morning's list, before a game and at its start), or takes down what is off. */
async function plan(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const n = await import('expo-notifications'), on = await alertsOn(), off = await kindsOff();
    if (!on || await allowed(n)) await setBells(n, (k) => on && !off.includes(k));
  } catch { /* the next look tries again */ }
}

let busy = false;
/** Games whose recap was looked for and not found since the app was last opened. */
const missing = new Set<number>();
const isOpen = () => AppState.currentState === 'active';
/** Rings once when the official broadcast of a favourite team's game opens, and once when a recap that was chosen is up. */
async function look(): Promise<void> {
  if (busy || Platform.OS === 'web') return;
  busy = true;
  try {
    if (!(await alertsOn())) return;
    const N = await import('expo-notifications');
    if (!(await allowed(N))) return;
    const mine = await picksReady(), off = await kindsOff(), now = Date.now();
    const days = await Promise.all([new Date(now), new Date(now - 864e5)].map((d) => have(ask.day(d), true)));
    const told = JSON.parse((await AsyncStorage.getItem(TOLD)) ?? '[]') as string[];
    for (const { g, k } of due(days.flatMap((d) => d.games ?? []), (x, k) => (k === 'recap' ? wantsRecap(mine, x) : mine.favs.includes(x.homeCompetitor.id) || mine.favs.includes(x.awayCompetitor.id)), mine.games, told, (x) => (isDone(x) && !off.includes('recap') ? 'recap' : isLive(x) && !off.includes('live') ? 'live' : null), now)) {
      if (k === 'live') {
        const data = await have(ask.schedules()).catch(() => []);
        if (!eventLinks(g, data).length) continue;
        const matched = await have(ask.events(g, data)).catch(() => []);
        if (!matched.length) continue;
      } else {
        // A failed search says nothing about the recap, so only a real "not up yet" counts.
        const film = await filmOf(g).catch(() => undefined);
        if (film === null && isOpen()) missing.add(g.id);
        if (!film) continue;
      }
      told.push(mark(g.id, k));
      await AsyncStorage.setItem(TOLD, JSON.stringify(told.slice(-600)));
      if (!rings(k, isOpen(), missing.has(g.id))) continue;
      await gamesChannel(N);
      await N.scheduleNotificationAsync({ identifier: mark(g.id, k), content: { title: `${g.homeCompetitor.name} - ${g.awayCompetitor.name}`, body: k === 'live' ? 'נמצא עמוד שידור למשחק' : 'התקציר עלה לאפליקציה', data: { game: g.id } }, trigger: Platform.OS === 'android' ? { channelId: 'games' } : null });
    }
  } catch { /* the next look tries again */ } finally { busy = false; }
}
// index.ts loads this file: when the phone wakes the closed app no screen is drawn, and a task that is not defined by then is dropped.
// Works only in the installed app: Expo Go has no work in the background, so there it looks only while it is open.
if (Platform.OS !== 'web') { try { TaskManager.defineTask(TASK, async () => { await look(); await plan(); await fill(true); return 1; }); } catch { /* not available here */ } }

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
  const both = () => { void look().then(plan); };
  const soon = setTimeout(both, 6000), every = setInterval(() => { if (isOpen()) both(); }, 240_000);
  const back = AppState.addEventListener('change', (s) => { if (s === 'active') { missing.clear(); both(); } }), picked = onPicked(() => void plan());
  return () => { over = true; tap?.remove(); back.remove(); picked(); clearTimeout(soon); clearInterval(every); };
}
