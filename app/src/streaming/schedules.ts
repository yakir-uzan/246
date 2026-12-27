import { liveballLinks, liveballSport } from './liveball.ts';
import { allowedFeed } from './hls.ts';
import type { Game } from '../api/types';
import { clean, names } from '../video/pick.ts';

// Only fixed public pages. Never follow a URL supplied by a listing.
export const pages = [
  '1nextbet7.tv', 'liveball.sx', 'liveball.to', 'en.sportplus.watch', 'dlhd.sx',
  '442israel.live', 'nextbet7.tv', 'famelack.com', 'fivebet777.tv', 'hamalsport.tv',
  'site07.superabbit77.my', 'tv.alfajertv.com', 't.me/s/basketballdell',
  'livetv.sx/enx/', 'vipleague.li/watch-now', 'in.sportplus.tv',
  't.me/s/deellsport', 't.me/s/UltrasTVIL', 'site06.superabbit77.my', '912acsss8af382.siiir.online',
] as const;
export type Page = typeof pages[number];
type Listing = { liveball?: string; feed?: string; sport: number; home: string; away: string; day?: string; at?: number; post?: string; path?: string };
export type Schedule = { page: Page; entries: Listing[]; state: 'list' | 'channels' | 'unknown' | 'offline' | 'mirror' };
const plain = (text = '') => text.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '״').replace(/&#(?:39|8217);/g, "'").trim().slice(0, 220);
const wrong = /women|youth|feminin|נערות|נערים|נוער|נשים|kadın|bayan|\bu[- ]?\d\d\b|e-sport|espor|virtual|simulated/i;

export function parseSchedule(page: Page, html: string): Schedule {
  const entries: Listing[] = [];
  let recognized = false;
  if (page === 'liveball.to' || page === 'liveball.sx') {
    for (const [url, body] of liveballLinks(html, page)) {
      recognized = true;
      const text = plain(body);
      if (text && !wrong.test(text) && !/highlights|replay|תקציר|סיום|finished/i.test(text))
        entries.push({sport:liveballSport(url),home:text,away:text,liveball:url});
    }
  } else if (['1nextbet7.tv', 'nextbet7.tv', 'fivebet777.tv', 'hamalsport.tv'].includes(page)) {
    const rows = html.split('class="single-match ', 1801).slice(1);
    recognized = rows.length > 0;
    for (const row of rows) {
      const tag = row.split('>', 1)[0] ?? '';
      const feed = tag.match(/\sdata-stream="([^"]{1,180})"/)?.[1];
      const kind = row.match(/data-matchtype="(Futbol|Basketbol)"/)?.[1];
      const day = row.match(/data-seolink="[^"]*-(\d{4}-\d\d-\d\d)"/)?.[1];
      const home = plain(row.match(/class="home">([^<]+)/)?.[1]);
      const away = plain(row.match(/class="away">([^<]+)/)?.[1]);
      const event = row.match(/class="event">([^<]+)/)?.[1] ?? '';
      if (kind && day && home && away && !/cyber|short football|table basketball|amatör|\bNBA 2K|\. W\b|\+/i.test([event,home,away].join(' ')) && !wrong.test([home, away, event].join(' ')))
        entries.push({ sport: kind === 'Futbol' ? 1 : 2, home, away, day, feed: feed && allowedFeed(page,feed) ? feed : undefined });
    }
  } else if (page === 'livetv.sx/enx/') {
    for (const m of html.matchAll(/alt="(Basketball|Football)(?:\. ([^"]{1,100}))?"[^>]{0,300}>\s*<\/td>\s*<td>\s*<a class="live" href="(\/enx\/eventinfo\/\d+_[a-z0-9_-]+\/)">([^<]{1,150}) &ndash;\s*([^<]{1,150})<\/a>/gi)) {
      recognized = true;
      if (!wrong.test([m[2],m[4],m[5]].join(' '))) entries.push({
        sport: m[1]?.toLowerCase() === 'football' ? 1 : 2, home: plain(m[4]), away: plain(m[5]), path: m[3],
      });
    }
  } else if (page === 'vipleague.li/watch-now') {
    for (const m of html.matchAll(/class="event-summary" title="([^"]{1,150}?) - ([^"]{1,150})"><a href="(\/now-playing\/(basketball|football)\/[a-z0-9-]+)"/g)) {
      recognized = true;
      if (!wrong.test(m[0])) entries.push({ sport: m[4] === 'football' ? 1 : 2, home: plain(m[1]), away: plain(m[2]), path: m[3] });
    }
  } else if (page === 'en.sportplus.watch' || page === 'in.sportplus.tv') {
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
  } else if (page.startsWith('t.me/s/')) {
    const channel = page.slice(7);
    const posts = html.split('data-post="' + channel + '/', 101).slice(1);
    recognized = posts.length > 0;
    for (const row of posts) {
      const post = row.match(/^(\d+)"/)?.[1];
      const at = Date.parse(row.match(/datetime="([^"]+)"/)?.[1] ?? '');
      const body = row.match(/class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]{1,6000}?)<\/div>/)?.[1] ?? '';
      const text = plain(body);
      const urls = liveballLinks(body);
      const liveball = urls.size === 1 ? [...urls.keys()][0] : undefined;
      if (post && Number.isFinite(at) && /שידור|נשדר|לצפייה|\blive\b/i.test(text) && !wrong.test(text) && !/תקציר|סיכום|תוצאה/.test(text))
        entries.push({ sport: channel === 'basketballdell' || /כדורסל|NBA|יורוליג/i.test(text) ? 2 : /כדורגל|ליגת האלופות/i.test(text) ? 1 : 0, home: text, away: text, at, post, liveball });
    }
  } else if ((page === 'famelack.com' && html.includes('Famelack')) ||
    (page === 'tv.alfajertv.com' && html.includes('channel-btn'))) {
    return { page, entries, state: 'channels' };
  }
  return { page, entries, state: recognized ? 'list' : 'unknown' };
}

