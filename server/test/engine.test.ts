import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Breaker, FAILS, FIRST_MS } from '../src/engine/breaker.ts';
import { Cache } from '../src/engine/cache.ts';
import { Engine } from '../src/engine/engine.ts';
import { alike, confidence, pick, SURE } from '../src/engine/names.ts';
import { context, load, Registry, setSwitch } from '../src/engine/registry.ts';
import { badLicence, badManifest, badSource, badUrl } from '../src/engine/rules.ts';
import { Scores } from '../src/engine/score.ts';
import { retryAfter } from '../src/engine/wire.ts';
import { ProviderError, type Candidate, type Source } from '../src/providers/contract.ts';
import { around } from '../src/providers/try.ts';
import { bench, fake, LIVE, manifest, ROW, START } from './bench.ts';

const never = () => new Promise<never>(() => {}), sleep = (ms: number) => new Promise((k) => setTimeout(k, ms));

test('names: the same club in other words, and never another team of the club', () => {
  for (const [a, b] of [['Melbourne City FC', 'melbourne-city'], ['Atlético Madrid', 'Atletico Madrid'], ['AC Milan', 'Milan'], ['מכבי ת״א', 'מכבי תא'], ['Paris Saint-Germain', 'Paris Saint Germain FC']] as const) assert.equal(alike(a, b), 1, `${a} / ${b}`);
  for (const [a, b] of [['Arsenal', 'Arsenal Women'], ['Barcelona', 'Barcelona B'], ['Chelsea', 'Chelsea U21'], ['מכבי חיפה', 'מכבי חיפה נוער'], ['', 'x']] as const) assert.equal(alike(a, b), 0, `${a} / ${b}`);
  assert.ok(alike('Manchester United', 'Manchester City') < 0.7); assert.ok(alike('Lakers', 'Los Angeles Lakers') >= 0.7);
});
test('matching: sure only when both teams, the time and the sport agree', () => {
  const c = (o: Partial<Candidate>): number => confidence(LIVE, { ...ROW, ...o });
  assert.ok(c({}) >= 0.95); assert.ok(c({ home: 'Auckland FC', away: 'Melbourne City' }) >= SURE, 'visitors first');
  assert.ok(c({ start: START + 10 * 60_000 }) >= 0.95); assert.equal(c({ start: START + 4 * 3_600_000 }), 0); assert.equal(c({ sport: 'tennis' }), 0);
  assert.ok(c({ home: 'Melbourne Victory' }) < SURE); assert.equal(c({ away: 'Sydney' }), 0);
  assert.equal(pick(LIVE, []).found, null); assert.equal(pick(LIVE, [{ ...ROW, ref: 'x', home: 'Melbourne Victory' }, ROW]).found?.ref, 'r1');
  const twins = pick({ ...LIVE, home: ['Rovers'], away: ['United'] }, [{ ...ROW, home: 'Rovers', away: 'Leeds United' }, { ...ROW, ref: 'r2', home: 'Rovers', away: 'Ayr United' }]);
  assert.ok(!twins.found && twins.why === 'two alike');
  assert.equal(pick(LIVE, [ROW, { ...ROW, ref: 'r2' }]).found?.ref, 'r1', 'the same match twice is not a doubt');
});
test('cache: kept for its time, asked once when asked twice at once, and an old answer stands in for a failed one', async () => {
  let t = 0, n = 0; const c = new Cache(2, () => t), make = async () => ++n;
  assert.deepEqual(await Promise.all([c.get('a', 10, make), c.get('a', 10, make)]), [1, 1]); assert.equal(await c.get('a', 10, make), 1);
  t = 11; assert.equal(await c.get('a', 10, make, 100), 2);
  t = 50; let told = false; assert.equal(await c.get('a', 10, async () => { throw new Error('x'); }, 100, () => { told = true; }), 2); assert.ok(told);
  t = 500; await assert.rejects(c.get('a', 10, async () => { throw new Error('x'); }, 100)); assert.equal(await c.get('a', 10, make), 3, 'a failure is not kept');
  c.drop('a'); assert.equal(await c.get('a', 10, make), 4); await c.get('b', 10, make); await c.get('d', 10, make); assert.equal(c.size, 2);
});
test('cache: what is dropped while it is being asked is not kept', async () => {
  let go = (_: number) => {}; const c = new Cache(9, () => 0), p = c.get('k', 100, () => new Promise<number>((k) => { go = k; }));
  await sleep(1); c.drop('k'); go(1); assert.equal(await p, 1); assert.equal(c.size, 0);
});
test('circuit breaker: opens after a few failures, lets one through, and waits longer each time', () => {
  let t = 0; const b = new Breaker(() => t);
  for (let i = 1; i < FAILS; i++) { assert.ok(b.ask()); b.bad(); }
  b.ok(); for (let i = 0; i < FAILS; i++) { assert.ok(b.ask()); b.bad(); }
  assert.equal(b.state, 'open'); assert.ok(!b.ask());
  t = FIRST_MS; assert.equal(b.state, 'half'); assert.ok(b.ask()); assert.ok(!b.ask(), 'only one'); b.bad(); assert.equal(b.backInMs, FIRST_MS * 2);
  t += FIRST_MS * 2; assert.ok(b.ask()); b.ok(); assert.equal(b.state, 'closed'); b.bad(90_000); assert.equal(b.backInMs, 90_000, 'the provider asked for it');
});
test('marks: reliable, available and quick go first; a fresh failure weighs; old news fades', () => {
  let t = START; const s = new Scores(undefined, () => t), at = (id: string) => s.mark(id).score, first = at('a');
  for (let i = 0; i < 5; i++) s.played('a', true); assert.ok(at('a') > first);
  s.played('b', false, 'PLAYER_ERROR'); const hurt = at('b'); assert.ok(hurt < first - 0.2);
  t += 11 * 60_000; const later = at('b'); assert.ok(later > hurt); t += 60 * 864e5; assert.ok(Math.abs(at('b') - first) < 0.01);
  s.asked('q', true, 100); s.started('q', 300); s.asked('z', true, 6000); s.started('z', 15_000); assert.ok(at('q') > at('z'));
  for (let i = 0; i < 4; i++) s.asked('z', false, 10); assert.ok(s.mark('z').availability < s.mark('q').availability);
});
test('marks outlive a restart, and a broken file is a fresh beginning', () => {
  const f = join(mkdtempSync(join(tmpdir(), 's246-')), 'scores.json'), s = new Scores(f); s.played('a', true); s.save();
  assert.equal(new Scores(f).mark('a').score, s.mark('a').score); writeFileSync(f, '{'); assert.equal(new Scores(f).mark('a').score, new Scores().mark('a').score);
});

