import { ProviderError, type Call, type Candidate, type Context, type Manifest, type Match, type Provider, type Source } from './contract.ts';

/** What most providers share. Extend it, fill in `manifest`, `search` and `open`, and use the helpers. */
export abstract class BaseProvider implements Provider {
  abstract readonly manifest: Manifest;
  protected readonly ctx: Context;
  constructor(ctx: Context) { this.ctx = ctx; }
  abstract search(match: Match, call: Call): Promise<Candidate[]>;
  abstract open(found: Candidate, match: Match, call: Call): Promise<Source[]>;

  /** A setting without which the provider cannot work: a missing one keeps it from being loaded, with a clear reason. */
  protected need(name: string): string {
    const v = this.ctx.setting(name);
    if (!v) throw new ProviderError('UNAUTHORIZED', `missing setting ${name}`);
    return v;
  }
  /** Asks the provider's documented interface and reads the answer as JSON. The usual statuses become the usual troubles. */
  protected async json<T = unknown>(call: Call, url: string, headers: Record<string, string> = {}): Promise<T> {
    const r = await call.fetch(url, { headers: { accept: 'application/json', ...headers } });
    if (r.status === 401) throw new ProviderError('UNAUTHORIZED');
    if (r.status === 403 || r.status === 451) throw new ProviderError('REGION', `status ${r.status}`);
    if (r.status === 404) throw new ProviderError('NOT_FOUND');
    if (r.status >= 400) throw new ProviderError('PROVIDER_ERROR', `status ${r.status}`);
    return r.json<T>();
  }
  /** One list for the whole day, shared by all the matches of that day. */
  protected daily<T>(call: Call, match: Match, make: (day: string) => Promise<T>, ttlMs = 5 * 60_000): Promise<T> {
    const day = new Date(match.start).toISOString().slice(0, 10);
    return call.cached(`day ${day}`, ttlMs, () => make(day));
  }
  /** Reads a time the provider wrote. A time without a zone is refused: guessing it finds the wrong match. */
  protected time(s: unknown): number {
    if (typeof s === 'number' && Number.isFinite(s)) return s < 1e11 ? s * 1000 : s;
    const t = typeof s === 'string' && /(Z|[+-]\d{2}:?\d{2})$/.test(s) ? Date.parse(s) : NaN;
    if (!Number.isFinite(t)) throw new ProviderError('BAD_ANSWER', 'a time without a zone');
    return t;
  }
  /** Takes "Home - Away" or "Home vs Away" apart; null when it is not a match. */
  protected teams(title: string): { home: string; away: string } | null {
    const p = title.split(/\s+(?:-|–|—|vs?\.?|נגד)\s+/i).map((x) => x.trim()).filter(Boolean);
    return p.length === 2 ? { home: p[0] as string, away: p[1] as string } : null;
  }
}
