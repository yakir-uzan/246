/** The kept order first; whatever is new since then comes after it, in its own order. */
export function arranged<T>(list: readonly T[], kept: readonly string[] | undefined, key: (x: T) => string): T[] {
  const at = new Map((kept ?? []).map((k, i) => [k, i])), last = at.size;
  return list.map((x, i) => ({ x, a: at.get(key(x)) ?? last + i })).sort((p, q) => p.a - q.a).map((p) => p.x);
}
type Spot = { x: number; w: number };
/** Where a thing stands in a Hebrew row: the first at the right end, each next one to its left. */
export function slot(order: readonly string[], spots: Record<string, Spot>, key: string, gap: number): number {
  'worklet';
  let edge = -Infinity;
  for (const k of order) { const p = spots[k]; if (p) edge = Math.max(edge, p.x + p.w); }
  for (const k of order) { const p = spots[k]; if (!p) continue; if (k === key) return edge - p.w; edge -= p.w + gap; }
  return spots[key]?.x ?? 0;
}
/** The order while a thing is held with its middle at mid. The first pin things never move. */
export function moved(order: readonly string[], spots: Record<string, Spot>, key: string, mid: number, gap: number, pin: number): string[] {
  'worklet';
  const rest = order.filter((k) => k !== key);
  let to = pin;
  for (let i = pin; i < rest.length; i++) { const k = rest[i] as string, p = spots[k]; if (p && slot(rest, spots, k, gap) - (spots[key]?.w ?? 0) / 2 + p.w / 2 > mid) to = i + 1; }
  return [...rest.slice(0, to), key, ...rest.slice(to)];
}