// Alternate names used by Nextbet for Japanese B.League teams (365 competition 8361).
const bLeague: Record<string, string> = {
  'akita-happinets': 'Akita Northern Happinets',
  'toyota-alvark': 'Toyota Alvark Tokyo',
  'shibuya-sun-rockers': 'Tokyo Sunrockers',
  'shinshu-brave-warriors': 'Shinshu Brave Warriors Nagano',
  nagasaki: 'Nagasaki Velca',
  'shiga-lake-stars': 'Shiga Lakes',
  'diamond-dolphins': 'Nagoya Diamond Dolphins',
  'brave-thunders': 'Toshiba Brave Thunders Kanagawa',
  'tochigi-brex': 'Utsunomiya Brex',
  nishinomiya: 'Kobe Storks',
  'seahorses-mikawa': 'Aisin Seahorses',
  phoenix: 'SAN-EN NeoPhoenix',
  'ryukyu-golden-kings': 'Ryukyu Golden Kings Okinawa',
};

const aliases = (c: Game['homeCompetitor']) =>
  [...names({ name: c.name, short: c.shortName, url: c.nameForURL }, false), c.nameForURL ?? ''].map(clean)
    .filter(n => n.trim().length >= 3 && (!c.nameForURL || !c.nameForURL.startsWith(n.trim() + '-')));

