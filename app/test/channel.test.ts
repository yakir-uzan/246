import test from 'node:test';
import assert from 'node:assert/strict';
import { channelSources, selectChannel, retryDelay } from '../src/streaming/channels.ts';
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
