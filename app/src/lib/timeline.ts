import type { GameEvent } from '../api/types';

/** 45'+2 - added time after the regular minute; nothing when the minute is not known. */
export function minuteOf(e: Pick<GameEvent, 'gameTimeDisplay' | 'addedTime'>): string {
  if (!e.gameTimeDisplay) return '';
  const [base = '', plus] = e.gameTimeDisplay.replace(/['׳]/g, '').split('+');
  const add = plus ? Number(plus) : e.addedTime ?? 0;
  return add > 0 ? `${base}'+${add}` : `${base}'`;
}
const timed = (e: GameEvent) => !!e.gameTimeDisplay && e.statusId != null;
/** By half and minute. An event without a minute stands beside the one that follows it, or the last one, in the order they arrived. */
export function inOrder(l: GameEvent[]): GameEvent[] {
  const all = [...l].sort((a, b) => a.order - b.order);
  const placed = all.map((e, i) => { const at = timed(e) ? e : all.slice(i).find(timed) ?? all.slice(0, i).reverse().find(timed) ?? e; return { e: at === e ? e : { ...e, statusId: at.statusId }, at }; });
  return placed.sort((a, b) => (a.at.statusId ?? 0) - (b.at.statusId ?? 0) || a.at.gameTime - b.at.gameTime || (a.at.addedTime ?? 0) - (b.at.addedTime ?? 0) || a.e.order - b.e.order).map((x) => x.e);
}
