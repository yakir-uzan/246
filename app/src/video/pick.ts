/** Choosing the right official live broadcast for a game. Pure, tested in test/pick.test.ts. Recaps are in recap.ts. */
export type Video = { id: string; title: string; owner: string; ownerId: string; verified: boolean; live: boolean };
export type Side = { name: string; short?: string; url?: string };
export type Match = { home: Side; away: Side; start: number; basket: boolean; /** A youth competition: its broadcasts say so, a grown-up one never does. */ youth?: boolean };

/** Official channels of leagues, associations and broadcasters (each one was checked by hand, 26.12.2026). */
export const OFFICIAL: Record<string, string> = {
  'UCxjaVFauWASy0CuJfHKZeiw': 'מנהלת הליגות לכדורגל', 'UC-5AVLhL2v04-lfbVzejRZQ': 'ההתאחדות לכדורגל', 'UCNWMa_pdt1GIWH_zwbTldEQ': 'מנהלת ליגת העל בכדורסל',
  'UCgbHJENV6UgIZl1Rp_GXCfw': 'וואן', 'UCG5qGWdu8nIRZqJ_GgDwQ-w': 'פרמייר ליג', 'UCTv-XvfzLX3i4IGWAm4sbmA': 'הליגה הספרדית', 'UCBJeMCIeLQos7wacox4hmLQ': 'הליגה האיטלקית',
  // The clubs' channels are the ones linked from their own websites.
  'UCqxNoI856R_vgs7aQolQhlg': 'מכבי תל אביב כדורסל', 'UC-oWQqnf8B8a_TsmVi0mTUg': 'מכבי תל אביב', 'UC1ocssNPyhpB5SZaVXFOm4A': 'הפועל ירושלים', 'UCDZGX5VO_QP03nhbru4PsiA': 'מכבי חיפה',
  'UCyGa1YEx9ST66rYrJTGIKOw': 'אופ״א', 'UCWJ2lWNubArHWmf3FIHbfcQ': 'NBA', 'UCNm-8pzv9gl5N7ioPXfU8_A': 'הפועל באר שבע', 'UCzRogd_oK3bzKvAW-4aLuPQ': 'הליגה האוסטרלית', 'UCGr3nR_XH9r6E5b09ZJAT9w': 'יורוליג',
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
const NOT = /המשחק המלא|full (match|game)|preview|press conference|מסיבת עיתונאים|reaction|watchalong|highlights|replay|audio only|תקציר|שידור חוזר|נשים|women|femen/i;
const YOUTH = /נוער|\bu-?1[5-9]\b|\bu-?2[13]\b|youth/i;
/** Youth teams carry the club's name; a title writes the age apart from it. */
const club = (s: Side): Side => ({ name: s.name.replace(/ *(נוער|U-?\d\d) */gi, ' ').trim(), short: s.short?.replace(/ *(נוער|U-?\d\d) */gi, ' ').trim(), url: s.url?.replace(/-(u-?\d\d|youth)$/i, '') });

/** Only an official channel, or a verified channel that carries the name of one of the two teams. */
export function trusted(v: Video, m: Match): boolean {
  return Object.hasOwn(OFFICIAL, v.ownerId) || (v.verified && (says(v.owner, m.home, false) || says(v.owner, m.away, false)));
}
const both = (v: Video, m: Match) => says(v.title, m.home, m.basket) && says(v.title, m.away, m.basket);
const official = (v: Video) => Object.hasOwn(OFFICIAL, v.ownerId);
/** Clubs have a team in each sport under one name: a title or a channel that speaks of the other sport is another game. */
const other = (v: Video, m: Match) => (m.basket ? /כדורגל|football|soccer|premier league/i : /כדורסל|basketball|\bnba\b|euroleague/i).test(`${v.title} ${official(v) ? OFFICIAL[v.ownerId] : v.owner}`);

/** All the official broadcasts of the game, each one once: the leagues' and broadcasters' own channels first. */
export function pickLives(list: Video[], game: Match): Video[] {
  const m: Match = game.youth ? { ...game, home: club(game.home), away: club(game.away) } : game;
  const seen = new Set<string>(), fit = list.filter((v) => v.live && trusted(v, m) && both(v, m) && !NOT.test(v.title) && YOUTH.test(v.title) === !!m.youth && !other(v, m) && !seen.has(v.id) && seen.add(v.id));
  return [...fit.filter(official), ...fit.filter((v) => !official(v))];
}
