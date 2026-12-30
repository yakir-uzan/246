import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { GameEvent } from '../src/api/types.ts';
import { inOrder, minuteOf } from '../src/lib/timeline.ts';

const ev = (order: number, time: number | null, statusId: number | null = 6): GameEvent => ({ competitorId: 1, statusId, order, gameTime: time ?? 0, gameTimeDisplay: time === null ? null : `${time}'`, eventType: { id: 1, name: 'x' } });
const orders = (l: GameEvent[]) => inOrder(l).map((e) => e.order);

test('an event without a minute has no time and does not break the page', () => assert.equal(minuteOf(ev(1, null, null)), ''));
test('added time stands after the minute', () => assert.match(minuteOf({ gameTimeDisplay: "45'", addedTime: 2 }), /45'\+2/));
test('an event without a minute stands before the one that follows it, in its half', () => {
  const l = inOrder([ev(3, 60, 8), ev(1, 7), ev(2, null, null)]);
  assert.deepEqual(l.map((e) => e.order), [1, 2, 3]); assert.equal(l[1]?.statusId, 8);
});
test('the last event without a minute stays with the one before it', () => { const l = inOrder([ev(1, 7), ev(2, null, null)]); assert.deepEqual(l.map((e) => e.order), [1, 2]); assert.equal(l[1]?.statusId, 6); });
test('known minutes keep their order, whatever order they arrived in', () => assert.deepEqual(orders([ev(1, 30), ev(2, 12), ev(3, 70, 8)]), [2, 1, 3]));
