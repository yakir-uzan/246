import type { Game } from '../api/types';
import { clean, names, OFFICIAL, pickLive, type Video } from '../video/pick.ts';

export type Source = { label: string; quality?: string; language?: string } & (
  { kind: 'youtube'; id: string } | { kind: 'hls' | 'dash' | 'progressive'; url: string }
);
export const keyOf = (s: Source) => s.kind === 'youtube' ? s.id : s.url;
export type Provider = {
  id: string; enabled: boolean; sports: number[]; priority: number; hosts: string[];
  timeout: number; interval: number;
  find: (game: Game, timeout: number) => Promise<Source[]>;
};

export function safe(s: Source, hosts: string[]) {
  if (s.kind === 'youtube') return /^[a-zA-Z0-9_-]{11}$/.test(s.id);
  if (!['hls', 'dash', 'progressive'].includes(s.kind) || !s.url.startsWith('https://')) return false;
  try {
    const u = new URL(s.url);
    return !u.username && !u.password && !u.port && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(u.hostname)
      && !/\.(local|internal|localhost)$/.test(u.hostname) && hosts.includes(u.hostname);
  } catch { return false; }
}

const excluded = /נשים|נערות|נוער|נערים|ילדים|נדחה|בוטל|הופסק|postponed|cancelled|abandoned|women|girls|youth|junior|under[- ]?\d|\bu[- ]?\d{2}\b/i;
export const eligible = (g: Game) => g.statusGroup === 3 && g.homeCompetitor.id !== g.awayCompetitor.id &&
  !excluded.test([g.competitionDisplayName, g.statusText, g.homeCompetitor.name, g.awayCompetitor.name].join(' '));

/** YouTube supplies no shared event id. Require two distinct, unambiguous names and a live badge. */
export function resolve(g: Game, list: Video[], now = Date.now()): Source[] {
  const start = Date.parse(g.startTime);
  if (!eligible(g) || !Number.isFinite(start) || now < start - 30 * 60000 || now > start + 6 * 3600000) return [];
  const side = (c: Game['homeCompetitor']) => ({ name: c.name, short: c.shortName, url: c.nameForURL });
  const match = { home: side(g.homeCompetitor), away: side(g.awayCompetitor), start, basket: g.sportId === 2 };
  // Avoid shortened city-only aliases such as Manchester for Manchester United.
  const aliases = (c: typeof match.home) => names(c, false).map(clean).filter(alias =>
    !c.url || !c.url.startsWith(alias.trim() + '-') || !/-(united|city|town|wanderers)$/.test(c.url));
  const home = aliases(match.home), away = aliases(match.away);
  return list.filter(v => {
    if (!/^[a-zA-Z0-9_-]{11}$/.test(v.id)) return false;
    if (!Object.hasOwn(OFFICIAL, v.ownerId) || !pickLive([v], match)) return false;
    if (excluded.test(v.title) || /highlights|replay|radio|audio only|תקציר|שידור חוזר|תגובות|סיכום/i.test(v.title)) return false;
    const context = v.title + ' ' + OFFICIAL[v.ownerId];
    if (match.basket ? /כדורגל|football|soccer|premier league/i.test(context) : /כדורסל|basketball|nba|euroleague/i.test(context)) return false;
    const title = clean(v.title);
    return home.some(h => !away.includes(h) && title.includes(h) && away.some(a =>
      !home.includes(a) && title.replace(h, ' ').includes(a)));
  }).map(v => ({ kind: 'youtube', id: v.id, label: OFFICIAL[v.ownerId]! }));
}

export async function discover(game: Game, providers: Provider[]): Promise<Source[]> {
  if (!eligible(game)) return [];
  const active = providers.filter(p => p.enabled && p.sports.includes(game.sportId)).sort((a,b) => a.priority - b.priority);
  const results = await Promise.allSettled(active.map(async p => (await p.find(game, p.timeout)).filter(s => safe(s, p.hosts))));
  if (active.length && results.every(r => r.status === 'rejected')) throw new Error('No provider responded');
  const unique = new Map<string, Source>();
  for (const r of results) if (r.status === 'fulfilled') {
    for (const s of r.value) if (!unique.has(keyOf(s))) unique.set(keyOf(s), s);
  }
  return [...unique.values()];
}

export type Session = { current: Source; tried: string[]; attempt: number };
export const select = (current: Source): Session => ({ current, tried: [], attempt: 0 });
export const delays = [2000, 5000];
export function recover(session: Session, options: Source[]): Session | null {
  if (session.attempt < delays.length) return { ...session, attempt: session.attempt + 1 };
  const tried = [...session.tried, keyOf(session.current)];
  const next = options.find(s => !tried.includes(keyOf(s)));
  return next ? { ...select(next), tried } : null;
}
