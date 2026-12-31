import type { TransferAnswer } from '../api/types';

/** The latest moves, newest first, each once, with the names in words. A move without a known player says nothing, so it is left out. */
export function latest(a: TransferAnswer, now: number, most = 60) {
  const who = new Map((a.athletes ?? []).map((x) => [x.id, x.name])), clubs = new Map((a.competitors ?? []).map((x) => [x.id, x.name])), seen = new Set<number>();
  return (a.transfers ?? [])
    .filter((t) => who.has(t.athleteId) && Date.parse(t.time) <= now + 864e5 && !seen.has(t.id) && !!seen.add(t.id))
    .sort((x, y) => Date.parse(y.time) - Date.parse(x.time)).slice(0, most)
    .map((t) => ({ t, name: who.get(t.athleteId) ?? '', way: between(clubs.get(t.origin), clubs.get(t.target)) }));
}
/** Staying in the same team (a new contract) names it once. */
export const between = (from?: string, to?: string): string => (from === to ? to ?? '' : [from && `מ${from}`, to && `ל${to}`].filter(Boolean).join(' '));
