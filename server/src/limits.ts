/** At most `most` calls in each window for one caller. The table itself is bounded too. */
export class Limit {
  private most: number; private ms: number; private now: () => number; private seen = new Map<string, { n: number; from: number }>();
  constructor(most: number, ms: number, now: () => number = Date.now) { this.most = most; this.ms = ms; this.now = now; }
  ok(who: string): boolean {
    const t = this.now(), e = this.seen.get(who);
    if (e && t - e.from < this.ms) return ++e.n <= this.most;
    this.seen.delete(who);
    this.seen.set(who, { n: 1, from: t });
    if (this.seen.size > 5000) this.seen.delete(this.seen.keys().next().value as string);
    return true;
  }
}