test('engine: side by side, a slow and a broken one cost only their own answer', async () => {
  let aborted = false;
  const b = bench([
    fake('slow', { manifest: { limits: { timeoutMs: 500 } }, search: (_m, c) => { c.signal.addEventListener('abort', () => { aborted = true; }); return never(); } }),
    fake('one'), fake('broken', { search: async () => { throw new Error('boom'); } }), fake('two')]);
  const from = performance.now(), r = await b.engine.find(LIVE); assert.ok(performance.now() - from < 1500);
  assert.equal(r.status, 'FOUND'); assert.deepEqual(r.sources.map((x) => x.provider), ['one', 'two']); assert.ok(aborted);
  assert.deepEqual(r.answers.map((a) => [a.finding, a.code]), [['PROVIDER_UNAVAILABLE', 'TIMEOUT'], ['STREAM_FOUND', undefined], ['DISCOVERY_FAILED', 'PROVIDER_ERROR'], ['STREAM_FOUND', undefined]]);
});
test('engine: at most six at once, one end for all, other sports are not asked, and the same question is asked once', async () => {
  let now = 0, peak = 0, asked = 0; const busy = async () => { asked++; peak = Math.max(peak, ++now); await sleep(5); now--; return []; };
  const b = bench([...Array.from({ length: 14 }, (_, i) => fake(`p${i}`, { search: busy })), fake('hoops', { manifest: { sports: ['basketball'] }, search: busy })]);
  const [x, y] = await Promise.all([b.engine.find(LIVE), b.engine.find(LIVE)]); assert.equal(x, y); assert.equal(peak, 6); assert.equal(asked, 14);
  await b.engine.find(LIVE); assert.equal(asked, 14, 'from memory'); b.clock.t += 61_000; await b.engine.find(LIVE); assert.equal(asked, 28);
  const all = bench(Array.from({ length: 8 }, (_, i) => fake(`q${i}`, { search: never }))); const e = new Engine({ active: () => all.loaded, scores: all.scores, deadlineMs: 60 });
  const r = await e.find(LIVE); assert.ok(r.ms < 1000); assert.equal(r.answers.length, 8); assert.ok(r.answers.every((a) => a.code === 'TIMEOUT'));
  assert.equal((await bench([]).engine.find(LIVE)).status, 'NO_PROVIDERS');
});
test('engine: every way of not finding has its own name', async () => {
  const say = async (p: Parameters<typeof fake>[1]) => { const a = (await bench([fake('x', p)]).engine.find(LIVE)).answers[0]!; return [a.finding, a.code]; };
  assert.deepEqual(await say({ search: async () => [] }), ['MATCH_NOT_FOUND', undefined]);
  assert.deepEqual(await say({ search: async () => [{ ...ROW, home: 'Melbourne Victory' }] }), ['MATCH_CONFIDENCE_TOO_LOW', undefined]);
  assert.deepEqual(await say({ search: async () => [{ ...ROW, live: false }] }), ['STREAM_NOT_AVAILABLE', 'NOT_LIVE']);
  assert.deepEqual(await say({ open: async () => { throw new ProviderError('REGION'); } }), ['STREAM_NOT_AVAILABLE', 'REGION']);
  assert.deepEqual(await say({ open: async () => [] }), ['STREAM_NOT_AVAILABLE', undefined]);
  assert.deepEqual(await say({ search: async () => 'x' as never }), ['DISCOVERY_FAILED', 'BAD_ANSWER']);
  assert.deepEqual(await say({ search: async () => [null, { ref: 1 }, ROW] as never }), ['STREAM_FOUND', undefined]);
});
test('engine: a provider that keeps failing is left alone, comes back by itself, and an answer of "nothing" is not a failure', async () => {
  let asked = 0, sick = true; const b = bench([fake('x', { search: async () => { asked++; if (sick) throw new ProviderError('NETWORK'); return [ROW]; } })]);
  for (let i = 0; i < FAILS + 3; i++) await b.engine.find(LIVE);
  assert.equal(asked, FAILS); assert.equal((await b.engine.find(LIVE)).answers[0]!.code, 'CIRCUIT_OPEN'); assert.equal(b.engine.seen()[0]!.circuit, 'open');
  sick = false; b.clock.t += FIRST_MS; assert.equal((await b.engine.find(LIVE)).status, 'FOUND'); assert.equal(b.engine.seen()[0]!.circuit, 'closed');
  const none = bench([fake('y', { open: async () => { throw new ProviderError('NOT_FOUND'); }, manifest: { limits: { sourceTtlMs: 0 } } })]); for (let i = 0; i < 10; i++) await none.engine.find(LIVE); assert.equal(none.engine.seen()[0]!.circuit, 'closed');
});
test('engine: the older list stands in when a new one does not come, and this still counts against the provider', async () => {
  let sick = false; const b = bench([fake('x', { search: async () => { if (sick) throw new ProviderError('NETWORK'); return [ROW]; } })]);
  await b.engine.find(LIVE); const was = b.scores.mark('x').availability; sick = true; b.clock.t += 61_000;
  const r = await b.engine.find(LIVE); assert.equal(r.status, 'FOUND'); assert.ok(r.answers[0]!.notes.some((n) => n.includes('older'))); assert.ok(b.scores.mark('x').availability < was);
});
test('failover: a source that failed goes to the end, its address is asked anew, and one that refused is not offered again', async () => {
  let opened = 0; const b = bench([fake('a', { open: async () => { opened++; return [{ kind: 'stream', format: 'hls', live: true, url: 'https://play.a.example/a.m3u8' }]; } }), fake('b')]);
  const r = await b.engine.find(LIVE); assert.deepEqual(r.sources.map((s) => s.provider), ['a', 'b']); const id = r.sources[0]!.id;
  assert.ok(b.engine.outcome({ id, result: 'failed', code: 'STREAM_DISCONNECTED', watchedMs: 5000 }, 'attempt-1'));
  const next = await b.engine.find(LIVE); assert.deepEqual(next.sources.map((s) => s.provider), ['b', 'a'], 'by its mark'); assert.equal(opened, 2, 'a new address'); assert.equal(next.sources[1]!.id, id, 'the same broadcast keeps its id');
  assert.deepEqual((await b.engine.find(LIVE, [r.sources[1]!.id])).sources.map((s) => s.provider), ['a', 'b'], 'by what this phone went through');
  b.engine.outcome({ id, result: 'failed', code: 'EMBED_REFUSED' }, 'attempt-1'); assert.deepEqual((await b.engine.find(LIVE)).sources.map((s) => s.provider), ['b']);
  b.clock.t += 7 * 3_600_000; assert.equal((await b.engine.find(LIVE)).sources.length, 2);
  assert.ok(!b.engine.outcome({ id: 'x'.repeat(16), result: 'failed' }, 'attempt-1'), 'an unknown source changes nothing');
});
test('outcomes: a trouble of the phone does not hurt a provider, and one viewing counts once', async () => {
  const b = bench([fake('a')]), id = (await b.engine.find(LIVE)).sources[0]!.id, was = b.scores.mark('a').score;
  b.engine.outcome({ id, result: 'failed', code: 'NETWORK_LOST' }, 'attempt-1'); b.engine.outcome({ id, result: 'failed', code: 'STREAM_ENDED' }, 'attempt-1'); assert.equal(b.scores.mark('a').score, was);
  b.engine.outcome({ id, result: 'verified' }, 'attempt-1'); const one = b.scores.mark('a').score; b.engine.outcome({ id, result: 'verified' }, 'attempt-1'); assert.equal(b.scores.mark('a').score, one); assert.ok(one > was);
});

