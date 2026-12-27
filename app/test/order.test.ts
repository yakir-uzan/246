import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arranged, moved, slot } from '../src/lib/order.ts';

const id = (x: string) => x;
test('the kept order comes first and new things after it', () => assert.deepEqual(arranged(['a', 'b', 'c', 'd'], ['c', 'gone', 'a'], id), ['c', 'a', 'b', 'd']));
test('without a kept order nothing moves', () => assert.deepEqual(arranged(['b', 'a'], undefined, id), ['b', 'a']));

// Hebrew: 'all' at the right end, then a, b, c towards the left.
const spots = { all: { x: 300, w: 50 }, a: { x: 200, w: 96 }, b: { x: 100, w: 96 }, c: { x: 0, w: 96 } }, row = ['all', 'a', 'b', 'c'];
test('places follow the order, from the right', () => { assert.deepEqual(row.map((k) => slot(row, spots, k, 4)), [300, 200, 100, 0]); assert.deepEqual(['all', 'c', 'a', 'b'].map((k) => slot(['all', 'c', 'a', 'b'], spots, k, 4)), [300, 200, 100, 0]); });
test('a held thing stays where it is until it passes the middle of its neighbour', () => { assert.deepEqual(moved(row, spots, 'a', 248, 4, 1), row); assert.deepEqual(moved(row, spots, 'a', 205, 4, 1), row); assert.deepEqual(moved(row, spots, 'a', 140, 4, 1), ['all', 'b', 'a', 'c']); });
test('it can go to both ends, but never before what is pinned', () => { assert.deepEqual(moved(row, spots, 'a', 20, 4, 1), ['all', 'b', 'c', 'a']); assert.deepEqual(moved(row, spots, 'c', 340, 4, 1), ['all', 'c', 'a', 'b']); });
