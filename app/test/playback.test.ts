import test from 'node:test';
import assert from 'node:assert/strict';
import { START, step, type Machine } from '../src/playback/machine.ts';
import { ProviderDenied, licensed, type Found, type Provider } from '../src/playback/providers.ts';
import { choose, plan, resolveAll } from '../src/playback/select.ts';
import { NO_SESSIONS, type Sessions } from '../src/playback/adapters.ts';
import type { ContentId, EngineEvent } from '../src/playback/types.ts';

const GAME: ContentId = { kind: 'game', id: '42' };
const LIC = { holder: 'test', scope: ['game' as const] };
const run = (evs: EngineEvent[], from: Machine = START) => evs.reduce(step, from);
const prov = (id: string, kind: Provider['kind'], found: Found | null | Error, extra: Partial<Provider> = {}): Provider =>
  ({ id, name: id, kind, licence: LIC, lookup: async () => { if (found instanceof Error) throw found; return found; }, ...extra });
const hls = (id = '42', url = 'https://media.test/a.m3u8'): Found => ({ type: 'stream', content: { kind: 'game', id }, format: 'hls', url, live: true });

test('sound or a playing flag without a first frame is still loading', () => {
  assert.equal(run([{ e: 'load' }, { e: 'play' }]).state.s, 'loading');
  assert.equal(run([{ e: 'load' }, { e: 'resume' }, { e: 'play' }]).state.s, 'loading');
});
test('the first real frame makes it playing; then pause, buffering and back', () => {
  let m = run([{ e: 'load' }, { e: 'play' }, { e: 'first-frame' }]);
  assert.equal(m.state.s, 'playing');
  m = step(m, { e: 'pause' }); assert.equal(m.state.s, 'paused');
  m = step(m, { e: 'play' }); assert.equal(m.state.s, 'playing');
  m = step(m, { e: 'stall' }); assert.equal(m.state.s, 'buffering');
  m = step(m, { e: 'resume' }); assert.equal(m.state.s, 'playing');
});
test('a passing error is buffering, a final one is failed', () => {
  const on = run([{ e: 'load' }, { e: 'first-frame' }]);
  assert.equal(step(on, { e: 'error', error: 'net', fatal: false }).state.s, 'buffering');
  assert.equal(step(on, { e: 'error', error: 'gone', fatal: true }).state.s, 'failed');
});

test('only a real failure moves to the next source; interruptions never do', () => {
  const srcs = plan(GAME, [{ status: 'playable', source: { kind: 'stream', provider: 'a', content: GAME, format: 'hls', url: 'https://a/x.m3u8', live: true } },
    { status: 'playable', source: { kind: 'stream', provider: 'b', content: GAME, format: 'dash', url: 'https://b/x.mpd', live: true } }]).sources;
  const paused = run([{ e: 'load' }, { e: 'first-frame' }, { e: 'pause' }]);
  const failed = run([{ e: 'load' }, { e: 'error', error: 'x', fatal: true }]);
  for (const i of ['pause', 'rotate', 'size', 'background'] as const) assert.equal(choose(srcs, 0, failed, i), 0);
  assert.equal(choose(srcs, 0, paused), 0);
  assert.equal(choose(srcs, 0, failed), 1);
  assert.equal(choose(srcs, 1, failed), null);
});

test('without a licence a provider is never asked', async () => {
  let asked = 0;
  const p = prov('x', 'stream', hls(), { licence: undefined, lookup: async () => { asked++; return hls(); } });
  assert.deepEqual(await resolveAll(GAME, [p], NO_SESSIONS), []);
  assert.equal(asked, 0);
  assert.equal(licensed({ ...p, licence: { holder: 'h', scope: ['game'], until: '2020-01-01' } }, GAME), false);
  assert.equal(licensed({ ...p, licence: { holder: 'h', scope: ['clip'] } }, GAME), false);
});
test('a source for another content, or not over https, is not playable', async () => {
  const r = await resolveAll(GAME, [prov('a', 'stream', hls('7')), prov('b', 'stream', hls('42', 'http://media.test/a.m3u8')), prov('c', 'stream', hls())], NO_SESSIONS);
  const p = plan(GAME, r);
  assert.deepEqual(p.sources.map((s) => s.provider), ['c']);
});
test('a details-only source returns metadata and never something to play', async () => {
  const r = await resolveAll(GAME, [prov('i', 'info', { type: 'info', info: { title: 'משחק' } }), prov('j', 'info', hls())], NO_SESSIONS);
  assert.equal(r[0]?.status, 'metadata');
  assert.equal(r[1]?.status, 'unavailable');
  const p = plan(GAME, r);
  assert.equal(p.sources.length, 0); assert.equal(p.empty, 'no-source'); assert.equal(p.info.length, 1);
});
test('sign-in: no session asks to sign in; a token reaches the documented lookup; a refusal is unauthorized', async () => {
  let got: string | undefined;
  const p = prov('s', 'signin', null, { lookup: async (_c, t) => { got = t; return hls(); } });
  const none = await resolveAll(GAME, [p], NO_SESSIONS);
  assert.deepEqual(none[0], { status: 'unauthorized', provider: 's', signIn: true });
  assert.equal(plan(GAME, none).empty, 'unauthorized');
  const signed: Sessions = { token: async () => 'tok' };
  assert.equal((await resolveAll(GAME, [p], signed))[0]?.status, 'playable'); assert.equal(got, 'tok');
  const denied = await resolveAll(GAME, [prov('d', 'signin', new ProviderDenied('unauthorized'))], signed);
  assert.equal(denied[0]?.status, 'unauthorized');
});
test('an embed provider gives only its own player, a stream provider never an embed of another', async () => {
  const e: Found = { type: 'embed', content: GAME, player: 'youtube', id: 'abc' };
  const r = await resolveAll(GAME, [prov('e', 'embed', e), prov('f', 'embed', hls()), prov('g', 'stream', new Error('down'))], NO_SESSIONS);
  assert.equal(r[0]?.status, 'playable'); assert.equal(r[1]?.status, 'unavailable'); assert.equal(r[2]?.status, 'unavailable');
});
test('no providers: nothing to play', async () => {
  const p = plan(GAME, await resolveAll(GAME, [], NO_SESSIONS));
  assert.equal(p.empty, 'no-source');
});

