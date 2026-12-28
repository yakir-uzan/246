import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { idToken } from '../account/google';
import type { Event } from './event';

/** The app's own server. It never carries a picture: only the log goes there. */
const HOST = 'https://app246-api.pages.dev', KEY = 'app246-server-key';
export type ServerLine = Event & { side?: 'app' | 'server' };
export type Reach = 'on' | 'signin' | 'down';

// The phone's safe store; a browser has none, and is used for tests only.
const box = Platform.OS === 'web'
  ? { get: () => AsyncStorage.getItem(KEY), set: (v: string) => AsyncStorage.setItem(KEY, v), drop: () => AsyncStorage.removeItem(KEY) }
  : { get: () => SecureStore.getItemAsync(KEY), set: (v: string) => SecureStore.setItemAsync(KEY, v), drop: () => SecureStore.deleteItemAsync(KEY) };

async function call(path: string, init: Sent = {}): Promise<Response> {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 10_000);
  try { return await fetch(HOST + path, { ...init, signal: ctl.signal }); } finally { clearTimeout(t); }
}
type Sent = Omit<RequestInit, 'headers'> & { headers?: Record<string, string> };
let joining: Promise<string | null> | undefined;
/** This phone's key; asked for once, with the Google account that is already signed in. */
const key = async (): Promise<string | null> => (await box.get().catch(() => null)) ?? (joining ??= (async () => {
  const id = await idToken();
  if (!id) return null;
  const r = await call('/v1/enrol', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: id }) });
  if (!r.ok) return null;
  const { token } = (await r.json()) as { token?: string };
  if (!token) return null;
  await box.set(token);
  return token;
})().finally(() => { joining = undefined; }));

async function asked(path: string, init: Sent = {}): Promise<Response | 'signin'> {
  const k = await key();
  if (!k) return 'signin';
  const r = await call(path, { ...init, headers: { ...init.headers, Authorization: `Bearer ${k}` } });
  // The server no longer knows this phone: the next try joins again.
  if (r.status === 401) { await box.drop().catch(() => {}); return 'signin'; }
  return r;
}
/** `lost`: the server refused these lines for good, so sending them again is of no use. */
export async function send(events: Event[], cid: string, sid: string, detail: boolean): Promise<Reach | 'lost'> {
  try {
    const r = await asked('/v1/events', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Correlation-Id': cid, 'X-Session-Id': sid, ...(detail ? { 'X-Detail': '1' } : {}) }, body: JSON.stringify({ events }) });
    return r === 'signin' ? r : r.ok ? 'on' : r.status === 400 || r.status === 413 ? 'lost' : 'down';
  } catch { return 'down'; }
}
export async function linesOf(cid: string): Promise<ServerLine[]> {
  try { const r = await asked(`/v1/attempts/${cid}`); return r !== 'signin' && r.ok ? ((await r.json()) as { events?: ServerLine[] }).events ?? [] : []; } catch { return []; }
}
export async function reach(): Promise<Reach> {
  try { const r = await asked('/v1/status'); return r === 'signin' ? r : r.ok ? 'on' : 'down'; } catch { return 'down'; }
}

const JSON_TYPE = { 'Content-Type': 'application/json' };
/** Asks the server where this match is shown. The answer is checked by its reader, playback/answer.ts. */
export async function resolve(match: object, avoid: string[], cid: string, sid: string): Promise<{ reach: Reach; data?: unknown }> {
  try {
    const r = await asked('/v1/resolve', { method: 'POST', headers: { ...JSON_TYPE, 'X-Correlation-Id': cid, 'X-Session-Id': sid }, body: JSON.stringify({ match, avoid }) });
    return r === 'signin' ? { reach: r } : r.ok ? { reach: 'on', data: await r.json() } : { reach: 'down' };
  } catch { return { reach: 'down' }; }
}
export type Outcome = { result: 'started' | 'verified' | 'failed'; code?: string; startMs?: number; watchedMs?: number };
/** What became of a source, so that the next search knows. It is lost quietly when the server is away. */
export async function outcome(id: string, o: Outcome, cid: string, sid: string): Promise<void> {
  const whole = (n?: number) => n === undefined ? undefined : Math.max(0, Math.round(n));
  try { await asked('/v1/outcome', { method: 'POST', headers: { ...JSON_TYPE, 'X-Correlation-Id': cid, 'X-Session-Id': sid }, body: JSON.stringify({ id, ...o, startMs: whole(o.startMs), watchedMs: whole(o.watchedMs) }) }); } catch { /* the broadcast does not depend on it */ }
}
/** How each provider on the server stands, for the debug screen. */
export type ProviderState = { id: string; state: string; name?: string; version?: string; problem?: string; circuit: string; backInMs: number; mark: { score: number }; lastCode?: string; lastFinding?: string };
export async function providers(): Promise<ProviderState[] | null> {
  try { const r = await asked('/v1/providers'); return r !== 'signin' && r.ok ? ((await r.json()) as { providers?: ProviderState[] }).providers ?? [] : null; } catch { return null; }
}
