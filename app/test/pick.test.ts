import test from 'node:test';
import assert from 'node:assert/strict';
import { age, pickLive, pickRecap, type Match, type Video } from '../src/video/pick.ts';

const H = 36e5, now = Date.parse('2026-12-26T22:00:00+02:00');
const v = (o: Partial<Video>): Video => ({ id: 'aaaaaaaaaaa', title: '', owner: '', ownerId: '', verified: false, live: false, ago: '1 hour ago', ...o });
const cup: Match = { home: { name: 'מכבי חיפה', url: 'maccabi-haifa', score: 2 }, away: { name: 'הפועל רעננה', url: 'hapoel-raanana', score: 0 }, start: now - 4 * H, basket: false };
const IFA = 'UC-5AVLhL2v04-lfbVzejRZQ', NBA = 'UCWJ2lWNubArHWmf3FIHbfcQ', IPFL = 'UCxjaVFauWASy0CuJfHKZeiw';

test('takes the association\'s recap', () => assert.ok(pickRecap([v({ title: 'גביע המדינה | מכבי חיפה - הפועל רעננה | תקציר המשחק', ownerId: IFA })], cup, now)));
test('an unofficial channel never passes, even with a perfect title', () => assert.equal(pickRecap([v({ title: 'מכבי חיפה נגד הפועל רעננה 2-0 תקציר המשחק', owner: 'כדורגל', verified: true })], cup, now), null));
test('last season\'s meeting is refused by its age', () => assert.equal(pickRecap([v({ title: 'הפועל רעננה - מכבי חיפה תקציר', ownerId: IFA, ago: '11 months ago' })], cup, now), null));
test('a different score is refused', () => assert.equal(pickRecap([v({ title: 'תקציר: מכבי חיפה - הפועל רעננה 1-4', ownerId: IFA })], cup, now), null));
test('another opponent is refused', () => assert.equal(pickRecap([v({ title: 'תקציר: מכבי חיפה - הפועל חיפה 2-0', ownerId: IFA })], cup, now), null));
test('Hebrew short forms are read', () => {
  const m: Match = { home: { name: 'הפועל באר שבע', score: 4 }, away: { name: 'מכבי תל אביב', score: 1 }, start: now - 5 * H, basket: false };
  assert.ok(pickRecap([v({ title: 'מחזור 3 | תקציר: הפועל ב"ש - מכבי ת"א 4-1', ownerId: IPFL })], m, now));
});
test('a verified club channel passes, with the English short names', () => {
  const m: Match = { home: { name: 'ארסנל', url: 'arsenal', score: 3 }, away: { name: "מנצ'סטר יונייטד", url: 'manchester-united', score: 2 }, start: now - 5 * H, basket: false };
  assert.ok(pickRecap([v({ title: 'Arsenal 3-2 Man Utd | Highlights | Premier League', owner: 'Manchester United', verified: true })], m, now));
  assert.equal(pickRecap([v({ title: 'Arsenal 3-2 Man City | Highlights', owner: 'Arsenal', verified: true })], m, now), null);
});
test('basketball by nickname; a year in the title is not a score', () => {
  const m: Match = { home: { name: 'לייקרס', url: 'los-angeles-lakers', score: 104 }, away: { name: 'סיקסרס', url: 'philadelphia-76ers', score: 126 }, start: now - 20 * H, basket: true };
  assert.ok(pickRecap([v({ title: '76ERS at LAKERS | FULL GAME HIGHLIGHTS | December 25, 2026', ownerId: NBA, ago: '19 hours ago' })], m, now));
});
test('a live broadcast must be live, official and of both teams', () => {
  const ok = v({ title: 'שידור חי: מכבי חיפה - הפועל רעננה', ownerId: IFA, live: true });
  assert.ok(pickLive([ok], cup));
  assert.equal(pickLive([{ ...ok, live: false }], cup), null);
  assert.equal(pickLive([{ ...ok, ownerId: 'x', verified: true, owner: 'Dollar VFX' }], cup), null);
});
test('age is a range', () => assert.deepEqual(age('2 weeks ago'), [2 * 6048e5, 3 * 6048e5]));
