import { createHash } from 'node:crypto';
import { modeOf, ProviderError, type Call, type Candidate, type Match, type Mode, type Source, type Trouble } from '../providers/contract.ts';
import { Limit } from '../limits.ts';
import { Breaker } from './breaker.ts';
import { Cache } from './cache.ts';
import { pick } from './names.ts';
import type { Loaded, Listed } from './registry.ts';
import { badSource, goodCandidate } from './rules.ts';
import type { Mark, Scores } from './score.ts';
import { NET, reach, type Net } from './wire.ts';

/** Asks all the providers side by side, recognises the match, opens what was found, and puts it in order. It knows no provider by name. */
export type Finding = 'STREAM_FOUND' | 'STREAM_NOT_AVAILABLE' | 'MATCH_NOT_FOUND' | 'MATCH_CONFIDENCE_TOO_LOW' | 'PROVIDER_UNAVAILABLE' | 'DISCOVERY_FAILED';
export type Answer = { provider: string; name: string; finding: Finding; ms: number; confidence?: number; code?: Trouble | 'CIRCUIT_OPEN'; reason?: string; tries: number; notes: string[] };
export type Ranked = { /** Stays the same for the same broadcast, so a failure is remembered. */ id: string; provider: string; name: string; mode: Mode; confidence: number; score: number; source: Source };
export type Result = { status: 'FOUND' | 'NOT_FOUND' | 'NO_PROVIDERS'; sources: Ranked[]; answers: Answer[]; ms: number };
export type Outcome = { id: string; result: 'started' | 'verified' | 'failed'; code?: string; startMs?: number; watchedMs?: number };
export type Seen = Listed & { circuit: 'closed' | 'open' | 'half'; backInMs: number; mark: Mark; askMs?: number; startMs?: number; lastCode?: string; lastFinding?: Finding };

const AT_ONCE = 6, DEADLINE = 9000, USUAL = { timeoutMs: 6000, searchTtlMs: 60_000, sourceTtlMs: 30_000, perMinute: 60 }, MOST_ROWS = 2000, MOST_SOURCES = 4;
/** Troubles of the provider itself. The others are proper answers: it works, and has nothing for us. */
const SICK = new Set<Trouble>(['RATE_LIMITED', 'TIMEOUT', 'NETWORK', 'BAD_ANSWER', 'PROVIDER_ERROR', 'NOT_ALLOWED']);
/** The source itself is over for good, or may not be shown in the app at all. */
const REFUSED = new Set(['EMBED_REFUSED', 'EMBED_MISSING', 'STREAM_ENDED']), REFUSED_MS = 6 * 3_600_000;
/** Troubles on the viewer's side. They say nothing about the source. */
const OURS = new Set(['NETWORK_LOST', 'APP_GONE', 'PLAYER_CRASHED']);

type Parts = { active: () => Loaded[]; list?: () => Listed[]; scores: Scores; net?: Net; now?: () => number; deadlineMs?: number };
type Got = { answer: Answer; sources: Ranked[]; order: number };

export class Engine {
  private p: Parts; private now: () => number; private net: Net; private cache: Cache; private running = new Map<string, Promise<Result>>();
  private breakers = new Map<string, { rev: string; b: Breaker }>(); private room: Map<string, Limit> = new Map(); private last = new Map<string, Finding>();
  private given = new Map<string, { provider: string; key: string }>(); private refused = new Map<string, number>(); private told = new Set<string>();
  constructor(p: Parts) { this.p = p; this.now = p.now ?? Date.now; this.net = p.net ?? NET; this.cache = new Cache(500, this.now); }

