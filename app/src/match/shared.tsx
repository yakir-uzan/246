import { createContext, useContext } from 'react';
import type { Competitor, Game, GameEvent, LineupMember, Member } from '../api/types';
import { EV } from '../lib/game';
import { Ball, CardMark, NoGoal } from '../ui/Icon';
import { C } from '../ui/theme';

/** Everything the parts of the match screen read. */
export type Ctx = { g: Game; member: (id?: number) => Member | undefined; colors: [string, string]; open: (id?: number) => void; notes: (id: number) => GameEvent[]; /** Goals this player gave to another. */ assists: (id: number) => number; swap: Map<number, GameEvent> };
export const MatchCtx = createContext<Ctx | null>(null);
export function useMatch(): Ctx { const c = useContext(MatchCtx); if (!c) throw new Error('outside a match'); return c; }

export function makeCtx(g: Game, colors: [string, string], open: (id?: number) => void): Ctx {
  const members = new Map((g.members ?? []).map((m) => [m.id, m])), notes = new Map<number, GameEvent[]>(), swap = new Map<number, GameEvent>(), gave = new Map<number, number>();
  for (const e of g.events ?? []) {
    if (e.eventType.id === EV.sub) { if (e.playerId) swap.set(e.playerId, e); const out = e.extraPlayers?.[0]; if (out) swap.set(out, e); continue; }
    const id = e.eventType.id;
    if (!e.playerId || (id !== EV.goal && id !== EV.yellow && id !== EV.red) || isOwn(e)) continue;
    const by = id === EV.goal && e.eventType.name !== RULED ? e.extraPlayers?.[0] : undefined;
    if (by) gave.set(by, (gave.get(by) ?? 0) + 1);
    notes.set(e.playerId, [...(notes.get(e.playerId) ?? []), e]);
  }
  return { g, colors, open, member: (id) => (id === undefined ? undefined : members.get(id)), notes: (id) => notes.get(id) ?? [], assists: (id) => gave.get(id) ?? 0, swap };
}
/** A goal the video referee took back. */
export const RULED = 'השער נפסל';
export const isOwn = (e: GameEvent) => e.eventType.subTypeName === 'עצמי';
export const short = (m?: Member) => m?.shortName ?? m?.name ?? '';
export const squad = (c: Competitor, status: number): LineupMember[] => (c.lineups?.members ?? []).filter((m) => m.status === status);
export const rateColor = (r: number) => (r >= 8 ? C.blue : r >= 7 ? C.green : r >= 6 ? C.yellow : C.orange);
export const Mark = ({ e, size = 17 }: { e: GameEvent; size?: number }) => (e.eventType.name === RULED ? <NoGoal size={size} /> : e.eventType.id === EV.goal ? <Ball size={size} /> : <CardMark size={size - 2} color={e.eventType.id === EV.yellow ? C.yellow : C.red} />);
