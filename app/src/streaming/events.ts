import { liveballSport } from './liveball.ts';
import { allowedFeed, livePlaylist } from './hls.ts';
import type { Game } from '../api/types';
import { clean } from '../video/pick.ts';
import { listing, matched, type Schedule } from './schedules.ts';

export type EventLink = { channel?: string; hls?: boolean; url: string; name: string };

// Directory matches and generic channel pages are useful viewing information,
// but only an already matched, checked media feed belongs in the inline player.
// Do not turn a whole webpage or the current programme on a channel into a match.
export function inlineMatchLinks(candidates: EventLink[], checked: EventLink[] | undefined): EventLink[] {
  return candidates.filter(link => link.hls === true && !link.channel &&
    checked?.some(item => item.url === link.url && item.hls === true && !item.channel));
}

/** Alert only on a fresh check of a candidate eligible for the same inline player. */
export async function hasInlineBroadcast(candidates: EventLink[], check: () => Promise<EventLink[]>): Promise<boolean> {
  if (!candidates.some(link => link.hls === true && !link.channel)) return false;
  const checked = await check().catch(() => []);
  return inlineMatchLinks(candidates, checked).length > 0;
}

const events = /^https:\/\/(?:(?:en\.sportplus\.watch|in\.sportplus\.tv)\/(?:basketball|football|soccer)\/[a-z0-9-]+\/\d+\/|vipleague\.li\/now-playing\/(?:football|basketball)\/[a-z0-9-]+|livetv\.sx\/enx\/eventinfo\/\d+_[a-z0-9_-]+\/)$/;
const names: Record<string,string> = {
  'en.sportplus.watch': 'Sportplus', 'in.sportplus.tv': 'Sportplus IN',
  'vipleague.li': 'VIPLeague', 'livetv.sx': 'LiveTV',
};

// Homepages and chat posts remain in the directory, never behind the game button.
export function eventLinks(game: Game, data: Schedule[]): EventLink[] {
  const found = new Map<string, EventLink>();
  for (const schedule of data) {
    const match = matched(game, schedule);
    if (match?.liveball && liveballSport(match.liveball) === game.sportId) {
      found.set(match.liveball, {url:match.liveball, name:new URL(match.liveball).hostname});
      continue;
    }
    const feed = match?.feed;
    if (feed && allowedFeed(schedule.page, feed)) {
      if (!found.has(feed)) found.set(feed, { url: feed, name: schedule.page, hls: true });
      continue;
    }
    if (!match?.path) continue;
    const url = listing(game, schedule);
    if (!url || !events.test(url)) continue;
    const host = new URL(url).hostname;
    found.set(url, { name: names[host]!, url });
  }
  return [...found.values()].sort((a,b) => Number(!!b.hls) - Number(!!a.hls) || Number(!!liveballSport(b.url)) - Number(!!liveballSport(a.url)));
}

// A successful response confirms a matching page, not that playback is available.
export async function checkEvents(game: Game, data: Schedule[], read: (url: string) => Promise<string>) {
  const links = eventLinks(game, data);
  const results = await Promise.allSettled(links.map(async link => {
    const html = await read(link.url);
    if (link.hls) return livePlaylist(html);
    const title = clean(html.match(/<title[^>]*>([^<]{1,500})<\/title>/i)?.[1] ?? '');
    if (liveballSport(link.url)) {
      const date = html.match(/"startDate"\s*:\s*"([^"]{10,40})"/)?.[1];
      if (date && !(Math.abs(Date.parse(date) - Date.parse(game.startTime)) <= 90 * 60000)) return false;
      if (/finished|full time|סיום|הסתיים|שידור חוזר|נערים|נשים|נוער|\bu ?\d{2}\b/i.test(title)) return false;
    }
    const team = (c: Game['homeCompetitor']) => [c.name, c.nameForURL?.replace(/-/g, ' ')]
      .some(n => n && title.includes(clean(n)));
    return team(game.homeCompetitor) && team(game.awayCompetitor) && !/highlights|replay|תקציר|women|youth/i.test(title);
  }));
  const valid = links.filter((_, i) => {
    const result = results[i];
    return result?.status === 'fulfilled' && result.value;
  });
  const urls = new Set(valid.map(link => link.url));
  return valid.filter(link => !link.url.startsWith('https://in.sportplus.tv/') ||
    !urls.has(link.url.replace('in.sportplus.tv', 'en.sportplus.watch')));
}