const viaNet = (url = 'https://api.x.example/list', method: 'GET' | 'POST' = 'GET', headers?: Record<string, string>) => fake('x', { search: async (_m, c) => { const r = await c.fetch(url, { method, ...(headers ? { headers } : {}) }); return r.json<Candidate[]>(); } });
const LIST = JSON.stringify([ROW]);
test('network: a short trouble is tried again with growing waits; a POST never is; an answer of 4xx is an answer', async () => {
  const b = bench([viaNet()], (_u, n) => (n === 1 ? { status: 503 } : n === 2 ? new Error('reset') : { text: LIST })), r = await b.engine.find(LIVE);
  assert.equal(r.status, 'FOUND'); assert.deepEqual(b.waits, [250, 500]); assert.equal(r.answers[0]!.tries, 2);
  const p = bench([viaNet(undefined, 'POST')], () => ({ status: 503 })); await p.engine.find(LIVE); assert.equal(p.calls.length, 1);
  const f = bench([viaNet()], () => ({ status: 404, text: '[]' })); await f.engine.find(LIVE); assert.equal(f.calls.length, 1);
  const g = bench([viaNet()], () => new Error('down')); assert.equal((await g.engine.find(LIVE)).answers[0]!.code, 'NETWORK'); assert.equal(g.calls.length, 3);
});
test('network: "come back in a minute" is obeyed, and the minute has a limit', async () => {
  const b = bench([viaNet()], () => ({ status: 429, headers: { 'retry-after': '60' } }));
  assert.equal((await b.engine.find(LIVE)).answers[0]!.code, 'RATE_LIMITED'); assert.equal(b.calls.length, 1); b.clock.t += 59_000; assert.equal((await b.engine.find(LIVE)).answers[0]!.code, 'CIRCUIT_OPEN');
  assert.equal(retryAfter('Thu, 01 Jan 1970 00:00:10 GMT', 4000), 6000); assert.equal(retryAfter('soon', 0), undefined);
  const x = fake('x', { manifest: { limits: { perMinute: 2 } }, search: async (_m, c) => { for (let i = 0; i < 3; i++) await c.fetch('https://api.x.example/'); return []; } }), l = bench([x], () => ({}));
  assert.equal((await l.engine.find(LIVE)).answers[0]!.code, 'RATE_LIMITED'); assert.equal(l.calls.length, 2);
});
test('network: only the listed sites, also after a jump, no borrowed identity, and a key does not travel', async () => {
  for (const u of ['https://other.example/', 'http://api.x.example/', 'https://127.0.0.1/', 'https://localhost/', 'https://u:p@api.x.example/', 'https://api.x.example:8443/', 'https://api.x.example.evil.example/']) { const b = bench([viaNet(u)], () => ({ text: LIST })); assert.equal((await b.engine.find(LIVE)).answers[0]!.code, 'NOT_ALLOWED', u); assert.equal(b.calls.length, 0, u); }
  const out = bench([viaNet()], () => ({ status: 302, headers: { location: 'http://169.254.169.254/' } })); assert.equal((await out.engine.find(LIVE)).answers[0]!.code, 'NOT_ALLOWED'); assert.equal(out.calls.length, 1);
  for (const h of ['Referer', 'Cookie', 'User-Agent', 'Origin']) { const b = bench([viaNet(undefined, 'GET', { [h]: 'x' })], () => ({ text: LIST })); assert.equal((await b.engine.find(LIVE)).answers[0]!.code, 'NOT_ALLOWED', h); assert.equal(b.calls.length, 0); }
  const p = viaNet(undefined, 'GET', { authorization: 'Bearer k' }); (p.manifest as { hosts: string[] }).hosts = ['api.x.example', 'cdn.x.example'];
  const j = bench([p], (_u, n) => (n === 1 ? { status: 302, headers: { location: 'https://cdn.x.example/l' } } : { text: LIST })); assert.equal((await j.engine.find(LIVE)).status, 'FOUND');
  assert.equal(new Headers(j.calls[0]!.init.headers).get('authorization'), 'Bearer k'); assert.equal(new Headers(j.calls[1]!.init.headers).get('authorization'), null);
  assert.equal((await bench([viaNet()], () => ({ text: 'x'.repeat(3e6) })).engine.find(LIVE)).answers[0]!.code, 'BAD_ANSWER'); assert.equal((await bench([viaNet()], () => ({ text: '<html>' })).engine.find(LIVE)).answers[0]!.code, 'BAD_ANSWER');
});
test('playlist check: only a real playlist is offered, and only when asked for', async () => {
  const go = async (text: string, status = 200) => (await bench([fake('x', { manifest: { probe: true } })], () => ({ text, status })).engine.find(LIVE)).status;
  assert.equal(await go('#EXTM3U\n'), 'FOUND'); assert.equal(await go('<html>'), 'NOT_FOUND'); assert.equal(await go('', 403), 'NOT_FOUND'); const b = bench([fake('x')]); await b.engine.find(LIVE); assert.equal(b.calls.length, 0);
});
test('sources: three ways to play, and nothing that is not in the manifest', () => {
  const m = manifest('x', { playHosts: ['play.x.example', '*.cdn.example'] }), hls = (o: object = {}): Source => ({ kind: 'stream', format: 'hls', live: true, url: 'https://play.x.example/a', ...o }) as Source;
  for (const s of [hls(), hls({ url: 'https://a.b.cdn.example/x' }), hls({ headers: { Authorization: 'Bearer x' } }), { kind: 'embed', player: 'youtube', id: 'gCNeDWCI0vo' }, { kind: 'embed', player: 'frame', url: 'https://play.x.example/e' }, { kind: 'page', url: 'https://play.x.example/p' }] as Source[]) assert.equal(badSource(s, m, 0), null, JSON.stringify(s));
  for (const s of [hls({ url: 'https://cdn.example/x' }), hls({ url: 'http://play.x.example/a' }), hls({ format: 'avi' }), hls({ expiresAt: 5 }), hls({ headers: { Referer: 'https://a' } }), hls({ headers: { 'X-A': 'a\r\nb' } }), { kind: 'embed', player: 'youtube', id: '../x' }, { kind: 'embed', player: 'other', url: 'https://play.x.example/' }, { kind: 'file', url: 'https://play.x.example/' }, null] as Source[]) assert.ok(badSource(s, m, 10), JSON.stringify(s));
  assert.ok(badSource({ kind: 'page', url: 'https://play.x.example/p' }, manifest('x', { modes: ['native'] }), 0));
});
test('licence and manifest: without a full and valid right nobody is asked', () => {
  const now = Date.parse('2026-12-28T12:00:00Z'), l = { basis: 'licence', holder: 'x', proof: 'y' } as const;
  assert.equal(badLicence(l, now), null); assert.equal(badLicence({ ...l, until: '2026-12-28' }, now), null);
  for (const x of [{ ...l, holder: ' ' }, { ...l, proof: '' }, { ...l, until: '2026-12-27' }, { ...l, until: 'soon' }, { ...l, basis: 'free' as never }]) assert.ok(badLicence(x, now));
  assert.equal(badManifest(manifest('x'), 'x'), null); for (const o of [{ id: 'y' }, { api: 2 as never }, { modes: [] }, { hosts: ['*'] }, { hosts: ['*.com'] }, { playHosts: ['10.0.0.1'] }, { version: '' }, { limits: { timeoutMs: 60_000 } }]) assert.ok(badManifest(manifest('x', o), 'x'), JSON.stringify(o));
  assert.ok(badUrl('https://x.internal/', ['x.internal']));
});

