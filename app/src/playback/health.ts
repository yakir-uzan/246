import type { Fault } from './fault.ts';

/** The limits of patience. The first is how long a picture has to run before it counts as verified. */
export type Patience = { verifyMs: number; stallMs: number; bufferMs: number };
export const PATIENCE: Patience = { verifyMs: 15_000, stallMs: 8_000, bufferMs: 20_000 };

/** One look at the player, about once a second. */
export type Sample = {
  now: number; /** The place in the film. In a live stream it may also jump back; only standing still is a problem. */ at: number;
  /** The viewer wants it to run, and the app is in front. */ wanted: boolean;
  /** A picture was really drawn. */ framed: boolean; /** The player itself says it is waiting for data. */ waiting: boolean;
};
export type Health = { last?: Sample; /** Running time since the last trouble. */ ran: number; /** Running time in all. */ total: number; stuck: number; waited: number; waits: number; verified: boolean };
export type Say = { k: 'verified' } | { k: 'waiting' } | { k: 'back'; ms: number } | { k: 'fault'; fault: Fault };
export const WELL: Health = { ran: 0, total: 0, stuck: 0, waited: 0, waits: 0, verified: false };

/** A gap this long between two looks means the phone slept, not that the film stood still. */
const GAP = 5_000;

export function look(h: Health, s: Sample, p: Patience = PATIENCE): { h: Health; say: Say[] } {
  const was = h.last, next: Health = { ...h, last: s };
  if (!was || !s.framed || !s.wanted || !was.wanted || s.now - was.now > GAP) return { h: { ...next, stuck: 0, waited: 0 }, say: [] };
  const step = Math.max(0, s.now - was.now), say: Say[] = [];
  if (s.at !== was.at && !s.waiting) {
    const lost = h.waited + h.stuck;
    if (h.waited > 0) say.push({ k: 'back', ms: lost });
    next.ran = (lost > 2_000 ? 0 : h.ran) + step; next.total = h.total + step; next.stuck = 0; next.waited = 0;
    if (!h.verified && next.ran >= p.verifyMs) { next.verified = true; say.push({ k: 'verified' }); }
    return { h: next, say };
  }
  if (s.waiting) {
    if (h.waited === 0) { next.waits = h.waits + 1; say.push({ k: 'waiting' }); }
    next.waited = h.waited + Math.max(1, step);
    if (h.waited < p.bufferMs && next.waited >= p.bufferMs) say.push({ k: 'fault', fault: 'BUFFERING_TIMEOUT' });
  } else {
    next.stuck = h.stuck + step;
    if (h.stuck < p.stallMs && next.stuck >= p.stallMs) say.push({ k: 'fault', fault: 'PLAYBACK_STALLED' });
  }
  return { h: next, say };
}
