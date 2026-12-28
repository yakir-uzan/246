import { timingSafeEqual, createHash, randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Devices } from './devices.ts';
import { isId, readEvent, redact, type Event, type Stored } from './event.ts';
import type { EventLog } from './eventLog.ts';
import type { Verify } from './google.ts';
import { Limit } from './limits.ts';
import type { Engine, Outcome } from './engine/engine.ts';
import type { Match } from './providers/contract.ts';

export type Parts = { edgeKey: string; log: EventLog; devices: Devices; verify: Verify; engine: Engine; now?: () => number; started?: number };
const BODY = 64 * 1024, MOST_EVENTS = 100;

class Refused extends Error { readonly status: number; readonly code: string; constructor(status: number, code: string) { super(code); this.status = status; this.code = code; } }
const same = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
const head = (q: IncomingMessage, k: string) => { const v = q.headers[k]; return typeof v === 'string' ? v : ''; };

async function body(q: IncomingMessage): Promise<Record<string, unknown>> {
  if (!/^application\/json\b/.test(head(q, 'content-type'))) throw new Refused(415, 'JSON_ONLY');
  let size = 0; const parts: Buffer[] = [];
  for await (const c of q as AsyncIterable<Buffer>) { size += c.length; if (size > BODY) throw new Refused(413, 'TOO_BIG'); parts.push(c); }
  try { const x: unknown = JSON.parse(Buffer.concat(parts).toString('utf8')); if (x && typeof x === 'object' && !Array.isArray(x)) return x as Record<string, unknown>; } catch { /* refused below */ }
  throw new Refused(400, 'BAD_JSON');
}
const names = (x: unknown): string[] | null => (Array.isArray(x) && x.length > 0 && x.length <= 12 && x.every((n) => typeof n === 'string' && n.length > 0 && n.length <= 80) ? (x as string[]) : null);
function readMatch(x: unknown): Match | null {
  const o = (x ?? {}) as Record<string, unknown>, home = names(o.home), away = names(o.away);
  if (typeof o.id !== 'string' || !/^\d{1,12}$/.test(o.id) || !home || !away || typeof o.start !== 'number' || !Number.isFinite(o.start) || typeof o.sport !== 'string' || !/^[a-z]{2,20}$/.test(o.sport)) return null;
  if (o.state !== 'pre' && o.state !== 'live' && o.state !== 'done') return null;
  if (o.league !== undefined && (typeof o.league !== 'string' || o.league.length > 80)) return null;
  return { id: o.id, home, away, start: o.start, sport: o.sport, state: o.state, ...(o.league ? { league: o.league as string } : {}) };
}

const ids = (x: unknown): string[] | null => (x === undefined ? [] : Array.isArray(x) && x.length <= 40 && x.every((i) => typeof i === 'string' && /^[\w-]{16}$/.test(i)) ? (x as string[]) : null);
const count = (x: unknown) => x === undefined || (typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 864e5);
function readOutcome(o: Record<string, unknown>): Outcome | null {
  if (!ids([o.id]) || (o.result !== 'started' && o.result !== 'verified' && o.result !== 'failed') || !count(o.startMs) || !count(o.watchedMs)) return null;
  if (o.code !== undefined && (typeof o.code !== 'string' || !/^[A-Z_]{2,40}$/.test(o.code))) return null;
  return { id: o.id as string, result: o.result, ...(o.code ? { code: o.code as string } : {}), ...(o.startMs === undefined ? {} : { startMs: o.startMs as number }), ...(o.watchedMs === undefined ? {} : { watchedMs: o.watchedMs as number }) };
}

