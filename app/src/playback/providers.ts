import type { ContentId, Metadata } from './types.ts';

/** How a provider is reached. Each kind has one adapter in adapters.ts. */
export type ProviderKind = 'stream' | 'embed' | 'signin' | 'info';

/** The licence the app holds for a provider. Without one the provider is never asked. */
export type Licence = { holder: string; /** ISO date; after it the provider is skipped. */ until?: string; scope: ContentId['kind'][] };

/** What a provider's documented interface gives back for one content. `null`: it has nothing for it. */
export type Found =
  | { type: 'stream'; content: ContentId; format: 'hls' | 'dash' | 'progressive'; url: string; live: boolean; headers?: Record<string, string> }
  | { type: 'embed'; content: ContentId; player: 'youtube'; id: string }
  | { type: 'info'; info: Metadata };

/** A failure the provider's interface reported in its own documented way. */
export class ProviderDenied extends Error {
  readonly why: 'unauthorized' | 'region' | 'not-live' | 'not-found';
  constructor(why: ProviderDenied['why']) { super(why); this.why = why; }
}

export type Provider = {
  id: string; name: string; kind: ProviderKind; licence?: Licence;
  /** Asks the provider's documented interface for the content. `token` comes from the provider's official sign-in. */
  lookup: (content: ContentId, token?: string) => Promise<Found | null>;
};

/**
 * The providers the app may play from, in order of preference. Empty until a licence or subscription exists:
 * each new provider is one entry here (its documented lookup in its own file next to this one), and the player
 * itself never changes.
 */
export const PROVIDERS: Provider[] = [];

/** A provider is asked only with a licence that covers this kind of content and has not run out. */
export function licensed(p: Provider, content: ContentId, today = new Date()): boolean {
  const l = p.licence;
  if (!l || !l.holder.trim() || !l.scope.includes(content.kind)) return false;
  return !l.until || new Date(l.until).getTime() >= today.getTime();
}
