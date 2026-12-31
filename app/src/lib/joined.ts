import type { SearchAnswer } from '../api/types';

type Ranked = { id: number; popularityRank?: number };
/** Two answers to the same words as one: everyone once, the best known first. */
export function joined(a: SearchAnswer, b: SearchAnswer): SearchAnswer {
  const all = <X extends Ranked>(x?: X[], y?: X[]) => [...new Map([...(x ?? []), ...(y ?? [])].map((i) => [i.id, i])).values()].sort((p, q) => (q.popularityRank ?? 0) - (p.popularityRank ?? 0));
  return { competitors: all(a.competitors, b.competitors), competitions: all(a.competitions, b.competitions), athletes: all(a.athletes, b.athletes) };
}
