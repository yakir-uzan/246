import { redact, type Attempt, type Event } from './event.ts';

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const clock = (t: number) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`; };
export type About = { version: string; update: string; system: string; server: string; providers?: { id: string; state: string; version?: string; circuit: string; mark: { score: number }; lastFinding?: string; lastCode?: string; problem?: string }[] };
type Line = Event & { side?: 'app' | 'server' };

/** The two sides as one story. What the phone sent up comes back from the server too, and is told once. */
export function joined(a: Attempt, server: Line[]): Line[] {
  return [...a.events.map((e): Line => ({ ...e, side: 'app' })), ...server.filter((e) => e.side === 'server')].sort((x, y) => x.at - y.at);
}
export type Summary = { found: string; provider: string; mode: string; state: string; fault: string; retries: number; moves: number; watched: number; audio: string; picture: string };
export function summary(a: Attempt): Summary {
  const last = (f: (e: Event) => boolean) => a.events.findLast(f), of = (stage: string) => a.events.filter((e) => e.stage === stage);
  const src = last((e) => e.stage === 'source_opened'), bad = last((e) => e.stage === 'source_failed' || e.stage === 'view_failed');
  const state = last((e) => e.stage === 'player_state' || e.stage === 'view_closed' || e.stage === 'view_failed');
  const verified = of('playback_verified').length > 0, framed = of('first_frame').length > 0;
  return {
    found: last((e) => e.stage === 'discovery')?.status ?? 'UNKNOWN', provider: src?.provider ?? '', mode: src?.mode ?? '',
    state: state?.stage === 'view_closed' ? 'CLOSED' : state?.stage === 'view_failed' ? 'FAILED' : state?.status ?? 'NOT_STARTED',
    fault: bad?.code ?? '', retries: of('reconnect').length + of('retry_round').length, moves: of('source_changed').length,
    watched: Math.max(0, ...a.events.map((e) => Number(e.data?.watchedMs ?? 0))),
    audio: last((e) => e.stage === 'audio')?.status ?? 'UNVERIFIABLE', picture: verified ? 'VERIFIED' : of('picture_unverifiable').length ? 'UNVERIFIABLE' : framed ? 'STARTED' : 'NONE',
  };
}
/** Everything about one attempt as plain text, to be pasted anywhere. */
export function report(a: Attempt, server: Line[], about: About): string {
  const s = summary(a), all = joined(a, server);
  const line = (e: Line) => {
    const more = [e.provider && `provider=${e.provider}`, e.adapter && `adapter=${e.adapter}`, e.mode && `mode=${e.mode}`, e.status && `status=${e.status}`, e.code && `code=${e.code}`, e.attempt !== undefined && `attempt=${e.attempt}`, e.ms !== undefined && `ms=${e.ms}`,
      e.reason && `reason="${e.reason}"`, e.message && `message="${e.message}"`, ...Object.entries(e.data ?? {}).map(([k, v]) => `${k}=${v}`)].filter(Boolean).join(' ');
    return `${clock(e.at)} ${(e.side ?? 'app').padEnd(6)} ${e.level.padEnd(5)} ${e.stage}${more ? ` ${more}` : ''}${e.stack ? `\n${e.stack}` : ''}`;
  };
  return [
    '246 playback report', `match: ${a.match} (${a.matchId})`, `started: ${new Date(a.from).toISOString()}`, `correlation: ${a.cid}`, `session: ${a.events[0]?.sid ?? ''}`,
    `app: ${about.version} update ${about.update} on ${about.system}`, `server: ${about.server}`,
    ...(about.providers ?? []).map((p) => redact(`provider ${p.id}: ${p.state}${p.version ? ` v${p.version}` : ''} circuit=${p.circuit} mark=${p.mark.score.toFixed(2)}${p.lastFinding ? ` last=${p.lastFinding}` : ''}${p.lastCode ? ` code=${p.lastCode}` : ''}${p.problem ? ` problem="${p.problem}"` : ''}`)), '',
    `discovery: ${s.found}`, `provider: ${s.provider || '-'}`, `mode: ${s.mode || '-'}`, `state: ${s.state}`, `last fault: ${s.fault || '-'}`,
    `reconnects: ${s.retries}`, `source changes: ${s.moves}`, `watched: ${Math.round(s.watched / 1000)}s`, `picture: ${s.picture}`, `audio: ${s.audio}`, '', ...all.map(line),
  ].join('\n');
}