export function makeApp(p: Parts): Server {
  const now = p.now ?? Date.now, started = p.started ?? now();
  const byAddress = new Limit(240, 60_000, now), enrol = new Limit(8, 10 * 60_000, now), byPhone = new Limit(180, 60_000, now);

  async function answer(q: IncomingMessage, cid: string | null): Promise<{ status: number; data: unknown; device?: string }> {
    const path = (q.url ?? '').split('?')[0] ?? '', from = head(q, 'x-client-ip') || 'local';
    // The key first: without it nothing here says even that it exists.
    if (!same(head(q, 'x-edge-key'), p.edgeKey)) throw new Refused(404, 'NOT_FOUND');
    if (!byAddress.ok(from)) throw new Refused(429, 'SLOW_DOWN');
    if (q.method === 'GET' && path === '/health') return { status: 200, data: { ok: true, upSeconds: Math.round((now() - started) / 1000) } };
    if (q.method === 'POST' && path === '/v1/enrol') {
      if (!enrol.ok(from)) throw new Refused(429, 'SLOW_DOWN');
      const { idToken } = await body(q);
      if (typeof idToken !== 'string' || !(await p.verify(idToken))) throw new Refused(401, 'NOT_THE_OWNER');
      const d = p.devices.add();
      return { status: 201, data: { token: d.token }, device: d.id };
    }
    const device = p.devices.who(/^Bearer ([\w-]{43})$/.exec(head(q, 'authorization'))?.[1] ?? '');
    if (!device) throw new Refused(401, 'UNKNOWN_PHONE');
    if (!byPhone.ok(device)) throw new Refused(429, 'SLOW_DOWN');
    if (q.method === 'POST' && path === '/v1/events') {
      const { events } = await body(q);
      if (!Array.isArray(events) || !events.length || events.length > MOST_EVENTS) throw new Refused(400, 'BAD_EVENTS');
      const good = events.map(readEvent).filter((e): e is Event => e !== null), got = now();
      const kept = p.log.write(good.map((e): Stored => ({ ...e, side: 'app', device, got })));
      return { status: 200, data: { kept: kept ? good.length : 0, refused: events.length - good.length, full: !kept }, device };
    }
    const one = /^\/v1\/attempts\/([\w-]+)$/.exec(path)?.[1];
    if (q.method === 'GET' && one) {
      if (!isId(one)) throw new Refused(400, 'BAD_ID');
      return { status: 200, data: { events: p.log.find(device, one).map(({ device: _d, ...e }) => e) }, device };
    }
    if (q.method === 'GET' && path === '/v1/status') return { status: 200, data: { upSeconds: Math.round((now() - started) / 1000), providers: p.engine.providers, logBytes: p.log.bytes(), dropped: p.log.dropped }, device };
    if (q.method === 'GET' && path === '/v1/providers') return { status: 200, data: { providers: p.engine.seen().map((x) => (x.problem ? { ...x, problem: redact(x.problem).slice(0, 300) } : x)) }, device };
    if (q.method === 'DELETE' && path === '/v1/phone') { p.devices.drop(device); return { status: 200, data: { ok: true }, device }; }
    if (q.method === 'POST' && path === '/v1/resolve') {
      if (!cid) throw new Refused(400, 'NO_CORRELATION_ID');
      const b = await body(q), m = readMatch(b.match), avoid = ids(b.avoid);
      if (!m || !avoid) throw new Refused(400, 'BAD_MATCH');
      const r = await p.engine.find(m, avoid);
      const sid = head(q, 'x-session-id');
      p.log.write(r.answers.map((a): Stored => ({ at: now(), got: now(), side: 'server', device, cid, sid: isId(sid) ? sid : 'no-session', level: a.finding === 'STREAM_FOUND' ? 'INFO' : 'WARN', stage: 'provider_search', matchId: m.id, provider: a.provider, status: a.finding, ms: a.ms, ...(a.code ? { code: a.code } : {}), ...(a.reason ? { reason: redact(a.reason).slice(0, 300) } : {}), ...(a.notes.length ? { message: redact(a.notes.join('; ')).slice(0, 300) } : {}), data: { tries: a.tries, ...(a.confidence === undefined ? {} : { confidence: a.confidence }) } })));
      // The provider's words may hold an address; the phone gets them clean too.
      return { status: 200, data: { ...r, answers: r.answers.map(({ notes: _n, ...a }) => (a.reason ? { ...a, reason: redact(a.reason).slice(0, 300) } : a)) }, device };
    }
    if (q.method === 'POST' && path === '/v1/outcome') {
      if (!cid) throw new Refused(400, 'NO_CORRELATION_ID');
      const o = readOutcome(await body(q));
      if (!o) throw new Refused(400, 'BAD_OUTCOME');
      return { status: 200, data: { known: p.engine.outcome(o, cid) }, device };
    }
    throw new Refused(404, 'NOT_FOUND');
  }

  const srv = createServer((q: IncomingMessage, r: ServerResponse) => {
    const from = performance.now(), given = head(q, 'x-correlation-id'), cid = isId(given) ? given : null, id = randomUUID();
    const send = (status: number, data: unknown) => {
      if (r.headersSent) return;
      r.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-request-id': id, ...(cid ? { 'x-correlation-id': cid } : {}) });
      r.end(JSON.stringify(data));
    };
    /** Only calls that belong to an attempt are written, so the server's own chatter does not eat the room. */
    const note = (status: number, device: string | undefined, code?: string, e?: unknown) => {
      if (!cid || !device) return;
      const sid = head(q, 'x-session-id'), level = status >= 500 ? 'ERROR' : status >= 400 ? 'WARN' : 'DEBUG';
      if (level === 'DEBUG' && head(q, 'x-detail') !== '1') return;
      p.log.write([{ at: now(), got: now(), side: 'server', device, cid, sid: isId(sid) ? sid : 'no-session', level, stage: 'request', status: String(status), ms: Math.round(performance.now() - from), ...(code ? { code } : {}), ...(e instanceof Error ? { message: redact(e.message).slice(0, 300), stack: redact(e.stack ?? '').slice(0, 1500) } : {}) }]);
    };
    answer(q, cid).then((a) => { note(a.status, a.device); send(a.status, a.data); }, (e: unknown) => {
      if (e instanceof Refused) { send(e.status, { error: e.code }); if (e.status === 413) q.destroy(); return; }
      // The cause stays here; outside there is only the request's id.
      console.error(JSON.stringify({ at: new Date().toISOString(), level: 'ERROR', request: id, cid, message: redact(e instanceof Error ? e.message : String(e)) }));
      send(500, { error: 'SERVER_ERROR', request: id });
    });
  });
  srv.requestTimeout = 15_000; srv.headersTimeout = 10_000;
  return srv;
}
