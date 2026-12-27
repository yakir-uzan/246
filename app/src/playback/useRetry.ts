import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Machine } from './machine';
import { afterFailure, afterWait, type Next } from './retry';
import type { Plan } from './select';

/**
 * Comes back to a broadcast whose sources all failed, a few times and ever more slowly. Waits only while the app is in
 * front and the screen is open. A pause is not a failure and never gets here.
 */
export function useRetry({ allowed, open, refresh, play, giveUp }: {
  /** Official and licensed sources only, as they are now. */ allowed: Plan;
  /** The screen is the one in front. */ open: boolean;
  /** Asks for the sources again, licences included. */ refresh: () => void;
  play: (p: Plan) => void; giveUp: () => void;
}) {
  const [next, setNext] = useState<Next | null>(null);
  const [front, setFront] = useState(AppState.currentState !== 'background');
  const round = useRef(0), since = useRef<number | null>(null), now = useRef({ allowed, refresh, play, giveUp });
  now.current = { allowed, refresh, play, giveUp };
  useEffect(() => { const sub = AppState.addEventListener('change', (v) => setFront(v !== 'background')); return () => sub.remove(); }, []);

  const cancel = () => { round.current = 0; since.current = null; setNext(null); };
  const wait = (n: Next | null) => { if (n) { setNext(n); now.current.refresh(); } else { cancel(); now.current.giveUp(); } };
  useEffect(() => { if (!open) cancel(); }, [open]);
  useEffect(() => {
    if (!next || !open || !front) return;
    const t = setTimeout(() => {
      const then = afterWait(next.round, now.current.allowed);
      if (then !== 'play') { wait(then); return; }
      round.current = next.round + 1;
      setNext(null);
      now.current.play(now.current.allowed);
    }, next.wait);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next, open, front]);

  /** Follows the player, to know how long a real picture ran. */
  const watch = (m: Machine) => {
    if (m.state.s === 'playing') since.current ??= Date.now();
    else if (m.state.s === 'idle' || m.state.s === 'loading') since.current = null;
  };
  const failed = () => {
    const played = since.current === null ? 0 : Date.now() - since.current;
    since.current = null;
    wait(afterFailure(round.current, played, now.current.allowed));
  };
  return { waiting: next !== null, watch, failed, cancel };
}
