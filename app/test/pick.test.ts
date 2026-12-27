import test from 'node:test';
import assert from 'node:assert/strict';
import { findLiveVideos, liveQueries, pickLives, type Match, type Video } from '../src/video/pick.ts';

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


const belgium: Match = { home: { name: 'אנדרלכט', url: 'anderlecht' }, away: { name: 'סט. טרוידן', url: 'stvv' }, start: 0, basket: false, competitionId: 98 };
const scotland: Match = { home: { name: 'הארטס', url: 'hearts' }, away: { name: 'היברניאן', url: 'hibernian' }, start: 0, basket: false, competitionId: 61 };
const bel = v({ ownerId: 'UCZYeLruZnUvYvO6QRTiy88Q', title: 'RSC Anderlecht vs Sint-Truiden', live: true });
const sco = v({ ownerId: 'UCakRszbIjjGYtFrDPeg5Ieg', title: 'Heart of Midlothian v Hibs', live: true });
test('official league matches use both teams, even with aliases, never replays or highlights', () => {
  for (const [game, video] of [[belgium, bel], [scotland, sco]] as const) {
    assert.deepEqual(pickLives([video], game), [video]);
    for (const x of [{ ...video, live: false }, {...video, ownerId:'unverified'}, {...video, title:video.title+' highlights'}, {...video, title:video.title+' samenvatting'}, {...video, title:video.title+' watchalong'}])
      assert.deepEqual(pickLives([x], game), []);
    assert.deepEqual(pickLives([video], {...game, competitionId:999}), []);
  }
  assert.deepEqual(pickLives([{...bel, title:'RSC Anderlecht vs Genk'}], belgium), []);
});
test('fallback queries can find an official exact match without relaxing trust', async () => {
  assert.deepEqual(liveQueries(belgium,'anderlecht stvv'), ['anderlecht stvv','rsc anderlecht sint truiden']);
  const queries:string[] = [];
  const result = await findLiveVideos(belgium, 'anderlecht stvv', async q => {
    queries.push(q);
    return q === 'anderlecht stvv' ? [{...bel,ownerId:'unverified'}] : [bel];
  });
  assert.deepEqual(result,[bel]);
  assert.equal(queries.length,2);
  assert.deepEqual(await findLiveVideos(scotland,'hearts hibernian',async()=>[]),[]);
});
