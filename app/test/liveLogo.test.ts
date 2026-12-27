import test from 'node:test';
import assert from 'node:assert/strict';
import { LIVE_MATCH_VIDEO_LOGO, showVideoLogo } from '../src/video/liveLogo.ts';

test('temporarily hide the animated logo only in live match video states', () => {
  assert.equal(showVideoLogo(true), LIVE_MATCH_VIDEO_LOGO);
  assert.equal(showVideoLogo(false), true);
});
