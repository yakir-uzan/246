/** Joins the pieces of a film (MPEG-TS with H.264 and AAC) into one ordinary MP4 file. Nothing is encoded again, so nothing is lost. Pure, tested in test/mp4.test.ts. */
type Track = { /** Decoding times, in 90,000ths of a second. */ dts: number[]; /** Showing time less decoding time. */ cts: number[]; sizes: number[]; keys: number[]; chunks: { at: number; n: number }[] };
const track = (): Track => ({ dts: [], cts: [], sizes: [], keys: [], chunks: [] });
const HZ = 90_000, RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

const join = (parts: Uint8Array[]): Uint8Array => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };
const u32 = (...v: number[]) => { const out = new Uint8Array(v.length * 4), d = new DataView(out.buffer); v.forEach((x, i) => d.setUint32(i * 4, x)); return out; };
const u16 = (...v: number[]) => Uint8Array.from(v.flatMap((x) => [(x >> 8) & 255, x & 255]));
const u8 = (...v: number[]) => Uint8Array.from(v);
const word = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
export const box = (name: string, ...parts: Uint8Array[]) => { const body = join(parts); return join([u32(body.length + 8), word(name), body]); };

type Pes = { pts: number; dts: number; parts: Uint8Array[] };
const time = (b: Uint8Array, i: number) => (((b[i]! >> 1) & 7) * 2 ** 30) + (b[i + 1]! << 22) + ((b[i + 2]! >> 1) << 15) + (b[i + 3]! << 7) + (b[i + 4]! >> 1);

/** The picture's and the sound's parcels inside one piece. */
function open(ts: Uint8Array): { video: Pes[]; audio: Pes[] } {
  let pmt = -1, v = -1, a = -1;
  const video: Pes[] = [], audio: Pes[] = [];
  for (let p = 0; p + 188 <= ts.length; p += 188) {
    if (ts[p] !== 0x47) throw new Error('not a transport stream');
    const first = !!(ts[p + 1]! & 0x40), pid = ((ts[p + 1]! & 0x1f) << 8) | ts[p + 2]!, has = (ts[p + 3]! >> 4) & 3;
    if (ts[p + 3]! & 0xc0) throw new Error('locked');
    if (!(has & 1)) continue;
    let i = p + 4 + (has & 2 ? 1 + ts[p + 4]! : 0);
    const end = p + 188;
    if (i >= end) continue;
    if (pid === 0 && first) { i += 1 + ts[i]!; pmt = ((ts[i + 10]! & 0x1f) << 8) | ts[i + 11]!; }
    else if (pid === pmt && first) {
      i += 1 + ts[i]!;
      const stop = Math.min(end, i + 3 + (((ts[i + 1]! & 15) << 8) | ts[i + 2]!) - 4);
      for (let e = i + 12 + (((ts[i + 10]! & 15) << 8) | ts[i + 11]!); e + 5 <= stop; e += 5 + (((ts[e + 3]! & 15) << 8) | ts[e + 4]!)) {
        const id = ((ts[e + 1]! & 0x1f) << 8) | ts[e + 2]!;
        if (ts[e] === 0x1b && v < 0) v = id; else if (ts[e] === 0x0f && a < 0) a = id;
      }
    } else if (pid === v || pid === a) {
      const list = pid === v ? video : audio;
      if (first) {
        const flags = ts[i + 7]! >> 6, pts = flags & 2 ? time(ts, i + 9) : NaN;
        const part = ts.subarray(i + 9 + ts[i + 8]!, end), last = list[list.length - 1];
        // A picture over 64 KB comes in several parcels; the ones that do not begin with a unit's mark continue it.
        if (last && (!flags || (pid === v && (part[0] || part[1] || part[2]! > 1)))) last.parts.push(part); else list.push({ pts, dts: flags === 3 ? time(ts, i + 14) : pts, parts: [part] });
      } else list[list.length - 1]?.parts.push(ts.subarray(i, end));
    }
  }
  return { video, audio };
}

/** The units of a picture, without the marks between them. */
function units(b: Uint8Array): Uint8Array[] {
  const out: Uint8Array[] = [];
  let from = -1;
  for (let i = 0; i + 2 < b.length;) {
    if (b[i + 2]! > 1) { i += 3; continue; }
    if (b[i] === 0 && b[i + 1] === 0 && b[i + 2] === 1) { if (from >= 0) out.push(b.subarray(from, i)); from = i + 3; i += 3; } else i++;
  }
  if (from >= 0) out.push(b.subarray(from));
  return out.map((u) => { let n = u.length; while (n && !u[n - 1]) n--; return u.subarray(0, n); }).filter((u) => u.length);
}

