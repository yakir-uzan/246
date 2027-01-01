import test from 'node:test';
import assert from 'node:assert/strict';
import { listedChannel, channelEntry, channelMessage, channelSources, selectChannel, retryDelay, stationPage } from '../src/streaming/channels.ts';
test('channel selection never substitutes another station',()=>{
  for(const id of ['s1','s2','s3','s4','s5','m5','p5','st','l5','g5','on','o2']){
    const sources=channelSources(id);
    assert.ok(sources.length);
    for(const {url,channel} of sources){
      let clicked=0;
      const run=new Function('location','document','window','setInterval',selectChannel(url,channel,''));
      run({href:url},{querySelectorAll:()=>[],querySelector:(s:string)=>s==='div.single-channel[data-channel="true"][data-stream="'+channel+'"]'?{click:()=>clicked++}:null},{},()=>0);
      assert.equal(clicked,1);
    }
  }
  assert.equal(channelSources('s5')[0]?.channel,'sport-5');
  assert.deepEqual(channelSources('unknown'),[]);
});

test('retry a failed round with bounded backoff, never spin without sources',()=>{
  assert.equal(retryDelay(0,0),null);
  assert.deepEqual([0,1,2,3,4,100].map(n=>retryDelay(1,n)),[5000,10000,20000,40000,60000,60000]);
});

test('new embedded surface starts observation after exact channel selection',()=>{
  const url='https://example.test/', channel='test-station';
  let tick=()=>{}, started=0;
  let frames:{getAttribute:(x:string)=>string}[]=[];
  const frame={getBoundingClientRect:()=>({width:320,height:180}),getAttribute:()=> 'https://example.test/embed'};
  const window={start:()=>started++};
  new Function('location','document','window','setInterval','clearInterval',selectChannel(url,channel,'window.start();'))(
    {href:url},{querySelectorAll:()=>frames,querySelector:(s:string)=>s==='video'?null:{classList:{contains:()=>true},click:()=>{frames=[frame]}}},
    window,(fn:()=>void)=>{tick=fn;return 1},()=>{});
  assert.equal(started,0);
  tick();
  assert.equal(started,1);
});

test('ONE 2 skips the mislabeled source and never reveals the unchanged default video',()=>{
  assert.deepEqual(channelSources('o2').map(s=>[s.url,s.channel]),[['https://1nextbet7.tv/','one-2'],['https://hamalsport.tv/','one-2']]);
  let tick=()=>{},started=0,active=false;
  const video={currentSrc:'default'};
  const url='https://1nextbet7.tv/';
  new Function('location','document','window','setInterval','clearInterval',selectChannel(url,'one-2','window.start();'))(
    {href:url},{querySelectorAll:()=>[],querySelector:(s:string)=>s==='video'?video:{classList:{contains:()=>active},click:()=>{}}},
    {start:()=>started++},(fn:()=>void)=>{tick=fn;return 1},()=>{});
  active=true; tick(); assert.equal(started,0);
  active=false; video.currentSrc='new'; tick(); assert.equal(started,0);
  active=true; tick(); assert.equal(started,1);
});

test('Sport 5 can reuse its player after the provider confirms that exact station',()=>{
  const url='https://fivebet777.tv/';
  assert.equal(stationPage(url,'sport-5'),'https://fivebet777.tv/canli-izle/sport-5');
  assert.equal(stationPage('https://1nextbet7.tv/','one-2'),'https://1nextbet7.tv/kanal-izle/one-2');
  assert.equal(stationPage('https://other.test/','sport-5'),undefined);
  assert.equal(stationPage(url,'../other'),undefined);
  const location={href:url}, video={currentSrc:'same'};
  let tick=()=>{}, started=0;
  new Function('location','document','window','setInterval','clearInterval',selectChannel(url,'sport-5','window.start();'))(
    location,{querySelectorAll:()=>[],querySelector:(s:string)=>s==='video'?video:{classList:{contains:()=>true},click:()=>{}}},
    {start:()=>started++},(fn:()=>void)=>{tick=fn;return 1},()=>{});
  tick();assert.equal(started,0);
  location.href=url+'canli-izle/sport-5-gold';tick();assert.equal(started,0);
  location.href=url+'canli-izle/sport-5';tick();assert.equal(started,1);
});

test('Sport 5 accepts the Android origin and exact station, never a sibling or lookalike',()=>{
  const accept=(sender:string)=>channelMessage('https://fivebet777.tv/','sport-5',sender);
  assert.ok(accept('https://fivebet777.tv'));
  assert.ok(accept('https://fivebet777.tv/canli-izle/sport-5'));
  assert.ok(!accept('https://fivebet777.tv/canli-izle/sport-5-gold'));
  assert.ok(!accept('https://fivebet777.tv.example.com/'));
});

test('the channel probe waits for a partial document and selects once before load completes',()=>{
  const url='https://fivebet777.tv/';
  let clicks=0;
  const run=new Function('location','document','window','setInterval',selectChannel(url,'sport-5',''));
  const tile={click:()=>clicks++,classList:{contains:()=>true}};
  const doc={readyState:'loading',querySelectorAll:()=>[],querySelector:(s:string)=>s==='video'?null:tile};
  const win={};
  const probe=()=>run({href:url},doc,win,()=>1);
  probe();assert.equal(clicks,0);
  doc.readyState='interactive';probe();probe();assert.equal(clicks,1);
});

test('Sport 5 opens the station route and observes the existing player without switching away',()=>{
  const url='https://fivebet777.tv/';
  const href=channelEntry(url,'sport-5');
  assert.equal(href,url+'canli-izle/sport-5');
  assert.equal(channelEntry('https://1nextbet7.tv/','one-2'),'https://1nextbet7.tv/');
  const run=new Function('location','document','window',selectChannel(url,'sport-5','window.start();'));
  let started=0;
  const win={start:()=>started++};
  const doc={readyState:'loading',querySelector:()=>({classList:{contains:(c:string)=>c==='active'},click:()=>assert.fail('unexpected second click')})};
  run({href},doc,win);run({href},doc,win);
  assert.equal(started,1);
});

test('Ness Ziona vs Holon can open the listed 5 Plus station without a direct event feed', () => {
  const plus = { id: 'p5', name: '5 פלוס' };
  assert.equal(listedChannel(true, [{id:'eu'}, plus]), plus);
  assert.equal(channelSources(plus.id)[0]?.channel, 'sport5-plus');
  assert.equal(listedChannel(false, [plus]), undefined);
  assert.equal(listedChannel(true, []), undefined);
  assert.equal(listedChannel(true, [{id:'eu'}]), undefined);
});
