import test from 'node:test';
import assert from 'node:assert/strict';
import { pickLive, type Match, type Video } from '../src/video/pick.ts';

const v = (o: Partial<Video>): Video => ({ id: 'aaaaaaaaaaa', title: '', owner: '', ownerId: '', verified: false, live: false, ...o });
const cup: Match = { home: { name: 'מכבי חיפה', url: 'maccabi-haifa' }, away: { name: 'הפועל רעננה', url: 'hapoel-raanana' }, start: 0, basket: false };
const IFA = 'UC-5AVLhL2v04-lfbVzejRZQ';

test('a live broadcast must be live, official and of both teams', () => {
  const ok = v({ title: 'שידור חי: מכבי חיפה - הפועל רעננה', ownerId: IFA, live: true });
  assert.ok(pickLive([ok], cup));
  assert.equal(pickLive([{ ...ok, live: false }], cup), null);
  assert.equal(pickLive([{ ...ok, ownerId: 'x', verified: true, owner: 'Dollar VFX' }], cup), null);
  assert.equal(pickLive([{ ...ok, title: 'שידור חי: מכבי חיפה - הפועל חיפה' }], cup), null);
});
