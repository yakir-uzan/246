import test from 'node:test';
import assert from 'node:assert/strict';
import { listing, pages, parseSchedule, scan } from '../src/streaming/schedules.ts';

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

test('all 20 requested sources are probed independently', async () => {
  const calls = new Set<string>();
  const results = await scan(async page => { calls.add(page); return ''; });
  assert.equal(calls.size, 20);
  assert.ok(calls.has('site06.superabbit77.my'));
  assert.equal(results.find(r => r.page === 'site06.superabbit77.my')?.state, 'unknown');
});

test('NBA schedule recognizes duplicate LiveTV entries for Brooklyn and New Orleans', () => {
  const nets = {...game, competitionId:103,homeCompetitor:{id:1,name:'ברוקלין נטס',nameForURL:'brooklyn-nets'},awayCompetitor:{id:2,name:'ניו אורלינס פליקנס',nameForURL:'new-orleans-pelicans'}};
  const row = '<img alt="Basketball. NBA"src="//cdn.example/logo"> </td><td> <a class="live" href="/enx/eventinfo/777962904_brooklyn_nets_new_orleans/">Brooklyn Nets &ndash;  New Orleans</a>';
  assert.equal(listing(nets,parseSchedule('livetv.sx/enx/',row+row)), 'https://livetv.sx/enx/eventinfo/777962904_brooklyn_nets_new_orleans/');
  assert.equal(listing(nets,parseSchedule('livetv.sx/enx/',row+row.replace('777962904','777962905'))),undefined);
});

test('game button uses only matching provider pages and keeps the second language as fallback', async () => {
  const {checkEvents} = await import('../src/streaming/events.ts');
  const html = '<div class="translation__match"><a href="/basketball/nba/123/"></a><span class="wrd-ell">Utah Jazz</span><span class="wrd-ell">Indiana Pacers</span></div>';
  const pages = [parseSchedule('en.sportplus.watch',html), parseSchedule('in.sportplus.tv',html), parseSchedule('hamalsport.tv',row)];
  const ok = '<title>Utah Jazz vs Indiana Pacers Live</title>';
  const called: string[] = [];
  const matches = await checkEvents(game,pages,async url => { called.push(url); return ok; });
  assert.deepEqual(called,['https://en.sportplus.watch/basketball/nba/123/','https://in.sportplus.tv/basketball/nba/123/']);
  assert.deepEqual(matches.map(m=>m.name), ['Sportplus']);
  const alternate = await checkEvents(game,pages,async url => {
    if (url.startsWith('https://en.')) throw new Error('offline');
    return ok;
  });
  assert.deepEqual(alternate.map(m=>m.name),['Sportplus IN']);
  for (const content of ['<title>Utah Jazz vs Chicago Bulls</title>', ok.replace('Live','Replay'), '<title>Loading</title>'])
    assert.deepEqual(await checkEvents(game,pages,async () => content),[]);
  assert.deepEqual(await checkEvents({...game,statusText:'נדחה'},pages,async () => ok),[]);
});

test('direct feeds require a dated match, a known host and a live playlist', async () => {
  const { checkEvents } = await import('../src/streaming/events.ts');
  const url = 'https://offf.1anonsports.online/x/123.m3u8';
  const html = row.replace('https://invalid.example',url);
  const schedules = [parseSchedule('1nextbet7.tv',html),parseSchedule('hamalsport.tv',html)];
  const manifest = '#EXTM3U\n#EXT-X-TARGETDURATION:3\n#EXTINF:2,\nmedia123.jpeg?s=abc';
  let calls = 0;
  const valid = await checkEvents(game,schedules,async () => { calls++; return manifest; });
  assert.equal(calls,1);
  assert.deepEqual(valid,[{name:'1nextbet7.tv',url,hls:true}]);
  for (const bad of ['<html>blocked</html>',manifest+'\n#EXT-X-ENDLIST',manifest.replace('media','https://other/media'),
    manifest.replace('media','../media'), manifest.replace('#EXTINF','#EXT-X-KEY:URI="http://other"\n#EXTINF')])
    assert.deepEqual(await checkEvents(game,schedules,async () => bad),[]);
  for (const bad of [html.replace('12-27','12-24'),html.replace('online','online.example'),html.replace('Jazz','Heat')])
    assert.deepEqual(await checkEvents(game,[parseSchedule('1nextbet7.tv',bad)],async () => {calls++;return manifest;}),[]);
  assert.equal(calls,1);
});

