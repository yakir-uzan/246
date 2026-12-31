import test from 'node:test';
import assert from 'node:assert/strict';
import { publicPage } from '../src/streaming/publicPage.ts';
import { checkEvents, eventLinks, inlineMatchLinks } from '../src/streaming/events.ts';
import { parseSchedule } from '../src/streaming/schedules.ts';

const media = 'https://offf.1anonsports.online/x/123.m3u8';
const alternative = 'https://cdn.neuronmatrixz1.xyz/v/324050506116833280/index.css';
const manifest = '#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXTINF:3.2,\npart.ts';
const game = {id:5,sportId:2,statusGroup:3,statusText:'live',competitionId:103,startTime:'2026-12-30T22:00:00Z',
  homeCompetitor:{id:1,name:'Utah Jazz'},awayCompetitor:{id:2,name:'Indiana Pacers'}};
const row = (url:string) => '<a class="single-match" data-matchtype="Basketbol" data-stream="'+url+'" data-seolink="nba-2026-12-30"><div class="event">NBA</div><div class="home">Utah Jazz</div><div class="away">Indiana Pacers</div></a>';

test('manifest requests omit credentials, reject redirects and cap both provider formats',async()=>{
  for (const url of [media,alternative]) {
    const page = await publicPage(url,async (_,init)=>{
      assert.equal(init?.credentials,'omit');
      assert.equal(init?.redirect,'error');
      return new Response(manifest);
    });
    assert.equal(page,manifest);
    for (const status of [301,302,401,403,404,410,429,500,503])
      await assert.rejects(publicPage(url,async()=>new Response('unavailable',{status})));
    await assert.rejects(publicPage(url,async()=>new Response('x'.repeat(65537))),/limit/);
  }
});
test('an expired primary, HTML response or rejected request never suppresses the healthy mirror',async()=>{
  const data=[parseSchedule('1nextbet7.tv',row(media)),parseSchedule('fivebet777.tv',row(alternative))];
  const links=eventLinks(game,data);
  assert.equal(links.length,2);
  for(const bad of [new Error('expired'),'<html>login</html>',manifest+'\n#EXT-X-ENDLIST','']) {
    const checked=await checkEvents(game,data,async url=>{
      if(url===alternative)return manifest;
      if(bad instanceof Error)throw bad;
      return bad;
    });
    assert.deepEqual(inlineMatchLinks(links,checked).map(l=>l.url),[alternative]);
  }
  const rotated = parseSchedule('1nextbet7.tv',row(media.replace('123','124')));
  assert.deepEqual(inlineMatchLinks(eventLinks(game,[rotated]),links),[]);
});
test('one schedule read cannot mix two matches or an adjacent date',async()=>{
  for (let i=1;i<=250;i++) {
    const other=media.replace('123',String(1000+i));
    const wrong=row(other).replace('Indiana Pacers','Indiana Pacers '+i);
    const old=row(other).replace('12-30','12-29');
    const data=[parseSchedule('hamalsport.tv',wrong+row(media)+old)];
    assert.deepEqual(eventLinks(game,data).map(l=>l.url),[media]);
  }
});
