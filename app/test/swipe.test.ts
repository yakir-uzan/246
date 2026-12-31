import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joined } from '../src/lib/joined.ts';
import { lands, roofAt, roofMove } from '../src/lib/swipe.ts';

test('a pull to the right opens the next choice, to the left the one before', () => { assert.equal(lands(140, 0, 393, 0, 3), 1); assert.equal(lands(-140, 0, 393, 1, 3), -1); });
test('a short quick flick is enough, a short slow one is not', () => { assert.equal(lands(40, 900, 393, 0, 3), 1); assert.equal(lands(40, 100, 393, 0, 3), 0); });
test('a flick back at the end of the pull cancels it', () => assert.equal(lands(60, -900, 393, 0, 3), 0));
test('nothing beyond the first and the last', () => { assert.equal(lands(300, 900, 393, 2, 3), 0); assert.equal(lands(-300, -900, 393, 0, 3), 0); });

const run = (ys: number[], step = 500) => ys.reduce((r, y, i) => roofMove(r, y, (i + 1) * step), roofAt());
test('the bars leave on the way down and come back on the way up', () => { assert.equal(run([20, 60, 100]).away, true); assert.equal(run([100, 200, 300, 280, 250]).away, false); });
test('near the top the bars are always there', () => assert.equal(run([100, 200, 30]).away, false));
test('days that join above are not a movement', () => assert.equal(run([0, 2400]).away, false));
test('the shift made by the bars themselves does not bring them back', () => assert.equal([60, 100, 60, 40].reduce((r, y, i) => roofMove(r, y, i * 20), roofAt()).away, true));

test('two answers become one, everyone once, the best known first', () => {
  const t = (id: number, popularityRank: number) => ({ id, name: String(id), popularityRank });
  assert.deepEqual(joined({ competitors: [t(5913, 664), t(13057, 25)] }, { competitors: [t(104, 45949), t(5913, 664)] }).competitors?.map((x) => x.id), [104, 5913, 13057]);
});
