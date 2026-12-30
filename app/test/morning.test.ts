import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mornings, type Next } from '../src/lib/morning.ts';

const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m);
const g = (id: number, home: number, away: number, d: Date): Next => ({ id, startTime: d.toISOString(), homeCompetitor: { id: home, name: `ק${home}` }, awayCompetitor: { id: away, name: `ק${away}` } });
const now = at(20, 22);
const run = (l: Next[], starred: number[] = [], t = now) => mornings(l, [1, 2], starred, t);

test('one ring at seven with every game of the day, by hour', () => {
  const [m, ...more] = run([g(11, 1, 9, at(21, 20, 30)), g(10, 8, 2, at(21, 18))]);
  assert.equal(more.length, 0);
  assert.equal(m?.at.getTime(), at(21, 7).getTime());
  assert.equal(m?.title, '2 משחקים היום');
  assert.equal(m?.body, '18:00 ק8 - ק2\n20:30 ק1 - ק9');
});
test('only favourites and starred games', () => assert.deepEqual(run([g(1, 8, 9, at(21, 20)), g(2, 8, 9, at(22, 20))], [2]).map((m) => m.id), ['morning-2026-12-22']));
test('no games, no ring', () => assert.deepEqual(run([]), []));
test('a game between two favourites is listed once', () => { const x = g(5, 1, 2, at(21, 20)); assert.equal(run([x, x])[0]?.title, 'משחק אחד היום'); });
test('a game after midnight belongs to the evening before', () => assert.deepEqual(run([g(1, 1, 9, at(22, 3))]).map((m) => m.id), ['morning-2026-12-21']));
test('a morning that has passed is not set again', () => assert.deepEqual(run([g(1, 1, 9, at(20, 23))]), []));
test('a restart before seven still sets this morning', () => assert.deepEqual(run([g(1, 1, 9, at(20, 23))], [], at(20, 6)).map((m) => m.id), ['morning-2026-12-20']));
test('the closed app finds its background task: the entry file loads it', () => assert.match(readFileSync(new URL('../index.ts', import.meta.url), 'utf8'), /^import '\.\/src\/lib\/alerts';$/m));
