import assert from 'node:assert/strict';
import test from 'node:test';
import { after, bells, gameOf, readOff, type Ring } from '../src/lib/bells.ts';
import type { Next } from '../src/lib/morning.ts';

const now = new Date(2027, 0, 1, 12), at = (h: number, m = 0, d = 1) => new Date(2027, 0, d, h, m);
const g = (id: number, home: number, away: number, d: Date): Next => ({ id, startTime: d.toISOString(), homeCompetitor: { id: home, name: `ק${home}` }, awayCompetitor: { id: away, name: `ק${away}` } });
const run = (l: Next[], starred: number[] = [], off: Ring[] = []) => bells(l, [1], starred, (k) => !off.includes(k), now).map((b) => `${b.id} ${b.at.getHours()}:${b.at.getMinutes()}`);

test('a favourite and a starred game ring before and at the start; others do not', () => assert.deepEqual(run([g(5, 1, 9, at(20)), g(6, 8, 9, at(21)), g(7, 8, 9, at(22))], [6]), ['game-5 19:50', 'start-5 20:0', 'game-6 20:50', 'start-6 21:0']));
test('each kind is turned off by itself', () => { assert.deepEqual(run([g(5, 1, 9, at(20))], [], ['before']), ['start-5 20:0']); assert.deepEqual(run([g(5, 1, 9, at(20))], [], ['start']), ['game-5 19:50']); assert.deepEqual(run([g(5, 1, 9, at(20))], [], ['start', 'before']), []); });
test('five minutes before the start only the start is left; a game that began is silent', () => { assert.deepEqual(run([g(5, 1, 9, at(12, 5))]), ['start-5 12:5']); assert.deepEqual(run([g(5, 1, 9, at(11))]), []); });
test('the same game once, and nothing beyond a week', () => { const x = g(5, 1, 9, at(20)); assert.equal(run([x, x]).length, 2); assert.deepEqual(run([g(5, 1, 9, at(20, 0, 20))]), []); });
test('what was turned off is read back, and a broken note turns nothing off', () => { assert.deepEqual(readOff('["recap","start","x"]'), ['start', 'recap']); assert.deepEqual(readOff(null), []); assert.deepEqual(readOff('{'), []); });
test('the words hold the hour, so a late ring is still true', () => assert.deepEqual(bells([g(5, 1, 9, at(20))], [1], [], () => true, now).map((b) => b.body), ['מתחיל ב-20:00', 'המשחק מתחיל, 20:00']));
test('a ring is taken down when it is no longer true, and a game that was called off is told', () => {
  const on = ['game-5', 'start-5', 'game-6', 'morning-2027-01-02'], x = (statusGroup: number, statusText = '') => after({ id: 5, statusGroup, statusText }, on);
  assert.deepEqual(x(2), { drop: [], word: null });
  assert.deepEqual(x(3), { drop: ['game-5'], word: null });
  assert.deepEqual(x(4, 'הסתיים'), { drop: ['game-5', 'start-5'], word: null });
  assert.deepEqual(x(4, 'נדחה'), { drop: ['game-5', 'start-5'], word: 'המשחק נדחה' });
});
test('only the rings of a game lead to a game', () => assert.deepEqual(['game-5', 'start-7', 'off-5', 'morning-2027-01-02', '5-live'].map(gameOf), [5, 7, null, null, null]));
