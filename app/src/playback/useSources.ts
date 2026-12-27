import { useEffect, useState } from 'react';
import { NO_SESSIONS, type Sessions } from './adapters';
import { PROVIDERS, type Provider } from './providers';
import { plan, resolveAll, type Plan } from './select';
import type { ContentId } from './types';

/** Prepares the sources for one content, outside the player. `undefined` while the providers are asked. */
export function useSources(content: ContentId | undefined, providers: Provider[] = PROVIDERS, sessions: Sessions = NO_SESSIONS, attempt = 0): Plan | undefined {
  const [got, setGot] = useState<{ key: string; plan: Plan }>();
  const key = content ? `${content.kind}:${content.id}:${attempt}` : '';
  useEffect(() => {
    if (!content) return;
    let live = true;
    void resolveAll(content, providers, sessions).then((answers) => { if (live) setGot({ key, plan: plan(content, answers) }); });
    return () => { live = false; };
    // The content is identified by its key; the provider list and sessions are fixed for the app's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return got?.key === key ? got.plan : undefined;
}
