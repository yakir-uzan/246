import { load } from '../api/client';
import { readDisk, writeDisk } from '../api/disk';
import type { Game } from '../api/types';
import { BASKETBALL, isDone } from '../lib/game';
import type { Source } from './Player';
import { findRecap, isBest, type Clip, type Team } from './recap';
import { officialLives } from './youtube';

/** What the picture's place shows. */
export type Film = { owner: string; image?: string; play: Source; page: string; /** Other official broadcasts of the same game. */ more?: Film[] };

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

/** The Hebrew recap of a finished game, or the official broadcast of a running one. */
export async function filmOf(g: Game): Promise<Film | null> {
  if (!isDone(g)) {
    const [first, ...more] = (await officialLives(g)).map((v): Film => ({ owner: v.owner, image: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, play: { youtube: v.id }, page: `https://m.youtube.com/watch?v=${v.id}` }));
    return first ? { ...first, more } : null;
  }
  const key = `takzir-${g.id}`, had = readDisk<Clip>(key);
  // A better file may come up later the same day, so a recap that is not the best one is looked for again.
  const settled = had && (isBest(had.data) || Date.now() - Date.parse(g.startTime) > 864e5 || Date.now() - had.at < 18e5);
  if (settled) return toFilm(had.data);
  const c = await findRecap({ home: team(g.homeCompetitor), away: team(g.awayCompetitor), start: Date.parse(g.startTime), basket: g.sportId === BASKETBALL }, get).catch((e: unknown) => { if (had) return had.data; throw e; }) ?? had?.data;
  if (c) writeDisk(key, c);
  return c ? toFilm(c) : null;
}
