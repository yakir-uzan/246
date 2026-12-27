import test from 'node:test';
import assert from 'node:assert/strict';
import { broadcastQuery, listing, pages, parseSchedule, scan } from '../src/streaming/schedules.ts';

const game = {
  id: 1, sportId: 2, competitionId: 3, statusGroup: 3, statusText: 'LIVE', startTime: '2026-12-27T03:30:00Z',
  homeCompetitor: { id: 1, name: 'יוטה', nameForURL: 'utah-jazz' },
  awayCompetitor: { id: 2, name: 'אינדיאנה', nameForURL: 'indiana-pacers' },
};
const row = '<a class="single-match show " data-matchtype="Basketbol" data-seolink="nba-2026-12-27" data-stream="https://invalid.example"><div class="event">NBA</div><div class="home">Utah Jazz</div><div class="away">Indiana Pacers</div></a>';

test('all schedule checks are bounded and one failure cannot suppress another result', async () => {
  let running = 0, peak = 0;
  const results = await scan(async page => {
    peak = Math.max(peak, ++running);
    await Promise.resolve();
    running--;
    if (page === 'dlhd.sx') throw new Error('offline');
    return row;
  });
  assert.equal(peak, 3);
  assert.equal(new Set(results.map(r => r.page)).size, 20);
  assert.deepEqual(results.map(r => r.page), pages);
  assert.equal(results.find(r => r.page === 'dlhd.sx')?.state, 'offline');
  assert.equal(listing(game, results[0]!), 'https://1nextbet7.tv');
  assert.ok(!JSON.stringify(results).includes('invalid.example'));
});
test('no crossover of events, age groups, dates or sports', () => {
  const find = (html: string) => listing(game, parseSchedule('hamalsport.tv', html));
  for (const bad of [row + row, row.replace('NBA', 'NBA Women'), row.replace('Basketbol', 'Futbol'),
    row.replace('12-27', '12-25'), row.replace('Pacers', 'Fever'), row.replace('NBA', 'U19')])
    assert.equal(find(bad), undefined);
  assert.equal(listing({...game, statusGroup:4}, parseSchedule('fivebet777.tv', row)), undefined);
});
test('Sportplus links remain on the trusted schedule host', () => {
  const html = '<div class="translation__match"><a href="/basketball/nba/123/"></a><span class="wrd-ell">Utah Jazz</span><span class="wrd-ell">Indiana Pacers</span></div>';
  const find = (text: string) => listing(game, parseSchedule('en.sportplus.watch', text));
  assert.equal(find(html), 'https://en.sportplus.watch/basketball/nba/123/');
  assert.equal(find(html.replace('/basketball', '//other/basketball')), undefined);
});
test('only dated public Telegram posts with both names, never embedded links', () => {
  const html = '<div data-post="basketballdell/345"><div class="tgme_widget_message_text">שידור יוטה נגד אינדיאנה <a href="javascript:void(0)">כאן</a></div><time datetime="2026-12-27T05:35:00+02:00"></time>';
  const find = (text: string) => listing(game, parseSchedule('t.me/s/basketballdell', text));
  assert.equal(find(html), 'https://t.me/basketballdell/345');
  assert.equal(find(html.replace('12-27','12-26')), undefined);
  assert.equal(find(html.replace('יוטה','מיאמי')), undefined);
});

test('new event pages use only provider-specific paths', () => {
  const live = '<img alt="Basketball. NBA"src="//cdn.example/logo"> </td><td> <a class="live" href="/enx/eventinfo/123_jazz_pacers/">Utah Jazz &ndash;  Indiana Pacers</a>';
  const vip = '<summary class="event-summary" title="Utah Jazz - Indiana Pacers"><a href="/now-playing/basketball/utah-jazz-vs-indiana-pacers">';
  const sport = '<div class="translation__match"><a href="/basketball/nba/123/"></a><span class="wrd-ell">Utah Jazz</span><span class="wrd-ell">Indiana Pacers</span></div>';
  assert.equal(listing(game, parseSchedule('livetv.sx/enx/',live)), 'https://livetv.sx/enx/eventinfo/123_jazz_pacers/');
  assert.equal(listing(game, parseSchedule('vipleague.li/watch-now',vip)), 'https://vipleague.li/now-playing/basketball/utah-jazz-vs-indiana-pacers');
  assert.equal(listing(game, parseSchedule('in.sportplus.tv',sport)), 'https://in.sportplus.tv/basketball/nba/123/');
  assert.equal(listing(game, parseSchedule('vipleague.li/watch-now',vip.replace('/now-playing','//evil.test/now-playing'))), undefined);
  assert.equal(listing(game, parseSchedule('livetv.sx/enx/',live.replace('Basketball','Football'))), undefined);
});

