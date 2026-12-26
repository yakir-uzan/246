import { load } from '../api/client';
import { readDisk, writeDisk } from '../api/disk';
import { articleLinks, parseArticle, parseRss, type FeedItem, type Meta } from './parse';

export type NewsItem = { source: string; title: string; url: string; image: string; at: number };

const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';
const DAY = 24 * 3600_000;
const PER_SITE = 7;
const PARALLEL = 4;
/** Walla stamps local time as if it were GMT, so its clock runs three hours ahead. */
const WALLA_AHEAD = 3 * 3600_000;

const text = async (url: string) => (await load(url, { headers: { 'user-agent': UA, accept: 'text/html,application/xml,*/*' } })).text();

/* Article details are kept by address so a page is never fetched twice. One file holds them all. */
const META_KEY = 'news-meta';
let metas: Map<string, Meta> | null = null;
async function metaStore(): Promise<Map<string, Meta>> {
  if (!metas) {
    const kept = await readDisk<Record<string, Meta>>(META_KEY);
    metas = new Map(Object.entries(kept?.data ?? {}));
  }
  return metas;
}
function saveMetas(m: Map<string, Meta>, now: number) {
  for (const [u, v] of m) if (v.at < now - 2 * DAY) m.delete(u);
  writeDisk(META_KEY, Object.fromEntries(m));
}

/** Runs the jobs with at most `limit` at a time; a failing job gives undefined and never stops the rest. */
export async function pool<A, B>(list: A[], limit: number, job: (a: A) => Promise<B>): Promise<(B | undefined)[]> {
  const out: (B | undefined)[] = new Array(list.length).fill(undefined);
  let next = 0;
  const worker = async () => { for (let i = next++; i < list.length; i = next++) out[i] = await job(list[i] as A).catch(() => undefined); };
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker));
  return out;
}

/** A home page, then the articles on it (the details of an article already seen are not fetched again). */
async function fromHome(source: string, home: string, site: 'one' | 'sport5' | 'sport1', now: number): Promise<NewsItem[]> {
  const urls = articleLinks(await text(home), site, PER_SITE);
  const store = await metaStore();
  const missing = urls.filter((u) => !store.has(u));
  const got = await pool(missing, PARALLEL, async (u) => parseArticle(await text(u), u));
  let changed = false;
  missing.forEach((u, i) => { const m = got[i]; if (m) { store.set(u, m); changed = true; } });
  if (changed) saveMetas(store, now);
  return urls.flatMap((u) => { const m = store.get(u); return m ? [{ source, url: u, ...m }] : []; });
}

const fromRss = async (source: string, feed: string, ahead = 0, big?: (u: string) => string): Promise<NewsItem[]> =>
  parseRss(await text(feed), ahead).map((i: FeedItem) => ({ source, title: i.title, url: i.url, image: big ? big(i.image) : i.image, at: i.at }));

const SOURCES: { name: string; run: (now: number) => Promise<NewsItem[]> }[] = [
  { name: 'וואלה', run: () => fromRss('וואלה', 'https://rss.walla.co.il/feed/7', WALLA_AHEAD, (u) => u.replace('w_300', 'w_800')) },
  { name: 'ynet', run: () => fromRss('ynet', 'https://www.ynet.co.il/Integration/StoryRss3.xml') },
  { name: 'ספורט 1', run: (n) => fromHome('ספורט 1', 'https://sport1.maariv.co.il/', 'sport1', n) },
  { name: 'וואן', run: (n) => fromHome('וואן', 'https://www.one.co.il/', 'one', n) },
  { name: 'ספורט 5', run: (n) => fromHome('ספורט 5', 'https://www.sport5.co.il/', 'sport5', n) },
];

/** Sports news from five sites, newest first, last 24 hours only. A site that fails is skipped; all failing is an error. */
export async function loadNews(): Promise<NewsItem[]> {
  const now = Date.now();
  const done = await Promise.allSettled(SOURCES.map((s) => s.run(now).then((l) => l.slice(0, s.name === 'וואלה' || s.name === 'ynet' ? 10 : PER_SITE))));
  const all = done.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  if (all.length === 0 && done.every((r) => r.status === 'rejected')) throw new Error('news');
  const seen = new Set<string>();
  return all
    .filter((n) => n.at > now - DAY && n.at < now + 10 * 60_000)
    .sort((a, b) => b.at - a.at)
    .filter((n) => { const k = n.url.replace(/#.*$/, '').replace(/[?&]utm_[^&]*/g, '').toLowerCase(); const t = `${n.source}|${n.title}`; if (seen.has(k) || seen.has(t)) return false; seen.add(k); seen.add(t); return true; });
}

/** "5 minutes ago" in Hebrew. */
export function ago(at: number, now = Date.now()): string {
  const m = Math.max(1, Math.round((now - at) / 60_000));
  if (m < 60) return m === 1 ? 'לפני דקה' : `לפני ${m} דקות`;
  if (m < 120) return 'לפני שעה';
  if (m < 180) return 'לפני שעתיים';
  return `לפני ${Math.floor(m / 60)} שעות`;
}
