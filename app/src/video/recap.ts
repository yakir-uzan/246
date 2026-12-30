/** Finding a game's recap on the Israeli sports sites. Hebrew only. Pure apart from `get`; tested in test/recap.test.ts. */
export type Clip = { site: SiteName; title: string; /** How long it is, in seconds. */ secs?: number; /** The clip's own page on the site. */ page: string; /** The site's own player, when it can be shown in the picture's place. */ player?: string; image?: string; at?: number; basket?: boolean };
export type SiteName = 'ספורט 1' | 'ספורט 5' | 'ONE';
export type Team = { name: string; short?: string; score?: number };
export type Played = { home: Team; away: Team; start: number; basket: boolean };
export type Get = (url: string) => Promise<string>;

const HOUR = 36e5, DAY = 24 * HOUR;
const SHORT: [RegExp, string][] = [[/''|״|&quot;/g, '"'], [/ת"א/g, 'תל אביב'], [/ב"ש/g, 'באר שבע'], [/פ"ת/g, 'פתח תקווה'], [/ר"ג/g, 'רמת גן'], [/כ"ס/g, 'כפר סבא'], [/ק"ש/g, 'קריית שמונה'], [/ראשל"צ/g, 'ראשון לציון'], [/י-ם|י"ם/g, 'ירושלים']];
/** Sites spell foreign names differently (פאלאס, פלאס): compare without the letters that come and go. */
const bone = (w: string) => w.charAt(0) + w.slice(1).replace(/[אויה]/g, '');
export function words(s: string): string[] {
  let t = s;
  for (const [a, b] of SHORT) t = t.replace(a, b);
  return t.replace(/["'׳’`.]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase().split(' ').filter(Boolean);
}
/** One letter missing, added or changed in a long word: the sites have typing mistakes. */
function near(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (a[i] === b[i] && i < a.length) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
const like = (w: string, n: string) => (n.length > 5 ? near(bone(w), bone(n)) : bone(w) === bone(n));
/** The word as it is, or without one or two prefix letters (ל, ב, ש, ו, מ, ה, כ). */
const same = (w: string | undefined, n: string, first: boolean) => !!w && (like(w, n) || (first && ((/^[לבשומהכ]/.test(w) && w.length > 3 && like(w.slice(1), n)) || (/^[ושמ][לבהמ]/.test(w) && w.length > 4 && like(w.slice(2), n)))));
/** Where a run of words begins in the title. */
const find = (title: string[], name: string[]) => (name.length ? title.findIndex((_, i) => name.every((n, j) => same(title[i + j], n, j === 0))) : -1);
const CLUBS = ['הפועל', 'מכבי', 'בית"ר', 'עירוני', 'בני', 'מ.ס', 'מועדון', 'אליצור'].flatMap(words);
const club = (w?: string) => CLUBS.some((c) => same(w, c, true));

/** 2: the team by its name. 1: only by its town or first word, which needs the right score or a dated clip next to it. */
export function named(title: string[], t: Team): 0 | 1 | 2 {
  const full = words(t.name), nick = t.short ? words(t.short) : [];
  if (find(title, full) >= 0 || find(title, nick) >= 0) return 2;
  // "בוסטון סלטיקס" with the nickname "סלטיקס" is also "בוסטון".
  if (nick.length && full.length > nick.length && full.slice(-nick.length).join() === nick.join() && find(title, full.slice(0, -nick.length)) >= 0) return 2;
  if (club(full[0])) {
    const town = full.slice(1);
    for (let n = town.length; n; n--) { if (n === 1 && town.length > 1 && (town[0]?.length ?? 0) < 4) break; const at = find(title, town.slice(0, n)); if (at >= 0) return club(title[at - 1]) ? 0 : 1; }
    return 0;
  }
  return (full[0]?.length ?? 0) > 2 && find(title, full.slice(0, 1)) >= 0 ? 1 : 0;
}
const NOT = /נוער|הצעירים|העתיד|עתיד ב|יש עתיד|נשים|נערים|עד גיל|U ?\d\d|המשחק המלא|מסיבת עיתונאים|ראיון|לקראת|אולפן|פודקאסט/i;
const TOLD = /תקציר|ניצח|מנצח|נצח|גבר|הביס|הפסיד|הפסד|הדיח|תיקו|נכנע|חילק/;

export function fits(c: Clip, m: Played): boolean {
  if (NOT.test(c.title) || (c.basket !== undefined && c.basket !== m.basket)) return false;
  if (c.at !== undefined && (c.at < m.start - 30 * HOUR || c.at > m.start + 4 * DAY)) return false;
  const t = words(c.title), h = named(t, m.home), a = named(t, m.away);
  if (!h || !a) return false;
  const pairs = [...c.title.matchAll(/(?<![\d/.:])(\d{1,3})\s*[-–:]\s*(\d{1,3})(?![\d/.:])/g)].map((x) => [Number(x[1]), Number(x[2])]);
  const x = m.home.score, y = m.away.score;
  if (pairs.length) return pairs.some(([p, q]) => (p === x && q === y) || (p === y && q === x));
  return h + a >= 3 && TOLD.test(c.title); // a clip without a date is asked for it before it is shown
}

const plain = (s: string) => s.replace(/&#(\d+);/g, (_, n: string) => String.fromCharCode(Number(n))).replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const under = (url: unknown, host: string): string | undefined => (typeof url === 'string' && url.startsWith(`https://${host}/`) ? url : undefined);

// ---- Sport 1: "תקציר: האל – ליברפול 1:1". The list has no dates, so the chosen clip is asked for its own.
const S1 = 'https://sport1.maariv.co.il/wp-json/wp/v2';
type S1Row = { id: number; title: string; url: string };
export const sport1List = (text: string): (Clip & { id: number })[] => (JSON.parse(text) as S1Row[]).flatMap((r) => { const page = under(r.url, 'sport1.maariv.co.il'); return page && r.id ? [{ id: Number(r.id), site: 'ספורט 1' as const, title: plain(r.title), page, basket: /basketball/.test(page) ? true : /soccer/.test(page) ? false : undefined }] : []; });
async function sport1(m: Played, get: Get): Promise<Clip | null> {
  const ask = (q: string) => `${S1}/search?subtype=video&per_page=100&search=${encodeURIComponent(q)}`;
  for (const url of [ask('תקציר'), ask(`תקציר ${m.home.name} ${m.away.name}`)]) {
    for (const c of sport1List(await get(url)).filter((x) => fits(x, m)).slice(0, 3)) {
      const at = Date.parse(`${(JSON.parse(await get(`${S1}/vod/${c.id}?_fields=date`)) as { date: string }).date}+02:00`);
      if (!fits({ ...c, at }, m)) continue;
      const html = await get(c.page), media = /player\.maariv\.co\.il\/public\/player\.html\?[^"]*?media=(\d+)/.exec(html)?.[1];
      return { site: c.site, title: c.title, page: c.page, at, player: media ? `https://player.maariv.co.il/public/player.html?player=sport1-mobile&media=${media}&url=${c.page}` : undefined, image: under(/<meta property="og:image" content="([^"]+)"/.exec(html)?.[1], 'sport1images.maariv.co.il') };
    }
  }
  return null;
}

// ---- Sport 5: the clip lists of its video site.
type S5Row = { title: string; url: string; img_upload?: string; stream_url_bak?: string; video_date?: string };
const S5_LISTS = { ball: [893, 3783, 9993, 3779, 3785, 3084, 3058], hoop: [893, 9775, 9776, 4985, 12088, 3772, 3792, 8596] };
export function sport5List(text: string): Clip[] {
  const got = (JSON.parse(text.replace(/[\u0000-\u001f]+/g, ' ')) as { Category?: { Category?: { Items?: { Item?: S5Row | S5Row[] } } } }).Category?.Category?.Items?.Item;
  return (Array.isArray(got) ? got : got ? [got] : []).flatMap((r) => {
    const page = under(r.url, 'vod.sport5.co.il'), d = /^(\d\d)\.(\d\d)\.(\d\d)/.exec(r.video_date ?? '');
    // The day is right to within one; the hour on the site is the same for every clip.
    return page && d ? [{ site: 'ספורט 5' as const, title: plain(r.title), page, player: under(r.stream_url_bak, 'playern.sport5.co.il'), image: under(r.img_upload, 'www.sport5.co.il'), at: Date.parse(`20${d[3]}-${d[2]}-${d[1]}T23:00:00+02:00`) }] : [];
  });
}
async function sport5(m: Played, get: Get): Promise<Clip | null> {
  for (const id of m.basket ? S5_LISTS.hoop : S5_LISTS.ball) {
    const c = sport5List(await get(`https://vod.sport5.co.il/ajax/GetAllCategories.aspx/GettMessage?catID=${id}`)).find((x) => fits(x, m));
    if (c) return c;
  }
  return null;
}

// ---- ONE: its recap lists. Plays on its own page.
type OneRow = { Title?: { Main?: string }; Length?: string; Date?: string; URL?: { Mobile?: string }; Photo?: { URL?: Record<string, unknown> }[] };
const ONE_LISTS = { ball: [9, 113, 56], hoop: [19] };
export const oneList = (text: string, basket?: boolean): Clip[] => ((JSON.parse(text) as { Data?: { Videos?: { Items?: OneRow[] } } }).Data?.Videos?.Items ?? []).flatMap((r) => { const page = under(r.URL?.Mobile, 'www.one.co.il'); return page && r.Title?.Main && r.Date ? [{ site: 'ONE' as const, title: plain(r.Title.Main), page, at: Date.parse(`${r.Date}+02:00`), secs: r.Length?.split(':').reduce((n, x) => n * 60 + Number(x), 0), basket, image: under(r.Photo?.[0]?.URL?.Video_43, 'photo.one.co.il') }] : []; });
async function one(m: Played, get: Get, least = 0): Promise<Clip | null> {
  for (const id of m.basket ? ONE_LISTS.hoop : ONE_LISTS.ball) {
    const c = oneList(await get(`https://www.one.co.il/JSON/v6/Videos/VOD/${id}/?page=1&qty=60`), m.basket).find((x) => (x.secs ?? 0) >= least && fits(x, m));
    if (c) return c;
  }
  return null;
}
/** ONE's files are 1080 lines, the other two sites' 720. Its short clips are a single goal, not a recap, so they are only a last resort. */
const RECAP = 80;
export const isBest = (c: Clip) => c.site === 'ONE' && (c.secs ?? 0) >= RECAP;

/** The best picture first: the first site that has the recap. One site being down does not hide the others; all of them down is an error. */
export async function findRecap(m: Played, get: Get): Promise<Clip | null> {
  let down = 0;
  for (const site of [(p: Played, g: Get) => one(p, g, RECAP), sport1, sport5, one]) { try { const c = await site(m, get); if (c) return c; } catch { down++; } }
  if (down === 4) throw new Error('no site answered');
  return null;
}
