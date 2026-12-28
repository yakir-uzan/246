import { look, WELL, type Health } from '../playback/health.ts';
import type { Facts, Level } from './event.ts';

/** How a player outside the live engine stands: the recap, a channel, a page. */
export type Stand = { at: number; on: boolean; wait: boolean; ad?: boolean };
type Write = (level: Level, stage: string, f?: Facts) => void;

/**
 * Writes down what happens in a player that has its own rules. It only looks: it never stops, restarts or changes a source.
 * Pure, tested in test/follow.test.ts.
 */
export class Follow {
  private write: Write; private who: Facts = {}; private now: () => number;
  private h: Health = WELL; private from = 0; private seen = false; private drawn = false; private ad = false; private last = 0; private over = false; private said = 0;
  constructor(write: Write, now: () => number = Date.now) { this.write = write; this.now = now; }
  private data = () => ({ watchedMs: this.h.total });

  opened(who: Facts, attempt = 0): void {
    this.who = who; this.from = this.now(); this.seen = false; this.drawn = false; this.ad = false; this.last = 0;
    this.h = { ...WELL, total: this.h.total };
    this.write('INFO', 'source_opened', { ...who, attempt });
  }
  /** `sure`: the player itself reported a drawn picture; without it the picture cannot be checked from the app. */
  picture(sure: boolean, reason?: string): void {
    if (sure ? this.drawn : this.seen) return;
    this.seen = true; this.drawn = sure;
    const ms = this.now() - this.from;
    if (sure) this.write('INFO', 'first_frame', { status: 'PLAYBACK_STARTED', ms });
    else this.write('INFO', 'picture_unverifiable', { status: 'PLAYBACK_UNVERIFIABLE', ms, reason });
  }
  /** May be called as often as the player speaks; it looks once a second. */
  stand(s: Stand, sure = true): void {
    const now = this.now();
    if (!!s.ad !== this.ad) { this.ad = !!s.ad; this.write('INFO', this.ad ? 'advertisement' : 'advertisement_over'); }
    if (now - this.last < 900) return;
    this.last = now;
    // An advertisement is not the film: its time says nothing about it.
    const { h, say } = look(this.h, { now, at: s.at, wanted: (s.on || s.wait) && !s.ad, framed: this.seen && !s.ad, waiting: s.wait });
    this.h = h;
    for (const x of say) {
      if (x.k === 'verified') {
        if (sure) this.write('INFO', 'playback_verified', { status: 'PLAYBACK_VERIFIED', data: this.data() });
        else this.write('INFO', 'time_runs', { reason: 'the clock of the player runs; its picture cannot be checked from the app', data: this.data() });
      } else if (x.k === 'waiting') this.write('WARN', 'buffering', { status: 'BUFFERING', attempt: h.waits });
      else if (x.k === 'back') this.write('INFO', 'buffering_over', { ms: x.ms });
      else this.write('WARN', 'no_progress', { ...this.who, code: x.fault, reason: 'only written down; this player looks after itself' });
    }
    if (h.total - this.said >= 60_000) { this.said = h.total; this.write('INFO', 'still_playing', { data: this.data() }); }
  }
  /** A player that gives no reason is written as it is: before a picture it did not start, after it the reason is not known. */
  failed(code?: string, message?: string): void {
    this.write('ERROR', 'source_failed', { ...this.who, code: code ?? (this.seen ? 'UNKNOWN' : 'NO_START'), message, ms: this.now() - this.from, reason: code ? undefined : 'the player gave no reason', data: { ...this.data(), framed: this.seen } });
  }
  again(attempt: number, ms: number): void { this.write('WARN', 'reconnect', { ...this.who, attempt, ms }); }
  changed(who: Facts): void { this.write('WARN', 'source_changed', who); }
  gaveUp(reason: string): void { if (this.over) return; this.over = true; this.write('ERROR', 'view_failed', { reason, data: this.data() }); }
  closed(reason: string): void { if (this.over) return; this.over = true; this.write('INFO', 'view_closed', { reason, data: this.data() }); }
}