test('Nextbet aliases stay scoped to the league and reject simulated events', () => {
  const g = {...game, competitionId:8361,
    homeCompetitor:{id:1,name:'אקיטה',nameForURL:'akita-happinets'},
    awayCompetitor:{id:2,name:'טויאמה',nameForURL:'toyama-grouses'}};
  const fixture = row.replace('Utah Jazz','Akita Northern Happinets').replace('Indiana Pacers','Toyama Grouses');
  const schedule = parseSchedule('1nextbet7.tv',fixture);
  assert.ok(listing(g,schedule));
  assert.equal(listing({...g,competitionId:103},schedule),undefined);
  for (const label of ['NBA 2K27','Cyber League','Regional League. W','Table Basketball'])
    assert.equal(listing(g,parseSchedule('1nextbet7.tv',fixture.replace('NBA',label))),undefined);
});

test('football club punctuation retains the FC qualifier', () => {
  const g = {...game,sportId:1,homeCompetitor:{id:1,name:'Kashima Antlers'},
    awayCompetitor:{id:2,name:'Yokohama FC',nameForURL:'yokohama-fc'}};
  const html = row.replace('Basketbol','Futbol').replace('Utah Jazz','Kashima Antlers').replace('Indiana Pacers','Yokohama F.C.');
  assert.ok(listing(g,parseSchedule('1nextbet7.tv',html)));
  assert.equal(listing(g,parseSchedule('1nextbet7.tv',html.replace('F.C.','Marinos'))),undefined);
});

test('directory reuses primary schedule and survives primary failure', async () => {
  const primary = parseSchedule('1nextbet7.tv',row);
  const calls:string[] = [];
  const read = async (page:string) => { calls.push(page); return row; };
  assert.equal((await scan(read,async()=>primary))[0],primary);
  const failed = await scan(read,async()=>{throw new Error('offline');});
  assert.equal(failed[0]?.state,'offline');
  assert.equal(failed.find(s=>s.page==='nextbet7.tv')?.state,'list');
  assert.ok(!calls.includes('1nextbet7.tv'));
});

test('Liveball numeric routes require the correct sport, both teams and matching event metadata', async () => {
  const {checkEvents} = await import('../src/streaming/events.ts');
  const route = '/he/basketball/match/12345';
  const anchor = (path:string) => '<a href="'+path+'"><span>Utah Jazz</span> - <span>Indiana Pacers</span></a>';
  const title = '<title>Utah Jazz - Indiana Pacers LIVE</title>';
  const check = (path:string, html=title) => checkEvents(game,[parseSchedule('liveball.to',anchor(path))],async()=>html);
  assert.deepEqual(await check(route),[{name:'liveball.to',url:'https://liveball.to'+route}]);
  for (const path of ['/match/12345','//foo.example'+route,route+'?redirect=x',route+'#x','https://liveball.to.evil'+route])
    assert.deepEqual(await check(path),[]);
  for (const html of [title.replace('Pacers','Fever'),title.replace('LIVE','Finished'),title+'{"startDate":"2025-01-01T00:00:00Z"}'])
    assert.deepEqual(await check(route,html),[]);
});

test('only one unambiguous Liveball URL from a recent matching post reaches title validation',async()=>{
  const {checkEvents}=await import('../src/streaming/events.ts');
  const url='https://liveball.sx/basketball/match/1234';
  const link='<a href="'+url+'">לצפייה</a>';
  const post='<div data-post="basketballdell/55"><div class="tgme_widget_message_text">שידור יוטה נגד אינדיאנה '+link+'</div><time datetime="2026-12-27T03:35:00Z"></time>';
  const calls:string[]=[];
  for(const body of [post,post.replace('12-27','12-25'),post.replace(link,link+link.replace('1234','1235'))])
    await checkEvents(game,[parseSchedule('t.me/s/basketballdell',body)],async u=>{calls.push(u);return '<title>יוטה אינדיאנה</title>';});
  assert.deepEqual(calls,[url]);
});


