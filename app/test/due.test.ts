import test from 'node:test';
import assert from 'node:assert/strict';
import { due, rings, type Kind, type Row } from '../src/lib/due.ts';

const now = Date.parse('2026-12-26T22:00:00+02:00');
const g = (id: number, home: number, away: number, hoursAgo: number, k: Kind | null = 'recap') => ({ id, startTime: new Date(now - hoursAgo * 36e5).toISOString(), homeCompetitor: { id: home }, awayCompetitor: { id: away }, k });
const ask = (l: ReturnType<typeof g>[], told: string[] = [], starred: number[] = []) => due<Row & { k: Kind | null }>(l, (x) => [x.homeCompetitor.id, x.awayCompetitor.id].includes(562), starred, told, (x) => x.k, now).map((x) => `${x.g.id}-${x.k}`);

test('a favourite at home or away, or a starred game', () => assert.deepEqual(ask([g(1, 562, 9, 3), g(2, 9, 562, 3), g(3, 8, 9, 3), g(4, 8, 9, 3)], [], [4]), ['1-recap', '2-recap', '4-recap']));
test('what is wanted is asked for each kind by itself', () => assert.deepEqual(due<Row & { k: Kind | null }>([g(1, 562, 9, 1, 'live'), g(2, 562, 9, 3)], (_, k) => k === 'recap', [], [], (x) => x.k, now).map((x) => x.g.id), [2]));
test('a recap that was up before the app was opened stays silent; one that comes up later rings', () => {
  assert.equal(rings('recap', true, false), false);
  assert.equal(rings('recap', true, true), true);
  assert.equal(rings('recap', false, false), true);
  assert.equal(rings('live', true, false), true);
});
test('each thing rings once', () => assert.deepEqual(ask([g(1, 562, 9, 3), g(1, 562, 9, 3)], []), ['1-recap']));
test('the broadcast and the recap ring separately', () => { assert.deepEqual(ask([g(1, 562, 9, 1, 'live')], []), ['1-live']); assert.deepEqual(ask([g(1, 562, 9, 3)], ['1-live']), ['1-recap']); assert.deepEqual(ask([g(1, 562, 9, 3)], ['1-recap']), []); });
test('old games and games that have not begun stay silent', () => assert.deepEqual(ask([g(1, 562, 9, 30), g(2, 562, 9, -2, null)]), []));
