import { test } from 'node:test';
import assert from 'node:assert/strict';
import { embedFault, isFault, isFinal, sayFault, worthTelling } from '../src/playback/fault.ts';
import { look, WELL, type Health, type Sample, type Say } from '../src/playback/health.ts';
import { START, step } from '../src/playback/machine.ts';

/** Runs the watch second by second; `f` says how the player stands at each. */
function watch(seconds: number, f: (i: number) => Partial<Sample>, h: Health = WELL, from = 0) {
  const say: (Say & { i: number })[] = [];
  for (let i = from; i < from + seconds; i++) { const r = look(h, { now: i * 1000, at: i, wanted: true, framed: true, waiting: false, ...f(i) }); h = r.h; say.push(...r.say.map((x) => ({ ...x, i }))); }
  return { h, say };
}
test('a picture is verified only after it really ran for fifteen seconds', () => {
  assert.deepEqual(watch(15, () => ({})).say, []);
  assert.deepEqual(watch(17, () => ({})).say, [{ k: 'verified', i: 15 }]);
  assert.deepEqual(watch(60, () => ({ framed: false })).say, [], 'sound without a picture is not verified');
});
test('a picture that stands still is noticed once, after eight seconds', () => {
  assert.deepEqual(watch(40, (i) => ({ at: Math.min(i, 5) })).say, [{ k: 'fault', fault: 'PLAYBACK_STALLED', i: 13 }]);
});
test('waiting for data is told, and becomes a failure after twenty seconds', () => {
  const r = watch(40, (i) => (i >= 5 ? { at: 5, waiting: true } : {})).say;
  assert.deepEqual(r.map((x) => [x.k, x.i]), [['waiting', 5], ['fault', 24]]);
  assert.equal((r[1] as { fault: string }).fault, 'BUFFERING_TIMEOUT');
});
test('a short wait is over by itself', () => {
  assert.deepEqual(watch(12, (i) => (i >= 5 && i < 9 ? { at: 5, waiting: true } : {})).say.map((x) => x.k), ['waiting', 'back']);
});
test('a pause, a stay in the back and a sleeping phone are not failures', () => {
  assert.deepEqual(watch(100, () => ({ at: 3, wanted: false })).say, []);
  const a = watch(5, () => ({})), b = look(a.h, { now: 600_000, at: 4, wanted: true, framed: true, waiting: false });
  assert.deepEqual(b.say, []);
});
test('a live time that jumps back still counts as moving', () => { assert.ok(!watch(60, (i) => ({ at: 100 - i })).say.some((x) => x.k === 'fault')); });
test('five minutes without trouble: one verification and nothing else', () => {
  const r = watch(301, () => ({}));
  assert.deepEqual(r.say.map((x) => x.k), ['verified']); assert.equal(r.h.total, 300_000);
});
test('every fault has its own Hebrew words', () => {
  for (const f of ['NO_START', 'EMBED_REFUSED', 'STREAM_DISCONNECTED', 'PLAYER_CRASHED', 'UNKNOWN'] as const) assert.match(sayFault(f), /^[א-ת ,]+$/);
  assert.equal(isFault('toString'), false);
});
test('a refusal is final, a break is not, and the one that may pass is told', () => {
  assert.equal(isFinal(embedFault(150)), true); assert.equal(isFinal(embedFault(5)), false); assert.equal(embedFault(100), 'EMBED_MISSING');
  assert.equal(worthTelling(['PLAYBACK_STALLED', 'EMBED_REFUSED']), 'PLAYBACK_STALLED');
  assert.equal(worthTelling([]), 'UNKNOWN');
});
test('the reason of a failure is kept by the player', () => {
  const m = step(START, { e: 'error', error: 'x', code: 'NO_START', fatal: true });
  assert.deepEqual(m.state, { s: 'failed', error: 'x', code: 'NO_START' });
});
