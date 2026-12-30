import test from 'node:test';
import assert from 'node:assert/strict';
import { leagueRings, readRecaps, teamRings, wantsRecap, withLeague, withTeam, type Recaps } from '../src/lib/recaps.ts';

const now = Date.parse('2026-12-30T22:00:00+02:00');
const mine = (recaps?: Recaps) => ({ teams: [{ id: 1 }, { id: 2 }], leagues: [{ id: 42 }], favs: [1], games: [], recaps });
const g = (home: number, away: number, competitionId = 9, hoursAgo = 3) => ({ startTime: new Date(now - hoursAgo * 36e5).toISOString(), competitionId, homeCompetitor: { id: home }, awayCompetitor: { id: away } });

test('until something is chosen, only the favourites ring, as before', () => assert.deepEqual([g(1, 8), g(8, 1), g(2, 8), g(7, 8, 42)].map((x) => wantsRecap(mine(), x)), [true, true, false, false]));
test('a favourite can be turned off and on again', () => {
  const off = mine(withTeam(mine(), 1, false));
  assert.equal(wantsRecap(off, g(1, 8)), false); assert.equal(teamRings(mine(withTeam(off, 1, true)), 1), true);
});
test('a team that is not a favourite can be turned on alone', () => { const p = mine(withTeam(mine(), 2, true)); assert.equal(wantsRecap(p, g(8, 2)), true); assert.equal(teamRings(p, 1), true); assert.equal(teamRings(mine(withTeam(p, 2, false)), 2), false); });
test('a league rings for every game of it, and only of it', () => { const p = mine(withLeague(mine(), 42, true, now - 5 * 36e5)); assert.equal(wantsRecap(p, g(7, 8, 42)), true); assert.equal(wantsRecap(p, g(7, 8, 9)), false); assert.equal(leagueRings(mine(withLeague(p, 42, false, now)), 42), false); });
test('turning a league on does not ring for games that were already over', () => { const p = mine(withLeague(mine(), 42, true, now)); assert.equal(wantsRecap(p, g(7, 8, 42, 5)), false); assert.equal(wantsRecap(p, g(7, 8, 42, 1)), true); });
test('a team or a league that is no longer followed stays silent', () => { const p = { ...mine({ on: [5], off: [], leagues: { 77: 1 } }) }; assert.equal(wantsRecap(p, g(5, 8, 77)), false); });
test('a backup keeps the choice without what is not an id', () => {
  assert.deepEqual(readRecaps({ on: [2, 'x', -1], off: null, leagues: { 42: 5, x: 1, 7: 'q' } }), { on: [2], off: [], leagues: { 42: 5 } });
  for (const x of [undefined, null, 5, 'x', []]) assert.equal(readRecaps(x), undefined);
});
