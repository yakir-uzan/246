import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, navigation, observePlayer, watch } from '../src/streaming/session.ts';

const a = { name: 'A', url: 'https://a.example/game' };
const b = { name: 'B', url: 'https://b.example/game' };

test('retry once, skip permanent failures and stop after exhausting alternatives', () => {
  const retry = advance(watch(a), [a,b], false)!;
  assert.equal(retry.attempt, 1);
  const next = advance(retry, [a,b], false)!;
  assert.equal(next.source, b);
  assert.equal(advance(next, [a,b], true), null);
  assert.equal(advance(watch(a), [a,b], true)?.source, b);
});

test('only the selected event and fragments are allowed as main documents', () => {
  assert.ok(navigation(a.url, a.url + '#video'));
  for (const url of [b.url, a.url + '/ad', 'intent://app', 'javascript:void(0)', 'file:///tmp'])
    assert.equal(navigation(a.url, url), false);
});

for (const paused of [true, false]) test('require progress and respect pause, initial paused=' + paused, () => {
  let tick = () => {}, calls = 0;
  const messages: string[] = [];
  const video = {
    paused, src: 'test', currentTime: 0, readyState: 3,
    getBoundingClientRect: () => ({width:480,height:270}),
    scrollIntoView() {}, play() { calls++; this.paused = false; },
  };
  new Function('window','document','setInterval','clearInterval',observePlayer)(
    {ReactNativeWebView:{postMessage:(m:string)=>messages.push(m)}},
    {hidden:false,querySelectorAll:()=>[video]}, (fn:()=>void)=>{tick=fn;return 1},()=>{});
  tick();
  assert.equal(messages.length,0);
  video.currentTime++;
  tick();
  video.paused=true;
  for(let i=0;i<41;i++) tick();
  assert.equal(calls, Number(paused));
  assert.deepEqual(messages,['playing']);
  video.paused=false;
  for(let i=0;i<40;i++) tick();
  assert.deepEqual(messages,['playing','stalled']);
});
