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
      run({href:url},{querySelector:(s:string)=>s==='div.single-channel[data-channel="true"][data-stream="'+channel+'"]'?{click:()=>clicked++}:null},{},()=>0);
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
