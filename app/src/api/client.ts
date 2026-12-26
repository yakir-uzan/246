import type { AthleteAnswer, Competition, Competitor, Game, GamesAnswer, SearchAnswer, SquadAnswer, Standing, StatsAnswer, TeamStat, TransferAnswer } from './types';
import { inHebrew } from './words';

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
      if (r.ok || i > 0 || r.status < 500) { if (!r.ok) throw new ApiError(String(r.status)); return r; }
    } catch (e) {
      if (i > 0 || e instanceof ApiError) throw e;
    } finally { clearTimeout(timer); }
    await new Promise((r) => setTimeout(r, 600));
  }
}

async function get<A>(path: string, query: string): Promise<A> {
  const text = await (await load(`${HOST}/web/${path}/?${BASE}&${query}`)).text();
  return (text ? JSON.parse(inHebrew(text)) : {}) as A;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const apiDay = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;

export const api = {
  day: (d: Date) => get<GamesAnswer>('games/allscores', `sports=1,2&startDate=${apiDay(d)}&endDate=${apiDay(d)}&showOdds=false`),
  game: async (id: number) => (await get<{ game?: Game }>('game', `gameId=${id}`)).game ?? null,
  gameStats: async (id: number) => (await get<{ statistics?: TeamStat[] }>('game/stats', `games=${id}`)).statistics ?? [],
  h2h: async (id: number) => (await get<{ game?: Game }>('games/h2h', `gameId=${id}`)).game ?? null,
  standings: async (id: number) => (await get<{ standings?: Standing[] }>('standings', `competitions=${id}`)).standings ?? [],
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
const pic = (kind: string, id: number, px: number) => `${IMG}/f_webp,w_${px},h_${px},c_limit,q_auto:eco,dpr_1,d_${kind}:default.png/v5/${kind}/${id}`;
export const teamPic = (id: number, px = 120) => pic('Competitors', id, px);
export const leaguePic = (id: number, px = 120) => pic('Competitions', id, px);
/** A country's round flag. */
export const flagPic = (id: number, px = 120) => `${IMG}/f_webp,w_${px},h_${px},c_limit,q_auto:eco,dpr_1/v5/Countries/round/${id}`;
export const facePic = (id: number, px = 140) => `${IMG}/f_webp,w_${px},h_${px},c_thumb,g_face,q_auto:eco,d_Athletes:default.png/v5/Athletes/${id}`;
