import type { Competitor, HistoryAnswer, Standing, StandingRow } from '../api/types';

export type Won = { season: string; id: number; name: string; note?: string };
/** Every winner, the latest first. */
export function winners(a?: HistoryAnswer): Won[] {
  const names = new Map((a?.competitors ?? []).map((c) => [c.id, c.name])), cols = a?.table?.columns ?? [];
  return (a?.table?.rows ?? []).flatMap((r) => {
    const name = names.get(r.entityId ?? -1);
    if (!r.entityId || !name) return [];
    const line = cols.flatMap((c) => { const v = r.values?.find((x) => x.columnNum === c.num)?.value; return v ? [`${v} ${c.name ?? ''}`.trim()] : []; }).join(' · ');
    return [{ season: r.title ?? '', id: r.entityId, name, note: r.secondaryTitle || line || undefined }];
  });
}
/** Who won the most, all of them when it is a tie. */
export function record(list: Won[]): { n: number; who: Won[] } | null {
  const n = new Map<number, number>();
  for (const w of list) n.set(w.id, (n.get(w.id) ?? 0) + 1);
  const most = Math.max(0, ...n.values());
  return most > 1 ? { n: most, who: [...n].filter(([, x]) => x === most).map(([id]) => list.find((w) => w.id === id) as Won) } : null;
}
/** The head of the table: of the whole league where it is one, and nothing where there are only separate groups. */
export function leaders(s?: Standing, n = 3): StandingRow[] {
  const rows = s?.rows ?? [], groups = new Set(rows.map((r) => r.groupNum ?? 0));
  if (groups.size < 2) return [...rows].sort((a, b) => a.position - b.position).slice(0, n);
  if (!rows.every((r) => r.pct && r.gamesBehind)) return [];
  // Numbered again, and the distance is from the first of them all and not of a conference.
  const best = [...rows].sort((a, b) => Number(b.pct) - Number(a.pct)).slice(0, n), first = best[0] as StandingRow;
  return best.map((r, i) => { const d = (first.gamesWon - r.gamesWon + r.gamesLost - first.gamesLost) / 2; return { ...r, position: i + 1, gamesBehind: d > 0 ? String(d) : '-' }; });
}
/** The teams of a competition by name, each once. */
export function teamsOf(list: Standing[]): Competitor[] {
  const all = new Map(list.flatMap((s) => (s.rows ?? []).map((r) => [r.competitor.id, r.competitor] as const)));
  return [...all.values()].sort((a, b) => a.name.localeCompare(b.name, 'he'));
}
