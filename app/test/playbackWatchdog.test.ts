import test from 'node:test';
import assert from 'node:assert/strict';
import { playbackWatchdog, type PlaybackSample } from '../src/streaming/watchdog.ts';

function simulate() {
  const check = playbackWatchdog();
  let now = 0, time = 0;
  return (count: number, sample: Partial<PlaybackSample> = {}, moving = false, jump = 500) => {
    let fail = false;
    for (let i = 0; i < count; i++) {
      now += jump;
      if (moving) time += .5;
      fail = check({ now, time, active: true, paused: false, rendered: false, error: false, ...sample });
      if (fail) break;
    }
    return fail;
  };
}

test('audio progress alone does not prevent a no-picture startup timeout', () => {
  const tick = simulate();
  assert.equal(tick(50, {}, true), false);
  assert.equal(tick(1, {}, true), true);
});
test('real video playback remains stable and a genuine stall fails after 20 seconds', () => {
  const tick = simulate();
  assert.equal(tick(500, { rendered: true }, true), false);
  assert.equal(tick(39, { rendered: true }), false);
  assert.equal(tick(1, { rendered: true }), true);
});
test('background, pause, and suspension do not trigger failover', () => {
  const tick = simulate();
  assert.equal(tick(45), false);
  assert.equal(tick(300, { active: false }), false);
  assert.equal(tick(45), false);
  assert.equal(tick(300, { paused: true }), false);
  assert.equal(tick(35), false);
  assert.equal(tick(1, {}, false, 120_000), false);
  assert.equal(tick(45), false);
  assert.equal(tick(500, { rendered: true }, true), false);
});
test('a genuine error fails promptly only during foreground playback', () => {
  const tick = simulate();
  assert.equal(tick(1, { active: false, error: true }), false);
  assert.equal(tick(1, { paused: true, error: true }), false);
  assert.equal(tick(1, { error: true }), true);
});
