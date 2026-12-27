import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { isOnline, onNet } from '../lib/net';
import { ageOf, last, pull, type Ask } from './store';

export type Live<A> = { data: A | undefined; failed: boolean; busy: boolean; refresh: () => Promise<void> };
type Shown<A> = { key: string | null; data?: A; failed: boolean; busy: boolean };
/** After a failure: soon, then less and less often. */
const wait = (tries: number) => Math.min(5000 * 2 ** tries, 60_000);

/** The last known answer at once, then a fresh one; repeats only while the screen is in front. A null question waits. */
export function useLive<A>(q: Ask<A> | null): Live<A> {
  const focused = useIsFocused(), key = q?.key ?? null, fresh = q?.fresh ?? 0;
  const [state, setState] = useState<Shown<A>>(() => ({ key, data: key ? last<A>(key)?.data : undefined, failed: false, busy: false }));
  const ref = useRef(q);
  ref.current = q;

  const run = useCallback(async (): Promise<{ ok: boolean; data?: A }> => {
    const now = ref.current;
    if (!key || now?.key !== key) return { ok: true };
    setState((s) => (s.key === key ? { ...s, busy: true } : s));
    const got = await pull(now).then((data) => ({ ok: true, data }), () => ({ ok: false, data: last<A>(key)?.data }));
    if (ref.current?.key === key) setState((s) => ({ key, data: got.data ?? (got.ok || s.key !== key ? got.data : s.data), failed: !got.ok, busy: false }));
    return got;
  }, [key]);

  useEffect(() => {
    if (!key || !focused) return;
    let off = false, tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const old = () => ageOf(key) >= fresh;
    const again = ({ ok, data }: { ok: boolean; data?: A }) => {
      const e = ref.current?.every, usual = typeof e === 'function' ? (data === undefined ? 0 : e(data)) : e ?? 0;
      tries = ok ? 0 : tries + 1;
      const ms = ok ? usual : Math.min(usual || Infinity, wait(tries - 1));
      if (!off && ms) timer = setTimeout(async () => again(AppState.currentState === 'active' ? await run() : { ok, data }), ms);
    };
    const m = last<A>(key);
    if (m) setState((s) => (s.key === key && s.data !== undefined ? s : { key, data: m.data, failed: false, busy: false }));
    else setState((s) => (s.key === key ? s : { key, failed: false, busy: true }));
    if (m && !old()) again({ ok: true, data: m.data }); else void run().then(again);
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active' && old()) void run(); });
    const net = onNet(() => { if (isOnline() && old()) void run(); });
    return () => { off = true; clearTimeout(timer); sub.remove(); net(); };
  }, [key, focused, fresh, run]);

  const mine = state.key === key;
  return { data: mine ? state.data : key ? last<A>(key)?.data : undefined, failed: mine && state.failed, busy: !mine || state.busy, refresh: useCallback(async () => { await run(); }, [run]) };
}
