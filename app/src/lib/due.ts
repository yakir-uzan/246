/** Which games are worth asking about for a ring. Pure, tested in test/due.test.ts. */
export type Row = { id: number; startTime: string; homeCompetitor: { id: number }; awayCompetitor: { id: number } };
export type Kind = 'live' | 'recap';
export const mark = (id: number, k: Kind) => `${id}-${k}`;
const DAY = 24 * 3600_000;

/** Games of the favourite teams, and starred games, that are running or ended within the last day and have not rung yet. */
export function due<G extends Row>(games: G[], favs: number[], starred: number[], told: string[], state: (g: G) => Kind | null, now: number): { g: G; k: Kind }[] {
  const seen = new Set<number>();
  return games.flatMap((g) => {
    const k = state(g);
    if (!k || seen.has(g.id) || told.includes(mark(g.id, k)) || now - Date.parse(g.startTime) > DAY) return [];
    if (!favs.includes(g.homeCompetitor.id) && !favs.includes(g.awayCompetitor.id) && !starred.includes(g.id)) return [];
    seen.add(g.id);
    return [{ g, k }];
  });
}
