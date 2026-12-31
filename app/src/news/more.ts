import { useSyncExternalStore } from 'react';
import { ask } from '../api/asks';
import { read } from '../api/read';
import { have, type Ask } from '../api/store';
import type { Game, TransferAnswer } from '../api/types';
import { isMine } from '../data/home';
import { addDays, dayKey } from '../lib/day';
import { isDone } from '../lib/game';
import { latest } from '../lib/moves';
import type { Picks } from '../store/picks';
import type { Film } from '../video/film';
import { pool } from './news';

const MIN = 60_000, MOST = 60;
export type Highlight = { g: Game; film: Film };
const ids = (l: { id: number }[]) => l.map((x) => x.id).sort((a, b) => a - b).join(',');

/** What the running search has found until now, so the first recaps are on the screen long before the last one is looked for. */
let soFar: Highlight[] = [];
const ears = new Set<() => void>();
const found = (l: Highlight[]) => { soFar = l; ears.forEach((f) => f()); };
export const useFound = () => useSyncExternalStore((f) => { ears.add(f); return () => { ears.delete(f); }; }, () => soFar, () => soFar);

/** What stands beside the news, by what Yakir follows. */
export const more = {
  /** The recaps that are up, of my finished games of the last three days, newest first. */
  highlights: (p: Picks): Ask<Highlight[]> => ({ key: `highlights-${dayKey(new Date())}-${ids(p.teams)}-${ids(p.leagues)}`, every: 5 * MIN, fresh: 2 * MIN, get: async () => {
    const mine = isMine(p), leagues = new Set(p.leagues.map((l) => l.id));
    const days = await Promise.all([0, -1, -2].map((n) => have(ask.day(addDays(new Date(), n)), true)));
    const all = new Map(days.flatMap((d) => d.games ?? []).filter((g) => isDone(g) && (mine(g) || leagues.has(g.competitionId))).map((g) => [g.id, g]));
    const games = [...all.values()].sort((a, b) => b.startTime.localeCompare(a.startTime)).slice(0, MOST);
    let down = 0;
    const films = new Map<number, Film>(), list = () => games.flatMap((g) => { const film = films.get(g.id); return film ? [{ g, film }] : []; });
    found([]);
    await pool(games, 4, async (g) => {
      const film = await have(ask.film(g), true).catch((e: unknown) => { down++; throw e; });
      if (film) { films.set(g.id, film); found(list()); }
    });
    if (games.length && down === games.length) throw new Error('highlights');
    return list();
  } }),
  /** The latest moves in my leagues. */
  moves: (p: Picks): Ask<ReturnType<typeof latest>> | null => (p.leagues.length ? { key: `moves-of-${ids(p.leagues)}`, every: 30 * MIN, fresh: 10 * MIN, get: async () => latest(await read<TransferAnswer>('transfers', `competitions=${ids(p.leagues)}`), Date.now()) } : null),
};
