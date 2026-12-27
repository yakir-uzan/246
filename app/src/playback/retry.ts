import type { Plan } from './select.ts';

/** How long to wait before each new round over the sources, in milliseconds. When they run out, only the person starts again. */
export const ROUNDS = [5_000, 10_000, 20_000, 40_000, 60_000];
/** A picture that ran this long was a working broadcast: its failure starts the count anew. */
export const STEADY_MS = 30_000;

export type Next = { round: number; wait: number };
const at = (round: number): Next | null => { const wait = ROUNDS[round]; return wait === undefined ? null : { round, wait }; };

/**
 * All sources failed. `allowed` holds only official and licensed sources: with none of those there is nothing to
 * come back to. `played` is how long a real picture ran before the failure.
 */
export const afterFailure = (round: number, played: number, allowed: Plan): Next | null =>
  allowed.sources.length ? at(played >= STEADY_MS ? 0 : round) : null;

/** The wait is over: play what is allowed now, wait for another round, or give up. */
export const afterWait = (round: number, allowed: Plan): 'play' | Next | null =>
  allowed.sources.length ? 'play' : at(round + 1);
