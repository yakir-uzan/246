import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

type Device = { id: string; hash: string; made: number; seen: number };
const MOST = 10, IDLE = 180 * 864e5, DAY = 864e5;
const hashOf = (token: string) => createHash('sha256').update(token).digest('hex');

/** The phones that may talk to the server. Only a hash of each phone's key is kept. */
export class Devices {
  private path: string; private now: () => number; private list: Device[];
  constructor(path: string, now: () => number = Date.now) {
    this.path = path; this.now = now;
    // A broken file stops the server: starting with an empty list would silently throw every phone out.
    this.list = existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Device[]) : [];
  }
  private save(): void { writeFileSync(`${this.path}.new`, JSON.stringify(this.list), { mode: 0o600 }); renameSync(`${this.path}.new`, this.path); }
  add(): { id: string; token: string } {
    const token = randomBytes(32).toString('base64url'), id = randomBytes(9).toString('base64url'), t = this.now();
    this.list = [{ id, hash: hashOf(token), made: t, seen: t }, ...[...this.list].sort((a, b) => b.seen - a.seen).slice(0, MOST - 1)];
    this.save();
    return { id, token };
  }
  /** The phone this key belongs to, or null. Compared by hash, so timing tells nothing about a key. */
  who(token: string): string | null {
    const h = hashOf(token), t = this.now(), d = this.list.find((x) => x.hash === h);
    if (!d || t - d.seen > IDLE) return null;
    if (t - d.seen > DAY) { d.seen = t; this.save(); }
    return d.id;
  }
  drop(id: string): void { this.list = this.list.filter((d) => d.id !== id); this.save(); }
  count(): number { return this.list.length; }
}
