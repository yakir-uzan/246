/** Which games are worth asking about for a ring. Pure, tested in test/due.test.ts. */
export type Row = { id: number; startTime: string; homeCompetitor: { id: number }; awayCompetitor: { id: number } };
export type Kind = 'live' | 'recap';
export const mark = (id: number, k: Kind) => `${id}-${k}`;
/** With the app open, a recap rings only if it was still missing since the app was opened. One that was already up is on the screen, so it is marked and stays silent. */
export const rings = (k: Kind, open: boolean, wasMissing: boolean) => k === 'live' || !open || wasMissing;
const DAY = 24 * 3600_000;

/** Games that were asked for, and starred games, that are running or ended within the last day and have not rung yet. */
export function due<G extends Row>(games: G[], wants: (g: G, k: Kind) => boolean, starred: number[], told: string[], state: (g: G) => Kind | null, now: number): { g: G; k: Kind }[] {
  const seen = new Set<number>();
  return games.flatMap((g) => {
    const k = state(g);
    if (!k || seen.has(g.id) || told.includes(mark(g.id, k)) || now - Date.parse(g.startTime) > DAY) return [];
    if (!starred.includes(g.id) && !wants(g, k)) return [];
    seen.add(g.id);
    return [{ g, k }];
  });
}
