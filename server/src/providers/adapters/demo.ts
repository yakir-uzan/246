import { BaseProvider } from '../base.ts';
import { API, ProviderError, type Call, type Candidate, type Manifest, type MakeProvider, type Match, type Source } from '../contract.ts';

/**
 * An example with made-up data, to copy from. Off unless it is switched on by hand, and even then it answers only for
 * its own made-up teams. It plays a public test film that Mux offers to developers.
 */
type Row = { id: string; title: string; minutes: number; onAir: boolean; how: 'native' | 'embedded' | 'webview' };
/** What a real provider's interface would answer; `minutes` is counted from the asked match, so the example never gets old. */
const LIST: Row[] = [
  { id: 'd1', title: 'הדגמה תל אביב - הדגמה חיפה', minutes: 0, onAir: true, how: 'native' },
  { id: 'd2', title: 'Demo Lions vs Demo Tigers', minutes: 5, onAir: true, how: 'embedded' },
  { id: 'd3', title: 'Demo Lions U19 vs Demo Tigers U19', minutes: 0, onAir: true, how: 'native' },
  { id: 'd4', title: 'Demo Eagles vs Demo Sharks', minutes: 0, onAir: false, how: 'webview' },
];

class Demo extends BaseProvider {
  readonly manifest: Manifest = {
    id: 'demo', name: 'הדגמה', version: '1.0.0', api: API,
    licence: { basis: 'official', holder: 'Mux', proof: 'https://test-streams.mux.dev/' },
    sports: ['football'], modes: ['native', 'embedded', 'webview'],
    // A real provider lists here the site of its interface; this one asks nobody.
    hosts: [], playHosts: ['test-streams.mux.dev'],
    limits: { timeoutMs: 3000, searchTtlMs: 60_000, sourceTtlMs: 30_000, perMinute: 60 },
  };

  async search(match: Match, call: Call): Promise<Candidate[]> {
    const rows = await this.daily(call, match, async () => LIST);
    call.log(`${rows.length} broadcasts in the list`);
    return rows.flatMap((r) => {
      const t = this.teams(r.title);
      return t ? [{ ref: r.id, ...t, start: match.start + r.minutes * 60_000, sport: 'football', live: r.onAir, extra: r }] : [];
    });
  }

  async open(found: Candidate): Promise<Source[]> {
    const row = found.extra as Row;
    if (!row.onAir) throw new ProviderError('NOT_LIVE');
    if (row.how === 'embedded') return [{ kind: 'embed', player: 'frame', url: 'https://test-streams.mux.dev/' }];
    if (row.how === 'webview') return [{ kind: 'page', url: 'https://test-streams.mux.dev/' }];
    return [{ kind: 'stream', format: 'hls', live: false, url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', expiresAt: this.ctx.now() + 3_600_000 }];
  }
}
const make: MakeProvider = (ctx) => new Demo(ctx);
export default make;
