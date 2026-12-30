import test from 'node:test';
import assert from 'node:assert/strict';
import { best, fileAt, pieces } from '../src/video/sources.ts';

const at = 'https://x.example/a/list.m3u8';
test('each site gives its own file', async () => {
  const s1 = { page: 'https://sport1.maariv.co.il/v/1/', play: { site: 'https://player.maariv.co.il/public/player.html?player=sport1-mobile&media=41&url=x' } }, u1 = 'https://armageddon-media-proxy.walla.cloud/walla/destination/41/hls/1280x720/index.m3u8';
  assert.equal(await fileAt(s1, async (u) => { assert.equal(u, 'https://dal.walla.co.il/media/41?origin=player.maariv.co.il'); return JSON.stringify({ data: { video: { url: u1 } } }); }), u1);
  const s5 = { page: 'https://vod.sport5.co.il/?Vi=5', play: { site: 'https://playern.sport5.co.il/vidclean/sportsvid/player.html?videoUrl=https://sport5api.akamaized.net/R/HLS/playlist.m3u8___Type=vod' } };
  assert.equal(await fileAt(s5, async () => ''), 'https://sport5api.akamaized.net/R/HLS/playlist.m3u8');
  const one = 'https://www.one.co.il/VOD/Play/5/x';
  assert.equal(await fileAt({ page: one, play: { site: one } }, async () => '<source src="https://wow4geo.one.co.il/2026_12_hd/5.mp4">'), 'https://wow4geo.one.co.il/2026_12_hd/5.mp4');
});
test('a file from anywhere else is refused', async () => {
  const site = 'https://player.maariv.co.il/public/player.html?media=41';
  await assert.rejects(fileAt({ page: 'x', play: { site } }, async () => JSON.stringify({ data: { video: { url: 'https://elsewhere.example/a.mp4' } } })));
  await assert.rejects(fileAt({ page: 'x', play: { youtube: 'abc' } }, async () => ''));
});
test('the richest level is taken', () => {
  assert.equal(best('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=700000\nlow.m3u8\n#EXT-X-STREAM-INF:AVERAGE-BANDWIDTH=9,BANDWIDTH=1800000\nhigh.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=1100000\nmid.m3u8', at), 'https://x.example/a/high.m3u8');
  assert.equal(best('#EXTM3U\n#EXTINF:10,\n0.ts', at), at);
});
test('a locked film is not opened', () => {
  assert.deepEqual(pieces('#EXTM3U\n#EXTINF:10,\n0.ts\r\n#EXTINF:3,\n1.ts\n#EXT-X-ENDLIST', at), ['https://x.example/a/0.ts', 'https://x.example/a/1.ts']);
  assert.throws(() => pieces('#EXTM3U\n#EXT-X-KEY:METHOD=AES-128,URI="k"\n#EXTINF:10,\n0.ts', at)); assert.throws(() => pieces('#EXTM3U', at));
});