test('match playback cannot select a generic channel or an entire website', async () => {
  const { inlineMatchLinks } = await import('../src/streaming/events.ts');
  const channel = { name: 'Sport 4', url: 'https://example.test/', channel: 'sport-4' };
  const page = { name: 'Match page', url: 'https://example.test/game/123' };
  const feed = { name: 'Matched media', url: 'https://example.test/game/123.m3u8', hls: true };
  const unchecked = { name: 'Unchecked media', url: 'https://example.test/game/456.m3u8', hls: true };
  assert.deepEqual(inlineMatchLinks([channel, page, feed, unchecked], [channel, page, feed]), [feed]);
  assert.deepEqual(inlineMatchLinks([channel, page], [channel, page]), []);
  assert.deepEqual(inlineMatchLinks([feed], undefined), []);
  assert.deepEqual(inlineMatchLinks([feed], [{ ...feed, hls: false }]), []);
});

test('FiveBet keeps both exact same-day feeds, validates dated segments and rejects lookalikes', async () => {
  const { checkEvents, inlineMatchLinks, eventLinks } = await import('../src/streaming/events.ts');
  const { matchPlan } = await import('../src/playback/matchPlan.ts');
  const url = 'https://cdn.neuronmatrixz1.xyz/v/324050506116833280/index.css';
  const other = 'https://tetz.kalimajuju09.lol/stream/123.m3u8';
  const html = (u: string) => row.replace('https://invalid.example', u);
  const schedules = [parseSchedule('fivebet777.tv', html(url) + html(other) + html(url))];
  const links = eventLinks(game, schedules);
  assert.deepEqual(links.map(l => l.url), [url, other]);
  const manifest = '#EXTM3U\n#EXT-X-TARGETDURATION:7\n#EXTINF:5.000,\n2026/12/27/03/30/07-05000.jpeg';
  const checked = await checkEvents(game, schedules, async u => u === url ? manifest : 'Forbidden');
  const plan = matchPlan({kind:'game',id:'1'}, { play: { youtube: 'abcdefghijk' } }, undefined, inlineMatchLinks(links, checked));
  assert.deepEqual(plan.sources.map(s => s.kind === 'stream' ? s.url : s.id), ['abcdefghijk', url]);
  for (const bad of ['../12', 'https://example.test', '2026/..'])
    assert.deepEqual(await checkEvents(game,schedules,async () => manifest.replace('2026/12',bad)),[]);
  assert.deepEqual(eventLinks(game,[parseSchedule('fivebet777.tv',html(url.replace('.xyz','.xyz.invalid')))]),[]);
  assert.deepEqual(eventLinks({...game,startTime:'2026-12-27T01:30:00Z'},[parseSchedule('fivebet777.tv',html(url)+html(other).replace('12-27','12-26'))]),[]);
});

test('college team mascots match only the NCAA basketball competition', () => {
  const college = {...game, competitionId:7630,
    homeCompetitor:{id:1589,name:'נייבי',nameForURL:'navy'},
    awayCompetitor:{id:1697,name:'לאפאייט',nameForURL:'lafayette'}};
  const fixture = row.replace('Utah Jazz','Navy Midshipmen').replace('Indiana Pacers','Lafayette Leopards');
  const schedule = parseSchedule('fivebet777.tv', fixture);
  assert.ok(listing(college,schedule));
  assert.equal(listing({...college,competitionId:103},schedule),undefined);
});

