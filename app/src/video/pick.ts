/** Choosing the right official video for a game. Pure, tested in test/pick.test.ts. */
export type Video = { id: string; title: string; owner: string; ownerId: string; verified: boolean; live: boolean; ago?: string };
export type Side = { name: string; short?: string; url?: string; score?: number };
export type Match = { home: Side; away: Side; start: number; basket: boolean };

/** Official channels of leagues, associations and broadcasters (each one was checked by hand, 26.12.2026). */
export const OFFICIAL: Record<string, string> = {
  'UCxjaVFauWASy0CuJfHKZeiw': 'מנהלת הליגות לכדורגל', 'UC-5AVLhL2v04-lfbVzejRZQ': 'ההתאחדות לכדורגל', 'UCNWMa_pdt1GIWH_zwbTldEQ': 'מנהלת ליגת העל בכדורסל',
  'UCgbHJENV6UgIZl1Rp_GXCfw': 'וואן', 'UCG5qGWdu8nIRZqJ_GgDwQ-w': 'פרמייר ליג', 'UCTv-XvfzLX3i4IGWAm4sbmA': 'הליגה הספרדית', 'UCBJeMCIeLQos7wacox4hmLQ': 'הליגה האיטלקית',
  // The clubs' channels are the ones linked from their own websites.
  'UCqxNoI856R_vgs7aQolQhlg': 'מכבי תל אביב כדורסל', 'UC-oWQqnf8B8a_TsmVi0mTUg': 'מכבי תל אביב', 'UC1ocssNPyhpB5SZaVXFOm4A': 'הפועל ירושלים', 'UCDZGX5VO_QP03nhbru4PsiA': 'מכבי חיפה',
  'UCyGa1YEx9ST66rYrJTGIKOw': 'אופ״א', 'UCWJ2lWNubArHWmf3FIHbfcQ': 'NBA', 'UCGr3nR_XH9r6E5b09ZJAT9w': 'יורוליג',
};
const SHORT: [RegExp, string][] = [[/ת["״]א/g, 'תל אביב'], [/ב["״]ש/g, 'באר שבע'], [/פ["״]ת/g, 'פתח תקווה'], [/ר["״]ג/g, 'רמת גן'], [/ק["״]ש/g, 'קריית שמונה'], [/ראשל["״]צ/g, 'ראשון לציון'], [/י-ם|י["״]ם/g, 'ירושלים'], [/כ["״]ס/g, 'כפר סבא']];
export function clean(s: string): string {
  let t = s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  for (const [a, b] of SHORT) t = t.replace(a, b);
  return ` ${t.replace(/["״'׳’`]/g, '').replace(/קרית/g, 'קריית').replace(/תקוה/g, 'תקווה').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
}
const TAIL = new Set(['united', 'city', 'hotspur', 'town', 'albion', 'wanderers', 'fc', 'cf', 'afc', 'and', 'hove']);
const ALIAS: Record<string, string[]> = {
  'manchester-united': ['man utd', 'man united', 'manchester united'], 'manchester-city': ['man city', 'manchester city'], tottenham: ['spurs', 'tottenham'], 'tottenham-hotspur': ['spurs', 'tottenham'],
  'nottingham-forest': ['nottm forest', 'nottingham forest'], wolverhampton: ['wolves'], 'wolverhampton-wanderers': ['wolves'], 'paris-saint-germain': ['psg', 'paris saint germain'], 'atletico-madrid': ['atletico madrid', 'atletico de madrid'],
  'inter-milan': ['inter'], 'ac-milan': ['milan'], 'bayern-munich': ['bayern'], 'los-angeles-clippers': ['clippers'], 'cleveland-cavaliers': ['cavaliers', 'cavs'], 'dallas-mavericks': ['mavericks', 'mavs'], 'minnesota-timberwolves': ['timberwolves', 'wolves'],
  'athletic-bilbao': ['athletic club', 'athletic bilbao'], villeurbanne: ['asvel', 'villeurbanne'], 'real-betis': ['betis'], 'real-sociedad': ['real sociedad'],
};
/** The ways a team may be written in a title. */
export function names(s: Side, basket: boolean): string[] {
  const he = [s.name, s.short].filter((x): x is string => !!x).map((x) => clean(x).trim()).filter((x) => x.length > 2);
  if (!s.url) return he;
  const words = s.url.split('-');
  const en = ALIAS[s.url] ?? [words.join(' ')];
  const cut = words.filter((w, i) => i === 0 || !TAIL.has(w)).join(' ');
  if (!ALIAS[s.url] && cut.length > 3) en.push(cut);
  if (basket && words.length > 1) en.push(words[words.length - 1] as string);
  return [...he, ...en];
}
const says = (title: string, s: Side, basket: boolean) => { const t = clean(title); return names(s, basket).some((n) => t.includes(` ${n} `) || (/[א-ת]/.test(n) && t.includes(`${n} `))); };
const UNIT: Record<string, number> = { second: 1e3, minute: 6e4, hour: 36e5, day: 864e5, week: 6048e5, month: 2592e6, year: 31536e6 };
/** "2 weeks ago" → between 2 and 3 weeks, in milliseconds. */
export function age(ago?: string): [number, number] | null {
  const m = /(\d+)\s+(second|minute|hour|day|week|month|year)/.exec(ago ?? '');
  if (!m) return null;
  const u = UNIT[m[2] as string] as number, n = Number(m[1]);
  return [n * u, (n + 1) * u];
}
const RECAP = /תקציר|highlight|summary|resumen|sintesi|recap/i;
const NOT = /המשחק המלא|full (match|game)(?! highlights)|preview|press conference|מסיבת עיתונאים|reaction|watchalong|נשים|נוער|women|femen|\bu1[79]\b|\bu2[13]\b/i;

/** Only an official channel, or a verified channel that carries the name of one of the two teams. */
export function trusted(v: Video, m: Match): boolean {
  return v.ownerId in OFFICIAL || (v.verified && (says(v.owner, m.home, false) || says(v.owner, m.away, false)));
}
const both = (v: Video, m: Match) => says(v.title, m.home, m.basket) && says(v.title, m.away, m.basket);
const rank = (v: Video) => (v.ownerId in OFFICIAL ? 0 : 1);

export function pickRecap(list: Video[], m: Match, now: number): Video | null {
  const since = now - m.start;
  const ok = list.filter((v) => {
    if (v.live || !RECAP.test(v.title) || NOT.test(v.title) || !trusted(v, m) || !both(v, m)) return false;
    const a = age(v.ago);
    if (!a || a[0] > since || a[1] < since - 12 * 864e5) return false; // from another meeting of the same teams
    const s = [...v.title.matchAll(/(?<![\d/.])(\d{1,3})\s*[-–:]\s*(\d{1,3})(?![\d/.])/g)].map((x) => [Number(x[1]), Number(x[2])] as const);
    const h = m.home.score, w = m.away.score;
    return !s.length || h === undefined || w === undefined || s.some(([x, y]) => (x === h && y === w) || (x === w && y === h));
  });
  return ok.sort((x, y) => rank(x) - rank(y))[0] ?? null;
}
export const pickLive = (list: Video[], m: Match): Video | null => list.filter((v) => v.live && trusted(v, m) && both(v, m) && !NOT.test(v.title)).sort((x, y) => rank(x) - rank(y))[0] ?? null;
