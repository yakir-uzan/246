import { useEffect, useRef, useState } from 'react';
import type { Game } from '../api/types';
import { resolve, type Reach } from '../trace/server';
import { session, ticket } from '../trace/trace';
import { askFor, readAnswer, type Answered } from './answer';
import type { Plan } from './select';

const NONE: Plan = { sources: [], info: [], empty: 'no-source' };
/** Looks again after this long while the screen waits, and a little before an address runs out. */
const AGAIN_MS = 120_000, EARLY_MS = 10_000, SOONEST_MS = 15_000;
/** The list is kept this long when the server goes away in the middle. */
const KEEP_MS = 10 * 60_000;
export type ServerPlan = Partial<Answered> & { plan: Plan; reach: Reach; ms: number; at: number };

/**
 * What the providers on the app's server have for this match. `undefined` until the first answer. A server that is away,
 * or a phone that did not sign in, is an empty answer: everything else on the screen goes on without it.
 * `idle`: the screen waits and nothing plays, so the list may be made fresh by itself.
 */
export function useServerPlan(g: Game, { on, idle, attempt, avoid }: { on: boolean; idle: boolean; attempt: number; /** Sources that just failed here; asked for last. */ avoid: ReadonlySet<string> }): ServerPlan | undefined {
  const [got, setGot] = useState<{ id: number; r: ServerPlan }>(), [turn, setTurn] = useState(0), now = useRef({ g, avoid });
  now.current = { g, avoid };
  useEffect(() => {
    if (!on) return;
    let live = true;
    const from = Date.now(), m = now.current, ask = askFor(m.g, 'live'), content = { kind: 'game' as const, id: String(m.g.id) };
    if (!ask) { setGot({ id: g.id, r: { plan: NONE, reach: 'on', ms: 0, at: from } }); return; }
    void resolve(ask, [...m.avoid].slice(-40), ticket(m.g.id), session).then(({ reach, data }) => {
      if (!live) return;
      const at = Date.now(), ms = at - from;
      setGot((was) => {
        if (reach === 'on') return { id: g.id, r: { reach, ms, at, ...readAnswer(content, data) } };
        const keep = reach === 'down' && was?.id === g.id && at - was.r.at < KEEP_MS ? was.r : undefined;
        return { id: g.id, r: keep ? { ...keep, reach, ms } : { reach, ms, at, plan: NONE } };
      });
    });
    return () => { live = false; };
  }, [g.id, on, attempt, turn]);
  const r = got?.id === g.id ? got.r : undefined;
  useEffect(() => {
    if (!on || !idle || !r || r.status === 'NO_PROVIDERS' || r.reach === 'signin') return;
    const t = setTimeout(() => setTurn((n) => n + 1), Math.min(AGAIN_MS, Math.max(SOONEST_MS, (r.until ?? Infinity) - Date.now() - EARLY_MS)));
    return () => clearTimeout(t);
  }, [on, idle, r]);
  return on ? r : r ?? { plan: NONE, reach: 'on', ms: 0, at: 0 };
}
