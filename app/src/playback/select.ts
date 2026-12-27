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
export function choose(sources: PlaybackSource[], at: number, m: Machine, happened?: Interruption): number | null {
  if (happened) return at;
  if (!isRealFailure(m)) return at;
  return at + 1 < sources.length ? at + 1 : null;
}

export const keyOf = (s: PlaybackSource) => s.kind === 'stream' ? `${s.provider} ${s.url}` : `${s.provider} ${s.player} ${s.id}`;
