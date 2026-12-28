import { test } from 'node:test';
import assert from 'node:assert/strict';
import { after, autoTurn, begin } from '../src/video/turns.ts';
import { heard, youtubePage } from '../src/video/bridge.ts';

const a = { page: 'a' }, b = { page: 'b' };
test('a film that stops is tried twice more, then the next one, then nothing', () => {
  const went: string[] = [];
  let t = begin(a);
  for (let n = after(t, [a, b], false); n; n = after(t, [a, b], false)) { t = n.turn; went.push(`${t.film.page}${n.wait}`); }
  assert.deepEqual(went, ['a2000', 'a5000', 'b0', 'b2000', 'b5000']);
});
test('a film that will not play here is passed over at once', () => {
  assert.equal(after(begin(a), [a, b], true)?.turn.film, b);
  assert.equal(after(begin(a), [a], true), null);
});
test('the broadcast page tells of a long wait, an end and a refusal, and not of a pause', () => {
  const script = /<script>([\s\S]+?)<\/script>/.exec(youtubePage('abcdefghijk'))![1]!, said: unknown[] = [];
  let timer: (() => void) | undefined, on!: { onReady: (e: unknown) => void; onStateChange: (e: { data: number }) => void; onError: (e: { data: number }) => void };
  const window = { ReactNativeWebView: { postMessage: (m: string) => said.push(heard(m)) } };
  const YT = { Player: function (_: string, o: { events: typeof on }) { on = o.events; } };
  new Function('window', 'YT', 'setTimeout', 'clearTimeout', `${script};onYouTubeIframeAPIReady()`)(window, YT, (f: () => void) => { timer = f; return 1; }, () => { timer = undefined; });
  assert.ok(timer, 'a page that never loads is noticed');
  on.onReady({ target: { playVideo() {} } });
  on.onStateChange({ data: 2 }); assert.equal(timer, undefined);
  on.onStateChange({ data: 3 }); timer!();
  on.onStateChange({ data: 0 }); on.onError({ data: 150 });
  assert.deepEqual(said, [{ k: 'error', gone: false, why: 'BUFFERING_TIMEOUT' }, { k: 'error', gone: true, why: 'STREAM_ENDED' }, { k: 'error', gone: true, code: 150 }]);
});


test('official live auto-start is one-shot and respects failure, focus and current playback', () => {
  assert.deepEqual(autoTurn(a,true,false,false),begin(a));
  assert.equal(autoTurn(undefined,true,false,false),null);
  assert.equal(autoTurn(a,false,false,false),null);
  assert.equal(autoTurn(a,true,true,false),null);
  assert.equal(autoTurn(a,true,false,true),null);
});
