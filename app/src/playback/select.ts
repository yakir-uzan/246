import { ADAPTERS, type Sessions } from './adapters.ts';
import { isRealFailure, type Machine } from './machine.ts';
import { licensed, type Provider } from './providers.ts';
import type { ContentId, Interruption, Metadata, PlaybackSource, PlayerState, Resolution } from './types.ts';

/** Everything the providers answered for one content, ready for the player. */
export type Plan = {
  /** Licensed sources for exactly this content, best first. */ sources: PlaybackSource[];
  info: Metadata[];
  /** What to show when there is nothing to play. */ empty?: Extract<PlayerState, { s: 'unavailable' }>['why'];
};

/** Asks every licensed provider, in the configured order, and keeps what was asked for. */
export async function resolveAll(content: ContentId, providers: Provider[], sessions: Sessions, today = new Date()): Promise<Resolution[]> {
  const asked = providers.filter((p) => licensed(p, content, today));
  return Promise.all(asked.map((p) => ADAPTERS[p.kind](p, content, sessions)));
}

export function plan(content: ContentId, answers: Resolution[]): Plan {
  const sources = answers.flatMap((r) => r.status === 'playable' && r.source.content.kind === content.kind && r.source.content.id === content.id ? [r.source] : []);
  const info = answers.flatMap((r) => r.status === 'metadata' ? [r.info] : []);
  if (sources.length) return { sources, info };
  return { sources, info, empty: answers.some((r) => r.status === 'unauthorized') ? 'unauthorized' : 'no-source' };
}

/**
 * Which source to use now. The running one stays unless it really failed; pausing, turning the phone,
 * changing size or a short trip to the background never count. `null`: nothing left to try.
 */
export function choose(sources: PlaybackSource[], at: number, m: Machine, happened?: Interruption, now = Date.now()): number | null {
  if (happened) return at;
  if (!isRealFailure(m)) return at;
  const next = sources.findIndex((s, i) => i > at && !expired(s, now));
  return next < 0 ? null : next;
}

/** Two lists as one, the first before the second. */
export function join(a: Plan, b: Plan): Plan {
  const sources = [...a.sources, ...b.sources], info = [...a.info, ...b.info];
  return { sources, info, ...(sources.length ? {} : { empty: a.empty === 'unauthorized' || b.empty === 'unauthorized' ? 'unauthorized' as const : 'no-source' as const }) };
}
/** Its address has run out: opening it again can only fail. */
export const expired = (s: PlaybackSource, now = Date.now()) => s.server?.expiresAt !== undefined && s.server.expiresAt <= now;

/** The list as it is right now: without addresses that ran out, and with what just failed here at its end. */
export function fresh(p: Plan, bad: ReadonlySet<string>, now = Date.now()): Plan {
  const isBad = (s: PlaybackSource) => !!s.server && bad.has(s.server.id), left = p.sources.filter((s) => !expired(s, now));
  return { ...p, sources: [...left.filter((s) => !isBad(s)), ...left.filter(isBad)], ...(left.length ? {} : { empty: p.empty ?? 'no-source' as const }) };
}

export const keyOf = (s: PlaybackSource) => s.kind === 'embed' ? `${s.provider} ${s.player} ${s.id}` : `${s.provider} ${s.url}`;
