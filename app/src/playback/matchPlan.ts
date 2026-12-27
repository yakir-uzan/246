import type { ContentId, PlaybackSource } from './types.ts';
import { keyOf, type Plan } from './select.ts';

type OfficialFilm = { play: { youtube: string } | { site: string }; more?: OfficialFilm[] };

/** The caller supplies only exact-match official embeds returned by the existing film search.
 * Directory pages are not media sources; a provider's embed can still refuse playback. */
export function matchPlan(content: ContentId, film: OfficialFilm | null | undefined, registered?: Plan): Plan {
  const official: PlaybackSource[] = (film ? [film, ...(film.more ?? [])] : []).flatMap(f =>
    'youtube' in f.play && /^[\w-]{11}$/.test(f.play.youtube)
      ? [{ kind: 'embed', provider: 'official-embed', content, player: 'youtube', id: f.play.youtube }] : []);
  const seen = new Set<string>();
  const sources = [...official, ...(registered?.sources ?? [])].filter(s =>
    s.content.id === content.id && s.content.kind === content.kind && !seen.has(keyOf(s)) && seen.add(keyOf(s)));
  return { sources, info: registered?.info ?? [], ...(sources.length ? {} : { empty: registered?.empty ?? 'no-source' }) };
}
