import { appendFileSync, mkdirSync, readdirSync, readFileSync, statfsSync, statSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { Config } from './config.ts';
import type { Stored } from './event.ts';

const NAME = /^events-(\d{8})-(\d{4})\.jsonl$/;
const dayOf = (t: number) => new Date(t).toISOString().slice(0, 10).replace(/-/g, '');

/**
 * The log on disk: a new file each day and whenever one is full; the oldest files go when they are too old or when all
 * of them together are too big. When the disk itself is nearly full nothing is written, so a log can never fill it.
 */
export class EventLog {
  private dir: string; private lim: Config['log']; private now: () => number; private free: () => number;
  private file = ''; private size = 0; private checked = 0; private room = true;
  dropped = 0;
  constructor(dir: string, lim: Config['log'], now: () => number = Date.now, free?: () => number) {
    this.dir = dir; this.lim = lim; this.now = now;
    this.free = free ?? (() => { const s = statfsSync(dir); return s.bavail * s.bsize; });
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    this.prune();
  }
  private files(): { name: string; day: string; bytes: number }[] {
    return readdirSync(this.dir).filter((n) => NAME.test(n)).sort().map((name) => ({ name, day: NAME.exec(name)?.[1] ?? '', bytes: statSync(join(this.dir, name)).size }));
  }
  private pick(bytes: number): void {
    const day = dayOf(this.now());
    if (this.file.startsWith(`events-${day}-`) && this.size + bytes <= this.lim.fileBytes) return;
    const today = this.files().filter((f) => f.day === day), last = today.at(-1);
    if (last && last.name !== this.file && last.bytes + bytes <= this.lim.fileBytes) { this.file = last.name; this.size = last.bytes; return; }
    const n = last ? Number(NAME.exec(last.name)?.[2]) + 1 : 1;
    this.file = `events-${day}-${String(n).padStart(4, '0')}.jsonl`; this.size = 0;
    this.prune();
  }
  private hasRoom(): boolean {
    if (this.now() - this.checked > 30_000) { this.checked = this.now(); try { this.room = this.free() >= this.lim.minFreeBytes; } catch { this.room = false; } }
    return this.room;
  }
  write(events: Stored[]): boolean {
    if (!events.length) return true;
    if (!this.hasRoom()) { this.dropped += events.length; return false; }
    for (const e of events) {
      const line = `${JSON.stringify(e)}\n`, bytes = Buffer.byteLength(line);
      this.pick(bytes);
      appendFileSync(join(this.dir, this.file), line, { mode: 0o600 });
      this.size += bytes;
    }
    return true;
  }
  /** Room is kept for one more full file, so the total never goes over its limit while that file fills up. */
  prune(): void {
    const oldest = dayOf(this.now() - this.lim.days * 864e5), all = this.files();
    let total = all.reduce((n, f) => n + f.bytes, 0);
    for (const f of all) {
      if (f.name === this.file || (f.day >= oldest && total <= this.lim.totalBytes - this.lim.fileBytes)) continue;
      unlinkSync(join(this.dir, f.name)); total -= f.bytes;
    }
  }
  bytes(): number { return this.files().reduce((n, f) => n + f.bytes, 0); }
  /** What one phone and the server wrote about one attempt, oldest first. Another phone's lines are never returned. */
  find(device: string, cid: string, most = 500): Stored[] {
    const out: Stored[] = [];
    for (const f of this.files().reverse()) {
      const hit: Stored[] = [];
      for (const line of readFileSync(join(this.dir, f.name), 'utf8').split('\n')) {
        if (!line.includes(cid)) continue;
        try { const e = JSON.parse(line) as Stored; if (e.cid === cid && e.device === device) hit.push(e); } catch { /* a line cut by a crash */ }
      }
      out.unshift(...hit);
      if (out.length >= most) break;
    }
    return out.slice(-most).sort((a, b) => a.at - b.at);
  }
}
