import type { Order, Pick, Picks } from '../store/picks';
import { readRecaps } from '../lib/recaps.ts';

/** What is kept in the hidden app folder of Yakir's own Drive. Pure, tested in test/backup.test.ts. */
export type Saved = Omit<Picks, 'ready'>;
const isId = (x: unknown): x is number => Number.isInteger(x) && (x as number) > 0;
const pick = (x: unknown): Pick[] => {
  const p = x as Partial<Pick> | null;
  if (!p || !isId(p.id) || !isId(p.sport) || typeof p.name !== 'string') return [];
  return [{ id: p.id, name: p.name.slice(0, 80), sport: p.sport, ...(typeof p.color === 'string' && /^#[0-9a-f]{6}$/i.test(p.color) ? { color: p.color } : {}), ...(p.national === true ? { national: true } : {}) }];
};
const list = (x: unknown) => (Array.isArray(x) ? x.slice(0, 300) : null);
const names = (x: unknown): string[] => (list(x) ?? []).filter((k): k is string => typeof k === 'string' && k.length <= 40);
const orderOf = (x: unknown): { order?: Order } => {
  const o = x as { news?: unknown; channels?: unknown } | null | undefined, order: Order = { ...(o?.news ? { news: names(o.news) } : {}), ...(o?.channels ? { channels: names(o.channels) } : {}) };
  return Object.keys(order).length ? { order } : {};
};

/** Reads a backup that came from outside; anything that is not a whole list of picks is refused. */
export function readBackup(text: string): Saved | null {
  try {
    const o = JSON.parse(text) as Record<string, unknown> | null;
    const teams = list(o?.teams), leagues = list(o?.leagues), favs = list(o?.favs), games = list(o?.games);
    if (!teams || !leagues || !favs || !games) return null;
    const recaps = readRecaps(o?.recaps);
    return { teams: teams.flatMap(pick), leagues: leagues.flatMap(pick), players: (list(o?.players) ?? []).flatMap(pick), favs: favs.filter(isId), games: games.filter(isId), ...orderOf(o?.order), ...(recaps ? { recaps } : {}), at: Number.isFinite(o?.at) ? Number(o?.at) : 0 };
  } catch { return null; }
}
/** The side that was changed last wins. A phone where nothing was picked yet (at 0) never covers a backup. */
export const side = (phone: number, drive: number | null): 'send' | 'take' | 'same' => (drive === null || phone > drive ? 'send' : drive > phone ? 'take' : 'same');
