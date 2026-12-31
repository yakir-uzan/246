import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pressed, REST, turned, upright } from '../src/video/turning.ts';

test('turning the phone sideways fills the screen, and standing it up gives the page back', () => {
  const big = turned(REST, true);
  assert.deepEqual(big, { size: 'full', by: 'turn', held: false });
  assert.deepEqual(turned(big, false), REST);
});
test('what the button filled stays filled however the phone turns', () => {
  const big = pressed(REST, 'full', false);
  assert.equal(turned(big, true).size, 'full');
  assert.equal(turned(turned(big, true), false).size, 'full');
});
test('made small while sideways: it does not jump back until the phone stood up', () => {
  const small = pressed(turned(REST, true), 'in', true);
  assert.deepEqual(small, { size: 'in', by: 'hand', held: true });
  assert.equal(turned(small, true).size, 'in');
  assert.equal(turned(turned(small, false), true).size, 'in');
  assert.equal(turned({ ...small, held: false }, true).size, 'full');
});
test('made small while upright: the next turn fills it again', () => {
  const small = pressed(pressed(REST, 'full', false), 'in', false);
  assert.equal(small.held, false);
  assert.equal(turned(small, true).size, 'full');
});
test('asking for the size it already has changes nothing', () => {
  const big = turned(REST, true);
  assert.equal(pressed(big, 'full', true), big);
  assert.equal(pressed(REST, 'in', true), REST);
});
test('upright is told by gravity, not by a phone that lies flat or sideways', () => {
  assert.equal(upright({ x: 0.1, y: -0.95 }), true);
  assert.equal(upright({ x: 0.98, y: 0.1 }), false);
  assert.equal(upright({ x: 0.02, y: 0.05 }), false);
  assert.equal(upright({ x: 0.7, y: 0.7 }), false);
});