import { appendBackups, matchPlan } from '../src/playback/matchPlan.ts';
test('match screen routes matched official embeds to the new engine, never full pages', () => {
  const film = {
    play: { youtube: 'abcdefghijk' },
    more: [{ play: { youtube: 'abcdefghijk' } }, { play: { youtube: 'zzzzzzzzzzz' } }, { play: { site: 'https://example.test/page' } }, { play: { youtube: 'bad-id' } }],
  };
  const p = matchPlan(GAME, film, { sources: [
    { kind: 'stream', provider: 'test', content: GAME, url: 'https://media.test/a.m3u8', live: true, format: 'hls' },
    { kind: 'stream', provider: 'wrong-game', content: { kind: 'game', id: 'wrong' }, url: 'https://media.test/b.m3u8', live: true, format: 'hls' },
  ], info: [{title:'listing'}] });
  assert.equal(p.sources.length, 3);
  assert.deepEqual(p.sources.map(s => s.provider), ['official-embed','official-embed','test']);
  assert.equal(p.info.length, 1);
});
test('a directory-only result or malformed embed never exposes Play', () => {
  const p = matchPlan(GAME, { play: { site: 'https://example.test' } }, { sources: [], info: [{title:'listed'}], empty:'no-source' });
  assert.equal(p.sources.length, 0); assert.equal(p.empty,'no-source');
});
test('pre-frame pause does not incorrectly stop the loading watchdog; fatal failure is terminal', () => {
  const loading = run([{e:'load'}, {e:'play'}, {e:'pause'}]);
  assert.equal(loading.state.s, 'loading');
  const failed = step(loading, {e:'error', error:'no picture', fatal:true});
  assert.equal(step(failed, {e:'first-frame'}).state.s, 'failed');
  assert.equal(step(failed, {e:'resume'}).state.s, 'failed');
});

test('existing resolver result becomes an inline HLS source in the new engine, without inventing a provider URL', () => {
  const link = {name:'existing',url:'https://example.test/verified.m3u8',hls:true};
  const p = matchPlan(GAME,null,undefined,[link]);
  assert.deepEqual(p.sources,[{kind:'stream',provider:'existing',content:GAME,format:'hls',url:link.url,live:true}]);
  assert.equal(p.empty,undefined);
});
test('legacy compatibility does not admit webpages, generic channel or HTTP inputs', () => {
  const p=matchPlan(GAME,null,undefined,[
    {name:'site',url:'https://example.test/match'},
    {name:'station',url:'https://example.test/live.m3u8',channel:'1',hls:true},
    {name:'bad',url:'https://example.test/page',hls:true},
    {name:'insecure',url:'http://example.test/a.m3u8',hls:true}
  ]);
  assert.equal(p.sources.length,0);assert.equal(p.empty,'no-source');
});

test('late official video joins the fallback queue without interrupting playback', () => {
  const active = matchPlan(GAME, null, undefined, [{name:'feed',url:'https://example.test/live.m3u8',hls:true}]);
  const film = {play:{youtube:'abcdefghijk'}};
  const fresh = matchPlan(GAME, film);
  const updated = appendBackups(active, fresh);
  assert.equal(updated.sources[0], active.sources[0]);
  assert.equal(updated.sources[1], fresh.sources[0]);
  assert.equal(appendBackups(updated, fresh), updated);
  assert.equal(appendBackups(active, matchPlan({...GAME,id:'other'}, film)), active);
});
import { resumeStream } from '../src/playback/resumeStream.ts';
test('return from background recovers an expired live frame and respects manual pause', () => {
  const player = {currentTime:-14, duration:12, calls:0, play(){this.calls++}};
  resumeStream(player,true,true);
  assert.deepEqual([player.currentTime,player.calls],[-14,0]);
  resumeStream(player,true,false);
  assert.deepEqual([player.currentTime,player.calls],[7,1]);
  player.currentTime=3;
  resumeStream(player,true,false);
  assert.deepEqual([player.currentTime,player.calls],[3,2]);
});

test('late HLS results cannot duplicate a stream under another provider or replace a playing source', () => {
  const first = { name:'feed', url:'https://example.test/a.m3u8', hls:true };
  const active = matchPlan(GAME, null, undefined, [first]);
  const incoming = matchPlan(GAME, null, undefined, [
    {...first,name:'mirror'}, {...first,url:'https://example.test/b.m3u8'},
  ]);
  const result = appendBackups(active, incoming);
  assert.equal(result.sources.length, 2);
  assert.equal(result.sources[0], active.sources[0]);
  assert.equal(result.sources[1], incoming.sources[1]);
  assert.equal(appendBackups(result, incoming), result);
});

test('unseekable Android live playback can resume without a seek', () => {
  let played = false;
  resumeStream({get currentTime(){return -1;}, set currentTime(_t:number){throw Error('not seekable');},
    duration:20, play(){played=true;}},true,false);
  assert.equal(played,true);
});
