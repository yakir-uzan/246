import type { Competition, Country, GamesAnswer, HistoryAnswer, WeekAnswer } from './types';
import { read } from './read';
import type { Ask } from './store';

const HOUR = 3_600_000;
export type LeagueInfo = { c: Competition; land?: Country; season?: string };
/** What only the page of a competition asks. */
export const league = {
  info: (id: number): Ask<LeagueInfo | null> => ({ key: `league-info-${id}`, fresh: HOUR, get: async () => {
    const a = await read<{ competitions?: Competition[]; countries?: Country[] }>('competitions', `competitions=${id}&withSeasons=true`), c = a.competitions?.[0];
    return c ? { c, land: a.countries?.find((x) => x.id === c.countryId), season: c.seasons?.find((x) => x.num === c.currentSeasonNum)?.name } : null;
  } }),
  history: (id: number): Ask<HistoryAnswer> => ({ key: `league-past-${id}`, fresh: 12 * HOUR, get: () => read('competitions/history', `competitions=${id}`) }),
  week: (id: number): Ask<WeekAnswer> => ({ key: `league-week-${id}`, fresh: HOUR, get: () => read('competitions/teamoftheweek', `competitions=${id}`) }),
  main: (id: number): Ask<GamesAnswer> => ({ key: `league-main-${id}`, fresh: HOUR / 60, every: HOUR / 60, get: () => read('games/featured', `competitions=${id}`) }),
};
