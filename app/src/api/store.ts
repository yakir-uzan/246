import { diskAt, readDisk, writeDisk, type Kept } from './disk';
import { hollow, lands } from './found';

/** One question to a service: its name on the phone, how to ask, and how long the answer holds. */
export type Ask<A> = {
  key: string; get: () => Promise<A>;
  /** An answer younger than this is not asked for again by a screen. */ fresh: number;
  /** Milliseconds between refreshes while the screen is in front; a function may read the last answer. */ every?: number | ((d: A) => number);
  /** An empty answer is a real one here, and replaces what was. */ honest?: boolean;
};
const MOST = 150;
const memory = new Map<string, Kept<unknown>>();
const flying = new Map<string, Promise<unknown>>();
/** Competition -> its country, as the answers tell it. */
const land = new Map<number, number>();
export const landOf = (competition: number) => land.get(competition);
function remember(key: string, e: Kept<unknown>): void {
  if (!memory.has(key)) for (const [c, l] of lands(e.data)) land.set(c, l);
  memory.delete(key);
  memory.set(key, e);
  if (memory.size > MOST) memory.delete(memory.keys().next().value as string);
}
/** The last known answer, from memory or from the phone. */
export function last<A>(key: string): Kept<A> | undefined {
  const e = memory.get(key) ?? readDisk<A>(key);
  if (!e) return undefined;
  remember(key, e);
  return e as Kept<A>;
}
/** The same without taking a place in memory. */
export const peek = <A,>(key: string): A | undefined => (memory.get(key) ?? readDisk<A>(key))?.data as A | undefined;
export const savedAt = (key: string): number => memory.get(key)?.at ?? diskAt(key);
export const ageOf = (key: string): number => Date.now() - savedAt(key);
export const forget = () => memory.clear();

/** Asks once however many places want it, and keeps the answer in memory and on the phone. quiet: the phone only. */
export function pull<A>(q: Ask<A>, quiet = false): Promise<A> {
  const now = flying.get(q.key);
  if (now) return now as Promise<A>;
  const p = q.get().then((data) => {
    if (!q.honest && hollow(data)) { const had = peek<A>(q.key); if (!hollow(had)) return had as A; }
    if (!quiet || memory.has(q.key)) remember(q.key, { at: Date.now(), data });
    writeDisk(q.key, data);
    return data;
  }).finally(() => flying.delete(q.key));
  flying.set(q.key, p);
  return p;
}
/** What is already here if it is young enough, otherwise a new answer. */
export async function have<A>(q: Ask<A>, quiet = false): Promise<A> {
  const d = ageOf(q.key) < q.fresh ? peek<A>(q.key) : undefined;
  return d === undefined ? pull(q, quiet) : d;
}
