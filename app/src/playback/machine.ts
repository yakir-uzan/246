import type { EngineEvent, PlayerState } from './types.ts';

/** The player's state, and whether a real picture has been seen on this source. */
export type Machine = { state: PlayerState; framed: boolean };
export const START: Machine = { state: { s: 'idle' }, framed: false };

/**
 * One step of the player. Sound or a "playing" flag before the first frame is not playing: the state stays
 * loading until the engine reports a frame that was really drawn.
 */
export function step(m: Machine, ev: EngineEvent): Machine {
  const { state, framed } = m;
  if (state.s === 'unavailable' || state.s === 'failed') return m;
  // An open page whose film has not shown a picture yet is still just an open page.
  if (state.s === 'open' && (ev.e === 'play' || ev.e === 'resume' || ev.e === 'stall')) return m;
  switch (ev.e) {
    case 'load': return { state: { s: 'loading' }, framed: false };
    case 'first-frame': return { state: state.s === 'paused' ? state : { s: 'playing' }, framed: true };
    case 'shown': return framed ? m : { state: { s: 'open' }, framed };
    case 'play': case 'resume': return { state: framed ? { s: 'playing' } : { s: 'loading' }, framed };
    case 'pause': return framed ? { state: { s: 'paused' }, framed } : m;
    case 'stall': return state.s === 'paused' ? m : { state: framed ? { s: 'buffering' } : { s: 'loading' }, framed };
    case 'error': return ev.fatal ? { state: { s: 'failed', error: ev.error, ...(ev.code ? { code: ev.code } : {}) }, framed } : { state: framed ? { s: 'buffering' } : { s: 'loading' }, framed };
    case 'end': return { state: { s: 'paused' }, framed };
  }
}

/** Nothing could be played: no source, no permission, or every licensed source failed. */
export const unavailable = (why: Extract<PlayerState, { s: 'unavailable' }>['why']): Machine => ({ state: { s: 'unavailable', why }, framed: false });

/** A failure that is worth moving to another source for. */
export const isRealFailure = (m: Machine) => m.state.s === 'failed';
