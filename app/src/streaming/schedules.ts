import type { Game } from '../api/types';
import { clean, names } from '../video/pick.ts';

// Only fixed public pages. Never follow a URL supplied by a listing.
export const pages = [
  '1nextbet7.tv', 'liveball.sx', 'liveball.to', 'en.sportplus.watch', 'dlhd.sx',
  '442israel.live', 'nextbet7.tv', 'famelack.com', 'fivebet777.tv', 'hamalsport.tv',
  'site07.superabbit77.my', 'tv.alfajertv.com', 't.me/s/basketballdell',
] as const;
export type Page = typeof pages[number];
type Listing = { sport: number; home: string; away: string; day?: string; at?: number; post?: string; path?: string };
export type Schedule = { page: Page; entries: Listing[]; state: 'list' | 'channels' | 'unknown' | 'offline' };
const plain = (text = '') => text.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '״').replace(/&#(?:39|8217);/g, "'").trim().slice(0, 220);
const wrong = /women|youth|feminin|נערות|נערים|נוער|נשים|kadın|bayan|\bu[- ]?\d\d\b|e-sport|espor|virtual|simulated/i;

export function parseSchedule(page: Page, html: string): Schedule {
  const entries: Listing[] = [];
  let recognized = false;
  if (['1nextbet7.tv', 'nextbet7.tv', 'fivebet777.tv', 'hamalsport.tv'].includes(page)) {
    const rows = html.split('class="single-match ', 1801).slice(1);
    recognized = rows.length > 0;
    for (const row of rows) {
      const kind = row.match(/data-matchtype="(Futbol|Basketbol)"/)?.[1];
      const day = row.match(/data-seolink="[^"]*-(\d{4}-\d\d-\d\d)"/)?.[1];
      const home = plain(row.match(/class="home">([^<]+)/)?.[1]);
      const away = plain(row.match(/class="away">([^<]+)/)?.[1]);
      const event = row.match(/class="event">([^<]+)/)?.[1] ?? '';
      if (kind && day && home && away && !wrong.test([home, away, event].join(' ')))
        entries.push({ sport: kind === 'Futbol' ? 1 : 2, home, away, day });
    }
  } else if (page === 'en.sportplus.watch') {
    const rows = html.split('class="translation__match"', 501).slice(1);
    recognized = rows.length > 0;
    for (const row of rows) {
      const path = row.match(/href="(\/(?:basketball|football|soccer)\/[a-z0-9-]+\/\d+\/)"/)?.[1];
      const [home, away] = Array.from(row.matchAll(/class="wrd-ell">([^<]+)/g), m => plain(m[1]));
      if (path && home && away && !wrong.test([path, home, away].join(' ')))
        entries.push({ sport: path.startsWith('/basketball/') ? 2 : 1, home, away, path });
    }
  } else if (page === '442israel.live') {
    for (const m of html.matchAll(/class="wp-block-post-title">([\s\S]{1,1500}?)<\/h2>/g)) {
      recognized = true;
      const parts = plain(m[1]).match(/\|\s*(.+?)\s+(?:&#8211;|–|-)\s+(.+?)\s*\|\s*(\d\d)\.(\d\d)\.(\d\d)$/);
      if (parts && !wrong.test(parts[0])) entries.push({ sport: 1, home: parts[1]!, away: parts[2]!, day: '20' + parts[5] + '-' + parts[4] + '-' + parts[3] });
    }
  } else if (page === 't.me/s/basketballdell') {
    const posts = html.split('data-post="basketballdell/', 101).slice(1);
    recognized = posts.length > 0;
    for (const row of posts) {
      const post = row.match(/^(\d+)"/)?.[1];
      const at = Date.parse(row.match(/datetime="([^"]+)"/)?.[1] ?? '');
      const text = plain(row.match(/class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]{1,6000}?)<\/div>/)?.[1]);
      if (post && Number.isFinite(at) && /שידור|לצפייה|\blive\b/i.test(text) && !wrong.test(text) && !/תקציר|סיכום|תוצאה/.test(text))
        entries.push({ sport: 2, home: text, away: text, at, post });
    }
  } else if ((page === 'famelack.com' && html.includes('Famelack')) ||
    (page === 'tv.alfajertv.com' && html.includes('channel-btn'))) {
    return { page, entries, state: 'channels' };
  }
  return { page, entries, state: recognized ? 'list' : 'unknown' };
}

const aliases = (c: Game['homeCompetitor']) =>
  names({ name: c.name, short: c.shortName, url: c.nameForURL }, false).map(clean)
    .filter(n => n.trim().length >= 3 && (!c.nameForURL || !c.nameForURL.startsWith(n.trim() + '-')));

// A listing is only a hint. It cannot enter the playback queue.
export function listing(game: Game, schedule: Schedule): string | undefined {
  const start = Date.parse(game.startTime);
  if (game.statusGroup !== 3 || !Number.isFinite(start) || schedule.state !== 'list') return;
  const home = aliases(game.homeCompetitor), away = aliases(game.awayCompetitor);
  const days = [-3, 0, 3].map(h => new Date(start + h * 3600000).toISOString().slice(0, 10));
  const matches = schedule.entries.filter(e => {
    if (e.sport !== game.sportId || (e.day && !days.includes(e.day))) return false;
    const h = clean(e.home), a = clean(e.away);
    if (e.post) return e.at !== undefined && Math.abs(e.at - start) <= 3 * 3600000 &&
      home.some(n => h.includes(n) && away.some(m => m !== n && h.replace(n, ' ').includes(m)));
    return h !== a && home.includes(h) && away.includes(a);
  });
  const match = matches[0];
  if (!match || matches.length !== 1) return;
  if (schedule.page === 't.me/s/basketballdell' && match.post && /^\d+$/.test(match.post))
    return 'https://t.me/basketballdell/' + match.post;
  if (schedule.page === 'en.sportplus.watch' && match.path && /^\/(basketball|football|soccer)\/[a-z0-9-]+\/\d+\/$/.test(match.path))
    return 'https://en.sportplus.watch' + match.path;
  if (pages.includes(schedule.page)) return 'https://' + schedule.page;
}

export async function scan(read: (page: Page) => Promise<string>): Promise<Schedule[]> {
  const pending = [...pages];
  const results: Schedule[] = [];
  async function worker() {
    for (let page = pending.shift(); page; page = pending.shift()) {
      try { results.push(parseSchedule(page, await read(page))); }
      catch { results.push({ page, entries: [], state: 'offline' }); }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  return results.sort((a,b) => pages.indexOf(a.page) - pages.indexOf(b.page));
}
