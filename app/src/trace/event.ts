/** One line of the log. The server keeps the same shape (server/src/event.ts) and refuses anything else. */
export type Level = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';
export type Facts = {
  matchId?: string; provider?: string; adapter?: string; mode?: string; status?: string; ms?: number; attempt?: number;
  code?: string; message?: string; reason?: string; stack?: string; data?: Record<string, string | number | boolean>;
};
export type Event = Facts & { at: number; cid: string; sid: string; level: Level; stage: string };
/** Everything known about one try to watch. */
export type Attempt = { cid: string; match: string; matchId: string; from: number; events: Event[] };

/** Addresses keep only their site; keys, cookies, passwords and mail addresses are taken out. The server does the same again. */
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
/** Names go into the log as short plain words, whatever they were. */
export const plain = (s: string): string => s.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'unnamed';
const cut = (s: string | undefined, most: number) => (s ? redact(s).slice(0, most) : undefined);

export function makeEvent(head: { at: number; cid: string; sid: string; level: Level; stage: string }, f: Facts): Event {
  const out: Event = { ...head, stage: plain(head.stage) };
  for (const k of ['matchId', 'provider', 'adapter', 'mode', 'status', 'code'] as const) if (f[k]) out[k] = plain(f[k]);
  if (f.ms !== undefined && Number.isFinite(f.ms)) out.ms = Math.max(0, Math.round(f.ms));
  if (f.attempt !== undefined && Number.isFinite(f.attempt)) out.attempt = Math.max(0, Math.round(f.attempt));
  const message = cut(f.message, 300), reason = cut(f.reason, 300), stack = cut(f.stack, 1500);
  if (message) out.message = message;
  if (reason) out.reason = reason;
  if (stack) out.stack = stack;
  if (f.data) out.data = Object.fromEntries(Object.entries(f.data).slice(0, 16).map(([k, v]) => [plain(k), typeof v === 'string' ? redact(v).slice(0, 200) : typeof v === 'number' && !Number.isFinite(v) ? 0 : v]));
  return out;
}
