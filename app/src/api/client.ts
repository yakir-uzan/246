import type { AthleteAnswer, Competition, Competitor, Game, GamesAnswer, NewsAnswer, SearchAnswer, SquadAnswer, Standing, StatsAnswer, TeamStat, TransferAnswer } from './types';
import { inHebrew } from './words.ts';

const HOST = 'https://webws.365scores.com';
const BASE = 'appTypeId=5&langId=2&timezoneName=Asia/Jerusalem&userCountryId=6';

export class ApiError extends Error {}

/** Every request in the app goes through here: a time limit, one retry, and a clear error. */
export async function load(url: string, init?: RequestInit, ms = 12000): Promise<Response> {
  for (let i = 0; ; i++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), ms);
    try {
      const r = await fetch(url, { ...init, signal: ctl.signal });
      if (r.ok || i > 0 || (r.status < 500 && r.status !== 429)) { if (!r.ok) throw new ApiError(String(r.status)); return r; }
    } catch (e) {
      if (i > 0 || e instanceof ApiError) throw e;
    } finally { clearTimeout(timer); }
    await new Promise((r) => setTimeout(r, 900));
  }
}

async function get<A>(path: string, query: string): Promise<A> {
  const text = await (await load(`${HOST}/web/${path}/?${BASE}&${query}`)).text();
  return (text ? JSON.parse(inHebrew(text)) : {}) as A;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const apiDay = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

export const api = {
  day: (d: Date) => get<GamesAnswer>('games/allscores', `startDate=${apiDay(d)}&endDate=${apiDay(d)}&showOdds=false`),
  game: async (id: number) => (await get<{ game?: Game }>('game', `gameId=${id}`)).game ?? null,
  gameStats: async (id: number) => (await get<{ statistics?: TeamStat[] }>('game/stats', `games=${id}`)).statistics ?? [],
  trends: async (id: number) => (await get<{ trends?: { id: number; text: string }[] }>('trends', `games=${id}&topTrends=true`)).trends ?? [],
  gameNews: (id: number) => get<NewsAnswer>('news', `games=${id}`),
  h2h: async (id: number) => (await get<{ game?: Game }>('games/h2h', `gameId=${id}`)).game ?? null,
  /** part: the whole table, or only the home (2) or away (3) games. */
  standings: async (id: number, part = 1) => (await get<{ standings?: Standing[] }>('standings', `competitions=${id}&live=true${part > 1 ? `&type=${part}` : ''}`)).standings ?? [],
  athlete: (id: number) => get<AthleteAnswer>('athletes', `athletes=${id}&fullDetails=true`),
  team: async (id: number) => (await get<{ competitors?: Competitor[] }>('competitors', `competitors=${id}`)).competitors?.[0] ?? null,
  squad: (id: number) => get<SquadAnswer>('squads', `competitors=${id}`),
  results: (id: number, by: 'competitors' | 'competitions' = 'competitors') => get<GamesAnswer>('games/results', `${by}=${id}`),
  fixtures: (ids: number | number[], by: 'competitors' | 'competitions' = 'competitors') => get<GamesAnswer>('games/fixtures', `${by}=${ids}`),
  teamStats: (id: number) => get<StatsAnswer>('stats', `competitors=${id}`),
  transfers: (id: number) => get<TransferAnswer>('transfers', `competitors=${id}`),
  league: async (id: number) => (await get<{ competitions?: Competition[] }>('competitions', `competitions=${id}`)).competitions?.[0] ?? null,
  leagueStats: (id: number) => get<StatsAnswer>('stats', `competitions=${id}`),
  search: (q: string) => get<SearchAnswer>('search', `query=${encodeURIComponent(q)}&filter=all`),
  /** The next or previous page of a results list; the path comes from the previous answer, so only our own host is ever called. */
  page: async (path: string): Promise<GamesAnswer> => (path.startsWith('/web/games/') ? (await load(HOST + path)).json() : {}),
};

const IMG = 'https://imagecache.365scores.com/image/upload';
/* One size of each picture for the whole app, so what was loaded once serves every screen. */
const MARK = 'f_webp,w_180,h_180,c_limit,q_auto:eco,dpr_1';
export const teamPic = (id: number) => `${IMG}/${MARK},d_Competitors:default.png/v5/Competitors/${id}`;
/** A competition without a mark of its own shows its country's flag, as in 365. */
export const leaguePic = (id: number, land?: number) => `${IMG}/${MARK}${land ? `,d_Countries:Round:${land}.png` : ''}/v5/Competitions/${id}`;
/** A country's round flag. */
export const flagPic = (id: number) => `${IMG}/${MARK}/v5/Countries/round/${id}`;
/** Head and shoulders, so the shirt is seen. */
export const facePic = (id: number) => `${IMG}/f_webp,w_200,h_200,c_thumb,g_face,z_0.65,q_auto:eco,d_Athletes:default.png/v5/Athletes/${id}`;
