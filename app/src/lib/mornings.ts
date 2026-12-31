import { ask } from '../api/asks';
import { have, peek } from '../api/store';
import type { Game } from '../api/types';
import { picksReady } from '../store/picks';
import { BEFORE, bells, START, type Ring } from './bells';
import { isDone, isPre } from './game';
import { MORNING, mornings } from './morning';
import { gamesChannel } from './ringer';

type N = typeof import('expo-notifications');
const FRESH = 3600_000;

async function coming(favs: number[], starred: number[]): Promise<Game[]> {
  const known = starred.filter((id) => { const g = peek<Game | null>(ask.game(id).key); return !g || !isDone(g); });
  const [teams, games] = await Promise.all([
    Promise.all(favs.map((id) => have({ ...ask.fixtures('competitors', id), fresh: FRESH }, true))),
    Promise.all(known.map((id) => have({ ...ask.game(id), fresh: FRESH }, true))),
  ]);
  return [...teams.flatMap((a) => a.games ?? []), ...games.filter((g): g is Game => !!g)].filter(isPre);
}
/** The phone keeps the coming mornings and games itself, so they ring without the app. When a question fails, what was set stays. */
async function plan(n: N, on: (k: Ring) => boolean): Promise<void> {
  const mine = await picksReady(), now = new Date();
  const games = on('morning') || on('before') || on('start') ? await coming(mine.favs, mine.games) : [];
  const list: { id: string; at: Date; title: string; body: string; game?: number }[] = [...(on('morning') ? mornings(games, mine.favs, mine.games, now) : []), ...bells(games, mine.favs, mine.games, on, now)];
  const set = (await n.getAllScheduledNotificationsAsync()).map((r) => r.identifier).filter((id) => [MORNING, BEFORE, START].some((p) => id.startsWith(p)));
  await Promise.all(set.filter((id) => !list.some((m) => m.id === id)).map((id) => n.cancelScheduledNotificationAsync(id)));
  if (list.length) await gamesChannel(n);
  for (const m of list) await n.scheduleNotificationAsync({ identifier: m.id, content: { title: m.title, body: m.body, data: m.game ? { game: m.game } : {} }, trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: m.at, channelId: 'games' } });
}
let line: Promise<void> = Promise.resolve();
/** One at a time, so an older list never lands on a newer one. */
export const setBells = (n: N, on: (k: Ring) => boolean): Promise<void> => (line = line.then(() => plan(n, on)).catch(() => {}));
