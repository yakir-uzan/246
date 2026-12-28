import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Book, ATTEMPTS, LINES } from '../src/trace/book.ts';
import { makeEvent } from '../src/trace/event.ts';
import { report, summary } from '../src/trace/report.ts';
import { readEvent } from '../../server/src/event.ts';

const book = () => { let n = 0, t = 1_000; return new Book('session-0001', () => `attempt-${String(++n).padStart(4, '0')}`, () => (t += 1000)); };
const about = { version: '1', update: 'u', system: 'android 15', server: 'on' };

test('the server accepts every line the app writes, whatever was put in it', () => {
  const head = { at: 5, cid: 'attempt-0001', sid: 'session-0001', level: 'ERROR' as const, stage: 'source failed!' };
  const e = makeEvent(head, { matchId: '4', provider: 'ערוץ הספורט', adapter: 'a b', code: 'X', message: 'm'.repeat(900), stack: 's', ms: -3, attempt: 1.4, data: { 'a b': NaN, c: 'd', e: true } });
  assert.deepEqual(readEvent(JSON.parse(JSON.stringify(e))), e);
});
test('no secret and no address reaches the log', () => {
  const e = makeEvent({ at: 5, cid: 'attempt-0001', sid: 'session-0001', level: 'ERROR', stage: 'x' }, { message: 'GET https://u:p@cdn.example.com/a/b.m3u8?token=abc failed, Cookie: sid=1', reason: 'Authorization: Bearer abc.def', data: { a: 'https://x.example/live/key1' } });
  const t = JSON.stringify(e);
  for (const bad of ['m3u8', 'abc', 'sid=1', 'u:p', 'key1']) assert.ok(!t.includes(bad), bad);
  assert.ok(t.includes('cdn.example.com'));
});
test('small steps are written only when asked for, and nothing without an attempt', () => {
  const b = book();
  assert.equal(b.log('INFO', 'x'), null);
  b.begin('1', 'a - b'); assert.equal(b.log('DEBUG', 'x'), null); b.detail = true; assert.ok(b.log('DEBUG', 'x'));
  b.end(); assert.equal(b.log('ERROR', 'x'), null);
});
test('the log is bounded, and keeps the beginning and the end of a long attempt', () => {
  const b = book(); b.begin('1', 'a - b');
  for (let i = 0; i < LINES + 100; i++) b.log('INFO', `n${i}`);
  const e = b.attempts[0]!.events; assert.equal(e.length, LINES); assert.equal(e[0]!.stage, 'n0'); assert.equal(e.at(-1)!.stage, `n${LINES + 99}`);
  for (let i = 0; i < 50; i++) b.begin('2', 'c - d');
  assert.equal(b.attempts.length, ATTEMPTS); assert.ok(b.waiting.length <= 500);
});
test('lines leave the queue only once they were sent', () => {
  const b = book(); b.begin('1', 'a - b'); b.log('INFO', 'x'); const l = b.batch(); b.log('INFO', 'y');
  b.sent(l); assert.deepEqual(b.waiting.map((e) => e.stage), ['y']);
});
test('a broadcast that was open when the app went away says so the next time', () => {
  const a = book(); a.begin('1', 'a - b'); a.log('INFO', 'source_opened', { provider: 'p' });
  const b = book(); b.restore(JSON.parse(JSON.stringify(a.attempts)));
  assert.equal(b.attempts[0]!.events.at(-1)!.code, 'APP_GONE');
  const c = book(); c.restore(JSON.parse(JSON.stringify(b.attempts))); assert.equal(c.attempts[0]!.events.length, 2, 'and only once');
  c.restore('rubbish'); assert.equal(c.attempts.length, 1);
});
test('the report joins both sides by one id, in the order of time', () => {
  const b = book(); const cid = b.begin('1', 'a - b');
  b.log('INFO', 'discovery', { status: 'STREAM_FOUND' }); b.log('INFO', 'source_opened', { provider: 'p', mode: 'NATIVE' }); b.log('INFO', 'first_frame');
  b.log('INFO', 'playback_verified', { data: { watchedMs: 15_000 } }); b.log('ERROR', 'source_failed', { code: 'PLAYBACK_STALLED', data: { watchedMs: 40_000 } }); b.log('WARN', 'reconnect'); b.log('INFO', 'view_closed', { reason: 'the person closed it' });
  const a = b.attempts[0]!, mid = a.events[1]!.at + 1;
  const text = report(a, [{ at: mid, cid, sid: 's', level: 'DEBUG', stage: 'request', status: '200', side: 'server' }, { ...a.events[0]!, side: 'app' }], about);
  assert.ok(text.includes(`correlation: ${cid}`)); assert.match(text, /source_opened[\s\S]+server DEBUG request[\s\S]+first_frame/);
  assert.equal(text.match(/ discovery status/g)!.length, 1, 'what came back from the server is told once');
  const { fault, retries, watched, picture, state } = summary(a);
  assert.deepEqual({ fault, retries, watched, picture, state }, { fault: 'PLAYBACK_STALLED', retries: 1, watched: 40_000, picture: 'VERIFIED', state: 'CLOSED' });
});