test('public posts stay on their original channel and stale posts are rejected', () => {
  for (const name of ['deellsport', 'UltrasTVIL'] as const) {
    const html = '<div data-post="' + name + '/42"><div class="tgme_widget_message_text">שידור כדורסל יוטה נגד אינדיאנה</div><time datetime="2026-12-27T03:35:00Z"></time>';
    const find = (s: string) => listing(game, parseSchedule(`t.me/s/${name}`, s));
    assert.equal(find(html), 'https://t.me/' + name + '/42');
    assert.equal(find(html.replace(name,'unknown')), undefined);
    assert.equal(find(html.replace('12-27','12-25')), undefined);
  }
});

test('a known redirect does not generate another request', async () => {
  const calls = new Set<string>();
  const results = await scan(async page => { calls.add(page); return ''; });
  assert.equal(calls.size, 19);
  assert.ok(!calls.has('site06.superabbit77.my'));
  assert.equal(results.find(r => r.page === 'site06.superabbit77.my')?.state, 'mirror');
});

test('matching public pages yield a single sports search without third-party URLs', () => {
  const lists = [parseSchedule('1nextbet7.tv',row), parseSchedule('hamalsport.tv',row)];
  assert.equal(broadcastQuery(game, lists), 'utah jazz indiana pacers basketball live');
  assert.equal(broadcastQuery({...game,statusGroup:4}, lists), undefined);
  assert.equal(broadcastQuery(game,[parseSchedule('hamalsport.tv',row+row)]), undefined);
  const post = '<div data-post="deellsport/9"><div class="tgme_widget_message_text">שידור יוטה נגד אינדיאנה https://invalid.example</div><time datetime="2026-12-27T03:35:00Z"></time>';
  assert.equal(broadcastQuery(game,[parseSchedule('t.me/s/deellsport',post)]), 'יוטה אינדיאנה basketball live');
});

test('existing player receives deduplicated films and can switch to the additional broadcast', async () => {
  const { mergeFilms } = await import('../src/streaming/mergeFilms.ts');
  const { after, begin } = await import('../src/video/turns.ts');
  const film = (youtube: string) => ({page: 'https://m.youtube.com/watch?v=' + youtube, play: {youtube}, owner: 'test'});
  const first = film('abcdefghijk'), second = film('12345678901');
  const primary = { ...first, more: [second] };
  const extra = { ...second, more: [film('ABCDEFGHIJK'), film('bad'), { ...first, page:'https://invalid.example' }] };
  const films = mergeFilms(primary, extra);
  assert.deepEqual(films.map(f => f.page), [first.page, second.page, film('ABCDEFGHIJK').page]);
  assert.equal(after(begin(first), mergeFilms(first, second), true)?.turn.film.page, second.page);
  assert.deepEqual(mergeFilms(null, { ...first, play: {site:'https://invalid.example'} }), []);
  assert.deepEqual(mergeFilms(first,null), [first]);
});

test('NBA schedule recognizes duplicate LiveTV entries for Brooklyn and New Orleans', () => {
  const nets = {...game, competitionId:103,homeCompetitor:{id:1,name:'ברוקלין נטס',nameForURL:'brooklyn-nets'},awayCompetitor:{id:2,name:'ניו אורלינס פליקנס',nameForURL:'new-orleans-pelicans'}};
  const row = '<img alt="Basketball. NBA"src="//cdn.example/logo"> </td><td> <a class="live" href="/enx/eventinfo/777962904_brooklyn_nets_new_orleans/">Brooklyn Nets &ndash;  New Orleans</a>';
  assert.equal(listing(nets,parseSchedule('livetv.sx/enx/',row+row)), 'https://livetv.sx/enx/eventinfo/777962904_brooklyn_nets_new_orleans/');
  assert.equal(listing(nets,parseSchedule('livetv.sx/enx/',row+row.replace('777962904','777962905'))),undefined);
});

test('Play prefers a known source discovered later without dropping alternatives', async () => {
  const { mergeFilms } = await import('../src/streaming/mergeFilms.ts');
  const source = (youtube: string, priority: number) => ({
    owner: 'test', priority, page: 'https://m.youtube.com/watch?v=' + youtube, play: { youtube },
  });
  const first = source('aaaaaaaaaaa', 2), better = source('bbbbbbbbbbb', 0), club = source('ccccccccccc', 1);
  const queue = mergeFilms(first, { ...better, more: [club, first] });
  assert.deepEqual(queue.map(f => f.page), [better.page, club.page, first.page]);
});
