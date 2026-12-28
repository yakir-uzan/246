import type { Candidate, Match } from '../providers/contract.ts';

/** Is this broadcast the wanted match? A wrong picture is worse than none, so every doubt lowers the answer. */
export const SURE = 0.8;
/** Two different matches this close to each other are not told apart by luck. */
const TOO_CLOSE = 0.05, HOUR = 3_600_000;

/** Words that say nothing about which club it is. */
const EMPTY = new Set(['fc', 'cf', 'sc', 'ac', 'afc', 'cfc', 'fk', 'sk', 'bk', 'bc', 'club', 'cd', 'ud', 'sv', 'the', 'de', 'מועדון', 'כדורגל', 'כדורסל']);
/** Another team of the same club: never the same match. */
const SQUADS: [string, RegExp][] = [
  ['women', /\b(women|woman|ladies|femenino|feminine|femenina|w)\b|(^| )(נשים|בנות)( |$)/],
  ['young', /\bu ?-?(1[5-9]|2[0-3])\b|\b(youth|juniors?|primavera)\b|(^| )(נוער|נערים)( |$)/],
  ['second', /\b(ii|b|reserves?|res)\b|(^| )מילואים( |$)/],
];
const bare = (s: string) => s.normalize('NFKD').replace(/[̀-֑ͯ-ׇ]/g, '').toLowerCase().replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/["'׳״`’.]/g, '').replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const squad = (s: string) => SQUADS.filter(([, r]) => r.test(s)).map(([k]) => k).join();
const words = (s: string) => { const all = s.split(' ').filter(Boolean), good = all.filter((w) => !EMPTY.has(w)); return good.length ? good : all; };
const near = (a: string, b: string): number => (a === b ? 1 : a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a)) ? 0.8 : 0);

/** 0 to 1: how alike two names of a team are. */
export function alike(a: string, b: string): number {
  const x = bare(a), y = bare(b);
  if (!x || !y || squad(x) !== squad(y)) return 0;
  if (x === y) return 1;
  const p = words(x), q = words(y), few = p.length <= q.length ? p : q, many = few === p ? q : p;
  if (few.join('') === many.join('')) return 1;
  const sum = few.reduce((n, w) => n + Math.max(...many.map((v) => near(w, v))), 0), both = (2 * sum) / (few.length + many.length);
  // "Lakers" for "Los Angeles Lakers" is well known; "Manchester" alone may be either club, so a part is never fully sure.
  return sum === few.length ? Math.max(both, 0.7) : both;
}
const best = (names: string[], one: string) => Math.max(0, ...names.map((n) => alike(n, one)));

export function confidence(m: Match, c: Candidate): number {
  if (c.sport && c.sport !== m.sport) return 0;
  const off = Math.abs(c.start - m.start);
  if (off > 3 * HOUR) return 0;
  const pair = (h: string, a: string) => { const x = best(m.home, h), y = best(m.away, a); return x && y ? Math.min(x, y) * 0.6 + Math.max(x, y) * 0.4 : 0; };
  // Some lists write the visitors first.
  const teams = Math.max(pair(c.home, c.away), pair(c.away, c.home) * 0.97);
  if (teams < 0.5) return 0;
  const time = off <= 15 * 60_000 ? 1 : 1 - (off - 15 * 60_000) / (3 * HOUR);
  const league = m.league && c.league ? alike(m.league, c.league) : 0.5;
  return Math.round(Math.min(1, teams * 0.75 + time * 0.2 + league * 0.05 + 0.025) * 1000) / 1000;
}
export type Pick = { found: Candidate; confidence: number } | { found: null; confidence: number; why: 'none' | 'unsure' | 'two alike' };
export function pick(m: Match, list: Candidate[]): Pick {
  const all = list.map((found) => ({ found, confidence: confidence(m, found) })).sort((a, b) => b.confidence - a.confidence), [one, two] = all;
  if (!one || one.confidence === 0) return { found: null, confidence: 0, why: 'none' };
  if (one.confidence < SURE) return { found: null, confidence: one.confidence, why: 'unsure' };
  const same = !!two && alike(one.found.home, two.found.home) > 0.9 && alike(one.found.away, two.found.away) > 0.9;
  if (two && !same && one.confidence - two.confidence < TOO_CLOSE) return { found: null, confidence: one.confidence, why: 'two alike' };
  return one;
}
