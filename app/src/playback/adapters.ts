import { ProviderDenied, type Found, type Provider } from './providers.ts';
import type { ContentId, Resolution } from './types.ts';

/** The app's sign-in store: the token the provider's official sign-in gave, if the user signed in. */
export type Sessions = { token: (provider: string) => Promise<string | undefined> };
type Adapter = (p: Provider, content: ContentId, sessions: Sessions) => Promise<Resolution>;

const sameContent = (a: ContentId, b: ContentId) => a.kind === b.kind && a.id === b.id;
const secure = (url: string) => { try { return new URL(url).protocol === 'https:'; } catch { return false; } };

/** Turns what a provider gave into an answer, refusing anything that is not what was asked for. */
function answer(p: Provider, content: ContentId, f: Found | null): Resolution {
  if (!f) return { status: 'unavailable', provider: p.id, reason: 'not-found' };
  if (f.type === 'info') return { status: 'metadata', provider: p.id, info: f.info };
  if (!sameContent(f.content, content)) return { status: 'unavailable', provider: p.id, reason: 'not-found' };
  if (f.type === 'embed') {
    if (p.kind !== 'embed' || !f.id.trim()) return { status: 'unavailable', provider: p.id, reason: 'error' };
    return { status: 'playable', source: { kind: 'embed', provider: p.id, content, player: f.player, id: f.id } };
  }
  if (p.kind === 'embed' || p.kind === 'info' || !secure(f.url)) return { status: 'unavailable', provider: p.id, reason: 'error' };
  return { status: 'playable', source: { kind: 'stream', provider: p.id, content, format: f.format, url: f.url, live: f.live, headers: f.headers } };
}

async function ask(p: Provider, content: ContentId, token?: string): Promise<Resolution> {
  try { return answer(p, content, await p.lookup(content, token)); }
  catch (e) {
    if (e instanceof ProviderDenied) return e.why === 'unauthorized' ? { status: 'unauthorized', provider: p.id, signIn: true } : { status: 'unavailable', provider: p.id, reason: e.why };
    return { status: 'unavailable', provider: p.id, reason: 'error' };
  }
}

/** A licensed direct stream (HLS, DASH or a plain file), played by the app's own engine. */
const stream: Adapter = (p, c) => ask(p, c);
/** A provider's own embeddable player, through its documented interface only. */
const embed: Adapter = (p, c) => ask(p, c);
/** A provider that needs its official sign-in first. Without a session the answer is "sign in", not a guess. */
const signin: Adapter = async (p, c, sessions) => {
  const token = await sessions.token(p.id).catch(() => undefined);
  if (!token) return { status: 'unauthorized', provider: p.id, signIn: true };
  return ask(p, c, token);
};
/** A source of details only: never playable, whatever it returns. */
const info: Adapter = async (p, c) => {
  const r = await ask(p, c);
  return r.status === 'playable' ? { status: 'unavailable', provider: p.id, reason: 'error' } : r;
};

export const ADAPTERS: Record<Provider['kind'], Adapter> = { stream, embed, signin, info };

/** Until the app has a sign-in store, nobody is signed in to any provider. */
export const NO_SESSIONS: Sessions = { token: async () => undefined };
