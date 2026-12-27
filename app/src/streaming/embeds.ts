import type { Game } from '../api/types';
import { pickLives, type Video } from '../video/pick.ts';
import { listing, type Schedule } from './schedules.ts';

type Read = (url: string) => Promise<string>;

// Only fetch a specific event or public post. Never follow arbitrary links or ad frames.
export function eventPages(game: Game, schedules: Schedule[]) {
  const events = new Set<string>();
  for (const schedule of schedules) {
    const url = listing(game, schedule);
    if (!url || !/^https:\/\/(?:en\.sportplus\.watch|in\.sportplus\.tv|vipleague\.li|livetv\.sx|t\.me)\//.test(url)) continue;
    events.add(url);
  }
  return [...events];
}

export function videoIds(html: string): string[] {
  const ids = new Set<string>();
  const tags = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').matchAll(/<(?:iframe|a|meta)\b[^>]{1,2000}>/gi);
  for (const [tag] of tags) {
    const id = tag.match(/\s(?:src|href|content)=["']https:\/\/(?:(?:(?:www\.|m\.)?youtube\.com|www\.youtube-nocookie\.com)\/(?:embed\/|live\/|watch\?v=)|youtu\.be\/)([\w-]{11})(?=["'?#&])/i)?.[1];
    if (id) ids.add(id);
    if (ids.size === 3) break;
  }
  return [...ids];
}

// Read the public video's metadata, never the media manifest or its signed URLs.
function metadata(html: string, id: string): Video | undefined {
  const raw = html.match(/(?:var\s+)?ytInitialPlayerResponse\s*=\s*(\{[^<]+?\})\s*;\s*<\/script>/)?.[1];
  if (!raw) return;
  const info = JSON.parse(raw);
  const v = info?.videoDetails, status = info?.playabilityStatus;
  if (v?.videoId !== id || status?.status !== 'OK' || status.playableInEmbed !== true ||
      info.microformat?.playerMicroformatRenderer?.liveBroadcastDetails?.isLiveNow !== true ||
      typeof v.title !== 'string' || typeof v.author !== 'string' || typeof v.channelId !== 'string') return;
  return { id, title: v.title, owner: v.author, ownerId: v.channelId, live: true, verified: false };
}

export async function embeddedVideos(game: Game, urls: string[], read: Read): Promise<Video[]> {
  if (game.statusGroup !== 3 || ![1, 2].includes(game.sportId)) return [];
  const ids = new Set<string>();
  // URLs originate in eventPages; repeat the path checks at the network boundary.
  const allowed = /^https:\/\/(?:(?:en\.sportplus\.watch|in\.sportplus\.tv)\/(?:basketball|football|soccer)\/[a-z0-9-]+\/\d+\/|vipleague\.li\/now-playing\/(?:football|basketball)\/[a-z0-9-]+|livetv\.sx\/enx\/eventinfo\/\d+_[a-z0-9_-]+\/|t\.me\/(?:deellsport|UltrasTVIL|basketballdell)\/\d+)$/;
  const results = await Promise.allSettled(urls.filter(url => allowed.test(url)).slice(0, 7).map(async url =>
    videoIds(await read(url.startsWith('https://t.me/') ? url + '?embed=1' : url))));
  for (const result of results) if (result.status === 'fulfilled') for (const id of result.value) ids.add(id);
  const checked = await Promise.allSettled([...ids].slice(0, 4).map(async id =>
    metadata(await read('https://www.youtube.com/watch?v=' + id), id)));
  const side = (c: Game['homeCompetitor']) => ({ name: c.name, short: c.shortName, url: c.nameForURL });
  return pickLives(checked.flatMap(r => r.status === 'fulfilled' && r.value ? [r.value] : []), {
    home: side(game.homeCompetitor), away: side(game.awayCompetitor),
    basket: game.sportId === 2, start: Date.parse(game.startTime),
  });
}
