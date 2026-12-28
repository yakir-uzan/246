import test from 'node:test';
import assert from 'node:assert/strict';
import { askFor, readAnswer } from '../src/playback/answer.ts';
import { framePage, mayGo, readLook, WATCH_JS } from '../src/playback/engine/pageWatch.ts';
import { matchPlan } from '../src/playback/matchPlan.ts';
import { START, step } from '../src/playback/machine.ts';
import { choose, expired, fresh, join } from '../src/playback/select.ts';
import type { ContentId, PlaybackSource } from '../src/playback/types.ts';
import { Book } from '../src/trace/book.ts';

const GAME: ContentId = { kind: 'game', id: '42' }, NOW = 1_800_000_000_000, ID = 'abcdefghijklmnop';
const HLS = { kind: 'stream', format: 'hls', live: true, url: 'https://play.test/a.m3u8' };
const one = (source: object, o: object = {}) => ({ status: 'FOUND', answers: [{ provider: 'tv' }], sources: [{ id: ID, provider: 'tv', name: 'TV', source, ...o }] });
const read = (source: object, o?: object) => readAnswer(GAME, one(source, o), NOW).plan.sources[0];

test('the question: every name of the team, in the words the server takes, and a women’s match says so', () => {
  const g = { id: 42, sportId: 1, startTime: '2026-12-28T20:00:00+02:00', competitionDisplayName: 'ליגה', homeCompetitor: { id: 1, name: 'מלבורן סיטי', nameForURL: 'melbourne-city' }, awayCompetitor: { id: 2, name: 'אוקלנד', shortName: 'אוקלנד', nameForURL: 'auckland-fc' } };
  assert.deepEqual(askFor(g, 'live'), { id: '42', home: ['מלבורן סיטי', 'melbourne city'], away: ['אוקלנד', 'auckland fc'], start: Date.parse(g.startTime), sport: 'football', state: 'live', league: 'ליגה' });
  assert.deepEqual(askFor({ ...g, homeCompetitor: { id: 1, name: 'ארסנל', gender: 2 }, awayCompetitor: { id: 2, name: 'צ׳לסי נשים', gender: 2 } }, 'live')?.home, ['ארסנל women']);
  assert.equal(askFor({ ...g, sportId: 99 }, 'live'), null); assert.equal(askFor({ ...g, startTime: '' }, 'live'), null);
});
test('the answer: three ways to play, each with what the server needs to hear back', () => {
  assert.deepEqual(read({ ...HLS, expiresAt: NOW + 5, headers: { Authorization: 'x' } }), { ...HLS, provider: 'tv', content: GAME, headers: { Authorization: 'x' }, server: { id: ID, name: 'TV', expiresAt: NOW + 5 } });
  assert.equal(read({ kind: 'embed', player: 'youtube', id: 'gCNeDWCI0vo' })?.kind, 'embed');
  assert.deepEqual([read({ kind: 'embed', player: 'frame', url: 'https://p.test/e' }), read({ kind: 'page', url: 'https://p.test/p' })].map((s) => s?.kind === 'page' && s.frame), [true, false]);
});
test('the answer: whatever is not exactly right never reaches the player', () => {
  for (const s of [{ ...HLS, url: 'http://play.test/a' }, { ...HLS, url: 'javascript:1' }, { ...HLS, url: 'https://u:p@play.test/' }, { ...HLS, format: 'avi' }, { ...HLS, expiresAt: NOW - 1 }, { ...HLS, headers: { Referer: 'x' } }, { ...HLS, headers: { A: 'x\r\ny' } }, { kind: 'embed', player: 'youtube', id: '"><script>' }, { kind: 'file', url: 'https://a.test/' }]) assert.equal(read(s), undefined, JSON.stringify(s));
  assert.equal(read(HLS, { id: 'x' }), undefined); assert.equal(read(HLS, { provider: 'A b' }), undefined);
  for (const x of [null, [], 'x', {}, { sources: 5, answers: 'y' }]) assert.deepEqual(readAnswer(GAME, x, NOW), { plan: { sources: [], info: [], empty: 'no-source' }, status: 'NOT_FOUND', asked: 0 });
  assert.equal(readAnswer(GAME, { answers: [{ code: 'UNAUTHORIZED' }] }, NOW).plan.empty, 'unauthorized');
});
const src = (id: string, o: Partial<PlaybackSource> = {}): PlaybackSource => ({ kind: 'stream', provider: id, content: GAME, format: 'hls', live: true, url: `https://${id}.test/a.m3u8`, server: { id, name: id }, ...o }) as PlaybackSource;
test('order: the official film, then the licensed providers, then what the older search found; the same film once', () => {
  const p = matchPlan(GAME, { play: { youtube: 'abcdefghijk' } }, { sources: [src('a'), { kind: 'embed', provider: 'b', content: GAME, player: 'youtube', id: 'abcdefghijk' }], info: [] }, [{ name: 'old', url: 'https://old.test/x.m3u8', hls: true }, { name: 'same', url: 'https://a.test/a.m3u8', hls: true }]);
  assert.deepEqual(p.sources.map((s) => s.provider), ['official-embed', 'a', 'old']);
  assert.deepEqual(matchPlan(GAME, null, undefined, [{ name: 'old', url: 'https://old.test/x.m3u8', hls: true }]).sources.map((s) => s.provider), ['old'], 'with nothing from the server all is as it was');
});
test('an address that ran out is not opened, and what just failed waits at the end', () => {
  const old = src('old', { server: { id: 'old', name: 'x', expiresAt: NOW } }), plan = { sources: [src('a'), old, src('b')], info: [] };
  assert.ok(expired(old, NOW)); assert.deepEqual(fresh(plan, new Set(['a']), NOW).sources.map((s) => s.provider), ['b', 'a']); assert.equal(fresh({ sources: [old], info: [] }, new Set(), NOW).empty, 'no-source');
  const failed = step(step(START, { e: 'load' }), { e: 'error', error: 'x', fatal: true });
  assert.equal(choose(plan.sources, 0, failed, undefined, NOW), 2); assert.equal(choose([src('a'), old], 0, failed, undefined, NOW), null);
  assert.equal(join({ sources: [], info: [], empty: 'unauthorized' }, { sources: [], info: [], empty: 'no-source' }).empty, 'unauthorized'); assert.equal(join(plan, { sources: [], info: [], empty: 'no-source' }).empty, undefined);
});
test('a page is open and no more, until its own film shows a picture', () => {
  const open = [{ e: 'load' as const }, { e: 'shown' as const }, { e: 'play' as const }].reduce(step, START); assert.deepEqual(open, { state: { s: 'open' }, framed: false });
  const on = step(open, { e: 'first-frame' }); assert.equal(on.state.s, 'playing'); assert.equal(step(on, { e: 'shown' }).state.s, 'playing');
});
test('a page: its words are read as numbers only, it stays on its site, and an embedded player is written safely', () => {
  assert.deepEqual(readLook('{"k":"page","at":3.5,"on":true,"wait":"yes","pic":1,"muted":true,"url":"x"}'), { at: 3.5, on: true, wait: false, pic: false, muted: true });
  for (const x of ['', 'null', '{"k":"page"}', '{"k":"tick","at":1}']) assert.equal(readLook(x), null);
  const page = { url: 'https://www.tv.test/live', frame: false }, frame = { url: 'https://p.test/e', frame: true };
  assert.ok(mayGo(page, 'https://login.tv.test/', true)); assert.ok(!mayGo(page, 'https://ads.test/', true)); assert.ok(!mayGo(page, 'https://eviltv.test/', true)); assert.ok(mayGo(page, 'https://ads.test/', false)); assert.ok(!mayGo(page, 'intent://x', false));
  assert.ok(!mayGo(frame, 'https://p.test/e', true)); assert.ok(mayGo(frame, 'https://p.test/e', false)); assert.ok(mayGo(frame, 'https://com.uystudio.app246/', true)); assert.ok(!mayGo(frame, 'https://com.uystudio.app246.evil.test/', true));
  assert.ok(!framePage('https://a.test/"><script>').includes('"><script>'));
  assert.ok(!/\.(play|pause|click|remove)\(|\.(src|muted|currentTime|style)\s*=[^=]/.test(WATCH_JS), 'the watcher only looks');
});
test('the search and the play it led to are one attempt', () => { const b = new Book('s', () => 'new'); assert.equal(b.begin('42', 'x', false, 'from-the-search'), 'from-the-search'); assert.equal(b.begin('42', 'x'), 'new'); });
