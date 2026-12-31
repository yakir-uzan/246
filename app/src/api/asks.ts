import { readNextbet, readSchedules, readEvents } from '../streaming/read';
import type { Schedule } from '../streaming/schedules';
import { dayEvery, dayKey, isOld } from '../lib/day';
import { isDone, isLive, isPre } from '../lib/game';
import { loadNews, type NewsItem } from '../news/news';
import { filmOf, type Film } from '../video/film';
import { api } from './client';
import type { AthleteAnswer, Competition, Competitor, Game, GamesAnswer, SquadAnswer, Standing, StatsAnswer, TeamStat, TransferAnswer, TvNetwork } from './types';
import { have, peek, savedAt, type Ask } from './store';

export type By = 'competitors' | 'competitions';
const MIN = 60_000, HOUR = 60 * MIN;
const scheduleKey = 'public-schedules-v8';
const nextbet = { key: 'nextbet-v2', get: readNextbet, every: MIN, fresh: MIN, honest: true };

/** Every question the app asks. The screens and the loading ahead use the same ones, so what was loaded ahead is what a screen finds. */
export const ask = {
  nextbet,
  nextbetEvents: (g: Game, schedule: Schedule, url: string) => ({
    key: `nextbet-events-${g.id}-${Date.parse(g.startTime)}-${url.split('/').pop()}`,
    get: () => readEvents(g, [schedule]), every: MIN, fresh: MIN, honest: true,
  }),
  schedules: () => ({ key: scheduleKey, get: () => readSchedules(() => have(nextbet)), every: 5 * MIN, fresh: 5 * MIN }),
  events: (g: Game, data: Schedule[]) => ({
    key: `event-pages-v5-${g.id}-${Date.parse(g.startTime)}-${g.homeCompetitor.id}-${g.awayCompetitor.id}-${savedAt(scheduleKey)}`,
    get: () => readEvents(g, data), every: 2 * MIN, fresh: MIN, honest: true,
  }),
  day: (d: Date): Ask<GamesAnswer> => ({ key: dayKey(d), get: () => api.day(d), every: dayEvery, fresh: isOld(d) ? HOUR / 2 : 15_000 }),
  game: (id: number): Ask<Game | null> => ({ key: `game-${id}`, get: () => api.game(id), fresh: 15_000, every: (g) => (g && isLive(g) ? 15_000 : g && isPre(g) ? MIN : 0) }),
  gameStats: (g: Game): Ask<TeamStat[]> => ({ key: `stats-${g.id}`, get: () => api.gameStats(g.id), fresh: 15_000, every: isLive(g) ? 30_000 : undefined }),
  trends: (id: number): Ask<{ id: number; text: string }[]> => ({ key: `trends-${id}`, get: () => api.trends(id), fresh: 10 * MIN }),
  gameNews: (id: number): Ask<NewsItem[]> => ({ key: `game-news-${id}`, fresh: 5 * MIN, get: async () => {
    const a = await api.gameNews(id), from = new Map((a.newsSources ?? []).map((x) => [x.id, x.name]));
    return (a.news ?? []).map((n) => ({ source: from.get(n.sourceId ?? 0) ?? '', title: n.title, url: n.url, image: n.image ?? '', at: Date.parse(n.publishDate) }));
  } }),
  h2h: (id: number): Ask<Game | null> => ({ key: `h2h-${id}`, get: () => api.h2h(id), fresh: HOUR }),
  /** The recap, or the broadcast of a running game. */
  film: (g: Game): Ask<Film | null> => { const done = isDone(g); return { key: `video-${g.id}-${done ? 'recap' : 'live'}`, get: () => filmOf(g), honest: !done, every: (v) => (v ? 0 : done ? 10 * MIN : 3 * MIN), fresh: done ? 2 * MIN : MIN }; },
  /** When each of the two plays again. */
  nextGames: (g: Game): Ask<Game[]> => ({ key: `next-${g.id}`, honest: true, fresh: HOUR / 2, get: async () => {
    const all = await Promise.all([g.homeCompetitor.id, g.awayCompetitor.id].map(async (id) => ((await have(ask.fixtures('competitors', id))).games ?? []).filter((x) => isPre(x) && x.id !== g.id).sort((x, y) => x.startTime.localeCompare(y.startTime))[0]));
    return all.filter((x, i): x is Game => !!x && all.findIndex((y) => y?.id === x.id) === i);
  } }),
  standings: (id: number, part = 1): Ask<Standing[]> => ({ key: part > 1 ? `st-${id}-${part}` : `st-${id}`, get: () => api.standings(id, part), fresh: MIN / 2, every: (l) => (l.some((s) => s.rows?.some((r) => r.liveGameId)) ? MIN / 2 : 2 * MIN) }),
  results: (by: By, id: number): Ask<GamesAnswer> => ({ key: `${by}-res-${id}`, get: () => api.results(id, by), fresh: MIN }),
  fixtures: (by: By, id: number): Ask<GamesAnswer> => ({ key: `${by}-fix-${id}`, get: () => api.fixtures(id, by), fresh: 15_000, every: MIN }),
  team: (id: number): Ask<Competitor | null> => ({ key: `team-${id}`, get: () => api.team(id), fresh: HOUR }),
  teamStats: (id: number): Ask<StatsAnswer> => ({ key: `tstats-${id}`, get: () => api.teamStats(id), fresh: 10 * MIN }),
  squad: (id: number): Ask<SquadAnswer> => ({ key: `squad-${id}`, get: () => api.squad(id), fresh: HOUR }),
  moves: (id: number): Ask<TransferAnswer> => ({ key: `moves-${id}`, get: () => api.transfers(id), fresh: HOUR }),
  league: (id: number): Ask<Competition | null> => ({ key: `league-${id}`, get: () => api.league(id), fresh: HOUR }),
  leagueStats: (id: number): Ask<StatsAnswer> => ({ key: `lstats-${id}`, get: () => api.leagueStats(id), fresh: 10 * MIN }),
  player: (id: number): Ask<AthleteAnswer> => ({ key: `player-${id}`, get: () => api.athlete(id), fresh: 10 * MIN }),
  news: (): Ask<NewsItem[]> => ({ key: 'news', get: loadNews, every: 3 * MIN, fresh: MIN }),
  /** The day's list only says that a game is on television; the channel itself is in the game's own answer. */
  tv: (d: Date, games: Game[]): Ask<Record<string, TvNetwork[]>> | null => {
    const ids = games.filter((g) => g.hasTVNetworks).map((g) => g.id).sort((a, b) => a - b);
    return ids.length ? { key: `tv-${dayKey(d)}-${ids.length}-${ids.reduce((n, x) => (n * 31 + x) % 1e9, 7)}`, get: () => networks(ids), fresh: HOUR } : null;
  },
};
async function networks(ids: number[]): Promise<Record<string, TvNetwork[]>> {
  const out: Record<string, TvNetwork[]> = {}, left = [...ids];
  let missing = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let id = left.shift(); id !== undefined; id = left.shift()) {
      const q = { ...ask.game(id), fresh: HOUR };
      const g = await have(q, true).catch(() => peek<Game | null>(q.key));
      if (g) out[id] = g.tvNetworks ?? []; else missing++;
    }
  }));
  // Those that did arrive are kept, so the next try asks only for the missing ones.
  if (missing) throw new Error('networks');
  return out;
}