/** Width and height, from the picture's own heading. */
export function measure(sps: Uint8Array): { w: number; h: number } {
  const b = sps.filter((x, i) => !(x === 3 && i > 2 && !sps[i - 1] && !sps[i - 2]));
  let at = 8;
  const bit = () => { const x = (b[at >> 3]! >> (7 - (at & 7))) & 1; at++; return x; };
  const bits = (n: number) => { let x = 0; while (n--) x = x * 2 + bit(); return x; };
  const ue = () => { let z = 0; while (!bit()) if (++z > 31) throw new Error('bad heading'); return 2 ** z - 1 + bits(z); };
  const se = () => { const x = ue(); return x & 1 ? (x + 1) / 2 : -x / 2; };
  const profile = bits(8); at += 16; ue();
  let chroma = 1;
  if ([100, 110, 122, 244, 44, 83, 86, 118, 128].includes(profile)) {
    chroma = ue(); if (chroma === 3) bit();
    ue(); ue(); bit();
    if (bit()) for (let i = 0; i < (chroma === 3 ? 12 : 8); i++) if (bit()) { let last = 8, next = 8; for (let j = 0; j < (i < 6 ? 16 : 64); j++) { if (next) next = (last + se() + 256) % 256; if (next) last = next; } }
  }
  ue();
  const order = ue();
  if (order === 0) ue(); else if (order === 1) { bit(); se(); se(); for (let n = ue(); n; n--) se(); }
  ue(); bit();
  const w = (ue() + 1) * 16, tall = ue() + 1, whole = bit();
  if (!whole) bit();
  bit();
  const cut = bit() ? [ue(), ue(), ue(), ue()] as const : [0, 0, 0, 0] as const;
  const x = chroma === 1 || chroma === 2 ? 2 : 1, y = (chroma === 1 ? 2 : 1) * (2 - whole);
  return { w: w - (cut[0] + cut[1]) * x, h: tall * 16 * (2 - whole) - (cut[2] + cut[3]) * y };
}

export class Joiner {
  private v = track(); private a = track();
  private sps?: Uint8Array; private pps?: Uint8Array; private sound?: { rate: number; ch: number; kind: number };
  private at: number;
  /** `at`: where in the file the first piece will be written. */
  constructor(at: number) { this.at = at; }

  /** What to write to the file for this piece. */
  add(ts: Uint8Array): Uint8Array {
    const { video, audio } = open(ts), out: Uint8Array[] = [];
    let n = 0, size = 0;
    for (const p of video) {
      const all = units(join(p.parts)), kept = all.filter((u) => { const k = u[0]! & 31; if (k === 7) this.sps ??= u.slice(); else if (k === 8) this.pps ??= u.slice(); else return k !== 9; return false; });
      if (!kept.length || Number.isNaN(p.dts)) continue;
      let bytes = 0;
      for (const u of kept) { out.push(u32(u.length), u); bytes += u.length + 4; }
      this.v.dts.push(p.dts); this.v.cts.push(p.pts - p.dts); this.v.sizes.push(bytes);
      if (kept.some((u) => (u[0]! & 31) === 5)) this.v.keys.push(this.v.sizes.length);
      n++; size += bytes;
    }
    if (n) this.v.chunks.push({ at: this.at, n });
    const from = this.at + size, b = join(audio.flatMap((p) => p.parts));
    let t = audio.find((p) => !Number.isNaN(p.pts))?.pts ?? 0, m = 0, more = 0;
    for (let i = 0; i + 7 <= b.length;) {
      if (b[i] !== 0xff || (b[i + 1]! & 0xf6) !== 0xf0) { i++; continue; }
      const len = ((b[i + 3]! & 3) << 11) | (b[i + 4]! << 3) | (b[i + 5]! >> 5), head = b[i + 1]! & 1 ? 7 : 9, rate = RATES[(b[i + 2]! >> 2) & 15];
      if (!rate || len <= head) { i++; continue; }
      if (i + len > b.length) break;
      this.sound ??= { rate, ch: ((b[i + 2]! & 1) << 2) | (b[i + 3]! >> 6), kind: (b[i + 2]! >> 6) + 1 };
      out.push(b.subarray(i + head, i + len));
      this.a.dts.push(t); this.a.cts.push(0); this.a.sizes.push(len - head);
      t += (1024 * HZ) / rate; m++; more += len - head; i += len;
    }
    if (m) this.a.chunks.push({ at: from, n: m });
    this.at = from + more;
    return join(out);
  }

