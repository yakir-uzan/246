/** What to do when a film stops: the same one again, twice, and then the next one. Pure, tested in test/turns.test.ts. */
export type Turn<F> = { film: F; tries: number; tried: string[] };
type Paged = { page: string };
/** Before each new try of the same film. */
export const WAIT = [2000, 5000];
export const begin = <F,>(film: F): Turn<F> => ({ film, tries: 0, tried: [] });
/** null: there is nothing left to try. */
export function after<F extends Paged>(t: Turn<F>, films: F[], gone: boolean): { turn: Turn<F>; wait: number } | null {
  if (!gone && t.tries < WAIT.length) return { turn: { ...t, tries: t.tries + 1 }, wait: WAIT[t.tries] as number };
  const tried = [...t.tried, t.film.page], film = films.find((f) => !tried.includes(f.page));
  return film ? { turn: { film, tries: 0, tried }, wait: 0 } : null;
}

/** A valid live film enters the existing inline player once, not on every poll. */
export function autoTurn<F>(film: F | undefined, ready: boolean, playing: boolean, blocked: boolean): Turn<F> | null {
  return film && ready && !playing && !blocked ? begin(film) : null;
}
