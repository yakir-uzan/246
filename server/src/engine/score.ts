import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

/** What was learned about each provider, and the mark that puts their sources in order. Old news weighs less and less. */
const HALF_LIFE = 3 * 864e5, FRESH_FAIL = 10 * 60_000;
type Tally = { ok: number; bad: number; at: number };
export type Record_ = { play: Tally; ask: Tally; /** Moving averages, in milliseconds. */ askMs?: number; startMs?: number; lastFail?: number; lastCode?: string };
export type Mark = { score: number; reliability: number; availability: number; speed: number };

const none = (): Tally => ({ ok: 0, bad: 0, at: 0 });
const faded = (t: Tally, now: number): Tally => { const f = t.at ? 0.5 ** (Math.max(0, now - t.at) / HALF_LIFE) : 0; return { ok: t.ok * f, bad: t.bad * f, at: now }; };
/** Begins at 0.8, so a new provider gets its chance, and moves with what really happened. */
const rate = (t: Tally, now: number) => { const x = faded(t, now); return (x.ok + 1.6) / (x.ok + x.bad + 2); };
const mean = (was: number | undefined, ms: number) => (was === undefined ? ms : was * 0.7 + ms * 0.3);
const round = (n: number) => Math.round(n * 1000) / 1000;

export class Scores {
  private all = new Map<string, Record_>(); private path: string | undefined; private now: () => number; private dirty = false;
  constructor(path?: string, now: () => number = Date.now) {
    this.path = path; this.now = now;
    // Only marks: a broken file is a fresh beginning, not a reason to stop.
    try {
      if (path && existsSync(path)) for (const [k, v] of Object.entries(JSON.parse(readFileSync(path, 'utf8')) as Record<string, Record_>)) if (v?.play && v.ask && [v.play.ok, v.play.bad, v.ask.ok, v.ask.bad].every(Number.isFinite)) this.all.set(k, v);
    } catch { this.all.clear(); }
  }
  private of(id: string): Record_ { let r = this.all.get(id); if (!r) this.all.set(id, (r = { play: none(), ask: none() })); return r; }
  private add(t: Tally, ok: boolean, weight = 1): Tally { const x = faded(t, this.now()); if (ok) x.ok += weight; else x.bad += weight; return x; }
  /** The provider's interface answered, or did not. */
  asked(id: string, ok: boolean, ms: number): void { const r = this.of(id); r.ask = this.add(r.ask, ok); if (ok) r.askMs = mean(r.askMs, ms); this.dirty = true; }
  started(id: string, ms: number): void { const r = this.of(id); r.startMs = mean(r.startMs, ms); this.dirty = true; }
  /** The picture ran, or broke. `weight` below one: it broke after a good while. */
  played(id: string, ok: boolean, code?: string, weight = 1): void {
    const r = this.of(id);
    r.play = this.add(r.play, ok, weight);
    if (ok) delete r.lastFail; else { r.lastFail = this.now(); if (code) r.lastCode = code; }
    this.dirty = true;
  }
  mark(id: string): Mark {
    const r = this.all.get(id) ?? { play: none(), ask: none() }, now = this.now();
    const reliability = rate(r.play, now), availability = rate(r.ask, now), speed = 1 / (1 + ((r.askMs ?? 1000) + (r.startMs ?? 3000)) / 4000);
    // A failure of the last minutes says more than the average.
    const recent = r.lastFail === undefined ? 0 : 0.3 * Math.max(0, 1 - (now - r.lastFail) / FRESH_FAIL);
    return { score: round(Math.max(0, reliability * 0.5 + availability * 0.3 + speed * 0.2 - recent)), reliability: round(reliability), availability: round(availability), speed: round(speed) };
  }
  facts(id: string): Pick<Record_, 'askMs' | 'startMs' | 'lastFail' | 'lastCode'> { const { askMs, startMs, lastFail, lastCode } = this.all.get(id) ?? {}; return { ...(askMs === undefined ? {} : { askMs: Math.round(askMs) }), ...(startMs === undefined ? {} : { startMs: Math.round(startMs) }), ...(lastFail === undefined ? {} : { lastFail }), ...(lastCode ? { lastCode } : {}) }; }
  save(): void {
    if (!this.dirty || !this.path) return;
    this.dirty = false;
    writeFileSync(`${this.path}.new`, JSON.stringify(Object.fromEntries(this.all)), { mode: 0o600 }); renameSync(`${this.path}.new`, this.path);
  }
}
