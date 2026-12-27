import test from 'node:test';
import assert from 'node:assert/strict';
import { pickLives, type Match, type Video } from '../src/video/pick.ts';

const v = (o: Partial<Video>): Video => ({ id: 'aaaaaaaaaaa', title: '', owner: '', ownerId: '', verified: false, live: false, ...o });
const cup: Match = { home: { name: 'מכבי חיפה', url: 'maccabi-haifa' }, away: { name: 'הפועל רעננה', url: 'hapoel-raanana' }, start: 0, basket: false };
const IFA = 'UC-5AVLhL2v04-lfbVzejRZQ';

test('a live broadcast must be live, official and of both teams', () => {
  const ok = v({ title: 'שידור חי: מכבי חיפה - הפועל רעננה', ownerId: IFA, live: true });
  assert.equal(pickLives([ok], cup).length, 1);
  assert.deepEqual(pickLives([{ ...ok, live: false }], cup), []);
  assert.deepEqual(pickLives([{ ...ok, ownerId: 'x', verified: true, owner: 'Dollar VFX' }], cup), []);
  assert.deepEqual(pickLives([{ ...ok, title: 'שידור חי: מכבי חיפה - הפועל חיפה' }], cup), []);
});

test('all the official broadcasts are offered once each, the league before a club', () => {
  const a = v({ id: 'a', title: 'מכבי חיפה - הפועל רעננה', ownerId: IFA, live: true }), club = { ...a, id: 'b', ownerId: 'x', verified: true, owner: 'מכבי חיפה' };
  assert.deepEqual(pickLives([club, a, a], cup).map((x) => x.id), ['a', 'b']);
});
test('the same clubs in the other sport, a replay and a made-up owner are not this game', () => {
  const ok = v({ title: 'מכבי חיפה - הפועל רעננה', ownerId: IFA, live: true });
  for (const t of ['כדורסל', 'שידור חוזר', 'תקציר', 'highlights', 'נוער']) assert.deepEqual(pickLives([{ ...ok, title: `${ok.title} ${t}` }], cup), []);
  assert.deepEqual(pickLives([ok], { ...cup, basket: true }), []);
  assert.deepEqual(pickLives([{ ...ok, ownerId: 'constructor' }], cup), []);
});

test('a youth game takes only a broadcast that says it is youth, and a grown-up game never does', () => {
  const v = (title: string) => ({ id: title, title, owner: 'ההתאחדות לכדורגל', ownerId: 'UC-5AVLhL2v04-lfbVzejRZQ', verified: false, live: true });
  const sides = { home: { name: 'מכבי חיפה' }, away: { name: 'מכבי נתניה' }, start: 0, basket: false };
  const list = [v('מכבי חיפה - מכבי נתניה | ליגת העל לנוער'), v('מכבי חיפה - מכבי נתניה | ליגת העל')];
  assert.deepEqual(pickLives(list, { ...sides, youth: true }).map((x) => x.id), [list[0]!.id]);
  assert.deepEqual(pickLives(list, sides).map((x) => x.id), [list[1]!.id]);
});
