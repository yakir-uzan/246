import type { Film } from '../video/film';

// Preserve order within each priority. Only matched YouTube films may be added.
export function mergeFilms(primary?: Film | null, ...extras: (Film | null | undefined)[]): Film[] {
  const films = primary ? [primary, ...(primary.more ?? [])] : [];

  const seen = new Set(films.map(f => f.page));
  for (const f of extras.flatMap(extra => extra ? [extra, ...(extra.more ?? [])] : [])) {
    if (!('youtube' in f.play) || !/^[\w-]{11}$/.test(f.play.youtube)) continue;
    if (f.page !== 'https://m.youtube.com/watch?v=' + f.play.youtube || seen.has(f.page)) continue;
    films.push(f);
    seen.add(f.page);
  }
  return films.sort((a, b) => (a.priority ?? 2) - (b.priority ?? 2));
}
