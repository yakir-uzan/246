import { load } from '../api/client';
import { readDisk, writeDisk } from '../api/disk';
import type { Game } from '../api/types';
import { BASKETBALL, isDone } from '../lib/game';
import type { Source } from './Player';
import { findRecap, type Clip, type Team } from './recap';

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

/** The Hebrew recap of a finished game. */
export async function filmOf(g: Game): Promise<Film | null> {
  if (!isDone(g)) return null;
  const key = `takzir-${g.id}`, had = readDisk<Clip>(key);
  if (had) return toFilm(had.data);
  const c = await findRecap({ home: team(g.homeCompetitor), away: team(g.awayCompetitor), start: Date.parse(g.startTime), basket: g.sportId === BASKETBALL }, get);
  if (c) writeDisk(key, c);
  return c ? toFilm(c) : null;
}
