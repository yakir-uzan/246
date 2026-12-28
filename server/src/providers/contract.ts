/**
 * Everything a provider has to know. A provider is one file in adapters/ that gives back an object with this shape
 * (most easily by extending BaseProvider in base.ts). The engine never changes for a new provider.
 * The full guide: PROVIDER_INTEGRATION.md at the root of the repository.
 */
export const API = 1;

/** The game the app asks about. `home` and `away` hold every name known for the team, in any language. */
export type Match = { id: string; home: string[]; away: string[]; /** Milliseconds since 1970. */ start: number; sport: string; league?: string; state: 'pre' | 'live' | 'done' };

/** native: a stream the app's own player opens. embedded: the provider's official player in a frame. webview: the provider's own page. */
export type Mode = 'native' | 'embedded' | 'webview';

/** The right to show this provider's broadcasts. Without one that is complete and still valid, the provider is never asked. */
export type Licence = {
  /** official: the owner of the rights offers it to everybody. licence: a written agreement. subscription: the owner of the app pays for it and its terms allow this use. */
  basis: 'official' | 'licence' | 'subscription';
  /** Who gave the right. */ holder: string;
  /** Where that can be checked: an address, or the name of the agreement. */ proof: string;
  /** The last day it is valid, YYYY-MM-DD. */ until?: string;
};

export type Manifest = {
  /** The same as the name of the file: small letters, digits and "-". */ id: string;
  /** Shown on the debug screen. */ name: string;
  /** Raise it with every change. */ version: string;
  /** The contract it was written for. */ api: typeof API;
  licence: Licence;
  /** Sports it has, as in Match.sport. Missing: all of them. */ sports?: string[];
  modes: Mode[];
  /** The only sites `call.fetch` may reach. "*.example.com" covers what is under example.com. */ hosts: string[];
  /** The only sites a source may be played from. */ playHosts: string[];
  limits?: {
    /** For each of search and open. 500 to 8000; usually 6000. */ timeoutMs?: number;
    /** How long a search answer is good. Usually 60000. */ searchTtlMs?: number;
    /** How long an opened source is good; never after its own expiresAt. Usually 30000. */ sourceTtlMs?: number;
    /** Requests in one minute, over all the matches. Usually 60. */ perMinute?: number;
  };
  /** Reads the beginning of an HLS playlist before it is offered. Leave out when addresses work only from the viewer's own network. */ probe?: boolean;
};

/** One broadcast in the provider's own list. The engine, not the provider, decides whether it is the wanted match. */
export type Candidate = {
  /** The provider's own id for it; comes back in open(). */ ref: string;
  home: string; away: string;
  /** When the match begins, in milliseconds. */ start: number;
  sport?: string; league?: string;
  /** Whether the broadcast can be watched now, when the provider says so. */ live?: boolean;
  /** Anything open() needs. Kept in memory only, never logged and never sent to the phone. */ extra?: unknown;
};

/** Something the phone plays straight from the provider. The picture never passes through the server. */
export type Source =
  | { kind: 'stream'; format: 'hls' | 'dash' | 'progressive'; url: string; live: boolean; /** Only what the provider's documentation asks for. */ headers?: Record<string, string>; expiresAt?: number }
  | { kind: 'embed'; player: 'youtube'; id: string; expiresAt?: number }
  | { kind: 'embed'; player: 'frame'; url: string; expiresAt?: number }
  | { kind: 'page'; url: string; expiresAt?: number };
export const modeOf = (s: Source): Mode => (s.kind === 'stream' ? 'native' : s.kind === 'embed' ? 'embedded' : 'webview');

export type Trouble =
  | 'UNAUTHORIZED' | 'REGION' | 'NOT_LIVE' | 'NOT_FOUND'
  | 'RATE_LIMITED' | 'TIMEOUT' | 'NETWORK' | 'BAD_ANSWER' | 'PROVIDER_ERROR' | 'NOT_ALLOWED';
/** The one kind of error to throw on purpose. Anything else that is thrown counts as PROVIDER_ERROR. */
export class ProviderError extends Error {
  readonly code: Trouble; readonly retryAfterMs: number | undefined;
  constructor(code: Trouble, message: string = code, retryAfterMs?: number) { super(message); this.code = code; this.retryAfterMs = retryAfterMs; }
}

export type Ask = { method?: 'GET' | 'POST'; headers?: Record<string, string>; body?: string };
export type Answered = { status: number; text: string; json: <T = unknown>() => T };
/** What the engine hands to every call. */
export type Call = {
  /** Fires when the time is over. */ signal: AbortSignal;
  /** The only way out to the network: listed sites, https, size and rate limits, and new tries of a GET that failed for a moment. Throws ProviderError. */ fetch: (url: string, ask?: Ask) => Promise<Answered>;
  /** Keeps an answer for a while. The same key asked twice at once is fetched once. */ cached: <T>(key: string, ttlMs: number, make: () => Promise<T>) => Promise<T>;
  /** One line in the attempt's log. Never put an address or a key in it. */ log: (message: string) => void;
};
/** Given once, when the provider is loaded. */
export type Context = {
  /** A setting from the server's private file: setting('API_KEY') of provider "my-tv" is PROVIDER_MY_TV_API_KEY. */ setting: (name: string) => string | undefined;
  now: () => number;
};

export interface Provider {
  readonly manifest: Manifest;
  /** The provider's broadcasts around the time of the match. Returning too many is fine; an empty list means it has none. */
  search(match: Match, call: Call): Promise<Candidate[]>;
  /** Turns the broadcast that was recognised into something to play, best first. */
  open(found: Candidate, match: Match, call: Call): Promise<Source[]>;
  /** Called when the provider is switched off or replaced. */
  close?(): void;
}
/** What each file in adapters/ exports by default. */
export type MakeProvider = (ctx: Context) => Provider;
