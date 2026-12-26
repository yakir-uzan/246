import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reach } from '../src/lib/reach.ts';

const on = (...l: number[]) => (n: number) => l.includes(n);
test('nothing around the opening day before it is loaded', () => assert.deepEqual(reach({ back: 2, on: 2 }, on(-1, 1)), { from: 0, to: 0 }));
test('a day that is not loaded stops the list, without a hole', () => assert.deepEqual(reach({ back: 3, on: 2 }, on(-3, -1, 0, 2)), { from: -1, to: 0 }));
test('loaded days beyond what was asked for stay out', () => assert.deepEqual(reach({ back: 1, on: 1 }, on(-2, -1, 0, 1, 2)), { from: -1, to: 1 }));
