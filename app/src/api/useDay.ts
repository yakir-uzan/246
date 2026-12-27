import { useMemo } from 'react';
import { ask } from './asks';
import type { Game, GamesAnswer } from './types';
import { useLive, type Live } from './useLive';

const NONE: Game[] = [];
export type Day = Live<GamesAnswer> & { /** The channels are known (or there are none to know). */ tvReady: boolean; tvFailed: boolean; refreshTv: () => Promise<void> };

/** The games of a day, with their channels: one source for every screen that lists them. */
export function useDay(day: Date): Day {
  const data = useLive(ask.day(day)), list = data.data?.games ?? NONE;
  const q = ask.tv(day, list), tv = useLive(q);
  const full = useMemo(() => (data.data && tv.data ? { ...data.data, games: list.map((g) => { const t = tv.data?.[g.id]; return t ? { ...g, tvNetworks: t } : g; }) } : data.data), [data.data, list, tv.data]);
  return { ...data, data: full, tvReady: !!data.data && (!q || !!tv.data), tvFailed: tv.failed && !tv.data, refreshTv: tv.refresh };
}
