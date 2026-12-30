/** Where the file of a recap is, on each site. Pure apart from `get`; tested in test/sources.test.ts. */
type Shown = { page: string; play: { site: string } | { youtube: string } };
const HOSTS = /^https:\/\/(?:wow4geo\.one\.co\.il|media\.one\.co\.il|armageddon-media-proxy\.walla\.cloud|sport5api\.akamaized\.net)\//;
const ours = (url?: string): string => { if (!url || !HOSTS.test(url)) throw new Error('no file'); return url; };

export async function fileAt(film: Shown, get: (url: string) => Promise<string>): Promise<string> {
  const site = 'site' in film.play ? film.play.site : '';
  if (site.startsWith('https://player.maariv.co.il/')) {
    const id = /[?&]media=(\d+)/.exec(site)?.[1];
    return ours((JSON.parse(await get(`https://dal.walla.co.il/media/${id}?origin=player.maariv.co.il`)) as { data?: { video?: { url?: string } } }).data?.video?.url);
  }
  if (site.startsWith('https://playern.sport5.co.il/')) return ours(/videoUrl=(https:.+?\.m3u8)/.exec(site)?.[1]);
  if (film.page.startsWith('https://www.one.co.il/')) return ours(/https:\/\/(?:wow4geo|media)\.one\.co\.il\/[^"'\s<>\\]+\.mp4/.exec(await get(film.page))?.[0]);
  throw new Error('no file');
}
const lines = (list: string) => list.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
/** The whole address of a file that a list names. */
const full = (name: string, at: string) => (/^https:\/\//.test(name) ? name : name.startsWith('/') ? /^https:\/\/[^/]+/.exec(at)![0] + name : at.replace(/[?#].*$/, '').replace(/[^/]*$/, '') + name);
/** The richest level of a stream's list; the list itself when it has only one. */
export function best(list: string, at: string): string {
  let most = -1, url = at;
  lines(list).forEach((l, i, all) => { const rate = /^#EXT-X-STREAM-INF:(?:.*,)?BANDWIDTH=(\d+)/.exec(l)?.[1], next = all[i + 1]; if (rate && next && Number(rate) > most) { most = Number(rate); url = full(next, at); } });
  return url;
}
/** The film's pieces in order. A locked film is not opened. */
export function pieces(list: string, at: string): string[] {
  if (/#EXT-X-(?:KEY(?!:METHOD=NONE)|MAP)/.test(list)) throw new Error('locked');
  const all = lines(list).filter((l) => !l.startsWith('#')).map((l) => full(l, at));
  if (!all.length) throw new Error('empty');
  return all;
}
