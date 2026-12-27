import type { GamesAnswer } from '../api/types';
import { ltr } from '../ui/theme';
import { isDone, isLive } from './game';

export const dayKey = (d: Date) => `day-all-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
/** How soon a day's list is asked for again: often while something is played, hardly ever once everything has ended. */
export const dayEvery = (a: GamesAnswer) => ((a.games ?? []).some(isLive) ? 30_000 : (a.games ?? []).every(isDone) ? 1_800_000 : 120_000);
/** A day before yesterday does not change any more; yesterday still may (games that end after midnight). */
export const isOld = (d: Date, today = new Date()) => addDays(d, 0) < addDays(today, -1);
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
export const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
/** "In 12 minutes", "in 3:05 hours", or the day. */
export function until(iso: string, now = Date.now()): string {
  const at = new Date(iso), m = Math.ceil((at.getTime() - now) / 60_000);
  if (m <= 0) return 'מתחיל עכשיו';
  if (m === 1) return 'מתחיל בעוד דקה';
  if (m < 60) return `מתחיל בעוד ${m} דקות`;
  if (m < 1440) return `מתחיל בעוד ${ltr(`${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`)} שעות`;
  return `מתחיל ${dayName(at)}`;
}
export function dayName(d: Date, today = new Date()): string {
  const diff = Math.round((addDays(d, 0).getTime() - addDays(today, 0).getTime()) / 864e5);
  if (diff === 0) return 'היום';
  if (diff === 1) return 'מחר';
  if (diff === -1) return 'אתמול';
  return `יום ${DAYS[d.getDay()]}, ${d.getDate()} ב${MONTHS[d.getMonth()]}`;
}
/** The full date of a game: the day, the date and the year. */
export const dateLine = (iso: string) => { const d = new Date(iso); return `יום ${'אבגדהוש'[d.getDay()]}', ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; };
