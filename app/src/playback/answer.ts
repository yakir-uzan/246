import type { Competitor, Game } from '../api/types.ts';
import type { Plan } from './select.ts';
import type { ContentId, FromServer, PlaybackSource } from './types.ts';

/** The words between the app and its server: a match in, sources out. Pure, tested in test/answer.test.ts. */
export type MatchAsk = { id: string; home: string[]; away: string[]; start: number; sport: string; league?: string; state: 'pre' | 'live' | 'done' };
const SPORT: Record<number, string> = { 1: 'football', 2: 'basketball' };

function names(c: Competitor): string[] {
  const all = [c.name, c.shortName, c.nameForURL?.replace(/-/g, ' ')].filter((n): n is string => !!n?.trim()).map((n) => n.trim().slice(0, 70));
  // The men's match must never be opened for the women's, also when the name does not say which it is.
  return [...new Set(all.map((n) => c.gender === 2 && !/נשים|women/i.test(n) ? `${n} women` : n))];
}
/** `null`: there is not enough to recognise the match by. */
export function askFor(g: Pick<Game, 'id' | 'sportId' | 'startTime' | 'homeCompetitor' | 'awayCompetitor' | 'competitionDisplayName'>, state: MatchAsk['state']): MatchAsk | null {
  const home = names(g.homeCompetitor), away = names(g.awayCompetitor), start = Date.parse(g.startTime), sport = SPORT[g.sportId], league = g.competitionDisplayName?.trim().slice(0, 80);
  return !home.length || !away.length || !Number.isFinite(start) || !sport ? null : { id: String(g.id), home, away, start, sport, state, ...(league ? { league } : {}) };
}

type Obj = Record<string, unknown>;
const obj = (x: unknown): Obj => (x && typeof x === 'object' && !Array.isArray(x) ? x as Obj : {});
const https = (x: unknown): x is string => { try { const u = new URL(x as string); return typeof x === 'string' && u.protocol === 'https:' && !u.username && !u.password; } catch { return false; } };
/** They would show the app as something it is not. */
const BORROWED = /^(cookie|referer|origin|user-agent|host)$/i;
function headersOf(x: unknown): Record<string, string> | null | undefined {
  if (x === undefined) return undefined;
  const all = Object.entries(obj(x));
  return all.length > 0 && all.length <= 8 && all.every(([k, v]) => /^[\w-]{1,60}$/.test(k) && !BORROWED.test(k) && typeof v === 'string' && !/[\r\n]/.test(v)) ? Object.fromEntries(all) as Record<string, string> : null;
}
function sourceOf(content: ContentId, x: unknown, now: number): PlaybackSource | null {
  const r = obj(x), s = obj(r.source), provider = r.provider, id = r.id;
  if (typeof provider !== 'string' || !/^[a-z][a-z0-9-]{0,30}$/.test(provider) || typeof id !== 'string' || !/^[\w-]{16}$/.test(id)) return null;
  const until = s.expiresAt;
  if (until !== undefined && (typeof until !== 'number' || until <= now)) return null;
  const server: FromServer = { id, name: typeof r.name === 'string' ? r.name.slice(0, 60) : provider, ...(until === undefined ? {} : { expiresAt: until as number }) }, base = { provider, content, server };
  if (s.kind === 'stream' && https(s.url) && (s.format === 'hls' || s.format === 'dash' || s.format === 'progressive')) {
    const headers = headersOf(s.headers);
    return headers === null ? null : { ...base, kind: 'stream', format: s.format, url: s.url, live: s.live !== false, ...(headers ? { headers } : {}) };
  }
  if (s.kind === 'embed' && s.player === 'youtube' && typeof s.id === 'string' && /^[\w-]{11}$/.test(s.id)) return { ...base, kind: 'embed', player: 'youtube', id: s.id };
  if (s.kind === 'embed' && s.player === 'frame' && https(s.url)) return { ...base, kind: 'page', frame: true, url: s.url };
  if (s.kind === 'page' && https(s.url)) return { ...base, kind: 'page', frame: false, url: s.url };
  return null;
}
export type Answered = { plan: Plan; status: string; asked: number; /** The first address to run out. */ until?: number };
/** The server's answer as a plan. What is not exactly right is left out, so a mistake there never reaches the player. */
export function readAnswer(content: ContentId, data: unknown, now = Date.now()): Answered {
  const d = obj(data), sources = (Array.isArray(d.sources) ? d.sources : []).slice(0, 12).flatMap((x) => sourceOf(content, x, now) ?? []), answers = Array.isArray(d.answers) ? d.answers : [];
  const signIn = answers.some((a) => obj(a).code === 'UNAUTHORIZED'), ends = sources.flatMap((s) => s.server?.expiresAt ?? []);
  return {
    plan: { sources, info: [], ...(sources.length ? {} : { empty: signIn ? 'unauthorized' as const : 'no-source' as const }) },
    status: typeof d.status === 'string' && /^[A-Z_]{2,20}$/.test(d.status) ? d.status : 'NOT_FOUND', asked: answers.length, ...(ends.length ? { until: Math.min(...ends) } : {}),
  };
}
