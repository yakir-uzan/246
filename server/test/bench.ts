import { Engine } from '../src/engine/engine.ts';
import type { Loaded } from '../src/engine/registry.ts';
import { Scores } from '../src/engine/score.ts';
import type { Net } from '../src/engine/wire.ts';
import { API, type Candidate, type Manifest, type Match, type Provider } from '../src/providers/contract.ts';

/** Made-up providers, a made-up network and a clock that is moved by hand. */
export const START = 1_798_480_800_000;
export const LIVE: Match = { id: '42', home: ['מלבורן סיטי', 'melbourne city'], away: ['אוקלנד', 'auckland'], start: START, sport: 'football', state: 'live' };
export const ROW: Candidate = { ref: 'r1', home: 'Melbourne City FC', away: 'Auckland FC', start: START, live: true };
export const manifest = (id: string, o: Partial<Manifest> = {}): Manifest => ({ id, name: id, version: '1', api: API, licence: { basis: 'official', holder: 'test', proof: 'test' }, modes: ['native', 'embedded', 'webview'], hosts: [`api.${id}.example`], playHosts: [`play.${id}.example`], ...o });
export type Fake = Partial<Pick<Provider, 'search' | 'open' | 'close'>> & { manifest?: Partial<Manifest> };
export const fake = (id: string, o: Fake = {}): Provider => ({
  manifest: manifest(id, o.manifest), search: o.search ?? (async () => [ROW]),
  open: o.open ?? (async () => [{ kind: 'stream', format: 'hls', live: true, url: `https://play.${id}.example/a.m3u8` }]), ...(o.close ? { close: o.close } : {}),
});
export type Reply = { status?: number; text?: string; headers?: Record<string, string> } | Error;
export function bench(list: Provider[], replies: (url: string, n: number, init: RequestInit) => Reply = () => new Error('no network')) {
  const clock = { t: START }, calls: { url: string; init: RequestInit }[] = [], waits: number[] = [];
  const net: Net = {
    random: () => 0.5, wait: async (ms) => { waits.push(ms); },
    fetch: (async (u: string, init: RequestInit) => { calls.push({ url: u, init }); const r = replies(u, calls.length, init); if (r instanceof Error) throw r; return new Response(r.text ?? '', { status: r.status ?? 200, ...(r.headers ? { headers: r.headers } : {}) }); }) as unknown as typeof fetch,
  };
  const loaded: Loaded[] = list.map((provider, i) => ({ id: provider.manifest.id, rev: '1', provider, order: i }));
  const scores = new Scores(undefined, () => clock.t);
  const engine = new Engine({ active: () => loaded, list: () => loaded.map((l) => ({ id: l.id, state: 'on', order: l.order })), scores, net, now: () => clock.t, deadlineMs: 3000 });
  return { engine, scores, clock, calls, waits, loaded };
}
