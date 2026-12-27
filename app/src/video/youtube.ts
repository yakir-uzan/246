import { load } from '../api/client';
import type { Game } from '../api/types';
import { BASKETBALL, ISRAEL } from '../lib/game';
import { pickLive, type Match, type Side, type Video } from './pick';

type Raw = { videoId?: string; title?: { runs?: { text: string }[] }; ownerText?: { runs?: { text: string; navigationEndpoint?: { browseEndpoint?: { browseId?: string } } }[] };
  ownerBadges?: { metadataBadgeRenderer?: { style?: string } }[]; badges?: { metadataBadgeRenderer?: { style?: string } }[] };
const LIVE_ONLY = 'EgJAAQ==';

function collect(o: unknown, out: Video[]): void {
  if (!o || typeof o !== 'object') return;
  const v = (o as { videoRenderer?: Raw }).videoRenderer;
  if (v?.videoId && /^[\w-]{11}$/.test(v.videoId)) {
    const by = v.ownerText?.runs?.[0], has = (l: Raw['badges'], s: string) => !!l?.some((b) => b.metadataBadgeRenderer?.style?.includes(s));
    out.push({ id: v.videoId, title: v.title?.runs?.map((r) => r.text).join('') ?? '', owner: by?.text ?? '', ownerId: by?.navigationEndpoint?.browseEndpoint?.browseId ?? '', verified: has(v.ownerBadges, 'VERIFIED'), live: has(v.badges, 'LIVE') });
    return;
  }
  for (const x of Object.values(o)) collect(x, out);
}
async function search(query: string, params?: string, timeout?: number): Promise<Video[]> {
  const body = JSON.stringify({ context: { client: { clientName: 'WEB', clientVersion: '2.20261201.00.00', hl: 'en', gl: 'IL' } }, query, params });
  const out: Video[] = [];
  collect(await (await load('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', { method: 'POST', headers: { 'content-type': 'application/json' }, body }, timeout)).json(), out);
  return out;
}
const side = (c: Game['homeCompetitor']): Side => ({ name: c.name, short: c.shortName, url: c.nameForURL });
const toMatch = (g: Game): Match => ({ home: side(g.homeCompetitor), away: side(g.awayCompetitor), start: Date.parse(g.startTime), basket: g.sportId === BASKETBALL });
const en = (c: Game['homeCompetitor']) => c.nameForURL?.replace(/-/g, ' ') ?? c.name;

/** Untrusted search results. Only the resolver can promote them to playable sources. */
export async function liveCandidates(g: Game, timeout?: number): Promise<Video[]> {
  const home = g.homeCompetitor, away = g.awayCompetitor, il = home.countryId === ISRAEL && away.countryId === ISRAEL;
  return search(il ? `${home.name} ${away.name}` : `${en(home)} ${en(away)}`, LIVE_ONLY, timeout);
}

export async function officialLive(g: Game): Promise<Video | null> {
  return pickLive(await liveCandidates(g), toMatch(g));
}
