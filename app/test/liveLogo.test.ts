import test from 'node:test';
import assert from 'node:assert/strict';
import { showVideoLogo } from '../src/video/liveLogo.ts';

test('show the animated logo while live video loads', () => {
  assert.equal(showVideoLogo(true), true);
  assert.equal(showVideoLogo(false), true);
});

import { watchSurface } from '../src/streaming/surface.ts';

test('the cover waits for a visible player, including a play button before buffering ends', () => {
  for (const tagName of ['VIDEO','BUTTON','IFRAME']) {
    const signals: string[] = [];
    let poll = () => {};
    const rect = {width:0,height:0,top:0,left:0,right:0,bottom:0};
    const el = {tagName,src:'https://example.test/player',getBoundingClientRect:()=>rect};
    const win = {innerWidth:360,innerHeight:200,getComputedStyle:()=>({}),ReactNativeWebView:{postMessage:(s:string)=>signals.push(s)}};
    new Function('window','document','setInterval','clearInterval',watchSurface)(win,{querySelectorAll:()=>[el]},(fn:()=>void)=>{poll=fn},()=>{});
    poll();
    assert.equal(signals.length,0);
    Object.assign(rect,{width:320,height:180,right:320,bottom:180});
    poll();
    assert.deepEqual(signals,['surface']);
  }
});