// A listing is only a hint. It cannot enter the playback queue.
export function matched(game: Game, schedule: Schedule): Listing | undefined {
  const start = Date.parse(game.startTime);
  if (/נדחה|בוטל|הופסק|postponed|cancelled|abandoned/i.test(game.statusText) ||
      wrong.test([game.competitionDisplayName, game.homeCompetitor.name, game.awayCompetitor.name].join(' ')) ||
      game.statusGroup !== 3 || !Number.isFinite(start) || schedule.state !== 'list') return;
  const home = aliases(game.homeCompetitor), away = aliases(game.awayCompetitor);
  if (schedule.page === 'livetv.sx/enx/' && game.competitionId === 103 && game.sportId === 2) {
    if (game.homeCompetitor.nameForURL === 'new-orleans-pelicans') home.push(clean('New Orleans'));
    if (game.awayCompetitor.nameForURL === 'new-orleans-pelicans') away.push(clean('New Orleans'));
  }
  if (game.sportId === 2 && game.competitionId === 8361 &&
      ['1nextbet7.tv','nextbet7.tv','hamalsport.tv'].includes(schedule.page)) {
    const add = (team: Game['homeCompetitor'], options: string[]) => {
      const key = team.nameForURL ?? '';
      if (Object.hasOwn(bLeague, key)) options.push(clean(bLeague[key]!));
    };
    add(game.homeCompetitor, home);
    add(game.awayCompetitor, away);
  }
  const days = [-3, 0, 3].map(h => new Date(start + h * 3600000).toISOString().slice(0, 10));
  const matches = schedule.entries.filter(e => {
    if ((e.sport !== game.sportId && !(e.post && e.sport === 0)) || (e.day && !days.includes(e.day))) return false;
    const normalize = (team: string) => clean(e.sport === 1 ? team.replace(/\bF\.\s*C\.(?=\s|$)/gi, 'FC') : team);
    const h = normalize(e.home), a = normalize(e.away);
    if (e.post || e.liveball) return (!e.post || (e.at !== undefined && Math.abs(e.at - start) <= 3 * 3600000)) &&
      home.some(n => h.includes(n) && away.some(m => m !== n && h.replace(n, ' ').includes(m)));
    return h !== a && home.includes(h) && away.includes(a);
  });
  const first = matches[0];
  return first && (matches.length === 1 || (first.path && matches.every(m => m.path === first.path))) ? first : undefined;
}

export function listing(game: Game, schedule: Schedule): string | undefined {
  const match = matched(game, schedule);
  if (!match) return;
  const page = schedule.page;
  if (!pages.includes(page)) return;
  if (page.startsWith('t.me/s/') && match.post && /^\d+$/.test(match.post))
    return 'https://t.me/' + page.slice(7) + '/' + match.post;
  if (match.liveball && match.liveball.startsWith('https://' + page + '/') && liveballSport(match.liveball) === game.sportId)
    return match.liveball;
  if (match.path) {
    if (page === 'livetv.sx/enx/' && /^\/enx\/eventinfo\/\d+_[a-z0-9_-]+\/$/i.test(match.path))
      return 'https://livetv.sx' + match.path;
    if (page === 'vipleague.li/watch-now' && /^\/now-playing\/(football|basketball)\/[a-z0-9-]+$/.test(match.path))
      return 'https://vipleague.li' + match.path;
    if ((page === 'en.sportplus.watch' || page === 'in.sportplus.tv') && /^\/(basketball|football|soccer)\/[a-z0-9-]+\/\d+\/$/.test(match.path))
      return 'https://' + page + match.path;
    return;
  }
  if (!page.startsWith('t.me/')) return 'https://' + page;
}

export async function scan(read: (page: Page) => Promise<string>, primary?: () => Promise<Schedule>): Promise<Schedule[]> {
  const pending = [...pages];
  const results: Schedule[] = [];
  async function worker() {
    for (let page = pending.shift(); page; page = pending.shift()) {
      if (page === 'site06.superabbit77.my') {
        results.push({ page, entries: [], state: 'mirror' });
        continue;
      }
      try {
        results.push(primary && page === pages[0] ? await primary() : parseSchedule(page, await read(page)));
      }
      catch { results.push({ page, entries: [], state: 'offline' }); }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  return results.sort((a,b) => pages.indexOf(a.page) - pages.indexOf(b.page));
}
