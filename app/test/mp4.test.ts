import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEAD, Joiner, MDAT, mdatSize } from '../src/video/mp4.ts';

const ts = new Uint8Array(readFileSync(new URL('./files/tiny.mpegts', import.meta.url)));
const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
/** Every box by its path, with where its content begins. */
function boxes(b: Uint8Array, from = 0, to = b.length, path = ''): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (let i = from; i < to;) {
    const n = view(b).getUint32(i), name = `${path}/${String.fromCharCode(...b.subarray(i + 4, i + 8))}`;
    assert.ok(n >= 8 && i + n <= to, name);
    out.set(name, [...(out.get(name) ?? []), i + 8]);
    if (/\/(moov|trak|mdia|minf|stbl)$/.test(name)) for (const [k, v] of boxes(b, i + 8, i + n, name)) out.set(k, [...(out.get(k) ?? []), ...v]);
    i += n;
  }
  return out;
}
const S = '/moov/trak/mdia/minf/stbl';
test('pieces become one ordinary file with the picture and the sound', () => {
  const j = new Joiner(HEAD.length), film = j.add(ts), moov = j.end(), all = new Uint8Array([...HEAD, ...film, ...moov]);
  all.set(mdatSize(film.length), MDAT);
  const b = boxes(all), d = view(all), count = (k: string, i: number, off = 4) => d.getUint32(b.get(k)![i]! + off);
  assert.deepEqual([...b.keys()].filter((k) => k.split('/').length === 2), ['/ftyp', '/mdat', '/moov']);
  assert.equal(b.get('/moov/trak')!.length, 2);
  assert.equal(count(`${S}/stsz`, 0, 8), 15); // 0.6 of a second, 25 pictures a second
  const entry = b.get(`${S}/stsd`)![0]! + 8 + 8;
  assert.deepEqual([d.getUint16(entry + 24), d.getUint16(entry + 26)], [96, 54]);
  // Each picture begins where the table says, with the length of its first unit.
  const at = d.getUint32(b.get(`${S}/stco`)![0]! + 8);
  let p = at; const end = p + d.getUint32(b.get(`${S}/stsz`)![0]! + 12);
  while (p < end) p += 4 + d.getUint32(p);
  assert.equal(p, end);
});
test('a second piece continues the first', () => {
  const j = new Joiner(HEAD.length), a = j.add(ts), b = j.add(ts); j.end();
  assert.equal(a.length, b.length);
});
test('what is not a film is refused', () => { assert.throws(() => new Joiner(0).add(new Uint8Array(400))); assert.throws(() => new Joiner(0).end()); });
