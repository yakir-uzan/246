import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SITE_JS } from '../src/video/bridge.ts';

/** The page's script against a stand-in page: one film that begins to run at a chosen moment. */
function page() {
  const said: { k: string; pic?: boolean }[] = [], timers: { f: () => void; ms: number; at: number; on: boolean }[] = [];
  let clock = 0;
  const film = { muted: false, paused: true, ended: false, readyState: 0, currentTime: 0, clientWidth: 400, clientHeight: 225, playbackRate: 1, videoHeight: 720, currentSrc: 'x.mp4', duration: 100, setAttribute() {}, play() { film.paused = false; return Promise.resolve(); }, pause() {}, closest: () => box, parentElement: null };
  const box = { className: 'video-js', classList: { add() {} }, parentElement: null, querySelector: () => null };
  const document = { createElement: () => ({}), head: { appendChild() {} }, body: {}, documentElement: { classList: { toggle() {} } }, querySelector: () => film, querySelectorAll: () => [film] };
  const add = (f: () => void, ms: number) => timers.push({ f, ms, at: clock + ms, on: true });
  const window: Record<string, unknown> = { ReactNativeWebView: { postMessage: (t: string) => said.push(JSON.parse(t)) } };
  new Function('window', 'document', 'setInterval', 'clearInterval', 'setTimeout', 'Date', SITE_JS)(window, document, add, (n: number) => { const t = timers[n - 1]; if (t) t.on = false; }, (f: () => void, ms: number) => { const n = add(() => { const t = timers[n - 1]; if (t) t.on = false; f(); }, ms); return n; }, { now: () => clock });
  const run = (ms: number) => { for (const end = clock + ms; clock < end; clock += 10) { for (const t of timers) if (t.on && clock >= t.at) { t.at = clock + t.ms; t.f(); } if (!film.paused && film.readyState > 2) film.currentTime += 0.01; } };
  return { film, box, said, run, tell: (c: string, x: unknown) => (window.app246 as (c: string, x: unknown) => void)(c, x) };
}
test('the film is silent as long as it is covered, and is heard the moment it is seen', () => {
  const p = page();
  p.run(1000); assert.equal(p.film.muted, true);
  p.film.readyState = 4;
  for (let i = 0; i < 500 && !p.said.some((m) => m.pic); i++) { assert.equal(p.film.muted, true); p.run(10); }
  assert.equal(p.film.muted, false); assert.ok(p.film.currentTime < 1.4);
});
test('muting by hand still works after that', () => { const p = page(); p.film.readyState = 4; p.run(3000); p.tell('mute', true); assert.equal(p.film.muted, true); p.run(500); assert.equal(p.film.muted, true); p.tell('mute', false); assert.equal(p.film.muted, false); });
