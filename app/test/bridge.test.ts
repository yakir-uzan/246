import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SITE_JS } from '../src/video/bridge.ts';

/** The page's script against a stand-in page: one film that begins to run at a chosen moment. */
function page(ad = false) {
  const said: { k: string; pic?: boolean }[] = [], timers: { f: () => void; ms: number; at: number; on: boolean }[] = [];
  let clock = 0;
  const back: (() => void)[] = [];
  const film = { muted: false, addEventListener: (_: string, f: () => void) => back.push(f), removeEventListener() {}, paused: true, ended: false, readyState: 0, currentTime: 0, clientWidth: 400, clientHeight: 225, playbackRate: 1, videoHeight: 720, currentSrc: 'x.mp4', duration: 100, setAttribute() {}, play() { film.paused = false; return Promise.resolve(); }, pause() {}, closest: () => box, parentElement: null };
  const spot = { muted: true, volume: 0, paused: false, ended: false, readyState: 4, currentTime: 1, clientWidth: 400, clientHeight: 225, currentSrc: 'ad.mp4' }, seen = () => (ad ? [film, spot] : [film]);
  const box = { className: 'video-js', classList: { add() {} }, parentElement: null, querySelector: () => null };
  const document = { readyState: 'complete', addEventListener() {}, createElement: () => ({}), head: { appendChild() {} }, body: {}, documentElement: { classList: { toggle() {} } }, querySelector: () => film, querySelectorAll: () => seen() };
  const add = (f: () => void, ms: number) => timers.push({ f, ms, at: clock + ms, on: true });
  const window: Record<string, unknown> = { ReactNativeWebView: { postMessage: (t: string) => said.push(JSON.parse(t)) } };
  new Function('window', 'document', 'setInterval', 'clearInterval', 'setTimeout', 'Date', 'HTMLMediaElement', SITE_JS)(window, document, add, (n: number) => { const t = timers[n - 1]; if (t) t.on = false; }, (f: () => void, ms: number) => { const n = add(() => { const t = timers[n - 1]; if (t) t.on = false; f(); }, ms); return n; }, { now: () => clock }, { prototype: { play() {} } });
  const run = (ms: number) => { for (const end = clock + ms; clock < end; clock += 10) { for (const t of timers) if (t.on && clock >= t.at) { t.at = clock + t.ms; t.f(); } if (!film.paused && film.readyState > 2) film.currentTime += 0.01; if (film.currentTime === 0.01) back.splice(0).forEach((f) => f()); } };
  return { film, spot, box, over: () => { ad = false; }, said, run, tell: (c: string, x: unknown) => (window.app246 as (c: string, x: unknown) => void)(c, x) };
}
test('the film is silent as long as it is covered, and is heard the moment it is seen', () => {
  const p = page();
  p.run(1000); assert.equal(p.film.muted, true);
  p.film.readyState = 4;
  for (let i = 0; i < 500 && !p.said.some((m) => m.pic); i++) { assert.equal(p.film.muted, true); p.run(10); }
  assert.equal(p.film.muted, false); assert.ok(p.film.currentTime < 0.1, 'it begins from its beginning');
});
test('muting by hand still works after that', () => { const p = page(); p.film.readyState = 4; p.run(3000); p.tell('mute', true); assert.equal(p.film.muted, true); p.run(500); assert.equal(p.film.muted, true); p.tell('mute', false); assert.equal(p.film.muted, false); });
test('behind an advertisement the film stays silent, and what is seen is heard', () => {
  const p = page(true); p.spot.paused = true; p.run(400); p.film.readyState = 4; p.film.paused = false; p.spot.paused = false; p.run(1500);
  assert.equal(p.said.some((m) => m.pic), true); assert.equal(p.spot.muted, false); assert.equal(p.film.muted, true);
  p.over(); p.run(400); assert.equal(p.film.muted, false);
});