const FILE = (v: string, extra = '') => `export default (ctx: any) => ({ manifest: { id: 'tv', name: 'TV', version: '${v}', api: 1, licence: { basis: 'official', holder: 'h', proof: 'p' }, modes: ['native'], hosts: [], playHosts: [] }, search: async () => [], open: async () => [] ${extra} });\n`;
test('registry: a file is registered, works only when switched on, is replaced while running, and a broken one does not take its place', async () => {
  const dir = mkdtempSync(join(tmpdir(), 's246-p-')), file = join(dir, 'providers.json'), said: string[] = [], r = new Registry({ dir, file, say: (id, what) => said.push(`${id} ${what}`) }), f = join(dir, 'tv.ts'), at = () => r.list()[0];
  writeFileSync(f, FILE('1')); await r.refresh(); assert.equal(at()!.state, 'off'); assert.equal(r.active().length, 0);
  setSwitch(file, 'tv', { enabled: true, order: 7 }); await r.refresh(); assert.equal(at()!.version, '1'); assert.equal(r.active()[0]!.order, 7); const rev = r.active()[0]!.rev;
  writeFileSync(f, `${FILE('2')}\n`); await r.refresh(); assert.equal(at()!.version, '2'); assert.notEqual(r.active()[0]!.rev, rev);
  writeFileSync(f, 'export default 5;\n\n'); await r.refresh(); assert.equal(at()!.version, '2'); assert.equal(at()!.state, 'on'); assert.ok(at()!.problem); await r.refresh(); assert.equal(said.filter((s) => s.includes('previous')).length, 1, 'told once');
  writeFileSync(file, '{'); await r.refresh(); assert.equal(r.active().length, 1, 'half a file changes nothing'); setSwitchBack();
  function setSwitchBack() { rmSync(file); setSwitch(file, 'tv', { enabled: false }); }
  await r.refresh(); assert.equal(at()!.state, 'off'); setSwitch(file, 'tv', { enabled: true }); await r.refresh(); assert.equal(at()!.state, 'broken'); rmSync(f); await r.refresh(); assert.equal(r.list().length, 0);
});
test('registry: the licence is looked at with every question, and settings belong to one provider', async () => {
  const dir = mkdtempSync(join(tmpdir(), 's246-p-')), file = join(dir, 'p.json'); let t = Date.parse('2026-12-28T00:00:00Z'); writeFileSync(join(dir, 'tv.ts'), FILE('1').replace("proof: 'p'", "proof: 'p', until: '2026-12-28'")); setSwitch(file, 'tv', { enabled: true });
  const r = new Registry({ dir, file, now: () => t }); await r.refresh(); assert.equal(r.active().length, 1); t += 2 * 864e5; assert.equal(r.active().length, 0); assert.equal(r.list()[0]!.state, 'unlicensed');
  const c = context('my-tv', { PROVIDER_MY_TV_KEY: ' k ', PROVIDER_OTHER_KEY: 'o', EDGE_KEY: 'e' }, () => 0); assert.equal(c.setting('KEY'), 'k'); assert.equal(c.setting('../OTHER_KEY'), undefined); assert.equal(c.setting('EDGE_KEY'), undefined);
});

