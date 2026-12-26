/** Pure text parsing for the news screen: no React Native here, so it runs under node:test. */
export type Meta = { title: string; image: string; at: number };
export type FeedItem = { title: string; url: string; image: string; at: number };

const NAMED: Record<string, string> = { quot: '"', apos: "'", amp: '&', lt: '<', gt: '>', nbsp: ' ', ndash: '-', mdash: '-', hellip: '...', rsquo: "'", lsquo: "'", rdquo: '"', ldquo: '"' };
const point = (n: number) => { try { return String.fromCodePoint(n); } catch { return ''; } };

/** Turns &amp; &#39; &#x27; and CDATA wrappers into plain text. */
export function decode(s: string | null | undefined): string {
  return (s ?? '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => point(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => point(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n: string) => NAMED[n.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

/** The inner text of the first <name> in a block. */
export function tag(block: string, name: string): string {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return decode(m?.[1]);
}

/** Only https addresses are kept; a protocol-relative or http picture is upgraded; anything else is dropped. */
export function httpsUrl(raw: string | null | undefined, base?: string): string {
  const v = decode(raw);
  if (!v) return '';
  try {
    const u = new URL(v.startsWith('//') ? `https:${v}` : v, base);
    if (u.protocol === 'http:') u.protocol = 'https:';
    return u.protocol === 'https:' ? u.toString() : '';
  } catch { return ''; }
}

export const cleanTitle = (t: string): string => t.replace(/\s*[-|]\s*ערוץ הספורט\s*$/, '').replace(/\s*\|\s*ספורט 1.*$/, '').replace(/\s*[-|]\s*ספורט 5\s*$/, '').replace(/\s*[-|]\s*וואן\s*$/, '').replace(/^''(?=[^']*$)/, '').replace(/''/g, '"').trim();

/** An RSS feed. offsetMs: how far the feed's clock runs ahead of the real time (Walla: 3 hours). */
export function parseRss(xml: string, offsetMs = 0): FeedItem[] {
  const out: FeedItem[] = [];
  for (const block of xml.split(/<item[\s>]/).slice(1)) {
    const at = Date.parse(tag(block, 'pubDate'));
    const url = httpsUrl(tag(block, 'link'));
    const title = cleanTitle(tag(block, 'title'));
    const pic = block.match(/<enclosure[^>]*\surl="([^"]+)"/)?.[1] ?? decode(block).match(/<img[^>]*\ssrc=['"]([^'"]+)['"]/)?.[1] ?? block.match(/<img[^>]*\ssrc=['"]([^'"]+)['"]/)?.[1];
    const image = httpsUrl(pic);
    if (title && url && image && Number.isFinite(at)) out.push({ title, url, image, at: at - offsetMs });
  }
  return out;
}

/** The content of a <meta property|name=...>, whichever order the attributes come in. */
export function ogTag(html: string, prop: string): string {
  const p = prop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const m of html.matchAll(/<meta\s[^>]*>/gi)) {
    const t = m[0];
    if (!new RegExp(`(?:property|name)=["']${p}["']`, 'i').test(t)) continue;
    const c = t.match(/\scontent=(?:"([^"]*)"|'([^']*)')/i);
    if (c) return decode(c[1] ?? c[2]);
  }
  return '';
}

/** Title, picture and publishing time of one article page; null when any of them is missing. */
export function parseArticle(html: string, base: string): Meta | null {
  const head = html.slice(0, 200_000);
  const when = head.match(/"datePublished"\s*:\s*"([^"]+)"/)?.[1] ?? ogTag(head, 'article:published_time') ?? '';
  const at = Date.parse(when);
  const title = cleanTitle(ogTag(head, 'og:title'));
  const image = httpsUrl(ogTag(head, 'og:image'), base);
  return title && image && Number.isFinite(at) ? { title, image, at } : null;
}

const uniq = <A,>(l: A[]) => [...new Set(l)];
const PATTERNS = {
  one: /https:\/\/www\.one\.co\.il\/Article\/\d+\.html/g,
  sport5: /(?:https:\/\/www\.sport5\.co\.il)?\/articles\.aspx\?FolderID=\d+&(?:amp;)?docID=\d+/g,
  sport1: /https:\/\/sport1\.maariv\.co\.il\/[^"'\s<>]*article\/\d+\/?/g,
} as const;

/** The article addresses on a home page, in page order, without repeats. */
export function articleLinks(html: string, site: keyof typeof PATTERNS, max = 7): string[] {
  const found = [...html.matchAll(PATTERNS[site])].map((m) => m[0].replace('&amp;', '&'));
  const abs = found.map((u) => (u.startsWith('/') ? `https://www.sport5.co.il${u}` : u)).filter((u) => !/FolderID=413&/.test(u));
  // The home page pins old stories near the top; the newest ones carry the biggest number.
  const id = (u: string) => Number(u.match(/(\d+)(?:\.html|\/)?$/)?.[1] ?? 0);
  return uniq(abs).sort((a, b) => id(b) - id(a)).slice(0, max);
}
