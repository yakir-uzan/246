import { test } from 'node:test';
import assert from 'node:assert/strict';
import { discover, eligible, recover, resolve, safe, select, type Provider, type Source } from '../src/streaming/core.ts';
import type { Game } from '../src/api/types.ts';
import { OFFICIAL } from '../src/video/pick.ts';

const game: Game = {
  id: 123, sportId: 2, statusGroup: 3, statusText: 'LIVE', competitionId: 42,
  startTime: '2026-05-01T20:30:00+03:00',
  homeCompetitor: { id: 1, name: 'מכבי תל אביב', nameForURL: 'maccabi-tel-aviv' },
  awayCompetitor: { id: 2, name: 'הפועל ירושלים', nameForURL: 'hapoel-jerusalem' },
};
const now = Date.parse('2026-05-01T18:00Z');
const video = { title: 'מכבי ת״א נגד הפועל י-ם', live: true, ownerId: Object.keys(OFFICIAL)[2]!, verified: true, owner: 'league', id: 'abcdefghijk' };
const a: Source = { kind: 'youtube', id: video.id, label: 'a' };
const b: Source = { ...a, id: '12345678901', label: 'b' };
const provider: Provider = { id: 'mock', sports: [2], interval: 1000, hosts: [], priority: 2, timeout: 50, enabled: true, find: async () => [a] };

test('Hebrew aliases, English slugs and UTC agree', () => {
  assert.equal(resolve(game, [video], now).length, 1);
  assert.equal(resolve(game, [{ ...video, title: 'Maccabi Tel Aviv vs Hapoel Jerusalem' }], now).length, 1);
  assert.deepEqual(resolve(game, [video], now + 86400000), []);
});
test('do not attach a similar event, replay or unknown publisher', () => {
  for (const title of ['מכבי תל אביב נגד הפועל תל אביב', ...['נשים','U-19','נוער','כדורגל','highlights','watchalong'].map(t => video.title + ' ' + t)])
    assert.deepEqual(resolve(game, [{ ...video, title }], now), []);
  assert.deepEqual(resolve(game, [{ ...video, live: false }, { ...video, ownerId: 'constructor' }], now), []);
});
test('pre-game, final, cancelled, postponed and youth never query providers', async () => {
  let calls = 0;
  for (const patch of [{ statusGroup: 1 }, { statusGroup: 4 }, { statusText: 'בוטל' }, { statusText: 'נדחה' }, { competitionDisplayName: 'נוער' }]) {
    const g = { ...game, ...patch };
    assert.equal(eligible(g), false);
    assert.deepEqual(await discover(g, [{ ...provider, find: async () => { calls++; return [a]; } }]), []);
  }
  assert.equal(calls, 0);
});
test('no matches, single, deduplication, priorities and provider outage', async () => {
  const broken = { ...provider, find: async () => { throw new Error('offline'); } };
  assert.deepEqual(await discover(game, [{ ...provider, enabled: false }, { ...provider, sports: [1] }]), []);
  assert.deepEqual(await discover(game, [provider, broken]), [a]);
  await assert.rejects(discover(game, [broken]));
  assert.deepEqual(await discover(game, [provider, { ...provider, priority: 1, find: async () => [b,b] }]), [b,a]);
});
test('bounded retries, switch once, manual selection resets retry budget', () => {
  let session = select(a);
  for (const expected of [a,a,b,b,b]) {
    session = recover(session, [a,b])!;
    assert.equal(session.current, expected);
  }
  assert.equal(recover(session, [b,a]), null);
  assert.equal(select(b).attempt, 0);
});
test('reject script injection, credentials, local addresses and deceptive hosts', () => {
  const allowed = (url: string) => safe({ kind: 'hls', url, label: 'HD' }, ['tv.example.org']);
  assert.ok(allowed('https://tv.example.org/live.m3u8'));
  for (const address of ['http://tv.example.org', 'https://tv.example.org.evil.net', 'https://127.0.0.1', 'https://[::1]', 'javascript:alert(1)', 'https://user@tv.example.org', 'https://tv.example.org:444'])
    assert.equal(allowed(address), false);
  assert.equal(safe({ kind: 'youtube', id: "';alert(1);", label: '' }, []), false);
});
test('a large duplicate response makes one request and creates one option', async () => {
  let calls = 0;
  assert.deepEqual(await discover(game, [{ ...provider, find: async () => { calls++; return Array(10000).fill(a); } }]), [a]);
  assert.equal(calls, 1);
});

test('mobile embed reports buffering timeout, end and player errors but not a pause', async () => {
  const { runInNewContext } = await import('node:vm');
  const { youtubePage, heard } = await import('../src/video/bridge.ts');
  const script = youtubePage(video.id).match(/<script>([\s\S]+?)<\/script>/)![1]!;
  let timer: (() => void) | undefined, errors = 0;
  let events: { onStateChange: (e: {data: number}) => void; onError: () => void };
  runInNewContext(script + ';onYouTubeIframeAPIReady()', {
    window: { ReactNativeWebView: { postMessage: (msg: string) => { if (heard(msg)?.k === 'error') errors++; } } },
    YT: { Player: function (_el: string, config: { events: typeof events }) { events = config.events; } },
    setTimeout: (fn: () => void, delay: number) => { assert.equal(delay, 20000); timer = fn; },
    clearTimeout: () => { timer = undefined; },
  });
  events!.onStateChange({data: 2});
  assert.equal(timer, undefined);
  events!.onStateChange({data: 3});
  (timer as unknown as () => void)();
  events!.onStateChange({data: 0});
  events!.onError();
  assert.equal(errors, 3);
});
