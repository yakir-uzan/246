/**
 * Leaves a provider that keeps failing alone for a while. closed: all is well. open: nobody asks it. half: one request
 * goes to see whether it is back; the wait doubles each time it is not.
 */
export const FAILS = 4, FIRST_MS = 30_000, LAST_MS = 10 * 60_000;
export class Breaker {
  private fails = 0; private opened = 0; private until = 0; private trying = false; private now: () => number;
  constructor(now: () => number = Date.now) { this.now = now; }
  get state(): 'closed' | 'open' | 'half' { return !this.until ? 'closed' : this.now() < this.until ? 'open' : 'half'; }
  get backInMs(): number { return Math.max(0, this.until - this.now()); }
  /** May it be asked now? In the half state only the first one may. */
  ask(): boolean {
    if (this.state === 'closed') return true;
    if (this.state === 'open' || this.trying) return false;
    return (this.trying = true);
  }
  ok(): void { this.fails = 0; this.opened = 0; this.until = 0; this.trying = false; }
  /** `waitMs`: the provider itself said how long to stay away. */
  bad(waitMs?: number): void {
    const half = this.trying;
    this.trying = false; this.fails++;
    if (waitMs === undefined && !half && this.fails < FAILS) return;
    this.until = this.now() + Math.min(LAST_MS, Math.max(waitMs ?? 0, FIRST_MS * 2 ** this.opened));
    this.opened = Math.min(this.opened + 1, 10);
  }
}
