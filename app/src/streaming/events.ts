import { allowedFeed, livePlaylist } from './hls.ts';
import type { Game } from '../api/types';
import { clean } from '../video/pick.ts';
import { listing, matched, type Schedule } from './schedules.ts';

export type EventLink = { hls?: boolean; url: string; name: string };
const events = /^https:\/\/(?:(?:en\.sportplus\.watch|in\.sportplus\.tv)\/(?:basketball|football|soccer)\/[a-z0-9-]+\/\d+\/|vipleague\.li\/now-playing\/(?:football|basketball)\/[a-z0-9-]+|livetv\.sx\/enx\/eventinfo\/\d+_[a-z0-9_-]+\/)$/;
const names: Record<string,string> = {
  'en.sportplus.watch': 'Sportplus', 'in.sportplus.tv': 'Sportplus IN',
  'vipleague.li': 'VIPLeague', 'livetv.sx': 'LiveTV',
};

// Homepages and chat posts remain in the directory, never behind the game button.
export function eventLinks(game: Game, data: Schedule[]): EventLink[] {
  const found = new Map<string, EventLink>();
  for (const schedule of data) {
    const feed = schedule.entries.some(e => e.feed) && matched(game, schedule)?.feed;
    if (feed && allowedFeed(schedule.page, feed)) {
      if (!found.has(feed)) found.set(feed, { url: feed, name: schedule.page, hls: true });
      continue;
    }
    const url = listing(game, schedule);
    if (!url || !events.test(url)) continue;
    const host = new URL(url).hostname;
    found.set(url, { name: names[host]!, url });
  }
  return [...found.values()].sort((a,b) => Number(!!b.hls) - Number(!!a.hls));
}

// A successful response confirms a matching page, not that playback is available.
export async function checkEvents(game: Game, data: Schedule[], read: (url: string) => Promise<string>) {
  const links = eventLinks(game, data);
  const results = await Promise.allSettled(links.map(async link => {
    const html = await read(link.url);
    if (link.hls) return livePlaylist(html);
    const title = clean(html.match(/<title[^>]*>([^<]{1,500})<\/title>/i)?.[1] ?? '');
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