test('provider markup changes keep the right row, including numbered alternatives', async () => {
  const {eventLinks} = await import('../src/streaming/events.ts');
  const url = 'https://tetz.kalimajuju09.lol/stream/123.m3u8';
  const original = row.replace('https://invalid.example',url);
  const links = (s: string) => eventLinks(game,[parseSchedule('fivebet777.tv',s)]).map(l=>l.url);
  for (const html of [original.replaceAll('"',"'"),original.replaceAll('=',' = '),
      original.replace('single-match show ','show single-match'),original.replace('Pacers','Pacers |1|')])
    assert.deepEqual(links(html),[url]);
  assert.deepEqual(links(original.replace('Indiana Pacers','')+original.replace('Jazz','Heat')),[]);
  assert.deepEqual(links(original.replace('NBA','Women U19')),[]);
  assert.deepEqual(links(original.replace('data-stream','other-data-stream')),[]);
});

test('invalid or zero duration manifests do not enter the queue', async () => {
  const {livePlaylist} = await import('../src/streaming/hls.ts');
  const valid = '#EXTM3U\n#EXT-X-TARGETDURATION:6\n#EXTINF:4.000,\nseg.ts';
  for (const bad of [valid.replace(':6',':0'),valid.replace('4.000','0.000'),valid.replace('4.000','0'),
    valid.replace('seg.ts','//external/seg.ts'),valid.replace('seg.ts','../seg.ts'),valid+'\n#EXT-X-ENDLIST'])
    assert.equal(livePlaylist(bad),false);
});

test('women’s college matches require matching competition and two marked teams',async()=>{
  const {eventLinks}=await import('../src/streaming/events.ts');
  const url='https://cdn.neuronmatrixz1.xyz/v/324050506116833280/index.css';
  const html=row.replace('NBA','ABD WNCAA Basketbol').replace('Utah Jazz','Yale Bulldogs (K)').replace('Indiana Pacers','New Haven Chargers (W)').replace('https://invalid.example',url);
  const women={...game,competitionId:7930,competitionDisplayName:'NCAA Basketball (W)',
    homeCompetitor:{id:1,name:'Yale (W)',nameForURL:'yale-(w)'},awayCompetitor:{id:2,name:'New Haven (W)',nameForURL:'new-haven-(w)'}};
  const find=(s:string,g=women)=>eventLinks(g,[parseSchedule('fivebet777.tv',s)]);
  assert.equal(find(html)[0]?.url,url);
  for(const bad of [html.replace('(W)',''),html.replace('WNCAA','NCAA'),html.replace('Haven','England'),html.replace('Yale','Yale State')])
    assert.deepEqual(find(bad),[]);
  assert.deepEqual(find(html,{...women,competitionId:7630}),[]);
});

test('LPB club suffixes and numbered mirrors retain both players without general substring matching',async()=>{
  const {eventLinks}=await import('../src/streaming/events.ts');
  const g={...game,competitionId:410,homeCompetitor:{id:1,name:'אוליביירנסה',nameForURL:'ud-oliveirense'},
    awayCompetitor:{id:2,name:'Portimonense',nameForURL:'portimonense'}};
  const one=row.replace('NBA','Portekiz LPB').replace('Utah Jazz','Oliveirense Basquetebol').replace('Indiana Pacers','Portimonense').replace('https://invalid.example','https://cdn.neuronmatrixz1.xyz/v/324050506116833280/index.css');
  const two=one.replace('Oliveirense Basquetebol','UD Oliveirense').replace('cdn.neuronmatrixz1.xyz/v/324050506116833280/index.css','tetz.kalimajuju09.lol/stream/123.m3u8');
  const find=(html:string)=>eventLinks(g,[parseSchedule('fivebet777.tv',html)]);
  assert.equal(find(one+two).length,2);
  assert.equal(find(one.replace('Oliveirense','Oliveirense II')).length,0);
  assert.equal(find(one.replace('LPB','U19')).length,0);
});

