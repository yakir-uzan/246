import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { withLeague, withTeam, type Recaps } from '../lib/recaps';

/** What Yakir follows, kept on the phone only. The first list comes from his own 365 screenshot (26.12.2026). */
export type Pick = { id: number; name: string; sport: number; color?: string; national?: boolean };
export type Order = { news?: string[]; channels?: string[] };
export type Picks = { teams: Pick[]; favs: number[]; leagues: Pick[]; players: Pick[]; games: number[]; /** The order he dragged the news sites and the channels into. */ order?: Order; /** Which recaps ring, once chosen by hand. */ recaps?: Recaps; /** When a pick was last changed; 0 = never. */ at: number; ready: boolean };
const KEY = 'picks-1';
const first: Picks = {
  favs: [132, 562, 105],
  teams: [
    { id: 132, name: 'ברצלונה', sport: 1, color: '#282e60' }, { id: 562, name: 'מכבי חיפה', sport: 1, color: '#009900' }, { id: 105, name: "מנצ'סטר יונייטד", sport: 1, color: '#c70101' },
    { id: 1324, name: 'פורטלנד טרייל בלייזרס', sport: 2, color: '#c8102e' }, { id: 5054, name: 'אנגליה', sport: 1, color: '#dfe3eb' }, { id: 2378, name: 'ארגנטינה', sport: 1, color: '#74acdf' },
    { id: 1728, name: 'ישראל', sport: 2, color: '#0000ff' }, { id: 5034, name: 'ישראל', sport: 1, color: '#7fa8c9' }, { id: 74072, name: 'ישראל עד 20', sport: 1, color: '#3f6b8a' }, { id: 5121, name: 'ישראל עד 21', sport: 1, color: '#5fb0d0' },
  ],
  leagues: [
    { id: 42, name: 'ליגת העל', sport: 1 }, { id: 49, name: 'גביע המדינה', sport: 1 }, { id: 7, name: 'פרמייר ליג', sport: 1 }, { id: 11, name: 'ליגה ספרדית', sport: 1 },
    { id: 572, name: 'ליגת האלופות', sport: 1 }, { id: 103, name: 'NBA', sport: 2 }, { id: 47, name: 'ליגת ווינר סל', sport: 2 }, { id: 569, name: 'יורוליג', sport: 2 },
  ],
  players: [], games: [], at: 0, ready: false,
};
let now = first;
const ears = new Set<() => void>();
const show = (p: Picks) => { now = p; ears.forEach((f) => f()); };
const keep = (p: Picks) => { show(p); void AsyncStorage.setItem(KEY, JSON.stringify({ ...p, ready: undefined })).catch(() => {}); };
const picked = new Set<() => void>();
const set = (p: Picks) => { keep({ ...p, at: Date.now() }); picked.forEach((f) => f()); };
/** Rings after Yakir changed a pick, not when a backup came in. */
export const onPicked = (f: () => void) => { picked.add(f); return () => { picked.delete(f); }; };
/** Puts in place a newer list from the backup. */
export const takePicks = (p: Omit<Picks, 'ready'>) => keep({ order: now.order, recaps: now.recaps, ...p, ready: true });
void AsyncStorage.getItem(KEY).then((t) => show(t ? { ...first, ...(JSON.parse(t) as Partial<Picks>), ready: true } : { ...first, ready: true })).catch(() => show({ ...first, ready: true }));

/** The picks as kept on the phone, also when no screen is open. */
export const picksReady = (): Promise<Picks> => new Promise((ok) => { if (now.ready) return ok(now); const f = () => { if (now.ready) { ears.delete(f); ok(now); } }; ears.add(f); });
export const usePicks = () => useSyncExternalStore((f) => { ears.add(f); return () => ears.delete(f); }, () => now, () => now);
const flip = (l: number[], id: number) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);
export const picks = {
  team: (p: Pick) => { const on = now.teams.some((t) => t.id === p.id); set({ ...now, teams: on ? now.teams.filter((t) => t.id !== p.id) : [p, ...now.teams], favs: on ? now.favs.filter((f) => f !== p.id) : now.favs }); },
  league: (p: Pick) => set({ ...now, leagues: now.leagues.some((t) => t.id === p.id) ? now.leagues.filter((t) => t.id !== p.id) : [p, ...now.leagues] }),
  player: (p: Pick) => set({ ...now, players: now.players.some((t) => t.id === p.id) ? now.players.filter((t) => t.id !== p.id) : [p, ...now.players] }),
  fav: (p: Pick) => set({ ...now, favs: flip(now.favs, p.id), teams: now.teams.some((t) => t.id === p.id) ? now.teams : [p, ...now.teams] }),
  recapTeam: (id: number, ring: boolean) => set({ ...now, recaps: withTeam(now, id, ring) }),
  recapLeague: (id: number, ring: boolean) => set({ ...now, recaps: withLeague(now, id, ring, Date.now()) }),
  order: (o: Order) => set({ ...now, order: { ...now.order, ...o } }),
  game: (id: number) => set({ ...now, games: flip(now.games, id).slice(-60) }),
};
