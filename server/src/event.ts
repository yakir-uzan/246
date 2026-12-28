/** One line of the log. The phone and the server write the same shape, joined by `cid`. */
export const LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR'] as const;
export type Level = (typeof LEVELS)[number];
export type Event = {
  /** Milliseconds since 1970, by the clock of whoever wrote it. */ at: number;
  /** One attempt to watch, from the press to the end. */ cid: string;
  /** One run of the app. */ sid: string;
  level: Level; stage: string;
  matchId?: string; provider?: string; adapter?: string; mode?: string; status?: string;
  ms?: number; attempt?: number; code?: string; message?: string; reason?: string; stack?: string;
  data?: Record<string, string | number | boolean>;
};
export type Stored = Event & { side: 'app' | 'server'; device: string; /** When the server got it. */ got: number };

const ID = /^[A-Za-z0-9_-]{8,64}$/, NAME = /^[A-Za-z0-9_.-]{1,48}$/;
export const isId = (x: unknown): x is string => typeof x === 'string' && ID.test(x);

/** Nothing that opens a door may reach the log: tokens, cookies, passwords, addresses with their parameters, mail addresses. */
export function redact(s: string): string {
  return s
    .replace(/\bhttps?:\/\/([^\s/?#"'<>@]+@)?([^\s/?#"'<>]+)[^\s"'<>]*/gi, (_m, _u, host: string) => `https://${host}/…`)
    .replace(/\b(bearer|basic)\s+[\w.~+/=-]+/gi, '$1 [hidden]')
    .replace(/\b((?:set-)?cookie)\s*[:=][^\n]*/gi, '$1: [hidden]')
    .replace(/((?:pass(?:word|wd)?|pwd|secret|token|api[_-]?key|authorization|signature|session(?:id)?)["']?\s*[:=]\s*)["']?[^\s"',;&]+/gi, '$1[hidden]')
    .replace(/\beyJ[\w-]+\.[\w-]+(\.[\w-]*)?/g, '[hidden]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[mail]')
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, '[hidden]');
}

const text = (x: unknown, most: number) => (typeof x === 'string' ? redact(x).slice(0, most) : null);
/** Reads an event that came from outside. Anything unknown, or of the wrong kind, refuses the whole event. */
export function readEvent(x: unknown): Event | null {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = x as Record<string, unknown>;
  if (!isId(o.cid) || !isId(o.sid) || !LEVELS.includes(o.level as Level) || typeof o.stage !== 'string' || !NAME.test(o.stage)) return null;
  if (typeof o.at !== 'number' || !Number.isSafeInteger(o.at) || o.at <= 0) return null;
  const out: Event = { at: o.at, cid: o.cid, sid: o.sid, level: o.level as Level, stage: o.stage };
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || k === 'at' || k === 'cid' || k === 'sid' || k === 'level' || k === 'stage') continue;
    switch (k) {
      case 'matchId': case 'provider': case 'adapter': case 'mode': case 'status': case 'code':
        if (typeof v !== 'string' || !NAME.test(v)) return null;
        out[k] = v; break;
      case 'ms': case 'attempt':
        if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return null;
        out[k] = Math.round(v); break;
      case 'message': case 'reason': { const t = text(v, 300); if (t === null) return null; out[k] = t; break; }
      case 'stack': { const t = text(v, 1500); if (t === null) return null; out.stack = t; break; }
      case 'data': {
        if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
        const pairs = Object.entries(v); if (pairs.length > 16) return null;
        const d: Record<string, string | number | boolean> = {};
        for (const [n, y] of pairs) {
          if (!NAME.test(n)) return null;
          if (typeof y === 'string') d[n] = redact(y).slice(0, 200);
          else if (typeof y === 'boolean' || (typeof y === 'number' && Number.isFinite(y))) d[n] = y;
          else return null;
        }
        out.data = d; break;
      }
      default: return null;
    }
  }
  return out;
}
