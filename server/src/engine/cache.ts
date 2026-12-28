/** Answers kept for a while, in memory only. The same thing asked twice at once is asked once. */
export class Cache {
  private kept = new Map<string, { value: unknown; until: number; stale: number }>(); private going = new Map<string, Promise<unknown>>();
  private most: number; private now: () => number;
  constructor(most = 500, now: () => number = Date.now) { this.most = most; this.now = now; }
  /** `staleMs`: how long after its time an old answer may still stand in for a failed new one. */
  async get<T>(key: string, ttl: number | ((v: T) => number), make: () => Promise<T>, staleMs = 0, onStale?: (e: unknown) => void): Promise<T> {
    const had = this.kept.get(key), t = this.now();
    if (had && had.until > t) return had.value as T;
    const busy = this.going.get(key);
    if (busy) return busy as Promise<T>;
    let mine: Promise<T> | undefined;
    const run = (async () => {
      await null;
      try {
        const value = await make(), ms = typeof ttl === 'function' ? ttl(value) : ttl;
        if (ms > 0 && this.going.get(key) === mine) this.put(key, value, ms, staleMs);
        return value;
      } catch (e) {
        if (had && had.stale > this.now()) { onStale?.(e); return had.value as T; }
        throw e;
      } finally { if (this.going.get(key) === mine) this.going.delete(key); }
    })();
    mine = run;
    this.going.set(key, run);
    return run;
  }
  private put(key: string, value: unknown, ms: number, staleMs: number): void {
    this.kept.delete(key);
    this.kept.set(key, { value, until: this.now() + ms, stale: this.now() + ms + staleMs });
    while (this.kept.size > this.most) this.kept.delete(this.kept.keys().next().value as string);
  }
  /** Forgets every key that begins so, also what is being asked right now. */
  drop(prefix: string): void {
    for (const m of [this.kept, this.going]) for (const k of [...m.keys()]) if (k.startsWith(prefix)) m.delete(k);
  }
  get size(): number { return this.kept.size; }
}
