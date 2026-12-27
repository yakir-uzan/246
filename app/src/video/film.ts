import { load } from '../api/client';
import { readDisk, writeDisk } from '../api/disk';
import type { Game } from '../api/types';
import { BASKETBALL, isDone } from '../lib/game';
import type { Source } from './Player';
import { findRecap, type Clip, type Team } from './recap';
import { OFFICIAL, type Video } from './pick';
import { officialLives } from './youtube';

/** What the picture's place shows. */
export type Film = { priority?: number; owner: string; image?: string; play: Source; page: string; /** Other matching broadcasts of the same game. */ more?: Film[] };

/* The sites' lists are shared by all the games: one request for each, kept for a few minutes. */
const kept = new Map<string, { at: number; text: Promise<string> }>();
function get(url: string): Promise<string> {
  const had = kept.get(url);
  if (had && Date.now() - had.at < 300_000) return had.text;
  const text = load(url).then((r) => r.text());
  if (kept.size > 60) kept.clear();
  kept.set(url, { at: Date.now(), text });
  text.catch(() => kept.delete(url));
  return text;
}
const team = (c: Game['homeCompetitor']): Team => ({ name: c.name, short: c.shortName, score: c.score });
const toFilm = (c: Clip): Film => ({ owner: c.site, image: c.image, page: c.page, play: { site: c.player ?? c.page } });

/** The Hebrew recap of a finished game, or the live broadcast of a running one. */
export async function filmOf(g: Game): Promise<Film | null> {
  if (!isDone(g)) {
    return liveFilm(g);
  }
  const key = `takzir-${g.id}`, had = readDisk<Clip>(key);
  if (had) return toFilm(had.data);
  const c = await findRecap({ home: team(g.homeCompetitor), away: team(g.awayCompetitor), start: Date.parse(g.startTime), basket: g.sportId === BASKETBALL }, get);
  if (c) writeDisk(key, c);
  return c ? toFilm(c) : null;
}

export async function liveFilm(g: Game, query?: string): Promise<Film | null> {
  return asFilms(await officialLives(g, query));
}

export function asFilms(videos: Video[]): Film | null {
  const [first, ...more] = videos.map((v): Film => ({ priority: Object.hasOwn(OFFICIAL, v.ownerId) ? 0 : v.verified ? 1 : 2, owner: v.owner, image: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, play: { youtube: v.id }, page: `https://m.youtube.com/watch?v=${v.id}` }));
  return first ? { ...first, more } : null;
}
