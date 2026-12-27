import type { Competition, Game, GamesAnswer } from '../api/types';
import type { Picks } from '../store/picks';
import { isDone, isLive, ISRAEL } from '../lib/game';

export type Group = { k: string; /** With the stage, when all its games are of one. */ name: string; c: Competition; country: string; games: Game[] };
export type Section = { title: string; live?: boolean; big?: boolean; groups: Group[] };
export type Filter = { live: boolean; text: string };

const norm = (s: string) => s.toLowerCase().replace(/["'׳״`]/g, '').trim();
export function keep(g: Game, f: Filter): boolean {
  if (f.live && !isLive(g)) return false;
  const t = norm(f.text);
  return !t || norm(`${g.homeCompetitor.name} ${g.awayCompetitor.name} ${g.competitionDisplayName ?? ''}`).includes(t);
}
const byTime = (a: Game, b: Game) => Number(isDone(a)) - Number(isDone(b)) || a.startTime.localeCompare(b.startTime);

/** Games grouped by competition. order: my leagues first, then Israel, then by how popular the competition is. */
export function groups(a: GamesAnswer, games: Game[], order: number[]): Group[] {
  const comps = new Map((a.competitions ?? []).map((c) => [c.id, c])), lands = new Map((a.countries ?? []).map((c) => [c.id, c.name]));
  const by = new Map<number, Game[]>();
  for (const g of games) by.set(g.competitionId, [...(by.get(g.competitionId) ?? []), g]);
  const rank = (c: Competition) => { const i = order.indexOf(c.id); return i >= 0 ? i - 1e12 : (c.countryId === ISRAEL ? -1e11 : 0) - (c.popularityRank ?? 0); };
  return [...by].map(([id, l]): Group => {
    const c = comps.get(id) ?? { id, name: l[0]?.competitionDisplayName ?? '', countryId: 0, sportId: l[0]?.sportId ?? 1 };
    const names = new Set(l.map((g) => g.competitionDisplayName ?? '')), [one] = names;
    return { k: String(id), name: names.size === 1 && one ? one : c.name, c, country: lands.get(c.countryId) ?? '', games: [...l].sort(byTime) };
  }).sort((x, y) => rank(x.c) - rank(y.c));
}
/** Which games are mine: a team I follow, or a game I marked. */
export function isMine(p: Picks): (g: Game) => boolean {
  const teams = new Set([...p.teams.map((t) => t.id), ...p.favs]), star = new Set(p.games);
  return (g) => star.has(g.id) || teams.has(g.homeCompetitor.id) || teams.has(g.awayCompetitor.id);
}
/** "My results": live first, then what is next, then what has ended; my teams before my leagues. */
export function mySections(a: GamesAnswer, p: Picks, f: Filter): Section[] {
  const leagues = p.leagues.map((l) => l.id), mine = isMine(p);
  const inL = (g: Game) => leagues.includes(g.competitionId);
  const all = (a.games ?? []).filter((g) => keep(g, f) && (mine(g) || inL(g)));
  // A day that is over needs no "ended" in its titles.
  const over = all.every(isDone) ? '' : 'הסתיימו - ';
  const make = (title: string, test: (g: Game) => boolean, extra: Partial<Section> = {}): Section => ({ title, groups: groups(a, all.filter(test), leagues), ...extra });
  return [
    make('הקבוצות והמשחקים שלי', (g) => isLive(g) && mine(g), { live: true, big: true }), make('הליגות שלי', (g) => isLive(g) && !mine(g), { live: true, big: true }),
    make('המשחקים הבאים - הקבוצות שלי', (g) => !isLive(g) && !isDone(g) && mine(g)), make('המשחקים הבאים - הליגות שלי', (g) => !isLive(g) && !isDone(g) && !mine(g)),
    make(over ? `${over}הקבוצות שלי` : 'הקבוצות והמשחקים שלי', (g) => isDone(g) && mine(g)), make(`${over}הליגות שלי`, (g) => isDone(g) && !mine(g)),
  ].filter((s) => s.groups.length);
}
