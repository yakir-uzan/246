import { allowedFeed } from '../streaming/hls.ts';
import type { ContentId, PlaybackSource } from './types.ts';
import { type Plan } from './select.ts';
import type { EventLink } from '../streaming/events.ts';

type OfficialFilm = { play: { youtube: string } | { site: string }; more?: OfficialFilm[] };

/** The caller supplies only exact-match official embeds returned by the existing film search.
 * Directory pages are not media sources; a provider's embed can still refuse playback. */
export function matchPlan(content: ContentId, film: OfficialFilm | null | undefined, registered?: Plan, checked: readonly EventLink[] = []): Plan {
  const official: PlaybackSource[] = (film ? [film, ...(film.more ?? [])] : []).flatMap(f =>
    'youtube' in f.play && /^[\w-]{11}$/.test(f.play.youtube)
      ? [{ kind: 'embed', provider: 'official-embed', content, player: 'youtube', id: f.play.youtube }] : []);
  // Compatibility adapter: only the existing resolver's checked exact-match media.
  // Do not invent or discover URLs here, or turn a webpage/channel into a media feed.
  const existing: PlaybackSource[] = checked.flatMap(link => {
    if (link.hls !== true || link.channel) return [];
    try {
      const url = new URL(link.url);
      if (url.protocol !== 'https:' || (!url.pathname.endsWith('.m3u8') && !allowedFeed(link.name, link.url))) return [];
      return [{kind:'stream',provider:link.name,content,format:'hls',url:link.url,live:true}];
    } catch { return []; }
  });
  // Official first, then the providers with a licence, then what the older search found. The same film from two of them is one.
  const seen = new Set<string>(), media = (s: PlaybackSource) => s.kind === 'embed' ? `${s.player} ${s.id}` : s.url;
  const sources = [...official, ...(registered?.sources ?? []), ...existing].filter(s =>
    s.content.id === content.id && s.content.kind === content.kind && !seen.has(media(s)) && seen.add(media(s)));
  return { sources, info: registered?.info ?? [], ...(sources.length ? {} : { empty: registered?.empty ?? 'no-source' }) };
}
