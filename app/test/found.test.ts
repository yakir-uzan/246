import { test } from 'node:test';
import assert from 'node:assert/strict';
import { found, hollow, lands } from '../src/api/found.ts';

test('a game brings both crests, its players, and its competition with the country', () => {
  const f = found({ competitions: [{ id: 42, countryId: 6 }, { id: 9 }], games: [{ id: 1, homeCompetitor: { id: 10 }, awayCompetitor: { id: 11 }, members: [{ id: 5, athleteId: 77 }, { id: 6 }] }] });
  assert.deepEqual([[...f.teams], [...f.faces], [...f.leagues]], [[10, 11], [77], [[42, 6], [9, undefined]]]);
});
test('leaders are faces among players and crests among teams', () => {
  const f = found({ stats: { athletesStats: { tables: [{ id: 1, rows: [{ entity: { id: 3 } }] }] }, competitorsStats: { tables: [{ id: 1, rows: [{ entity: { id: 4 } }] }] } } });
  assert.deepEqual([[...f.faces], [...f.teams]], [[3], [4]]);
});
test('photos only from secure addresses', () => assert.deepEqual([...found([{ image: 'https://a/b.jpg' }, { image: 'http://a/c.jpg' }, { image: '' }]).urls], ['https://a/b.jpg']));
test('an empty answer is told from a real one', () => { for (const x of [null, undefined, {}, []]) assert.ok(hollow(x)); for (const x of [{ games: [] }, [1], 0]) assert.ok(!hollow(x)); });
test('countries of competitions, from a list or a single one', () => assert.deepEqual([lands({ competitions: [{ id: 1, countryId: 2 }, { id: 3 }] }), lands({ id: 7, countryId: 8, hasStandings: true }), lands([1])], [[[1, 2]], [[7, 8]], []]));
