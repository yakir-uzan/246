/** What the app asks about. Enough to recognise the game at any provider. */
export type Match = { id: string; home: string[]; away: string[]; start: number; sport: string; league?: string; state: 'pre' | 'live' | 'done' };

/** Something the phone can play, straight from the provider. The picture never passes through this server. */
export type Source =
  | { kind: 'stream'; format: 'hls' | 'dash' | 'progressive'; url: string; live: boolean; headers?: Record<string, string> }
  | { kind: 'embed'; player: 'youtube'; id: string }
  | { kind: 'page'; url: string };

/** Why there is, or is not, something to play at one provider. */
export type Finding = 'PROVIDER_UNAVAILABLE' | 'DISCOVERY_FAILED' | 'MATCH_NOT_FOUND' | 'MATCH_CONFIDENCE_TOO_LOW' | 'STREAM_NOT_AVAILABLE' | 'STREAM_FOUND';
export type Found = { finding: Finding; /** 0 to 1: how sure we are that this is the same game. */ confidence?: number; source?: Source; reason?: string };

/** The right to use a provider: an official public broadcast, a licence, or a subscription. */
export type Licence = { basis: 'official' | 'licence' | 'subscription'; holder: string; /** ISO date. */ until?: string };

/**
 * One provider, in a file of its own. A new one is a new entry in registry.ts: nothing else here, and nothing in the
 * app, has to change. An adapter may be slow or may throw; resolve.ts keeps that away from all the others.
 */
export type Adapter = { id: string; name: string; licence: Licence; timeoutMs?: number; find: (m: Match, signal: AbortSignal) => Promise<Found> };
