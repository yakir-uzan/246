import test from 'node:test';
import assert from 'node:assert/strict';
import { videoIds, embeddedVideos, eventPages } from '../src/streaming/embeds.ts';
import { parseSchedule } from '../src/streaming/schedules.ts';
import { mergeFilms } from '../src/streaming/mergeFilms.ts';
const game = { id: 4812627, sportId: 2, competitionId: 103, statusGroup: 3, statusText: 'LIVE',
  startTime: '2026-12-27T01:00:00+02:00',
  homeCompetitor: {id: 1, name: 'ברוקלין נטס', nameForURL: 'brooklyn-nets'},
  awayCompetitor: {id: 2, name: 'ניו אורלינס פליקנס', nameForURL: 'new-orleans-pelicans'} };
const schedule = parseSchedule('en.sportplus.watch', '<div class="translation__match"><a href="/basketball/nba/8520629/"></a><span class="wrd-ell">Brooklyn Nets</span><span class="wrd-ell">New Orleans Pelicans</span></div>');
const page = 'https://en.sportplus.watch/basketball/nba/8520629/';
const id = 'abcdefghijk';
const embed = '<iframe src="https://www.youtube.com/embed/abcdefghijk?rel=0"></iframe>';
const player = (live = true, allowed = true, title = 'Brooklyn Nets vs New Orleans Pelicans') =>
  '<script>var ytInitialPlayerResponse = ' + JSON.stringify({
    videoDetails: {videoId:id, title, channelId:'channel',author:'Broadcaster'},
    playabilityStatus:{status:'OK',playableInEmbed:allowed},
    microformat:{playerMicroformatRenderer:{liveBroadcastDetails:{isLiveNow:live}}},
  }) + ';</script>';

test('matched game to embedded player without loading ad frames, scripts or unrelated origins', async () => {
  const urls = eventPages(game, [schedule, schedule]);
  assert.deepEqual(urls,[page]);
  const calls: string[] = [];
  const videos = await embeddedVideos(game, [...urls, 'https://localhost/', 'https://en.sportplus.watch.evil.test/basketball/nba/5/'], async url => {
    calls.push(url);
    return url === page ? '<iframe src="https://ads.invalid/"></iframe><script>window.open("x")</script>' + embed : player();
  });
  assert.deepEqual(calls,[page,'https://www.youtube.com/watch?v='+id]);
  assert.deepEqual(videos.map(v => v.id),[id]);
  const source = {page:'https://m.youtube.com/watch?v='+id,play:{youtube:id},owner:'test'};
  assert.deepEqual(mergeFilms(null, source, source),[source]);
});
test('bad metadata, disabled embedding, other teams and ended games are rejected', async () => {
  for (const html of [player(false),player(true,false),player(true,true,'Brooklyn Nets vs Miami Heat'),'<html>captcha</html>']) {
    assert.deepEqual(await embeddedVideos(game,[page], async url => url === page ? embed : html),[]);
  }
  assert.deepEqual(eventPages({...game,statusGroup:4}, [schedule]),[]);
});
test('reject links in scripts and spoofed hosts, deduplicate public video ids', () => {
  assert.deepEqual(videoIds('<script>'+embed+'</script><a href="https://youtu.be.evil/abcdefghijk">'),[]);
  assert.deepEqual(videoIds(embed + '<a href="https://youtu.be/abcdefghijk">x</a>'),[id]);
});
test('public Telegram post can supply an embeddable id independently of search', async () => {
  const post = 'https://t.me/basketballdell/123';
  const videos = await embeddedVideos(game,[page,post],async url => {
    if (url === page) throw Error('offline');
    return url === post+'?embed=1' ? '<a href="https://www.youtube.com/live/abcdefghijk">Watch</a>' : player();
  });
  assert.equal(videos[0]?.id,id);
});
