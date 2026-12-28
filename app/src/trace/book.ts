import { makeEvent, type Attempt, type Event, type Facts, type Level } from './event.ts';

/** How much is kept on the phone. */
export const ATTEMPTS = 20, LINES = 250;

/** The attempts, newest first, and the lines that still have to reach the server. Pure, tested in test/trace.test.ts. */
export class Book {
  attempts: Attempt[] = []; waiting: Event[] = []; detail = false;
  readonly sid: string; private id: () => string; private now: () => number; private open: Attempt | null = null;
  constructor(sid: string, id: () => string, now: () => number = Date.now) { this.sid = sid; this.id = id; this.now = now; }

  /** `aside`: written to only by its own id, so a page opened over a broadcast never mixes with it. */
  begin(matchId: string, match: string, aside = false, cid = this.id()): string {
    const a: Attempt = { cid, match, matchId, from: this.now(), events: [] };
    if (!aside) this.open = a;
    this.attempts = [a, ...this.attempts].slice(0, ATTEMPTS);
    return a.cid;
  }
  /** The attempt is over; what comes later belongs to the next one. */
  end(): void { this.open = null; }
  get cid(): string | null { return this.open?.cid ?? null; }
  get matchId(): string | null { return this.open?.matchId ?? null; }
  /** Written to the attempt that is open now; with none open there is nothing to write about. */
  log(level: Level, stage: string, f: Facts = {}, to?: string): Event | null {
    const a = to ? this.attempts.find((x) => x.cid === to) : this.open;
    if (!a || (level === 'DEBUG' && !this.detail)) return null;
    const e = makeEvent({ at: this.now(), cid: a.cid, sid: this.sid, level, stage }, { matchId: a.matchId, ...f });
    // A full attempt keeps its beginning, which tells how it was found, and its end, which tells why it stopped.
    a.events = a.events.length < LINES ? [...a.events, e] : [...a.events.slice(0, 50), ...a.events.slice(51), e];
    this.waiting = [...this.waiting, e].slice(-500);
    return e;
  }
  restore(old: unknown): void {
    if (!Array.isArray(old)) return;
    const good = old.filter((a): a is Attempt => !!a && typeof a === 'object' && typeof (a as Attempt).cid === 'string' && typeof (a as Attempt).match === 'string' && Array.isArray((a as Attempt).events));
    // Opened and never closed: the app itself went away in the middle.
    const cut = good[0], tail = cut?.events.at(-1);
    if (cut && tail && !this.attempts.some((b) => b.cid === cut.cid) && cut.events.some((e) => e.stage === 'source_opened') && !cut.events.some((e) => e.stage === 'view_closed' || e.stage === 'view_failed'))
      cut.events = [...cut.events, makeEvent({ at: tail.at, cid: cut.cid, sid: tail.sid, level: 'ERROR', stage: 'view_failed' }, { matchId: cut.matchId, code: 'APP_GONE', reason: 'the app closed or started again while the broadcast was open; this is its last line before that' })];
    this.attempts = [...this.attempts, ...good.filter((a) => !this.attempts.some((b) => b.cid === a.cid))].slice(0, ATTEMPTS);
  }
  /** The next lines to send; `sent` takes them off only once the server has them. */
  batch(most = 50): Event[] { return this.waiting.slice(0, most); }
  sent(list: Event[]): void { const s = new Set(list); this.waiting = this.waiting.filter((e) => !s.has(e)); }
  clear(): void { this.attempts = this.open ? [this.open] : []; this.waiting = []; if (this.open) this.open.events = []; }
}
