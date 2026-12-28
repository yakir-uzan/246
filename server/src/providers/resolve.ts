import { licensed } from './registry.ts';
import type { Adapter, Finding, Found, Match, Source } from './types.ts';

export const TIMEOUT_MS = 6000, AT_ONCE = 4;
export type Answer = { provider: string; finding: Finding; ms: number; confidence?: number; reason?: string };
export type Resolved = { status: 'FOUND' | 'NOT_FOUND' | 'NO_PROVIDERS'; sources: { provider: string; source: Source }[]; answers: Answer[] };

const https = (s: Source) => s.kind === 'embed' || /^https:\/\//.test(s.url);

async function askOne(a: Adapter, m: Match): Promise<{ answer: Answer; source?: Source }> {
  const from = performance.now(), ctl = new AbortController(), limit = a.timeoutMs ?? TIMEOUT_MS;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let f: Found;
  try {
    const late = new Promise<Found>((ok) => { timer = setTimeout(() => { ctl.abort(); ok({ finding: 'PROVIDER_UNAVAILABLE', reason: 'timeout' }); }, limit); });
    f = await Promise.race([a.find(m, ctl.signal), late]);
  } catch (e) { f = { finding: 'DISCOVERY_FAILED', reason: e instanceof Error ? e.message : 'unknown' }; } finally { clearTimeout(timer); }
  if (f.finding === 'STREAM_FOUND' && (!f.source || !https(f.source))) f = { finding: 'STREAM_NOT_AVAILABLE', reason: 'no usable source' };
  const answer: Answer = { provider: a.id, finding: f.finding, ms: Math.round(performance.now() - from), ...(f.confidence === undefined ? {} : { confidence: f.confidence }), ...(f.reason ? { reason: f.reason } : {}) };
  return f.finding === 'STREAM_FOUND' && f.source ? { answer, source: f.source } : { answer };
}

/** Asks the licensed providers side by side, a few at a time. A slow or broken one costs only its own answer. */
export async function resolve(m: Match, adapters: readonly Adapter[], now = Date.now()): Promise<Resolved> {
  const may = adapters.filter((a) => licensed(a, now)), got: { answer: Answer; source?: Source }[] = new Array(may.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, may.length) }, async () => { for (let i = next++; i < may.length; i = next++) got[i] = await askOne(may[i] as Adapter, m); }));
  const sources = got.flatMap((g) => (g.source ? [{ provider: g.answer.provider, source: g.source }] : []));
  return { status: !may.length ? 'NO_PROVIDERS' : sources.length ? 'FOUND' : 'NOT_FOUND', sources, answers: got.map((g) => g.answer) };
}
