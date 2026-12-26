import { load } from '../api/client';
import { readDisk, writeDisk } from '../api/disk';
import type { Game } from '../api/types';
import { BASKETBALL, isDone, ISRAEL } from '../lib/game';
import { pickLive, pickRecap, type Match, type Side, type Video } from './pick';

type Raw = { videoId?: string; title?: { runs?: { text: string }[] }; ownerText?: { runs?: { text: string; navigationEndpoint?: { browseEndpoint?: { browseId?: string } } }[] };
  ownerBadges?: { metadataBadgeRenderer?: { style?: string } }[]; badges?: { metadataBadgeRenderer?: { style?: string } }[]; publishedTimeText?: { simpleText?: string } };
const LIVE_ONLY = 'EgJAAQ==';

function collect(o: unknown, out: Video[]): void {
  if (!o || typeof o !== 'object') return;
  const v = (o as { videoRenderer?: Raw }).videoRenderer;
  if (v?.videoId && /^[\w-]{11}$/.test(v.videoId)) {
    const by = v.ownerText?.runs?.[0], has = (l: Raw['badges'], s: string) => !!l?.some((b) => b.metadataBadgeRenderer?.style?.includes(s));
    out.push({ id: v.videoId, title: v.title?.runs?.map((r) => r.text).join('') ?? '', owner: by?.text ?? '', ownerId: by?.navigationEndpoint?.browseEndpoint?.browseId ?? '', verified: has(v.ownerBadges, 'VERIFIED'), live: has(v.badges, 'LIVE'), ago: v.publishedTimeText?.simpleText });
    return;
  }
  for (const x of Object.values(o)) collect(x, out);
}
async function search(query: string, params?: string): Promise<Video[]> {
  const body = JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'en', gl: 'IL' } }, query, params });
  const out: Video[] = [];
  collect(await (await load('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', { method: 'POST', headers: { 'content-type': 'application/json' }, body })).json(), out);
  return out;
}
const side = (c: Game['homeCompetitor']): Side => ({ name: c.name, short: c.shortName, url: c.nameForURL, score: c.score });
const toMatch = (g: Game): Match => ({ home: side(g.homeCompetitor), away: side(g.awayCompetitor), start: Date.parse(g.startTime), basket: g.sportId === BASKETBALL });
const en = (c: Game['homeCompetitor']) => c.nameForURL?.replace(/-/g, ' ') ?? c.name;

/** The official recap of a finished game, or the official live broadcast of a running one; null when there is none yet. */
export async function officialVideo(g: Game): Promise<Video | null> {
  const m = toMatch(g), home = g.homeCompetitor, away = g.awayCompetitor;
  const il = home.countryId === ISRAEL && away.countryId === ISRAEL;
  if (!isDone(g)) return pickLive(await search(il ? `${home.name} ${away.name}` : `${en(home)} ${en(away)}`, LIVE_ONLY), m);
  const key = `recap-${g.id}`, kept = await readDisk<Video>(key);
  if (kept) return kept.data;
  const words = il ? [`${home.name} ${away.name} תקציר`] : [`${en(home)} ${en(away)} highlights`, `${en(home)} vs ${en(away)} ${new Date(m.start).getFullYear()} official highlights`];
  for (const w of words) {
    const v = pickRecap(await search(w), m, Date.now());
    if (v) { writeDisk(key, v); return v; }
  }
  return null;
}
