import assert from 'node:assert/strict';
import { test } from 'node:test';
import { between, latest } from '../src/lib/moves.ts';

const now = Date.parse('2026-12-31T12:00:00Z');
const a = { athletes: [{ id: 1, name: 'א' }, { id: 2, name: 'ב' }], competitors: [{ id: 10, name: 'חיפה' }, { id: 11, name: 'ברצלונה' }], transfers: [
  { id: 1, origin: 10, target: 11, time: '2026-12-20T00:00:00', athleteId: 1 }, { id: 2, origin: 11, target: 11, time: '2026-12-30T00:00:00', athleteId: 2 },
  { id: 2, origin: 11, target: 11, time: '2026-12-30T00:00:00', athleteId: 2 }, { id: 3, origin: 10, target: 99, time: '2026-12-29T00:00:00', athleteId: 7 }, { id: 4, origin: 10, target: 11, time: '2027-06-30T00:00:00', athleteId: 1 },
] } as unknown as Parameters<typeof latest>[0];

test('moves: newest first, each once, only known players, nothing from the far future', () => assert.deepEqual(latest(a, now).map((x) => [x.t.id, x.way]), [[2, 'ברצלונה'], [1, 'מחיפה לברצלונה']]));
test('moves: an unknown team is left out of the words', () => { assert.equal(between('חיפה', undefined), 'מחיפה'); assert.equal(between(undefined, 'חיפה'), 'לחיפה'); assert.equal(between(undefined, undefined), ''); });
test('moves: an empty answer gives an empty list, and the list is cut', () => { assert.deepEqual(latest({}, now), []); assert.equal(latest(a, now, 1).length, 1); });