test('Australian NBL uses the SE Phoenix alias only in its own league', () => {
  const nbl = {...game,competitionId:5486,homeCompetitor:{id:56883,name:'Illawarra Hawks',nameForURL:'illawarra-hawks'},
    awayCompetitor:{id:56884,name:'South East Melbourne',nameForURL:'south-east-melbourne'}};
  const schedule=parseSchedule('fivebet777.tv',row.replace('NBA','Avustralya NBL').replace('Utah Jazz','Illawarra Hawks').replace('Indiana Pacers','SE Melbourne Phoenix'));
  assert.ok(listing(nbl,schedule));
  assert.equal(listing({...nbl,competitionId:103},schedule),undefined);
});

test('VIPLeague Australian football listings can append FC to both team names', () => {
  const fixture={...game,sportId:1,competitionId:151,homeCompetitor:{id:1,name:'סנטרל קואסט מארינרס',nameForURL:'central-coast-mariners'},awayCompetitor:{id:2,name:'מלבורן סיטי',nameForURL:'melbourne-city'}};
  const path='/now-playing/football/central-coast-mariners-fc-vs-melbourne-city-fc';
  const find=(suffix:string)=>listing(fixture,parseSchedule('vipleague.li/watch-now',`<div class="event-summary" title="Central Coast Mariners FC - Melbourne City ${suffix}"><a href="${path}">`));
  assert.equal(find('FC'),'https://vipleague.li'+path);
  assert.equal(find('FC Women'),undefined);
  assert.equal(find('Youth FC'),undefined);
  assert.equal(find('United FC'),undefined);
});

test('Russian Liveball listings and page titles need both clubs in the right competition', async()=>{
  const {checkEvents}=await import('../src/streaming/events.ts');
  const match={...game,sportId:1,competitionId:151,homeCompetitor:{id:1,name:'סנטרל',nameForURL:'central-coast-mariners'},awayCompetitor:{id:2,name:'מלבורן',nameForURL:'melbourne-city'}};
  const title='Сентрал Кост Маринерс 2 : 5 Мельбурн Сити';
  const schedule=parseSchedule('liveball.sx','<a href="/match/1234">'+title+'</a>');
  const check=(g:typeof match,t:string)=>checkEvents(g,[schedule],async()=>'<title>'+t+'</title>');
  assert.equal((await check(match,title)).length,1);
  assert.deepEqual(await check({...match,competitionId:1},title),[]);
  assert.deepEqual(await check(match,title.replace('Сити','Виктори')),[]);
  assert.deepEqual(await check(match,'Завершен '+title),[]);
});

test('Welsh club aliases stay scoped to the competition and full team names',()=>{
  const match={...game,sportId:1,competitionId:5577,homeCompetitor:{id:1,name:'Cardiff Metropolitan',nameForURL:'cardiff-metropolitan'},awayCompetitor:{id:2,name:'Barry Town',nameForURL:'barry-town'}};
  const schedule=parseSchedule('1nextbet7.tv',row.replace('Basketbol','Futbol').replace('Utah Jazz','Cardiff Metropolitan University').replace('Indiana Pacers','Barry Town'));
  assert.ok(listing(match,schedule));
  assert.equal(listing({...match,competitionId:27},schedule),undefined);
  assert.equal(listing({...match,awayCompetitor:game.awayCompetitor},schedule),undefined);
});

test('Arabic club transliterations require the league and both full names',()=>{
  for(const [competitionId,h,a,home,away] of [
    [6822,'al-garaf','al-karma','Al-Gharraf','Al-Karma'],
    [649,'al-ettifaq','al-feiha','Al Ittifaq Dammam','Al Feyha'],
  ] as const){
    const fixture={...game,sportId:1,competitionId,homeCompetitor:{id:1,name:h,nameForURL:h},awayCompetitor:{id:2,name:a,nameForURL:a}};
    const schedule=parseSchedule('fivebet777.tv',row.replace('Basketbol','Futbol').replace('Utah Jazz',home).replace('Indiana Pacers',away));
    assert.ok(listing(fixture,schedule));
    assert.equal(listing({...fixture,competitionId:553},schedule),undefined);
    assert.equal(listing({...fixture,awayCompetitor:game.awayCompetitor},schedule),undefined);
  }
});
