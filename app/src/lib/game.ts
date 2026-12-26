import type { Game, GameEvent } from '../api/types';
import { ltr } from '../ui/theme';

export const isLive = (g: Game) => g.statusGroup === 3;
export const isDone = (g: Game) => g.statusGroup === 4;
export const isPre = (g: Game) => !isLive(g) && !isDone(g);
export const FOOTBALL = 1, BASKETBALL = 2, ISRAEL = 6;
const pad = (n: number) => String(n).padStart(2, '0');
export const clock = (iso: string) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const shortDay = (iso: string) => { const d = new Date(iso); return `${d.getDate()}.${d.getMonth() + 1}`; };
export const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export const points = (n: number | undefined) => Math.max(0, Math.round(n ?? 0));

/** What stands above the score: the running minute, half-time, or finished. */
export function stateText(g: Game): string {
  if (isLive(g)) {
    if (g.sportId === BASKETBALL) return `${g.statusText.replace('רבע ', 'ר׳')}${g.gameTimeDisplay ? `, ${ltr(g.gameTimeDisplay)}` : ''}`;
    if (/^מחצית$/.test(g.statusText.trim())) return 'מחצית';
    return g.gameTimeDisplay ? ltr(g.gameTimeDisplay) : g.statusText;
  }
  return isPre(g) && /טרם/.test(g.statusText) ? '' : g.statusText;
}
/** 45'+2 - added time after the regular minute. A Hebrew geresh here would flip the order. */
export function minute(e: Pick<GameEvent, 'gameTimeDisplay' | 'addedTime'>): string {
  const [base = '', plus] = e.gameTimeDisplay.replace(/['׳]/g, '').split('+');
  const add = plus ? Number(plus) : e.addedTime ?? 0;
  return ltr(add > 0 ? `${base}'+${add}` : `${base}'`);
}
export const inOrder = (l: GameEvent[]) => [...l].sort((a, b) => a.statusId - b.statusId || a.gameTime - b.gameTime || (a.addedTime ?? 0) - (b.addedTime ?? 0) || a.order - b.order);
export const EV = { goal: 1, yellow: 2, red: 3, woodwork: 12, sub: 1000 } as const;

/* Team colours that stay readable on the dark background and apart from each other. */
const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const lum = (h: string) => { const [r, g, b] = rgb(h); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
const gap = (a: string, b: string) => { const x = rgb(a), y = rgb(b); return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]); };
export const teamHex = (h?: string) => (h && HEX.test(h) ? h : '#8a9499');
export function pairColors(home?: string, away?: string): [string, string] {
  let x = teamHex(home), y = teamHex(away);
  if (lum(x) < 0.12) x = '#5b7fd5';
  if (lum(y) < 0.12) y = '#5b7fd5';
  if (gap(x, y) < 170) y = lum(x) > 0.7 ? '#2194ff' : '#ffffff';
  return [x, y];
}
/** The two colours of a page head: the team's own, dark enough for white letters, and a deeper one below it. */
export function heroColors(h?: string): [string, string] {
  const x = h && HEX.test(h) ? h : '#26343c', k = Math.min(1, 0.42 / Math.max(lum(x), 0.01));
  const at = (m: number) => `#${rgb(x).map((v) => Math.round(Math.max(v * m, 14)).toString(16).padStart(2, '0')).join('')}`;
  return [at(k), at(k * 0.55)];
}
export const inkOn = (h: string) => (lum(h) > 0.58 ? '#000000' : '#ffffff');
