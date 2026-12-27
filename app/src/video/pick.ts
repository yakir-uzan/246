/** Choosing the right official live broadcast for a game. Pure, tested in test/pick.test.ts. Recaps are in recap.ts. */
export type Video = { id: string; title: string; owner: string; ownerId: string; verified: boolean; live: boolean };
export type Side = { name: string; short?: string; url?: string };
export type Match = { home: Side; away: Side; start: number; basket: boolean; /** A youth competition: its broadcasts say so, a grown-up one never does. */ youth?: boolean; competitionId?: number };

/** Official channels of leagues, associations and broadcasters (each one was checked by hand, 26.12.2026). */
export const OFFICIAL: Record<string, string> = {
  'UCxjaVFauWASy0CuJfHKZeiw': 'מנהלת הליגות לכדורגל', 'UC-5AVLhL2v04-lfbVzejRZQ': 'ההתאחדות לכדורגל', 'UCNWMa_pdt1GIWH_zwbTldEQ': 'מנהלת ליגת העל בכדורסל',
  'UCgbHJENV6UgIZl1Rp_GXCfw': 'וואן', 'UCG5qGWdu8nIRZqJ_GgDwQ-w': 'פרמייר ליג', 'UCTv-XvfzLX3i4IGWAm4sbmA': 'הליגה הספרדית', 'UCBJeMCIeLQos7wacox4hmLQ': 'הליגה האיטלקית',
  // The clubs' channels are the ones linked from their own websites.
  'UCqxNoI856R_vgs7aQolQhlg': 'מכבי תל אביב כדורסל', 'UC-oWQqnf8B8a_TsmVi0mTUg': 'מכבי תל אביב', 'UC1ocssNPyhpB5SZaVXFOm4A': 'הפועל ירושלים', 'UCDZGX5VO_QP03nhbru4PsiA': 'מכבי חיפה',
  'UCyGa1YEx9ST66rYrJTGIKOw': 'אופ״א', 'UCWJ2lWNubArHWmf3FIHbfcQ': 'NBA', 'UCNm-8pzv9gl5N7ioPXfU8_A': 'הפועל באר שבע', 'UCzRogd_oK3bzKvAW-4aLuPQ': 'הליגה האוסטרלית', 'UCGr3nR_XH9r6E5b09ZJAT9w': 'יורוליג',
};
// A channel being official does not imply that it carries every game.
// It only qualifies current, exact-match videos that the existing player can embed.
export const LEAGUE_CHANNELS: Record<number, readonly string[]> = {
  61: ['UCakRszbIjjGYtFrDPeg5Ieg'], // SPFL official
  98: ['UCZYeLruZnUvYvO6QRTiy88Q', 'UCoNxjVCzvR8teTG78wfyADw'], // Pro League, DAZN Belgium
  151: ['UCzRogd_oK3bzKvAW-4aLuPQ'],
  5431: ['UCyJejTAHiCrIRqWmFrbgQfQ'],
  475: ['UCHTEwXoFZY8BZTGskr53zSQ'],
};
const leagueChannel = (v: Video, m: Match) => !!m.competitionId && !m.basket && !!LEAGUE_CHANNELS[m.competitionId]?.includes(v.ownerId);
const SHORT: [RegExp, string][] = [[/ת["״]א/g, 'תל אביב'], [/ב["״]ש/g, 'באר שבע'], [/פ["״]ת/g, 'פתח תקווה'], [/ר["״]ג/g, 'רמת גן'], [/ק["״]ש/g, 'קריית שמונה'], [/ראשל["״]צ/g, 'ראשון לציון'], [/י-ם|י["״]ם/g, 'ירושלים'], [/כ["״]ס/g, 'כפר סבא']];
export function clean(s: string): string {
  let t = s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  for (const [a, b] of SHORT) t = t.replace(a, b);
  return ` ${t.replace(/["״'׳’`]/g, '').replace(/קרית/g, 'קריית').replace(/תקוה/g, 'תקווה').replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim()} `;
}
const TAIL = new Set(['united', 'city', 'hotspur', 'town', 'albion', 'wanderers', 'fc', 'cf', 'afc', 'and', 'hove']);
const ALIAS: Record<string, string[]> = {
  'manchester-united': ['man utd', 'man united', 'manchester united'], 'manchester-city': ['man city', 'manchester city'], tottenham: ['spurs', 'tottenham'], 'tottenham-hotspur': ['spurs', 'tottenham'],
  'nottingham-forest': ['nottm forest', 'nottingham forest'], wolverhampton: ['wolves'], 'wolverhampton-wanderers': ['wolves'], 'paris-saint-germain': ['psg', 'paris saint germain'], 'atletico-madrid': ['atletico madrid', 'atletico de madrid'],
  'inter-milan': ['inter'], 'ac-milan': ['milan'], 'bayern-munich': ['bayern'], 'los-angeles-clippers': ['clippers'], 'cleveland-cavaliers': ['cavaliers', 'cavs'], 'dallas-mavericks': ['mavericks', 'mavs'], 'minnesota-timberwolves': ['timberwolves', 'wolves'],
  hearts: ['hearts', 'heart of midlothian'], hibernian: ['hibernian', 'hibs'],
  anderlecht: ['anderlecht', 'rsc anderlecht'], stvv: ['stvv', 'sint truiden', 'saint trond'],
  'adelaide-united-fc': ['adelaide united'], 'central-coast-mariners': ['central coast mariners'],
  'bhayangkara-fc': ['bhayangkara fc', 'bhayangkara presisi lampung', 'bhayangkara'], 'persik-kediri': ['persik kediri'],
  'ratchaburi-fc': ['ratchaburi fc', 'ratchaburi', 'ราชบุรี เอฟซี', 'ราชบุรี'],
  'rasi-salai-united': ['rasisalai united', 'rasi salai united', 'ราษีไศล ยูไนเต็ด', 'ราษีไศล'],
  'athletic-bilbao': ['athletic club', 'athletic bilbao'], villeurbanne: ['asvel', 'villeurbanne'], 'real-betis': ['betis'], 'real-sociedad': ['real sociedad'],
};
/** The ways a team may be written in a title. */
export function names(s: Side, basket: boolean): string[] {
  const he = [s.name, s.short].filter((x): x is string => !!x).map((x) => clean(x).trim()).filter((x) => x.length > 2);
  if (!s.url) return he;
  const words = s.url.split('-');
  const en = [...(ALIAS[s.url] ?? [words.join(' ')])];
  const cut = words.filter((w, i) => i === 0 || !TAIL.has(w)).join(' ');
  if (!ALIAS[s.url] && cut.length > 3) en.push(cut);
  if (basket && words.length > 1) en.push(words[words.length - 1] as string);
  return [...new Set([...he, ...en.map(n => clean(n).trim()).filter(Boolean)])];
}
const says = (title: string, s: Side, basket: boolean) => { const t = clean(title); return names(s, basket).some((n) => t.includes(` ${n} `) || (/[א-ת]/.test(n) && t.includes(`${n} `))); };
const NOT = /samenvatting|résumé|hoogtepunten|alle doelpunten|tous les buts|avant.match|cuplikan|prediksi|ไฮไลต์|ไฮไลท์|วิเคราะห์|ย้อนหลัง|หญิง|simulation|watch[- ]?along|live commentary|המשחק המלא|full (match|game)|preview|press conference|מסיבת עיתונאים|reaction|watchalong|highlights|replay|audio only|תקציר|שידור חוזר|נשים|women|femen/i;
const YOUTH = /נוער|\bu-?1[5-9]\b|\bu-?2[13]\b|youth/i;
/** Youth teams carry the club's name; a title writes the age apart from it. */
const club = (s: Side): Side => ({ name: s.name.replace(/ *(נוער|U-?\d\d) */gi, ' ').trim(), short: s.short?.replace(/ *(נוער|U-?\d\d) */gi, ' ').trim(), url: s.url?.replace(/-(u-?\d\d|youth)$/i, '') });

/** Only an official channel, or a verified channel that carries the name of one of the two teams. */
export function trusted(v: Video, m: Match): boolean {
  return Object.hasOwn(OFFICIAL, v.ownerId) || leagueChannel(v, m) || (v.verified && (says(v.owner, m.home, false) || says(v.owner, m.away, false)));
}
const both = (v: Video, m: Match) => says(v.title, m.home, m.basket) && says(v.title, m.away, m.basket);
const official = (v: Video, m: Match) => Object.hasOwn(OFFICIAL, v.ownerId) || leagueChannel(v, m);
/** Clubs have a team in each sport under one name: a title or a channel that speaks of the other sport is another game. */
const other = (v: Video, m: Match) => (m.basket ? /כדורגל|football|soccer|premier league/i : /כדורסל|basketball|\bnba\b|euroleague/i).test(`${v.title} ${OFFICIAL[v.ownerId] ?? v.owner}`);

/** All the official broadcasts of the game, each one once: the leagues' and broadcasters' own channels first. */
export function pickLives(list: Video[], game: Match): Video[] {
  const m: Match = game.youth ? { ...game, home: club(game.home), away: club(game.away) } : game;
  const seen = new Set<string>(), fit = list.filter((v) => v.live && trusted(v, m) && both(v, m) && !NOT.test(v.title) && YOUTH.test(v.title) === !!m.youth && !other(v, m) && !seen.has(v.id) && seen.add(v.id));
  return [...fit.filter(v => official(v, m)), ...fit.filter(v => !official(v, m))];
}


/** Never broaden the title matching to unrelated games: alternate spellings only
 * change discovery, while pickLives still checks both teams, live and trust. */
export function liveQueries(m: Match, usual: string): string[] {
  const out = [usual];
  if (m.competitionId && LEAGUE_CHANNELS[m.competitionId]) {
    const a = ALIAS[m.home.url ?? ''] ?? [m.home.url?.replace(/-/g, ' ') ?? m.home.name];
    const b = ALIAS[m.away.url ?? ''] ?? [m.away.url?.replace(/-/g, ' ') ?? m.away.name];
    out.push(`${a[0]} ${b[0]}`);
    if (m.competitionId === 98 || m.competitionId === 61) out.push(`${a[1] ?? a[0]} ${b[1] ?? b[0]}`);
    if (m.competitionId === 475) {
      const thai = (xs: string[]) => xs.find(x => /[฀-๿]/.test(x));
      const x = thai(a), y = thai(b);
      if (x && y) out.push(`${x} ${y}`);
    }
  }
  return [...new Set(out)].map(q => m.youth && !/נוער/.test(q) ? `${q} נוער` : q);
}
export async function findLiveVideos(m: Match, usual: string, search: (q: string) => Promise<Video[]>): Promise<Video[]> {
  let error: unknown, answered = false;
  for (const q of liveQueries(m, usual)) {
    try {
      const found = pickLives(await search(q), m);
      answered = true;
      if (found.length) return found;
    } catch (e) { error = e; }
  }
  if (!answered && error) throw error;
  return [];
}
