import { liveballName, liveballLinks, liveballSport } from './liveball.ts';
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
type Listing = { competition?: number; alternatives?: string[]; liveball?: string; feed?: string; sport: number; home: string; away: string; day?: string; at?: number; post?: string; path?: string };
export type Schedule = { page: Page; entries: Listing[]; state: 'list' | 'channels' | 'unknown' | 'offline' | 'mirror' };
const plain = (text = '') => text.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '״').replace(/&#(?:39|8217);/g, "'").trim().slice(0, 220);
const wrongAgeOrEvent = /youth|נערות|נערים|נוער|\bu[- ]?\d\d\b|e-sport|espor|virtual|simulated/i;

const women = /women|feminin|נשים|kadın|bayan|\([KW]\)/i;
const wrong = new RegExp(women.source + '|' + wrongAgeOrEvent.source, 'i');

export function parseSchedule(page: Page, html: string): Schedule {
  const entries: Listing[] = [];
  let recognized = false;
  if (page === 'liveball.to' || page === 'liveball.sx') {
    for (const [url, body] of liveballLinks(html, page)) {
      recognized = true;
      const text = plain(body);
      if (text && !wrong.test(text) && !/highlights|replay|תקציר|סיום|finished|завершен|завершён/i.test(text))
        entries.push({sport:liveballSport(url),home:text,away:text,liveball:url});
    }
  } else if (['1nextbet7.tv', 'nextbet7.tv', 'fivebet777.tv', 'hamalsport.tv'].includes(page)) {
    // Split before reading fields so a missing side cannot borrow the next match's name.
    const rows = (' ' + html).split(/(?=<[a-z][^<>]{0,1800}?\sclass\s*=\s*["'][^"'<>]{0,120}\bsingle-match\b[^"'<>]*["'])/i, 1801).slice(1);
    recognized = rows.length > 0;
    for (const row of rows) {
      const tag = row.split('>', 1)[0] ?? '';
      const feed = tag.match(/\sdata-stream\s*=\s*["']([^"'<>]{1,180})["']/i)?.[1];
      const kind = tag.match(/\sdata-matchtype\s*=\s*["'](Futbol|Basketbol)["']/)?.[1];
      const day = tag.match(/\sdata-seolink\s*=\s*["'][^"'<>]*-(\d{4}-\d\d-\d\d)["']/)?.[1];
      const home = plain(row.match(/\sclass\s*=\s*["']home["'][^<>]*>([^<]+)/i)?.[1]);
      const rawAway = plain(row.match(/\sclass\s*=\s*["']away["'][^<>]*>([^<]+)/i)?.[1]);
      const away = page === 'fivebet777.tv' ? rawAway.replace(/\s+\|\d{1,2}\|$/, '') : rawAway;
      const event = row.match(/\sclass\s*=\s*["']event["'][^<>]*>([^<]+)/i)?.[1] ?? '';
      const competition = kind !== 'Basketbol' ? undefined
        : /\bWNCAA\b/i.test(event) ? 7930 : /\bLPB\b/i.test(event) ? 410
        : /\bN[CС][AА][AА](?!\w)/i.test(event) ? 7630 : undefined;
      if (competition === 7930 && ![home, away].every(t => /\([KW]\)$/i.test(t))) continue;
      if (competition !== 7930 && [home, away].some(t => /\([KW]\)$/i.test(t))) continue;
      if (kind && day && home && away && !/cyber|short football|table basketball|amatör|\bNBA 2K|\. W\b|\+/i.test([event,home,away].join(' ')) && !(competition === 7930 ? wrongAgeOrEvent : wrong).test([home, away, event].join(' ')))
        entries.push({ sport: kind === 'Futbol' ? 1 : 2, home, away, day, ...(competition ? { competition } : {}), feed: feed && allowedFeed(page,feed) ? feed : undefined });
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

const collegeTeams: Record<string, string> = {
  navy: 'Navy Midshipmen', lafayette: 'Lafayette Leopards',
  'north-carolina': 'North Carolina Tar Heels', california: 'California Golden Bears',
  depaul: 'DePaul Blue Demons', 'seton-hall': 'Seton Hall Pirates',
  'ohio-state': 'Ohio State Buckeyes', oregon: 'Oregon Ducks',
  lehigh: 'Lehigh Mountain Hawks', 'american-university': 'American Eagles',
};

const providerNames: Record<number, Record<string, string[]>> = {
  5577: {'cardiff-metropolitan':['Cardiff Metropolitan University','Cardiff MU'], 'airbus-uk':['Airbus UK Broughton FC'],
    "gap-connah's-quay":["Connah's Quay Nomads","Connah's Quay"], 'the-new-saints':['The New Saints FC'], 'holywell-town':['Holywell Town FC']},
  553: {'el-zamalek':['Zamalek SC'], enppi:['ENPPI Club']},
  5480: {sur:['Sur Club'], 'dhofar-salalah':['Dhofar','Dhofar SCSC']},
  649: {'al-ettifaq':['Al Ittifaq Dammam','Al Ettifaq Dammam'], 'al-feiha':['Al Feyha']},
  6822: {'al-garaf':['Al-Gharraf'], 'karkh-sc':['Al-Karkh SC','Al-Karkh']},
  565: {doqarah:['Doqara','Doqarah FC']},
  401: {'seoul-samsung-thunders':['Seoul Thunders']},
  27: {'rostock-seawolves':['Rostock Sewolves']},
};

const aliases = (c: Game['homeCompetitor']) =>
  [...names({ name: c.name, short: c.shortName, url: c.nameForURL }, false), c.nameForURL ?? ''].map(clean)
    .filter(n => n.trim().length >= 3 && (!c.nameForURL || !c.nameForURL.startsWith(n.trim() + '-')));

// A listing is only a hint. It cannot enter the playback queue.
export function matched(game: Game, schedule: Schedule): Listing | undefined {
  const start = Date.parse(game.startTime);
  if (/נדחה|בוטל|הופסק|postponed|cancelled|abandoned/i.test(game.statusText) ||
      (game.competitionId === 7930 && game.sportId === 2 ? wrongAgeOrEvent : wrong).test([game.competitionDisplayName, game.homeCompetitor.name, game.awayCompetitor.name].join(' ')) ||
      game.statusGroup !== 3 || !Number.isFinite(start) || schedule.state !== 'list') return;
  const home = aliases(game.homeCompetitor), away = aliases(game.awayCompetitor);
  const direct = ['1nextbet7.tv','nextbet7.tv','hamalsport.tv','fivebet777.tv'].includes(schedule.page);
  const extra = (slug?: string) => {
    if (schedule.page === 'liveball.sx' || schedule.page === 'liveball.to') {
      const translated = liveballName(game.competitionId, slug);
      return translated ? [clean(translated)] : [];
    }
    const table = direct && providerNames[game.competitionId];
    return table && slug && Object.hasOwn(table,slug) ? table[slug]!.map(clean) : [];
  };
  const homeExtra = extra(game.homeCompetitor.nameForURL), awayExtra = extra(game.awayCompetitor.nameForURL);
  home.push(...homeExtra);
  away.push(...awayExtra);
  if (schedule.page === 'vipleague.li/watch-now' && game.sportId === 1 && game.competitionId === 151) {
    const withFC = (slug: string | undefined, options: string[]) => {
      if (slug && !slug.endsWith('-fc')) options.push(clean(slug.replace(/-/g, ' ') + ' FC'));
    };
    withFC(game.homeCompetitor.nameForURL, home);
    withFC(game.awayCompetitor.nameForURL, away);
  }
  if (schedule.page === 'livetv.sx/enx/' && game.competitionId === 103 && game.sportId === 2) {
    if (game.homeCompetitor.nameForURL === 'new-orleans-pelicans') home.push(clean('New Orleans'));
    if (game.awayCompetitor.nameForURL === 'new-orleans-pelicans') away.push(clean('New Orleans'));
  }
  if (game.sportId === 2 && game.competitionId === 5486) {
    if (game.homeCompetitor.nameForURL === "south-east-melbourne") home.push(clean("SE Melbourne Phoenix"));
    if (game.awayCompetitor.nameForURL === "south-east-melbourne") away.push(clean("SE Melbourne Phoenix"));
  }
  const league = game.competitionId === 7630 ? collegeTeams : game.competitionId === 8361 ? bLeague : undefined;
  if (game.sportId === 2 && league &&
      ['1nextbet7.tv','nextbet7.tv','hamalsport.tv','fivebet777.tv'].includes(schedule.page)) {
    const add = (team: Game['homeCompetitor'], options: string[]) => {
      const key = team.nameForURL ?? '';
      if (Object.hasOwn(league, key)) options.push(clean(league[key]!));
    };
    add(game.homeCompetitor, home);
    add(game.awayCompetitor, away);
  }
  const days = [-3, 0, 3].map(h => new Date(start + h * 3600000).toISOString().slice(0, 10));
  const teamKey = (team: string, competition?: number) => {
    if (competition === 410) return clean(team.replace(/^UD\s+|\s+Basquetebol$/gi, ''));
    if (competition === 7930) return clean(team.replace(/\s*\([KW]\)$/i, '').replace(/\s+(Bulldogs|Chargers|Eagles|Wildcats|Tigers|Hawks|Panthers|Bears|Lions|Cardinals|Huskies)$/i, ''));
    const key = clean(team);
    if (direct && homeExtra.includes(key)) return homeExtra[0]!;
    if (direct && awayExtra.includes(key)) return awayExtra[0]!;
    return key;
  };
  const matches = schedule.entries.filter(e => {
    if (e.competition !== undefined && e.competition !== game.competitionId) return false;
    if (game.competitionId === 7930 && e.competition !== 7930) return false;
    if ((e.sport !== game.sportId && !(e.post && e.sport === 0)) || (e.day && !days.includes(e.day))) return false;
    if (e.competition === 410 || e.competition === 7930) {
      const h = game.homeCompetitor.nameForURL, a = game.awayCompetitor.nameForURL;
      const key = (url: string) => teamKey(url.replace(/-/g, ' '), e.competition);
      return !!h && !!a && key(h) !== key(a) && key(h) === teamKey(e.home, e.competition) && key(a) === teamKey(e.away, e.competition);
    }
    const normalize = (team: string) => clean(e.sport === 1 ? team.replace(/\bF\.\s*C\.(?=\s|$)/gi, 'FC') : team);
    const h = normalize(e.home), a = normalize(e.away);
    if (e.post || e.liveball) return (!e.post || (e.at !== undefined && Math.abs(e.at - start) <= 3 * 3600000)) &&
      home.some(n => h.includes(n) && away.some(m => m !== n && h.replace(n, ' ').includes(m)));
    return h !== a && home.includes(h) && away.includes(a);
  });
  const first = matches[0];
  // FiveBet lists the same fixture once per player. Keep ambiguous dates or aliases out.
  if (schedule.page === 'fivebet777.tv' && first?.day && matches.length > 1 &&
      matches.every(m => m.day === first.day && m.competition === first.competition &&
        teamKey(m.home, m.competition) === teamKey(first.home, first.competition) &&
        teamKey(m.away, m.competition) === teamKey(first.away, first.competition))) {
    const [feed, ...alternatives] = [...new Set(matches.flatMap(m => m.feed ? [m.feed] : []))];
    if (feed) return { ...first, feed, alternatives };
  }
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
      try {
        results.push(primary && page === pages[0] ? await primary() : parseSchedule(page, await read(page)));
      }
      catch { results.push({ page, entries: [], state: 'offline' }); }
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  return results.sort((a,b) => pages.indexOf(a.page) - pages.indexOf(b.page));
}
