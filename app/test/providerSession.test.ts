import test from 'node:test';
import assert from 'node:assert/strict';
import { advance, navigation, observePlayer, providerSignal, watch } from '../src/streaming/session.ts';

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
    paused, src: 'test', currentTime: 0, readyState: 3, videoWidth:640, videoHeight:360,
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

test('one play request retries muted only when autoplay is denied', async () => {
  for (const allowMuted of [true, false]) {
    const messages: string[] = [], attempts: boolean[] = [];
    let tick = () => {};
    const video = {
      paused:true, muted:false, controls:false, src:'test', readyState:3, currentTime:0, videoWidth:640, videoHeight:360,
      getBoundingClientRect:()=>({width:480,height:270}), scrollIntoView(){},
      async play(){
        attempts.push(this.muted);
        if (!this.muted || !allowMuted) throw new DOMException('blocked','NotAllowedError');
        this.paused=false;
      },
    };
    new Function('window','document','setInterval','clearInterval',observePlayer)(
      {ReactNativeWebView:{postMessage:(m:string)=>messages.push(m)}},
      {hidden:false,querySelectorAll:()=>[video]}, (fn:()=>void)=>{tick=fn;return 1},()=>{});
    await new Promise(resolve=>setTimeout(resolve,0));
    tick();
    video.currentTime++;
    tick();
    assert.deepEqual(attempts,[false,true]);
    assert.equal(video.controls,true);
    assert.deepEqual(messages,allowMuted ? ['playing-muted'] : ['tap']);
  }
});

for (const controls of [true, false]) test('retain provider fullscreen controls during playback sync, controls=' + controls, () => {
  const video = {
    paused:false, muted:false, controls, style:{objectFit:'contain'}, readyState:3, currentTime:1,
    pause(){this.paused=true;}, play(){this.paused=false;}, scrollIntoView(){},
    getBoundingClientRect:()=>({width:640,height:360}),
  };
  const page = {} as {control246:(paused:boolean, muted:boolean, fill:boolean)=>void};
  new Function('window','document','setInterval',observePlayer)(page,
    {hidden:false,querySelectorAll:()=>[video]},()=>1);
  page.control246(true,true,true);
  assert.deepEqual([video.paused,video.muted,video.controls,video.style.objectFit],[true,true,controls,'cover']);
  page.control246(false,false,false);
  assert.deepEqual([video.paused,video.muted,video.style.objectFit],[false,false,'contain']);
});


test('a refresh after all sources failed never resets the same failed source', () => {
  let failed = watch(a);
  failed = advance(failed,[a],false)!;
  assert.equal(advance(failed,[a],true),null);
  assert.equal(advance(failed,[a,b],true)?.source,b);
});

test('audio clock without video dimensions never confirms picture', () => {
  let tick=()=>{};
  const messages:string[]=[];
  const video={paused:false,currentTime:1,readyState:4,videoWidth:0,videoHeight:0,
    getBoundingClientRect:()=>({width:400,height:240}),scrollIntoView(){}};
  new Function('window','document','setInterval','clearInterval',observePlayer)(
    {ReactNativeWebView:{postMessage:(m:string)=>messages.push(m)}},
    {hidden:false,querySelectorAll:()=>[video]},(fn:()=>void)=>{tick=fn;return 1},()=>{});
  for(let i=0;i<45;i++){video.currentTime++;tick();}
  assert.ok(!messages.includes('playing'));
  assert.ok(messages.includes('stalled'));
});
test('a visible embedded player is shown without claiming playback',()=>{
  const messages:string[]=[];
  const frame={hidden:false,getBoundingClientRect:()=>({width:400,height:240})};
  new Function('window','document','setInterval','clearInterval',observePlayer)(
    {ReactNativeWebView:{postMessage:(m:string)=>messages.push(m)}},
    {hidden:false,querySelectorAll:(q:string)=>q==='iframe'?[frame]:[]},()=>1,()=>{});
  assert.deepEqual(messages,['surface']);
});


test('an available embedded surface stays open when frame reporting is unavailable', () => {
  assert.equal(providerSignal('selected', false, false), 'surface');
  assert.equal(providerSignal('tap', true, false), 'surface');
  assert.equal(providerSignal('stalled', true, false), 'ignore');
  assert.equal(providerSignal('playing', true, false), 'picture');
  assert.equal(providerSignal('media-error', true, false), 'failure');
  assert.equal(providerSignal('stalled', true, true), 'failure');
  assert.equal(providerSignal('stalled', false, false), 'failure');
});

test('native fullscreen detaching a playing element does not trigger false failover', () => {
  let tick=()=>{}, visible=true;
  const messages:string[]=[];
  const video={paused:false,currentTime:1,readyState:4,videoWidth:640,videoHeight:360,
    getBoundingClientRect:()=>({width:400,height:240}),scrollIntoView(){}};
  new Function('window','document','setInterval','clearInterval',observePlayer)(
    {ReactNativeWebView:{postMessage:(m:string)=>messages.push(m)}},
    {hidden:false,querySelectorAll:(q:string)=>q==='video'&&visible?[video]:[]},(fn:()=>void)=>{tick=fn;return 1},()=>{});
  video.currentTime++; tick();
  visible=false;
  for(let i=0;i<50;i++) tick();
  assert.deepEqual(messages,['playing']);
});

for (const kind of ['video', 'iframe']) test('recenter the same channel ' + kind + ' after layout changes and fullscreen', () => {
  let tick = () => {}, top = 15, moves = 0;
  const messages: string[] = [];
  const media = {
    paused: true,
    getBoundingClientRect: () => ({ width: 320, height: 180, top }),
    scrollIntoView(options: unknown) {
      assert.deepEqual(options, {block:'center', inline:'nearest', behavior:'instant'});
      moves++;
      top = 15;
    },
  };
  const doc = {
    fullscreenElement: false,
    querySelectorAll: (selector: string) => selector === kind ? [media] : [],
  };
  new Function('window','document','setInterval',observePlayer)(
    {__selected246:true, innerHeight:210, ReactNativeWebView:{postMessage:(m:string)=>messages.push(m)}},
    doc, (fn:()=>void)=>{tick=fn;return 1});
  top = -100;
  tick();
  assert.equal(moves, 1);
  doc.fullscreenElement = true;
  top = 80;
  tick();
  assert.equal(moves, 1);
  doc.fullscreenElement = false;
  tick();
  tick();
  assert.equal(moves, 2);
  assert.deepEqual(messages, kind === 'iframe' ? ['surface'] : []);
});

test('slow channel still centers and reports recovery after the startup stall', () => {
  let tick = () => {}, top = 0;
  const messages: string[] = [];
  const media = {
    paused:false, readyState:0, currentTime:0, videoWidth:640, videoHeight:360,
    getBoundingClientRect: () => ({width:320,height:180,top}),
    scrollIntoView() { top=0; },
  };
  const style = {touchAction:''};
  new Function('window','document','setInterval','clearInterval',observePlayer)(
    {__selected246:true, innerHeight:180, ReactNativeWebView:{postMessage:(m:string)=>messages.push(m)}},
    {documentElement:{style},querySelectorAll:()=>[media]},
    (fn:()=>void)=>{tick=fn;return 1},()=>{tick=()=>{};});
  for(let i=0;i<60;i++) tick();
  assert.equal(style.touchAction,'pan-x pinch-zoom');
  top=-120;
  media.currentTime=1;
  media.readyState=3;
  tick();
  assert.equal(top,0);
  assert.deepEqual(messages,['stalled','playing']);
});
