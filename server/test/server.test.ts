import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeApp } from '../src/app.ts';
import { readConfig } from '../src/config.ts';
import { Devices } from '../src/devices.ts';
import { readEvent, redact, type Stored } from '../src/event.ts';
import { EventLog } from '../src/eventLog.ts';
import { googleOwner } from '../src/google.ts';
import { resolve } from '../src/providers/resolve.ts';
import type { Adapter, Match } from '../src/providers/types.ts';

const KEY = 'k'.repeat(40), LIM = { fileBytes: 2e6, totalBytes: 5e7, days: 14, minFreeBytes: 0 };
const CID = 'attempt-0001', ev = (o: object = {}) => ({ at: 1_798_000_000_000, cid: CID, sid: 'session-01', level: 'INFO', stage: 'play_pressed', ...o });
const tmp = () => mkdtempSync(join(tmpdir(), 's246-'));
const M: Match = { id: '42', home: ['a'], away: ['b'], start: 1, sport: 'football', state: 'live' };
const adapter = (id: string, find: Adapter['find'], extra: Partial<Adapter> = {}): Adapter => ({ id, name: id, licence: { basis: 'official', holder: 'test' }, find, ...extra });

async function up(o: { verify?: boolean; adapters?: Adapter[]; free?: () => number } = {}) {
  const dir = tmp(), log = new EventLog(join(dir, 'log'), { ...LIM, minFreeBytes: 10 }, Date.now, o.free ?? (() => 1e9)), devices = new Devices(join(dir, 'd.json'));
  const srv = makeApp({ edgeKey: KEY, log, devices, verify: async (t) => t === 'good' && o.verify !== false, adapters: o.adapters ?? [] });
  await new Promise<void>((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  const call = async (method: string, path: string, body?: unknown, token?: string, h: Record<string, string> = {}) => {
    const r = await fetch(base + path, { method, headers: { 'x-edge-key': KEY, ...(body === undefined ? {} : { 'content-type': 'application/json' }), ...(token ? { authorization: `Bearer ${token}` } : {}), ...h }, ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }) });
    return { status: r.status, data: (await r.json()) as Record<string, any>, headers: r.headers };
  };
  return { call, log, devices, dir, close: () => new Promise((ok) => { srv.close(ok); srv.closeAllConnections(); }) };
}

