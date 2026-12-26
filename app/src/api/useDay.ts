import { useMemo } from 'react';
import { dayEvery, dayKey, isOld } from '../lib/day';
import { api } from './client';
import type { Game, GamesAnswer, TvNetwork } from './types';
import { useLive, type Live } from './useLive';

type Tv = Record<string, TvNetwork[]>;
/** The day's list only says that a game is on television; the channel itself is in the game's own answer. */
async function networks(ids: number[]): Promise<Tv> {
  const out: Tv = {}, left = [...ids];
  let bad = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let id = left.shift(); id !== undefined; id = left.shift()) {
      try { out[id] = (await api.game(id))?.tvNetworks ?? []; } catch { bad++; }
    }
  }));
  if (bad && bad === ids.length) throw new Error('no networks');
  return out;
}
const NONE: Game[] = [];
export type Day = Live<GamesAnswer> & { /** The channels are known (or there are none to know). */ tvReady: boolean; tvFailed: boolean; refreshTv: () => Promise<void> };

/** The games of a day, with their channels: one source for every screen that lists them. */
export function useDay(day: Date): Day {
  const data = useLive(dayKey(day), () => api.day(day), { every: dayEvery, fresh: isOld(day) ? 1_800_000 : undefined });
  const list = data.data?.games ?? NONE;
  const ids = useMemo(() => list.filter((g) => g.hasTVNetworks).map((g) => g.id).sort((a, b) => a - b), [list]);
  const tv = useLive(ids.length ? `tv-${dayKey(day)}-${ids.length}-${ids.reduce((n, x) => (n * 31 + x) % 1e9, 7)}` : null, () => networks(ids), { fresh: 3_600_000 });
  const full = useMemo(() => (data.data && tv.data ? { ...data.data, games: list.map((g) => { const t = tv.data?.[g.id]; return t ? { ...g, tvNetworks: t } : g; }) } : data.data), [data.data, list, tv.data]);
  return { ...data, data: full, tvReady: !!data.data && (!ids.length || !!tv.data), tvFailed: tv.failed && !tv.data, refreshTv: tv.refresh };
}
