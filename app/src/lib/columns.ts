import type { StandingRow } from '../api/types';

/** A column of a league table. width: its place on the row; bold: what decides the order. */
export type Column = { key: string; name: string; width: number; text?: (r: StandingRow) => string; bold?: boolean };
const n = (v: number | string | undefined) => (v === undefined || v === '' ? '-' : String(v));
/** W3 → 3 נ */
export const strikeText = (v?: string) => { const m = /^([WL])(\d+)$/.exec(v ?? ''); return m ? `${m[2]} ${m[1] === 'W' ? 'נ' : 'ה'}` : '-'; };
const ALL: Column[] = [
  { key: 'gamePlayed', name: 'מש׳', width: 38, text: (r) => n(r.gamePlayed) },
  { key: 'goals', name: 'ז:ח', width: 52, text: (r) => `${r.against}:${r.for}` },
  { key: 'ratio', name: 'יחס', width: 40, text: (r) => n(r.ratio) },
  { key: 'points', name: 'נק׳', width: 40, text: (r) => n(r.points), bold: true },
  { key: 'gamesWon', name: 'נ', width: 34, text: (r) => n(r.gamesWon) },
  { key: 'gamesEven', name: 'ת', width: 34, text: (r) => n(r.gamesEven) },
  { key: 'gamesLost', name: 'ה', width: 34, text: (r) => n(r.gamesLost) },
  { key: 'pct', name: '%', width: 40, text: (r) => n(Math.round(Number(r.pct ?? 0) * 100)), bold: true },
  { key: 'gamesBehind', name: 'פיגור', width: 44, text: (r) => n(r.gamesBehind) },
  // The source writes a record for a Hebrew reader: the wins on the right.
  { key: 'homeRecord', name: 'בית', width: 48, text: (r) => n(r.homeRecord) },
  { key: 'awayRecord', name: 'חוץ', width: 48, text: (r) => n(r.awayRecord) },
  { key: 'groupRecord', name: 'בדיוויז׳ן', width: 58, text: (r) => n(r.groupRecord) },
  { key: 'fatherGroupRecord', name: 'באזור', width: 50, text: (r) => n(r.fatherGroupRecord) },
  { key: 'ppg', name: 'קליעה', width: 50, text: (r) => n(r.ppg) },
  { key: 'oppg', name: 'ספיגה', width: 50, text: (r) => n(r.oppg) },
  { key: 'diff', name: 'הפרש', width: 46, text: (r) => n(r.diff) },
  { key: 'lastX', name: '10 אחרונים', width: 68, text: (r) => n(r.lastX) },
  { key: 'formattedStrike', name: 'רצף', width: 44, text: (r) => strikeText(r.formattedStrike) },
  { key: 'recentForm', name: 'תוצאות אחרונות', width: 136 },
  { key: 'nextMatch', name: 'הבא', width: 46 },
];
export type Header = { key: string; name: string; isMajor?: boolean };
const PLAIN: Header[] = ['gamePlayed', 'goals', 'ratio', 'points'].map((key) => ({ key, name: '', isMajor: true }));
/** The columns this league has, in its own order: those that stand beside the name, and those a sideways slide opens. */
export function columnsOf(headers?: Header[]): { main: Column[]; more: Column[] } {
  const known = (headers?.length ? headers : PLAIN).flatMap((h) => { const c = ALL.find((x) => x.key === h.key); return c ? [{ c, main: !!h.isMajor }] : []; });
  return { main: known.filter((x) => x.main).map((x) => x.c), more: known.filter((x) => !x.main).map((x) => x.c) };
}
/** The last five from the oldest to the newest; what is not known yet is left out. 0: lost, 1: won, 2: level. */
export const formOf = (r: Pick<StandingRow, 'recentForm'>) => (r.recentForm ?? []).filter((x): x is 0 | 1 | 2 => x === 0 || x === 1 || x === 2).slice(0, 5).reverse();