test('access: no edge key hides everything; no phone key, a wrong one and a removed phone are refused', async () => {
  const s = await up(), a = s.devices.add();
  try {
    for (const path of ['/health', '/v1/status']) assert.equal((await s.call('GET', path, undefined, a.token, { 'x-edge-key': 'wrong' })).status, 404);
    for (const [m, p, b] of [['GET', '/v1/status'], ['GET', `/v1/attempts/${CID}`], ['POST', '/v1/events', { events: [ev()] }], ['POST', '/v1/resolve', { match: M }], ['DELETE', '/v1/phone']] as const) {
      assert.equal((await s.call(m, p, b)).status, 401, `${p} without a key`);
      assert.equal((await s.call(m, p, b, 'x'.repeat(43))).status, 401, `${p} with a wrong key`);
    }
    assert.equal((await s.call('GET', '/v1/status', undefined, a.token)).status, 200);
    assert.equal((await s.call('DELETE', '/v1/phone', undefined, a.token)).status, 200);
    assert.equal((await s.call('GET', '/v1/status', undefined, a.token)).status, 401);
    assert.equal(s.log.bytes(), 0);
  } finally { await s.close(); }
});
test('one phone never sees the attempts of another', async () => {
  const s = await up(), a = s.devices.add(), b = s.devices.add();
  try {
    await s.call('POST', '/v1/events', { events: [ev()] }, a.token);
    assert.equal((await s.call('GET', `/v1/attempts/${CID}`, undefined, a.token)).data.events.length, 1);
    assert.deepEqual((await s.call('GET', `/v1/attempts/${CID}`, undefined, b.token)).data.events, []);
  } finally { await s.close(); }
});
test('enrolling: only the owner, a key that works, and few tries', async () => {
  const s = await up();
  try {
    assert.equal((await s.call('POST', '/v1/enrol', { idToken: 'bad' })).status, 401);
    const r = await s.call('POST', '/v1/enrol', { idToken: 'good' });
    assert.equal(r.status, 201);
    assert.equal((await s.call('GET', '/v1/status', undefined, r.data.token)).status, 200);
    assert.ok(!readFileSync(join(s.dir, 'd.json'), 'utf8').includes(r.data.token));
    const all = await Promise.all(Array.from({ length: 10 }, () => s.call('POST', '/v1/enrol', { idToken: 'bad' })));
    assert.ok(all.some((x) => x.status === 429));
  } finally { await s.close(); }
});
test('Google: another app, another person, an unverified or old sign-in, and a failure are all refused', async () => {
  const good = { aud: 'app', iss: 'https://accounts.google.com', email: 'Me@x.test', email_verified: 'true', exp: 2000 };
  const says = (c: object, ok = true) => googleOwner(['me@x.test'], 'app', (async () => new Response(JSON.stringify(c), { status: ok ? 200 : 400 })) as typeof fetch, () => 1_000_000)('a.b.c');
  assert.equal(await says(good), true);
  for (const bad of [{ aud: 'other' }, { email: 'you@x.test' }, { email_verified: 'false' }, { exp: 900 }, { iss: 'https://evil.test' }]) assert.equal(await says({ ...good, ...bad }), false, JSON.stringify(bad));
  assert.equal(await says(good, false), false);
  assert.equal(await googleOwner(['me@x.test'], 'app', (async () => { throw new Error('down'); }) as typeof fetch)('a.b.c'), false);
});
test('bad bodies are refused, and an event that is not exactly right is not kept', async () => {
  const s = await up(), a = s.devices.add();
  try {
    assert.equal((await s.call('POST', '/v1/events', '{', a.token)).status, 400);
    assert.equal((await s.call('POST', '/v1/events', { events: [] }, a.token)).status, 400);
    assert.equal((await s.call('POST', '/v1/events', { events: Array(101).fill(ev()) }, a.token)).status, 400);
    const big = await s.call('POST', '/v1/events', { x: 'y'.repeat(70_000) }, a.token).catch(() => ({ status: 413 }));
    assert.equal(big.status, 413);
    const r = await s.call('POST', '/v1/events', { events: [ev(), ev({ extra: 1 }), ev({ level: 'LOUD' }), ev({ cid: '../../etc' }), ev({ data: { a: { b: 1 } } })] }, a.token);
    assert.deepEqual([r.data.kept, r.data.refused], [1, 4]);
  } finally { await s.close(); }
});
test('nothing secret reaches the log', () => {
  const s = redact('GET https://u:pw@cdn.test/live.m3u8?token=abc123 Bearer abc.def-1 cookie: a=1; b=2');
  for (const x of ['pw', 'abc123', 'abc.def', 'a=1', 'live.m3u8']) assert.ok(!s.includes(x), x);
  assert.ok(s.includes('cdn.test'));
  assert.ok(!redact('"password":"hunter2" me@mail.test eyJhbGci.eyJzdWI.sig').match(/hunter2|me@mail|eyJ/));
  const e = readEvent(ev({ message: 'api_key=SECRET1', data: { note: 'x@y.test' }, stack: 'at https://a.test/p?sig=1' }));
  assert.ok(e && !JSON.stringify(e).match(/SECRET1|x@y|sig=1/));
});
test('the log: rotates, stays under its total, forgets after its days, and goes on after a restart', () => {
  let t = Date.parse('2026-12-01T10:00:00Z');
  const dir = join(tmp(), 'log'), lim = { fileBytes: 2000, totalBytes: 10_000, days: 14, minFreeBytes: 0 };
  let log = new EventLog(dir, lim, () => t, () => 1e9);
  const w = (n: number) => log.write([{ ...ev({ data: { n } }), side: 'app', device: 'p', got: t } as Stored]);
  for (let i = 0; i < 400; i++) { w(i); assert.ok(log.bytes() <= lim.totalBytes, `${log.bytes()} at ${i}`); }
  assert.ok(readdirSync(dir).length > 2);
  for (const f of readdirSync(dir)) assert.ok(statSync(join(dir, f)).size <= lim.fileBytes);
  const last = log.find('p', CID).at(-1); assert.equal(last?.data?.n, 399);
  log = new EventLog(dir, lim, () => t, () => 1e9); w(400);
  assert.equal(log.find('p', CID).at(-1)?.data?.n, 400);
  t += 15 * 864e5; log.prune(); w(401); log.prune();
  assert.deepEqual(log.find('p', CID).map((e) => e.data?.n), [401]);
});
test('a nearly full disk stops the log, and the app is told', async () => {
  const s = await up({ free: () => 1 }), a = s.devices.add();
  try {
    const r = await s.call('POST', '/v1/events', { events: [ev()] }, a.token);
    assert.equal(r.status, 200); assert.equal(r.data.full, true); assert.equal(s.log.bytes(), 0); assert.equal(s.log.dropped, 1);
  } finally { await s.close(); }
});
test('providers: a slow and a broken one cost only their own answer, and the order is kept', async () => {
  const ok = (id: string) => adapter(id, async () => ({ finding: 'STREAM_FOUND', confidence: 0.9, source: { kind: 'embed', player: 'youtube', id } }));
  let aborted = false;
  const slow = adapter('slow', (_m, s) => new Promise(() => { s.addEventListener('abort', () => { aborted = true; }); }), { timeoutMs: 40 });
  const from = performance.now(), r = await resolve(M, [slow, ok('one'), adapter('broken', async () => { throw new Error('boom'); }), ok('two')]);
  assert.ok(performance.now() - from < 1000);
  assert.deepEqual(r.sources.map((x) => x.provider), ['one', 'two']);
  assert.deepEqual(r.answers.map((x) => x.finding), ['PROVIDER_UNAVAILABLE', 'STREAM_FOUND', 'DISCOVERY_FAILED', 'STREAM_FOUND']);
  assert.ok(aborted);
});
test('providers: without a valid licence nobody is asked; an insecure address is not a source; at most four at once', async () => {
  let asked = 0, now = 0, peak = 0;
  const count = async () => { asked++; return { finding: 'MATCH_NOT_FOUND' as const }; };
  const r = await resolve(M, [adapter('a', count, { licence: { basis: 'licence', holder: ' ' } }), adapter('b', count, { licence: { basis: 'subscription', holder: 'x', until: '2020-01-01' } }), adapter('c', count, { licence: { basis: 'licence', holder: 'x', until: 'soon' } })]);
  assert.equal(asked, 0); assert.equal(r.status, 'NO_PROVIDERS');
  assert.equal((await resolve(M, [adapter('d', async () => ({ finding: 'STREAM_FOUND', source: { kind: 'stream', format: 'hls', url: 'http://x.test/a', live: true } }))])).status, 'NOT_FOUND');
  await resolve(M, Array.from({ length: 12 }, (_, i) => adapter(`p${i}`, async () => { peak = Math.max(peak, ++now); await new Promise((k) => setTimeout(k, 5)); now--; return { finding: 'MATCH_NOT_FOUND' as const }; })));
  assert.equal(peak, 4);
});
test('one attempt is followed through both sides under the same id', async () => {
  const s = await up({ adapters: [adapter('off', async () => ({ finding: 'MATCH_NOT_FOUND', reason: 'not on the list' }))] }), a = s.devices.add();
  try {
    await s.call('POST', '/v1/events', { events: [ev()] }, a.token);
    const r = await s.call('POST', '/v1/resolve', { match: M }, a.token, { 'x-correlation-id': CID, 'x-session-id': 'session-01' });
    assert.equal(r.data.status, 'NOT_FOUND'); assert.equal(r.headers.get('x-correlation-id'), CID);
    const got = (await s.call('GET', `/v1/attempts/${CID}`, undefined, a.token)).data.events as Stored[];
    assert.deepEqual(got.map((e) => [e.side, e.stage]), [['app', 'play_pressed'], ['server', 'provider_search']]);
    assert.ok(got.every((e) => !('device' in e)));
    assert.equal((await s.call('POST', '/v1/resolve', { match: { ...M, id: 'x' } }, a.token, { 'x-correlation-id': CID })).status, 400);
  } finally { await s.close(); }
});
test('settings: a missing or impossible one stops the start; a broken phone list is not taken for an empty one', () => {
  const env = { EDGE_KEY: KEY, DATA_DIR: '/tmp/x', OWNERS: 'me@x.test', GOOGLE_AUDIENCE: 'a' };
  assert.equal(readConfig(env).log.days, 14);
  for (const bad of [{ EDGE_KEY: '' }, { EDGE_KEY: 'short' }, { LOG_DAYS: '99' }, { PORT: 'x' }, { OWNERS: '' }]) assert.throws(() => readConfig({ ...env, ...bad }));
  const f = join(tmp(), 'd.json'); writeFileSync(f, '{oops');
  assert.throws(() => new Devices(f));
});
