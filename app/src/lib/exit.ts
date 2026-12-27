/** Leaving the app takes two presses on back, the second within this time. */
export const AGAIN = 2000;
let first = -Infinity;
const ears = new Set<() => void>();
/** A press on back with nowhere left to go back to. True: only the first one, stay. */
export function stay(now: number): boolean {
  const second = now - first >= 0 && now - first < AGAIN;
  first = second ? -Infinity : now;
  ears.forEach((f) => f());
  return !second;
}
/** The app waits for the second press. */
export const waiting = () => first !== -Infinity;
export const forget = () => { if (!waiting()) return; first = -Infinity; ears.forEach((f) => f()); };
export const onExit = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