  /** `avoid`: sources that just failed on this phone; they go to the end. The same question asked twice at once is answered once. */
  find(m: Match, avoid: readonly string[] = []): Promise<Result> {
    const key = JSON.stringify([m, [...avoid].sort()]), had = this.running.get(key);
    if (had) return had;
    const run = this.search(m, new Set(avoid)).finally(() => this.running.delete(key));
    this.running.set(key, run);
    return run;
  }
  private async search(m: Match, avoid: Set<string>): Promise<Result> {
    const from = this.now(), all = this.p.active().filter((l) => !l.provider.manifest.sports || l.provider.manifest.sports.includes(m.sport)), got: Got[] = [];
    let next = 0;
    // Over all of them there is one end: what has come until then is the answer.
    const ctl = new AbortController(), end = setTimeout(() => ctl.abort(), this.p.deadlineMs ?? DEADLINE);
    try { await Promise.all(Array.from({ length: Math.min(AT_ONCE, all.length) }, async () => { for (let i = next++; i < all.length; i = next++) got[i] = await this.one(all[i] as Loaded, m, ctl.signal); })); } finally { clearTimeout(end); }
    const sources = got.flatMap((g) => g.sources.map((s) => ({ s, order: g.order }))).sort((a, b) => Number(avoid.has(a.s.id)) - Number(avoid.has(b.s.id)) || b.s.score - a.s.score || a.order - b.order).map((x) => x.s);
    return { status: !all.length ? 'NO_PROVIDERS' : sources.length ? 'FOUND' : 'NOT_FOUND', sources, answers: got.map((g) => g.answer), ms: this.now() - from };
  }
  private breaker(l: Loaded): Breaker {
    const had = this.breakers.get(l.id);
    // A new version begins with a clean page.
    if (had?.rev === l.rev) return had.b;
    const b = new Breaker(this.now);
    this.breakers.set(l.id, { rev: l.rev, b });
    if (had) this.cache.drop(`${l.id} `);
    this.room.delete(l.id);
    return b;
  }
  private async one(l: Loaded, m: Match, all: AbortSignal): Promise<Got> {
    const from = this.now(), man = l.provider.manifest, lim = { ...USUAL, ...man.limits }, br = this.breaker(l);
    const answer: Answer = { provider: l.id, name: man.name, finding: 'DISCOVERY_FAILED', ms: 0, tries: 0, notes: [] };
    const done = (finding: Finding, more: Partial<Answer> = {}, sources: Ranked[] = []): Got => { this.last.set(l.id, finding); return { answer: { ...answer, ...more, finding, ms: this.now() - from }, sources, order: l.order }; };
    if (all.aborted) return done('PROVIDER_UNAVAILABLE', { code: 'TIMEOUT', reason: 'its turn did not come in time' });
    if (!br.ask()) return done('PROVIDER_UNAVAILABLE', { code: 'CIRCUIT_OPEN', reason: `it kept failing and is left alone for ${Math.ceil(br.backInMs / 1000)} more seconds` });
    let room = this.room.get(l.id);
    if (!room) this.room.set(l.id, (room = new Limit(lim.perMinute, 60_000, this.now)));
    const r = room, note = (s: string) => { if (answer.notes.length < 10) answer.notes.push(s); }, pre = `${l.id} ${l.rev} `;
    /** Did anything really go out to the provider? What came from memory says nothing about its health. */
    let asked = false, stale: unknown;
    const fine = () => { if (stale === undefined) { br.ok(); if (asked) this.p.scores.asked(l.id, true, this.now() - from); return; }
      note('the new list did not come, an older one was used'); br.bad(stale instanceof ProviderError ? stale.retryAfterMs : undefined); this.p.scores.asked(l.id, false, this.now() - from); };
    const step = <T,>(run: (c: Call) => Promise<T>): Promise<T> => {
      const signal = AbortSignal.any([all, AbortSignal.timeout(lim.timeoutMs)]);
      const call: Call = {
        signal, log: note,
        fetch: (url, ask = {}) => reach(this.net, url, ask, { signal, hosts: man.hosts, room: () => r.ok(l.id), onRetry: (n, ms, why) => { answer.tries++; note(`try ${n + 1} after ${ms} ms, ${why}`); } }),
        cached: (key, ttl, make) => this.cache.get(`${pre}own ${key}`, ttl, make),
      };
      asked = true;
      // A provider that does not listen to the signal is left behind all the same.
      return new Promise<T>((ok, no) => {
        const late = () => no(new ProviderError('TIMEOUT'));
        if (signal.aborted) { late(); return; }
        signal.addEventListener('abort', late, { once: true });
        Promise.resolve().then(() => run(call)).then(ok, no).finally(() => signal.removeEventListener('abort', late));
      });
    };
    try {
      const who = JSON.stringify([m.sport, m.start, m.home, m.away]);
      const list = await this.cache.get(`${pre}search ${who}`, lim.searchTtlMs, () => step(async (c) => {
        const x = await l.provider.search(m, c);
        if (!Array.isArray(x)) throw new ProviderError('BAD_ANSWER', 'search did not give a list');
        const good = x.slice(0, MOST_ROWS).filter(goodCandidate);
        if (good.length < x.length) note(`${x.length - good.length} broadcasts were not usable`);
        return good;
      }), lim.searchTtlMs * 5, (e) => { stale = e ?? true; });
      const p = pick(m, list);
      if (!p.found) { fine(); return done(p.why === 'none' ? 'MATCH_NOT_FOUND' : 'MATCH_CONFIDENCE_TOO_LOW', { confidence: p.confidence, reason: p.why === 'none' ? `none of ${list.length} broadcasts` : p.why }); }
      const found: Candidate = p.found, confidence = p.confidence;
      if (found.live === false) { fine(); return done('STREAM_NOT_AVAILABLE', { confidence, code: 'NOT_LIVE', reason: 'the broadcast has not begun or is over' }); }
      const key = `${pre}open ${found.ref}`;
      const soonest = (s: Source[]) => Math.min(lim.sourceTtlMs, ...s.map((x) => (x.expiresAt === undefined ? Infinity : x.expiresAt - this.now() - 15_000)));
      const opened = await this.cache.get(key, soonest, () => step(async (c) => {
        const x = await l.provider.open(found, m, c);
        if (!Array.isArray(x)) throw new ProviderError('BAD_ANSWER', 'open did not give a list');
        const good: Source[] = [];
        for (const s of x.slice(0, MOST_SOURCES)) {
          const bad = badSource(s, man, this.now()) ?? (man.probe && s.kind === 'stream' && s.format === 'hls' ? await this.probe(s, man.playHosts, c.signal, () => r.ok(l.id)) : null);
          if (bad) note(`a source was left out: ${bad}`); else good.push(s);
        }
        return good;
      }));
      fine();
      const mark = this.p.scores.mark(l.id), sources = opened.flatMap((source, i): Ranked[] => {
        const id = createHash('sha256').update(`${l.id}|${found.ref}|${i}|${modeOf(source)}`).digest('base64url').slice(0, 16);
        if ((this.refused.get(id) ?? 0) > this.now()) { note('a source was refused before and is not offered'); return []; }
        this.given.delete(id); this.given.set(id, { provider: l.id, key });
        if (this.given.size > 500) this.given.delete(this.given.keys().next().value as string);
        return [{ id, provider: l.id, name: man.name, mode: modeOf(source), confidence, score: Math.round(mark.score * (0.8 + 0.2 * confidence) * 1000) / 1000, source }];
      });
      return sources.length ? done('STREAM_FOUND', { confidence }, sources) : done('STREAM_NOT_AVAILABLE', { confidence, reason: 'nothing usable to play' });
    } catch (e) {
      const code: Trouble = e instanceof ProviderError ? e.code : 'PROVIDER_ERROR', reason = e instanceof Error ? e.message : 'unknown';
      if (SICK.has(code)) {
        br.bad(e instanceof ProviderError ? e.retryAfterMs : undefined); this.p.scores.asked(l.id, false, this.now() - from);
        return done(code === 'TIMEOUT' || code === 'NETWORK' || code === 'RATE_LIMITED' ? 'PROVIDER_UNAVAILABLE' : 'DISCOVERY_FAILED', { code, reason });
      }
      fine();
      return done('STREAM_NOT_AVAILABLE', { code, reason });
    }
  }
  /** Only the beginning of the playlist, which is a short text. The picture itself is never fetched here. */
  private async probe(s: Extract<Source, { kind: 'stream' }>, hosts: readonly string[], signal: AbortSignal, room: () => boolean): Promise<string | null> {
    try {
      const a = await reach(this.net, s.url, s.headers ? { headers: s.headers } : {}, { signal, hosts, room, most: 64 * 1024, cut: true });
      return a.status !== 200 ? `the playlist answered ${a.status}` : a.text.trimStart().startsWith('#EXTM3U') ? null : 'not a playlist';
    } catch (e) { if (signal.aborted) throw e; return e instanceof ProviderError ? `the playlist: ${e.code}` : 'the playlist did not answer'; }
  }
  /** What became of a source on the phone. False: we never gave it. `attempt` keeps one viewing from being counted twice. */
  outcome(o: Outcome, attempt: string): boolean {
    const g = this.given.get(o.id);
    if (!g) return false;
    const once = `${attempt} ${o.id} ${o.result}`;
    if (o.result !== 'failed') {
      if (this.told.has(once)) return true;
      this.told.add(once); if (this.told.size > 1000) this.told.delete(this.told.values().next().value as string);
    }
    if (o.result === 'started') { if (o.startMs !== undefined) this.p.scores.started(g.provider, o.startMs); return true; }
    if (o.result === 'verified') { this.p.scores.played(g.provider, true); return true; }
    // The address may have run out: the next question gets a new one.
    this.cache.drop(g.key);
    if (o.code && OURS.has(o.code)) return true;
    if (o.code && REFUSED.has(o.code)) { this.refused.set(o.id, this.now() + REFUSED_MS); if (this.refused.size > 500) this.refused.delete(this.refused.keys().next().value as string); if (o.code === 'STREAM_ENDED') return true; }
    this.p.scores.played(g.provider, false, o.code, (o.watchedMs ?? 0) > 10 * 60_000 ? 0.4 : 1);
    return true;
  }
  /** For the debug screen. */
  seen(): Seen[] {
    return (this.p.list?.() ?? []).map((x) => { const b = this.breakers.get(x.id)?.b, { askMs, startMs, lastCode } = this.p.scores.facts(x.id), lastFinding = this.last.get(x.id);
      return { ...x, circuit: b?.state ?? 'closed', backInMs: b?.backInMs ?? 0, mark: this.p.scores.mark(x.id), ...(askMs === undefined ? {} : { askMs }), ...(startMs === undefined ? {} : { startMs }), ...(lastCode ? { lastCode } : {}), ...(lastFinding ? { lastFinding } : {}) }; });
  }
  get providers(): number { return this.p.active().length; }
}
