// The shared language of playback. Nothing here knows a provider, a site or an address:
// providers are entries in providers.ts, and each kind of provider is an adapter in adapters/.

import type { Fault } from './fault.ts';

/** What the user wants to see, in words every provider can be asked about. */
export type ContentId = { kind: 'game' | 'clip' | 'channel'; id: string };

/** A direct, licensed media stream the app itself plays. */
export type StreamSource = {
  kind: 'stream'; provider: string; content: ContentId;
  format: 'hls' | 'dash' | 'progressive'; url: string;
  /** Live streams have no time line to move along. */ live: boolean;
  /** Headers the provider's documented flow asks for, such as a signed session token. */ headers?: Record<string, string>;
};
/** A provider's own embeddable player, driven through its documented interface. */
export type EmbedSource = { kind: 'embed'; provider: string; content: ContentId; player: 'youtube'; id: string };
export type PlaybackSource = StreamSource | EmbedSource;

/** Details about the content, for a source that has no picture to give. */
export type Metadata = { title?: string; image?: string; startsAt?: string; note?: string };

/** What an adapter answers when asked for a content. Only `playable` carries something to play. */
export type Resolution =
  | { status: 'playable'; source: PlaybackSource }
  | { status: 'metadata'; provider: string; info: Metadata }
  | { status: 'unauthorized'; provider: string; /** The provider's official sign-in is needed. */ signIn: boolean }
  | { status: 'unavailable'; provider: string; reason: 'not-found' | 'region' | 'not-live' | 'error' };

/** The player's states. `playing` is reached only after a real first frame, never from sound alone. */
export type PlayerState =
  | { s: 'idle' }
  | { s: 'loading' }
  | { s: 'playing' }
  | { s: 'paused' }
  | { s: 'buffering' }
  | { s: 'failed'; error: string; code?: Fault }
  | { s: 'unavailable'; why: 'no-source' | 'unauthorized' | 'all-failed' };

/** Things the media engine reports. */
export type EngineEvent =
  | { e: 'load' }
  | { e: 'first-frame' }
  | { e: 'play' }
  | { e: 'pause' }
  | { e: 'stall' }
  | { e: 'resume' }
  | { e: 'error'; error: string; /** The reason in the words of fault.ts. */ code?: Fault; /** Final: the same source will not recover by waiting. */ fatal: boolean }
  | { e: 'end' };

/** Things that happen around the player and must never cost the running source. */
export type Interruption = 'pause' | 'rotate' | 'size' | 'background';
