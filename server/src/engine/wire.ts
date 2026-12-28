import { badHeader, badUrl } from './rules.ts';
import { ProviderError, type Answered, type Ask } from '../providers/contract.ts';

/** The way out to a provider: only its listed sites, over https, each jump checked again, a bounded answer, and patience with a short trouble. */
const MOST_BYTES = 2 * 1024 * 1024, TRIES = 3, FIRST_WAIT = 250, JUMPS = 3;
export type Net = { fetch: typeof fetch; wait: (ms: number, signal: AbortSignal) => Promise<void>; random: () => number };
export const NET: Net = {
  fetch: (u, i) => fetch(u, i), random: Math.random,
  wait: (ms, signal) => new Promise((ok, no) => {
    if (signal.aborted) { no(new ProviderError('TIMEOUT')); return; }
    const stop = () => { clearTimeout(t); no(new ProviderError('TIMEOUT')); }, t = setTimeout(() => { signal.removeEventListener('abort', stop); ok(); }, ms);
    signal.addEventListener('abort', stop, { once: true });
  }),
};
async function read(r: Response, most: number, cut: boolean): Promise<string> {
  const parts: Uint8Array[] = []; let size = 0;
  if (!r.body) return '';
  for await (const p of r.body as unknown as AsyncIterable<Uint8Array>) {
    size += p.length; parts.push(p);
    if (size > most) { if (cut) break; throw new ProviderError('BAD_ANSWER', 'the answer is too big'); }
  }
  return Buffer.concat(parts).toString('utf8');
}
const again = (status: number) => status === 429 || status === 408 || (status >= 500 && status !== 501);
/** Retry-After in seconds or as a date; milliseconds. */
export function retryAfter(v: string | null, now: number): number | undefined {
  if (!v) return undefined;
  const n = /^\d+$/.test(v) ? Number(v) * 1000 : Date.parse(v) - now;
  return Number.isFinite(n) && n > 0 ? n : undefined;
}
export type Opts = { signal: AbortSignal; hosts: readonly string[]; /** A place in the provider's minute. */ room: () => boolean; onRetry?: (attempt: number, ms: number, why: string) => void; most?: number; /** Take the beginning and leave the rest. */ cut?: boolean };

export async function reach(net: Net, url: string, ask: Ask, o: Opts): Promise<Answered> {
  const method = ask.method ?? 'GET', bad = badHeader(ask.headers);
  if (bad) throw new ProviderError('NOT_ALLOWED', `the header ${bad} is not allowed`);
  // Only a GET may be sent again: a POST may already have done its work.
  const tries = method === 'GET' ? TRIES : 1;
  for (let i = 1; ; i++) {
    let wait: number | undefined, why: string;
    if (!o.room()) throw new ProviderError('RATE_LIMITED', 'the provider has had its requests for this minute');
    try {
      let at = url, r: Response, jump = 0;
      for (;;) {
        const no = badUrl(at, o.hosts);
        if (no) throw new ProviderError('NOT_ALLOWED', no);
        // The server says who it is. A key goes only to the first site, never along with a jump to another.
        const first = new URL(at).host === new URL(url).host;
        r = await net.fetch(at, { method, redirect: 'manual', signal: o.signal, headers: { 'user-agent': '246-server/1', ...(first ? ask.headers : {}) }, ...(ask.body === undefined ? {} : { body: ask.body }) });
        const to = r.status >= 300 && r.status < 400 ? r.headers.get('location') : null;
        if (!to) break;
        void r.body?.cancel().catch(() => {});
        if (method !== 'GET' || ++jump > JUMPS) throw new ProviderError('BAD_ANSWER', 'too many jumps');
        at = new URL(to, at).href;
      }
      if (!again(r.status)) {
        const text = await read(r, o.most ?? MOST_BYTES, !!o.cut);
        return { status: r.status, text, json: <T,>() => { try { return JSON.parse(text) as T; } catch { throw new ProviderError('BAD_ANSWER', 'not JSON'); } } };
      }
      void r.body?.cancel().catch(() => {});
      wait = retryAfter(r.headers.get('retry-after'), Date.now()); why = `status ${r.status}`;
      const last = r.status === 429 ? new ProviderError('RATE_LIMITED', why, wait) : new ProviderError('PROVIDER_ERROR', why, wait);
      // A long wait is for the circuit breaker, not for a person who waits for a picture.
      if (i >= tries || (wait ?? 0) > 2000) throw last;
    } catch (e) {
      if (o.signal.aborted) throw new ProviderError('TIMEOUT');
      if (e instanceof ProviderError) throw e;
      why = 'network';
      if (i >= tries) throw new ProviderError('NETWORK', e instanceof Error ? e.message : 'network');
    }
    const ms = Math.round(wait ?? FIRST_WAIT * 2 ** (i - 1) * (0.5 + net.random()));
    o.onRetry?.(i, ms, why);
    await net.wait(ms, o.signal);
  }
}
