import { test } from 'node:test';
import assert from 'node:assert/strict';
import { columnsOf, formOf, strikeText } from '../src/lib/columns.ts';

test('a league shows its own columns in its own order, and what is unknown is left out', () => {
  const c = columnsOf([{ key: 'gamesWon', name: '', isMajor: true }, { key: 'pct', name: '', isMajor: true }, { key: 'somethingNew', name: '' }, { key: 'nextMatch', name: '' }]);
  assert.deepEqual([c.main.map((x) => x.key), c.more.map((x) => x.key)], [['gamesWon', 'pct'], ['nextMatch']]);
});
test('without headers: the four of a football table', () => assert.deepEqual(columnsOf().main.map((x) => x.key), ['gamePlayed', 'goals', 'ratio', 'points']));
test('the newest result stands last', () => assert.deepEqual(formOf({ recentForm: [0, 1, 1, 2, 0] }), [0, 2, 1, 1, 0]));
test('results that are not known are not shown', () => { assert.deepEqual(formOf({ recentForm: [-1, 1] }), [1]); assert.deepEqual(formOf({}), []); });
test('a run in Hebrew', () => { assert.equal(strikeText('W3'), '3 נ'); assert.equal(strikeText('L1'), '1 ה'); assert.equal(strikeText(), '-'); });
