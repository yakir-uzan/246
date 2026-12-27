import test from 'node:test';
import assert from 'node:assert/strict';
import { matchPlan } from '../src/playback/matchPlan.ts';
import { START, step } from '../src/playback/machine.ts';
import { licensed, type Provider } from '../src/playback/providers.ts';
import { ROUNDS, STEADY_MS, afterFailure, afterWait } from '../src/playback/retry.ts';
import { choose, plan, resolveAll } from '../src/playback/select.ts';
import { NO_SESSIONS } from '../src/playback/adapters.ts';
import type { ContentId } from '../src/playback/types.ts';

const GAME: ContentId = { kind: 'game', id: '42' };
const film = { play: { youtube: 'abcdefghijk' }, more: [{ play: { youtube: 'ABCDEFGHIJK' } }] };
const some = matchPlan(GAME, film), none = matchPlan(GAME, null);

test('each round waits longer, and after the last one it gives up', () => {
  const waits: number[] = [];
  for (let round = 0; ; round++) { const n = afterFailure(round, 0, some); if (!n) break; waits.push(n.wait); assert.ok(waits.length < 20); }
  assert.deepEqual(waits, ROUNDS);
  assert.ok(ROUNDS.every((w, i) => w >= 5000 && (i === 0 || w > (ROUNDS[i - 1] as number))));
});
test('only a broadcast that really ran starts the count anew', () => {
  assert.equal(afterFailure(3, STEADY_MS - 1, some)?.round, 3);
  assert.equal(afterFailure(3, STEADY_MS, some)?.round, 0);
  assert.equal(afterFailure(ROUNDS.length, 0, some), null);
  assert.equal(afterFailure(ROUNDS.length, STEADY_MS, some)?.round, 0);
});
test('with no official or licensed source it never comes back by itself', () => {
  assert.equal(afterFailure(0, STEADY_MS, none), null);
  assert.equal(afterFailure(0, 0, matchPlan(GAME, { play: { site: 'https://example.test/' } })), null);
});
test('after the wait: play what is allowed, or wait on, or give up', () => {
  assert.equal(afterWait(0, some), 'play');
  assert.deepEqual(afterWait(0, none), { round: 1, wait: ROUNDS[1] });
  assert.equal(afterWait(ROUNDS.length - 1, none), null);
});
test('a licence that ran out between rounds is not played again', async () => {
  const p: Provider = { id: 'p', name: 'p', kind: 'stream', licence: { holder: 'h', scope: ['game'], until: '2027-01-01' },
    lookup: async () => ({ type: 'stream', content: GAME, format: 'hls', url: 'https://media.test/a.m3u8', live: true }) };
  const on = async (day: string) => matchPlan(GAME, null, plan(GAME, await resolveAll(GAME, [p], NO_SESSIONS, new Date(day))));
  assert.equal(licensed(p, GAME, new Date('2026-12-31')), true);
  assert.equal(afterWait(0, await on('2026-12-31')), 'play');
  assert.notEqual(afterWait(0, await on('2027-02-01')), 'play');
});
test('a failing source falls back to the next allowed one; a pause by hand moves nothing', () => {
  const failed = [{ e: 'load' as const }, { e: 'error' as const, error: 'x', fatal: true }].reduce(step, START);
  const paused = [{ e: 'load' as const }, { e: 'first-frame' as const }, { e: 'pause' as const }].reduce(step, START);
  assert.equal(choose(some.sources, 0, failed), 1);
  assert.equal(choose(some.sources, 1, failed), null);
  assert.equal(choose(some.sources, 0, paused), 0);
  assert.equal(step(paused, { e: 'stall' }).state.s, 'paused');
});