  /** The table of contents, written after the last piece. */
  end(): Uint8Array {
    const { sps, pps, sound, v, a } = this;
    if (!sps || !pps || !v.sizes.length) throw new Error('no picture');
    const { w, h } = measure(sps), start = (t: Track) => t.dts[0]! + t.cts[0]!, tracks = a.sizes.length && sound ? [v, a] : [v];
    const zero = Math.min(...tracks.map(start)), hz = (t: Track) => (t === v ? HZ : sound!.rate);
    /** How long each picture or sound stays: until the next one. */
    const stays = (t: Track) => { const r = hz(t) / HZ, at = t.dts.map((x) => Math.round((x - t.dts[0]!) * r)), d = at.slice(1).map((x, i) => Math.max(1, x - at[i]!)); d.push(d[d.length - 1] ?? 1024); return d; };
    const runs = (l: number[]) => { const o: [number, number][] = []; for (const x of l) { const p = o[o.length - 1]; if (p && p[1] === x) p[0]++; else o.push([1, x]); } return o; };
    const table = (name: string, rows: number[][], full = 0) => box(name, u32(full, rows.length), u32(...rows.flat()));
    const big = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
    const one = (t: Track, i: number) => {
      const d = stays(t), sum = d.reduce((x, y) => x + y, 0), long = Math.round((sum * HZ) / hz(t)), wait = start(t) - zero, film = t === v;
      const kind = film
        ? box('avc1', u32(0), u16(0, 1), u32(0, 0, 0, 0), u16(w, h), u32(0x480000, 0x480000, 0), u16(1), new Uint8Array(32), u16(24, 0xffff),
          box('avcC', u8(1, sps[1]!, sps[2]!, sps[3]!, 0xff, 0xe1), u16(sps.length), sps, u8(1), u16(pps.length), pps))
        : box('mp4a', u32(0), u16(0, 1), u32(0, 0), u16(sound!.ch, 16, 0, 0, sound!.rate & 0xffff, 0),
          box('esds', u32(0), u8(3, 25, 0, 2, 0, 4, 17, 0x40, 0x15, 0, 0, 0), u32(0, 0), u8(5, 2, (sound!.kind << 3) | (RATES.indexOf(sound!.rate) >> 1), ((RATES.indexOf(sound!.rate) & 1) << 7) | (sound!.ch << 3), 6, 1, 2)));
      const edits = [...(wait > 0 ? [[wait, 0xffffffff, 0x10000]] : []), [long, t.cts[0]!, 0x10000]];
      return box('trak', box('tkhd', u32(3, 0, 0, i + 1, 0, long + wait, 0, 0), u16(0, 0, film ? 0 : 0x100, 0), big, u32(film ? w * 65536 : 0, film ? h * 65536 : 0)),
        box('edts', table('elst', edits)),
        box('mdia', box('mdhd', u32(0, 0, 0, hz(t), sum), u16(0x55c4, 0)), box('hdlr', u32(0, 0), word(film ? 'vide' : 'soun'), u32(0, 0, 0), u8(0)),
          box('minf', film ? box('vmhd', u32(1, 0, 0)) : box('smhd', u32(0, 0)), box('dinf', box('dref', u32(0, 1), box('url ', u32(1)))),
            box('stbl', box('stsd', u32(0, 1), kind), table('stts', runs(d)), ...(film ? [table('ctts', runs(t.cts)), table('stss', t.keys.map((k) => [k]))] : []),
              table('stsc', t.chunks.map((c, j) => [j + 1, c.n, 1])), box('stsz', u32(0, 0, t.sizes.length), u32(...t.sizes)), table('stco', t.chunks.map((c) => [c.at]))))));
    };
    const traks = tracks.map(one), long = Math.max(...tracks.map((t) => Math.round((stays(t).reduce((x, y) => x + y, 0) * HZ) / hz(t)) + start(t) - zero));
    return box('moov', box('mvhd', u32(0, 0, 0, HZ, long, 0x10000), u16(0x100, 0), u32(0, 0), big, u32(0, 0, 0, 0, 0, 0, tracks.length + 1)), ...traks);
  }
}
/** The beginning of the file; the size of the film is written into its last box once it is known. */
export const HEAD = join([box('ftyp', word('isom'), u32(512), word('isomiso2avc1mp41')), box('mdat')]);
export const MDAT = HEAD.length - 8;
export const mdatSize = (bytes: number) => u32(bytes + 8);
