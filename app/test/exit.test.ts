import test from 'node:test';
import assert from 'node:assert/strict';
import { AGAIN, forget, stay, waiting } from '../src/lib/exit.ts';

test('the first press stays, the second leaves, and the next visit starts over', () => {
  forget();
  assert.equal(stay(1000), true); assert.equal(waiting(), true);
  assert.equal(stay(1800), false); assert.equal(waiting(), false);
  assert.equal(stay(1900), true);
});
test('a late second press is a first press again', () => {
  forget();
  assert.equal(stay(1000), true);
  assert.equal(stay(1000 + AGAIN), true);
  assert.equal(stay(1000 + AGAIN + 300), false);
});
test('a clock that moved back does not leave', () => {
  forget();
  assert.equal(stay(5000), true);
  assert.equal(stay(1000), true);
});