const DIR = join(import.meta.dirname, '../src/providers/adapters');
test('every provider in the folder keeps the contract and does not go around the engine', async () => {
  const files = readdirSync(DIR).filter((n) => n.endsWith('.ts')); assert.ok(files.includes('demo.ts'));
  for (const n of files) { const id = n.slice(0, -3); assert.deepEqual(around(readFileSync(join(DIR, n), 'utf8')), [], n); const p = await load(join(DIR, n), id, 'test', { setting: () => 'test', now: Date.now }); p.close?.(); }
  assert.equal(around("import { get } from 'node:http'; fetch('x'); process.env.A; console.log(1)").length, 4); assert.deepEqual(around('await call.fetch(url)'), []);
});
test('the example: found, opened in each way, its other teams and other matches are not', async () => {
  const p = await load(join(DIR, 'demo.ts'), 'demo', 'test2', { setting: () => undefined, now: () => START }), b = bench([p]), go = (home: string, away: string) => b.engine.find({ ...LIVE, home: [home], away: [away] });
  const a = await go('הדגמה תל אביב', 'הדגמה חיפה'); assert.equal(a.sources[0]!.mode, 'native'); assert.equal((await go('Demo Lions', 'Demo Tigers')).sources[0]!.mode, 'embedded');
  assert.equal((await go('Demo Eagles', 'Demo Sharks')).answers[0]!.code, 'NOT_LIVE'); assert.equal((await b.engine.find(LIVE)).status, 'NOT_FOUND');
});
