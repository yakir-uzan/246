import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Book } from './book';
import type { Facts, Level } from './event';
import { Follow } from './follow';
import { send, type Reach } from './server';

/** The app's one log of attempts to watch. Writing never waits and never fails: a broadcast does not depend on it. */
const KEPT = 'trace-1', WISH = 'trace-settings-1';
export type Wish = { /** The debug screen is offered. */ debug: boolean; /** The small steps are written too. */ detail: boolean };
/** Only tells attempts apart; it opens nothing, so it need not be unguessable. */
const id = () => Array.from({ length: 20 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random() * 36)]).join('');
const book = new Book(id(), id);
let wish: Wish = { debug: false, detail: false }, reached: Reach | undefined, version = 0;
const ears = new Set<() => void>();
const ring = () => { version++; ears.forEach((f) => f()); };

let saving: ReturnType<typeof setTimeout> | undefined;
const save = () => { saving ??= setTimeout(() => { saving = undefined; void AsyncStorage.setItem(KEPT, JSON.stringify(book.attempts)).catch(() => {}); }, 1500); };

let sending = false, timer: ReturnType<typeof setTimeout> | undefined, due = 0, fails = 0;
function soon(ms: number): void {
  const at = Date.now() + ms;
  if (timer && due <= at) return;
  clearTimeout(timer); due = at;
  timer = setTimeout(() => { timer = undefined; void flush(); }, ms);
}
async function flush(): Promise<void> {
  if (sending) return;
  const list = book.batch(), first = list[0];
  if (!first) return;
  sending = true;
  // One attempt at a time, so the server's own lines carry the right id.
  const part = list.filter((e) => e.cid === first.cid), got = await send(part, first.cid, book.sid, book.detail).catch((): Reach => 'down');
  sending = false;
  if (got === 'on' || got === 'lost') { book.sent(part); fails = 0; if (book.waiting.length) soon(500); }
  // Without a sign-in the lines stay on the phone; trying is cheap but pointless, so it is rare.
  else soon(got === 'signin' ? 10 * 60_000 : Math.min(5000 * 2 ** fails++, 5 * 60_000));
  const now: Reach = got === 'lost' ? 'on' : got;
  if (now !== reached) { reached = now; ring(); }
}

export function log(level: Level, stage: string, f?: Facts, to?: string): void {
  try {
    if (!book.log(level, stage, f, to)) return;
    save(); ring(); soon(level === 'WARN' || level === 'ERROR' ? 300 : 5000);
  } catch { /* the log never stands in the way */ }
}
/** The search comes before the play. Both carry one id: the open attempt's, or the one the next attempt at this match will have. */
let spare: { match: string; cid: string } | undefined;
export const session = book.sid;
export function ticket(matchId: string | number): string {
  const match = String(matchId);
  if (book.cid && book.matchId === match) return book.cid;
  if (spare?.match !== match) spare = { match, cid: id() };
  return spare.cid;
}
export const begin = (matchId: string | number, match: string) => { const m = String(matchId), cid = spare?.match === m ? spare.cid : undefined; spare = undefined; book.begin(m, match, false, cid); };
export const end = () => book.end();
const beside = new Set<string>();
/** An attempt in a player outside the live engine, with an id of its own. `done` closes it once. */
export function follow(id: string | number, name: string) {
  const cid = book.begin(String(id), name, true), f = new Follow((level, stage, x) => log(level, stage, x, cid));
  beside.add(cid);
  return Object.assign(f, { done: (reason: string) => { f.closed(reason); beside.delete(cid); } });
}
export type Followed = ReturnType<typeof follow>;
export const sendNow = () => soon(0);
export const wipe = () => { book.clear(); save(); ring(); };
export function setWish(w: Partial<Wish>): void {
  wish = { ...wish, ...w }; book.detail = wish.detail; ring();
  void AsyncStorage.setItem(WISH, JSON.stringify(wish)).catch(() => {});
}
const listen = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
/** Redraws with every new line; for the debug screen only. */
export function useTrace() { useSyncExternalStore(listen, () => version, () => version); return { attempts: book.attempts, waiting: book.waiting.length, reached }; }
export const useWish = (): Wish => useSyncExternalStore(listen, () => wish, () => wish);

void AsyncStorage.getItem(WISH).then((t) => { if (!t) return; const w = JSON.parse(t) as Partial<Wish>; wish = { debug: !!w.debug, detail: !!w.detail }; book.detail = wish.detail; ring(); }).catch(() => {});
void AsyncStorage.getItem(KEPT).then((t) => { if (t) { book.restore(JSON.parse(t)); ring(); } }).catch(() => {});
AppState.addEventListener('change', (s) => { for (const to of [undefined, ...beside]) log('INFO', 'app_state', { status: s === 'active' ? 'FRONT' : 'BACK' }, to); if (s !== 'active') soon(0); });
