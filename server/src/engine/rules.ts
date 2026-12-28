import { API, modeOf, type Candidate, type Licence, type Manifest, type Provider, type Source } from '../providers/contract.ts';

/** What the engine accepts from a provider. Each check gives back the reason, or null when all is well. */
const HOST = /^(\*\.)?([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z]$/;
export const under = (host: string, list: readonly string[]): boolean => list.some((h) => (h.startsWith('*.') ? host.endsWith(h.slice(1)) : host === h));
/** An https address of a listed site, with no name and password in it, and never a bare number or a machine of our own. */
export function badUrl(url: string, list: readonly string[]): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return 'not an address'; }
  if (u.protocol !== 'https:') return 'not https';
  if (u.username || u.password) return 'a password in the address';
  if (u.port && u.port !== '443') return 'a port of its own';
  if (!HOST.test(u.hostname) || /\.(local|localhost|internal|home|lan)$/.test(u.hostname)) return 'not a public site';
  return under(u.hostname, list) ? null : `${u.hostname} is not in the manifest`;
}
export function badLicence(l: Licence, now: number): string | null {
  if (!['official', 'licence', 'subscription'].includes(l?.basis)) return 'no basis for the licence';
  if (!l.holder?.trim()) return 'the licence has no holder';
  if (!l.proof?.trim()) return 'the licence has no proof';
  if (l.until === undefined) return null;
  // Valid to the end of its last day.
  const end = /^\d{4}-\d{2}-\d{2}$/.test(l.until) ? Date.parse(`${l.until}T23:59:59Z`) : NaN;
  return !Number.isFinite(end) ? 'the licence has a bad date' : end < now ? 'the licence has ended' : null;
}
const inside = (n: number | undefined, min: number, max: number) => n === undefined || (Number.isFinite(n) && n >= min && n <= max);
export function badManifest(m: Manifest, id: string): string | null {
  if (!m || typeof m !== 'object') return 'no manifest';
  if (m.id !== id) return `the id must be the name of the file, ${id}`;
  if (m.api !== API) return `written for contract ${String(m.api)}, this server has ${API}`;
  if (!m.name?.trim() || !/^[\w.-]{1,24}$/.test(m.version ?? '')) return 'a name and a version are needed';
  if (!m.licence) return 'no licence';
  if (!Array.isArray(m.modes) || !m.modes.length || m.modes.some((x) => !['native', 'embedded', 'webview'].includes(x))) return 'bad modes';
  for (const h of [m.hosts, m.playHosts]) if (!Array.isArray(h) || h.some((x) => !HOST.test(x))) return 'bad list of sites';
  const l = m.limits ?? {};
  if (!inside(l.timeoutMs, 500, 8000) || !inside(l.searchTtlMs, 1000, 86_400_000) || !inside(l.sourceTtlMs, 0, 86_400_000) || !inside(l.perMinute, 1, 600)) return 'a limit out of range';
  return null;
}
export const badProvider = (p: Provider, id: string): string | null =>
  !p || typeof p.search !== 'function' || typeof p.open !== 'function' ? 'search and open are needed' : badManifest(p.manifest, id);
export const goodCandidate = (c: Candidate): boolean =>
  !!c && typeof c.ref === 'string' && c.ref.length > 0 && c.ref.length <= 500 && typeof c.home === 'string' && typeof c.away === 'string' && !!c.home.trim() && !!c.away.trim() && typeof c.start === 'number' && Number.isFinite(c.start);

/** Headers that would present the phone as somebody else, or carry a whole session, are never passed on. */
const NO_HEADER = /^(cookie|referer|origin|user-agent|host|x-forwarded-.*|proxy-.*|sec-.*)$/i;
export const badHeader = (h: Record<string, string> | undefined): string | undefined => Object.keys(h ?? {}).find((k) => NO_HEADER.test(k) || !/^[\w-]{1,64}$/.test(k) || typeof h?.[k] !== 'string' || /[\r\n]/.test(h[k] as string));
export function badSource(s: Source, m: Manifest, now: number): string | null {
  if (!s || typeof s !== 'object') return 'no source';
  if (!m.modes.includes(modeOf(s))) return `${modeOf(s)} is not in the manifest`;
  if (s.expiresAt !== undefined && !(s.expiresAt > now)) return 'already expired';
  if (s.kind === 'embed' && s.player === 'youtube') return /^[\w-]{11}$/.test(s.id) ? null : 'bad video id';
  if (s.kind === 'embed' ? s.player !== 'frame' : s.kind !== 'page' && s.kind !== 'stream') return 'an unknown kind';
  if (s.kind === 'stream') {
    if (!['hls', 'dash', 'progressive'].includes(s.format)) return 'an unknown format';
    const h = badHeader(s.headers);
    if (h) return `the header ${h} is not allowed`;
  }
  return badUrl(s.url, m.playHosts);
}
