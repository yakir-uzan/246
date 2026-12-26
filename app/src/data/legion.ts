import type { Game, LineupMember, Member } from '../api/types';
import { ISRAEL } from '../lib/game';
import clubs from './legion.json';

const CLUBS = clubs as Record<string, number[]>;
/** Clubs abroad with an Israeli player (scripts/legionnaires.mjs). */
export const hasLegion = (g: Game) => String(g.homeCompetitor.id) in CLUBS || String(g.awayCompetitor.id) in CLUBS;
export type Legion = { away: boolean; m: Member; l: LineupMember };
/** The Israelis in one game's squads, from the game itself, so a player who moved is still right. */
export function legionOf(g: Game): Legion[] {
  const known = new Set(Object.values(CLUBS).flat()), members = new Map((g.members ?? []).map((m) => [m.id, m]));
  return [g.homeCompetitor, g.awayCompetitor].flatMap((c, i) => (c.lineups?.members ?? []).flatMap((l) => {
    const m = members.get(l.id);
    return m && l.status !== 4 && (l.nationalId === ISRAEL || known.has(m.athleteId ?? -1)) ? [{ away: i === 1, m, l }] : [];
  }));
}
