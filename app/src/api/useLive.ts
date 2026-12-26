import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import { isOnline, onNet } from '../lib/net';
import { readDisk, writeDisk } from './disk';

type Entry = { at: number; data: unknown };
const memory = new Map<string, Entry>();
const flying = new Map<string, Promise<unknown>>();

/** Loads once however many places ask, keeps the answer in memory and on the phone. */
export function pull<A>(key: string, fetcher: () => Promise<A>): Promise<A> {
  const now = flying.get(key);
  if (now) return now as Promise<A>;
  const p = fetcher().then((data) => {
    if (memory.size > 120) memory.delete(memory.keys().next().value as string);
    memory.set(key, { at: Date.now(), data });
    writeDisk(key, data);
    return data;
  }).finally(() => flying.delete(key));
  flying.set(key, p);
  return p;
}
export const warm = <A,>(key: string, fetcher: () => Promise<A>) => { if (!memory.has(key)) void pull(key, fetcher).catch(() => {}); };

type Options<A> = { /** Milliseconds between refreshes while the screen is in front; a function may read the last answer. */ every?: number | ((d: A) => number); /** An answer younger than this is not asked for again. */ fresh?: number };
export type Live<A> = { data: A | undefined; failed: boolean; busy: boolean; refresh: () => Promise<void> };

/** The last known answer at once, then a fresh one; repeats only while the screen is in front. A null key waits. */
export function useLive<A>(key: string | null, fetcher: () => Promise<A>, { every, fresh = 15_000 }: Options<A> = {}): Live<A> {
  const focused = useIsFocused();
  const [state, setState] = useState<{ key: string | null; data?: A; failed: boolean; busy: boolean }>(() => ({ key, data: key ? (memory.get(key)?.data as A | undefined) : undefined, failed: false, busy: false }));
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;
  const everyRef = useRef(every);
  everyRef.current = every;
  const current = useRef(key);
  current.current = key;

  const run = useCallback(async (): Promise<A | undefined> => {
    if (!key) return undefined;
    setState((s) => (s.key === key ? { ...s, busy: true } : s));
    try {
      const data = await pull(key, () => fetchRef.current());
      if (current.current === key) setState({ key, data, failed: false, busy: false });
      return data;
    } catch {
      if (current.current === key) setState((s) => ({ key, data: s.key === key ? s.data : undefined, failed: true, busy: false }));
      return memory.get(key)?.data as A | undefined;
    }
  }, [key]);

  useEffect(() => {
    if (!key || !focused) return;
    let off = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const old = () => { const m = memory.get(key); return !m || Date.now() - m.at >= fresh; };
    const again = (d: A | undefined) => {
      const e = everyRef.current;
      const ms = typeof e === 'function' ? (d === undefined ? 20_000 : e(d)) : e;
      if (!off && ms) timer = setTimeout(async () => { if (AppState.currentState === 'active') again(await run()); else again(d); }, ms);
    };
    (async () => {
      let m = memory.get(key);
      if (!m) {
        const kept = await readDisk<A>(key);
        if (off) return;
        if (kept && !memory.has(key)) memory.set(key, kept);
        m = memory.get(key);
      }
      if (m) setState((s) => (s.key === key && s.data !== undefined ? s : { key, data: m.data as A, failed: false, busy: false }));
      else setState((s) => (s.key === key ? s : { key, failed: false, busy: true }));
      const d = m && Date.now() - m.at < fresh ? (m.data as A) : await run();
      again(d);
    })();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active' && old()) void run(); });
    const net = onNet(() => { if (isOnline() && old()) void run(); });
    return () => { off = true; clearTimeout(timer); sub.remove(); net(); };
  }, [key, focused, fresh, run]);

  const mine = state.key === key;
  return { data: mine ? state.data : key ? (memory.get(key)?.data as A | undefined) : undefined, failed: mine && state.failed, busy: !mine || state.busy, refresh: useCallback(async () => { await run(); }, [run]) };
}
