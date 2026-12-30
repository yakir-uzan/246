/** The morning list: one ring a day with the games of that day. Pure, tested in test/morning.test.ts. */
export type Next = { id: number; startTime: string; homeCompetitor: { id: number; name: string }; awayCompetitor: { id: number; name: string } };
export type Morning = { id: string; at: Date; title: string; body: string };
export const MORNING = 'morning-', HOUR = 9;
const DAYS = 7, pad = (n: number) => String(n).padStart(2, '0');

/** One ring for each of the coming mornings that has a game of a favourite team or a starred one. A day runs from ring to ring, so a game after midnight belongs to the evening before it. */
export function mornings(games: Next[], favs: number[], starred: number[], now: Date): Morning[] {
  const mine = [...new Map(games.map((g) => [g.id, g])).values()]
    .filter((g) => favs.includes(g.homeCompetitor.id) || favs.includes(g.awayCompetitor.id) || starred.includes(g.id))
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime));
  return Array.from({ length: DAYS + 1 }, (_, n) => n).flatMap((n) => {
    const on = (d: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, HOUR);
    const at = on(n), end = on(n + 1).getTime();
    const day = mine.filter((g) => { const t = Date.parse(g.startTime); return t >= at.getTime() && t < end; });
    if (at <= now || !day.length) return [];
    return [{
      id: `${MORNING}${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`, at,
      title: day.length === 1 ? 'משחק אחד היום' : `${day.length} משחקים היום`,
      body: day.map((g) => { const d = new Date(g.startTime); return `${pad(d.getHours())}:${pad(d.getMinutes())} ${g.homeCompetitor.name} - ${g.awayCompetitor.name}`; }).join('\n'),
    }];
  });
}
