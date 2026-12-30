import { useEffect, useState } from 'react';
import { ageOf } from '../api/store';
import type { Game } from '../api/types';
import { FOOTBALL, stateText } from '../lib/game';
import { T } from './T';
import { C, ltr } from './theme';

/** The running clock over the score of a live game, second by second; at a break, what the game is doing. key: where the game's answer is kept. */
export function LiveClock({ g, at, size = 11.5, color = C.text }: { g: Game; at: string; size?: number; color?: string }) {
  const p = g.sportId === FOOTBALL && g.preciseGameTime?.autoProgress ? g.preciseGameTime : undefined;
  const [, tick] = useState(0);
  useEffect(() => { if (!p) return; const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, [!p]);
  if (!p) return <T size={size} lh={size + 4.5} color={C.red}>{stateText(g)}</T>;
  // The answer is some seconds old; an old one from the phone's memory is not run forward.
  const age = ageOf(at), s = p.minutes * 60 + p.seconds + (age >= 0 && age < 60_000 ? Math.floor(age / 1000) : 0);
  return <T size={size} lh={size + 4.5} w={color === C.text ? 600 : 400} color={color}>{ltr(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)}</T>;
}
