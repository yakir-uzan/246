import type { Next } from './morning';

/** What can ring, in the order of a game day. */
export const KINDS = ['morning', 'before', 'start', 'live', 'recap'] as const;
export type Ring = (typeof KINDS)[number];
export type Bell = { id: string; at: Date; game: number; title: string; body: string };
/** The names the phone keeps them by. */
export const BEFORE = 'game-', START = 'start-';
const DAYS = 7, MOST = 60, EARLY = 10 * 60_000;

/** Ten minutes before, and at the start, of every coming game of a favourite team or a starred one. The phone keeps them, so they ring without the app. */
export function bells(games: Next[], favs: number[], starred: number[], on: (k: Ring) => boolean, now: Date): Bell[] {
  const from = now.getTime(), mine = [...new Map(games.map((g) => [g.id, g])).values()].filter((g) => favs.includes(g.homeCompetitor.id) || favs.includes(g.awayCompetitor.id) || starred.includes(g.id));
  return mine.flatMap((g) => {
    const t = Date.parse(g.startTime), one = { game: g.id, title: `${g.homeCompetitor.name} - ${g.awayCompetitor.name}` };
    return [...(on('before') ? [{ ...one, id: `${BEFORE}${g.id}`, at: new Date(t - EARLY), body: 'מתחיל בעוד 10 דקות' }] : []), ...(on('start') ? [{ ...one, id: `${START}${g.id}`, at: new Date(t), body: 'המשחק מתחיל' }] : [])];
  }).filter((b) => b.at.getTime() > from && b.at.getTime() < from + DAYS * 864e5).sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MOST);
}
/** Reads what was turned off; anything unknown is dropped. */
export const readOff = (t: string | null): Ring[] => { try { const l: unknown = JSON.parse(t ?? '[]'); return Array.isArray(l) ? KINDS.filter((k) => l.includes(k)) : []; } catch { return []; } };
