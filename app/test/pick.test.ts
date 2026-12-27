import test from 'node:test';
import assert from 'node:assert/strict';
import { pickLives, type Match, type Video } from '../src/video/pick.ts';

const v = (o: Partial<Video>): Video => ({ id: 'aaaaaaaaaaa', title: '', owner: '', ownerId: '', verified: false, live: false, ...o });
const cup: Match = { home: { name: 'מכבי חיפה', url: 'maccabi-haifa' }, away: { name: 'הפועל רעננה', url: 'hapoel-raanana' }, start: 0, basket: false };
const IFA = 'UC-5AVLhL2v04-lfbVzejRZQ';

test('a live broadcast must be live and of both teams', () => {
  const ok = v({ title: 'שידור חי: מכבי חיפה - הפועל רעננה', ownerId: IFA, live: true });
  assert.equal(pickLives([ok], cup).length, 1);
  assert.deepEqual(pickLives([{ ...ok, live: false }], cup), []);
  assert.equal(pickLives([{ ...ok, ownerId: 'x', verified: true, owner: 'Dollar VFX' }], cup).length, 1);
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

test('Nets vs Pelicans accepts a live channel outside the list after trusted sources', () => {
  const game = {home:{name:'ברוקלין נטס',url:'brooklyn-nets'}, away:{name:'ניו אורלינס פליקנס',url:'new-orleans-pelicans'}, basket:true,start:0};
  const live = v({title:'Brooklyn Nets vs New Orleans Pelicans LIVE', owner:'Example', ownerId:'other', live:true});
  const team = {...live, id:'bbbbbbbbbbb',owner:'Brooklyn Nets',verified:true};
  assert.deepEqual(pickLives([live,team],game),[team,live]);
  for (const extra of ['NBA 2K26','Live Score','Highlights','watch along','radio','replay']) {
    assert.deepEqual(pickLives([{...live,title:live.title+' '+extra}],game),[]);
  }
  assert.deepEqual(pickLives([{...live,title:'Nets vs Pelicans'}],game),[]);
});
