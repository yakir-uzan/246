/** Where a sideways pull of the finger leads: +1 the next choice (the finger goes right in Hebrew), -1 the one before, 0 back to its place. */
export function lands(x: number, v: number, wide: number, at: number, count: number): -1 | 0 | 1 {
  'worklet';
  const far = Math.abs(x) > wide * 0.28, quick = Math.abs(x) > 24 && Math.abs(v) > 550 && Math.sign(v) === Math.sign(x);
  if (!far && !quick) return 0;
  const to = x > 0 ? 1 : -1;
  return at + to < 0 || at + to >= count ? 0 : to;
}

/** Whether the bars around a list step aside: gone while going down, back on the way up and near the top. */
export type Roof = { y: number; sum: number; until: number; away: boolean };
export const roofAt = (): Roof => ({ y: 0, sum: 0, until: 0, away: false });
export function roofMove(r: Roof, y: number, now: number): Roof {
  const by = y - r.y;
  // A leap is days that joined above, not a finger. While the bars move, the list moves with them.
  if (now < r.until || Math.abs(by) > 400) return { ...r, y, sum: 0 };
  const sum = Math.sign(by) === Math.sign(r.sum) || !by ? r.sum + by : by;
  const away = y < 40 ? false : sum > 30 ? true : sum < -30 ? false : r.away;
  return { y, sum: away === r.away ? sum : 0, away, until: away === r.away ? r.until : now + 380 };
}
