import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Follow } from '../src/trace/follow.ts';
import { Book } from '../src/trace/book.ts';
import type { Facts } from '../src/trace/event.ts';

const SITE = { provider: 'official-site', adapter: 'site-page', mode: 'SITE' };
function bench() {
  let t = 1_000; const out: ({ stage: string } & Facts)[] = [];
  const f = new Follow((_l, stage, x) => out.push({ stage, ...x }), () => t);
  return { f, out, pass: (ms: number) => { t += ms; }, names: () => out.map((e) => e.stage), last: () => out.at(-1)! };
}
test('a recap that plays is written from its opening to its end, with the time it was watched', () => {
  const b = bench(); b.f.opened(SITE); b.pass(2000); b.f.picture(true); b.f.picture(true);
  for (let i = 0; i < 20; i++) { b.f.stand({ at: i, on: true, wait: false }); b.pass(1000); }
  b.f.closed('x'); b.f.closed('again');
  assert.deepEqual(b.names(), ['source_opened', 'first_frame', 'playback_verified', 'view_closed']);
  assert.equal(b.out[1]!.ms, 2000); assert.equal(b.last().data?.watchedMs, 19_000);
});
test('an advertisement stops the film without being taken for a fault', () => {
  const b = bench(); b.f.opened(SITE); b.f.picture(true);
  for (let i = 0; i < 40; i++) { b.f.stand({ at: 3, on: true, wait: false, ad: true }); b.pass(1000); }
  b.f.stand({ at: 3, on: true, wait: false });
  assert.deepEqual(b.names(), ['source_opened', 'first_frame', 'advertisement', 'advertisement_over']);
});
test('a film that stands still is written down once', () => {
  const b = bench(); b.f.opened(SITE); b.f.picture(true);
  for (let i = 0; i < 30; i++) { b.f.stand({ at: 3, on: true, wait: false }); b.pass(1000); }
  assert.deepEqual(b.names(), ['source_opened', 'first_frame', 'no_progress']); assert.equal(b.last().code, 'PLAYBACK_STALLED');
});
test('what cannot be checked is never called verified', () => {
  const b = bench(); b.f.opened(SITE); b.f.picture(false, 'r');
  for (let i = 0; i < 30; i++) { b.f.stand({ at: i, on: true, wait: false }, false); b.pass(1000); }
  assert.ok(!b.names().includes('playback_verified') && !b.names().includes('first_frame')); assert.ok(b.names().includes('picture_unverifiable'));
});
test('a failure without a reason says so, and tells whether there was a picture', () => {
  const b = bench(); b.f.opened(SITE); b.f.failed(); assert.equal(b.last().code, 'NO_START');
  b.f.opened(SITE, 1); b.f.picture(true); b.f.failed(); assert.equal(b.last().code, 'UNKNOWN'); assert.ok(b.last().reason);
  b.f.failed('WEBVIEW_ERROR', 'm'); assert.equal(b.last().code, 'WEBVIEW_ERROR');
});
test('a page opened over a broadcast writes to its own attempt', () => {
  let n = 0; const b = new Book('session-0001', () => `attempt-000${++n}`);
  const main = b.begin('1', 'a - b'), aside = b.begin('1', 'a - b', true);
  b.log('INFO', 'main_line'); b.log('INFO', 'page_line', {}, aside); b.end(); b.log('INFO', 'page_later', {}, aside);
  const of = (c: string) => b.attempts.find((a) => a.cid === c)!.events.map((e) => e.stage);
  assert.deepEqual(of(main), ['main_line']); assert.deepEqual(of(aside), ['page_line', 'page_later']);
});
