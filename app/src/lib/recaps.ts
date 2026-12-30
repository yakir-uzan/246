/** Which recaps ring. Pure, tested in test/recaps.test.ts. */
type Pick = { id: number };
type Row = { startTime: string; competitionId: number; homeCompetitor: { id: number }; awayCompetitor: { id: number } };
/** What was chosen by hand. on, off: teams that differ from the favourites. leagues: when each was turned on. */
export type Recaps = { on: number[]; off: number[]; leagues: Record<string, number> };
type Mine = { teams: Pick[]; leagues: Pick[]; favs: number[]; games: number[]; recaps?: Recaps };
const NONE: Recaps = { on: [], off: [], leagues: {} };
/** A game that was already over when its league was turned on stays silent, so a new choice does not ring for a whole day of games. */
const LONG = 2 * 3600_000;

/** A favourite team rings until it is turned off; any other followed team and every league only once turned on. */
export const teamRings = (p: Mine, id: number) => p.teams.some((t) => t.id === id) && (p.favs.includes(id) ? !p.recaps?.off.includes(id) : !!p.recaps?.on.includes(id));
export const leagueRings = (p: Mine, id: number) => p.leagues.some((l) => l.id === id) && p.recaps?.leagues[id] !== undefined;

export function withTeam(p: Mine, id: number, ring: boolean): Recaps {
  const r = p.recaps ?? NONE, on = r.on.filter((x) => x !== id), off = r.off.filter((x) => x !== id);
  return { ...r, on: ring && !p.favs.includes(id) ? [...on, id] : on, off: !ring && p.favs.includes(id) ? [...off, id] : off };
}
export function withLeague(p: Mine, id: number, ring: boolean, now: number): Recaps {
  const r = p.recaps ?? NONE, { [id]: _, ...rest } = r.leagues;
  return { ...r, leagues: ring ? { ...rest, [id]: now } : rest };
}
export function wantsRecap(p: Mine, g: Row): boolean {
  if (teamRings(p, g.homeCompetitor.id) || teamRings(p, g.awayCompetitor.id)) return true;
  return leagueRings(p, g.competitionId) && Date.parse(g.startTime) + LONG >= (p.recaps?.leagues[g.competitionId] ?? Infinity);
}
/** Reads the choice from a backup; anything that is not an id or a time is dropped. */
export function readRecaps(x: unknown): Recaps | undefined {
  const o = x as { on?: unknown; off?: unknown; leagues?: unknown } | null | undefined;
  if (!o || typeof o !== 'object' || Array.isArray(o)) return undefined;
  const ids = (l: unknown) => (Array.isArray(l) ? l.slice(0, 300).filter((v): v is number => Number.isInteger(v) && v > 0) : []);
  const leagues = o.leagues && typeof o.leagues === 'object' ? Object.entries(o.leagues).slice(0, 300).filter((e): e is [string, number] => /^[1-9]\d*$/.test(e[0]) && Number.isFinite(e[1])) : [];
  return { on: ids(o.on), off: ids(o.off), leagues: Object.fromEntries(leagues) };
}
