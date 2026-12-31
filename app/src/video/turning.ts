/** How big the player is, and why. Pure, tested in test/turning.test.ts; size.ts runs it. */
export type Size = 'in' | 'full';
/** by: turning the phone made it big, or a hand on the button. held: made small while the phone lies sideways, so it waits for the phone to stand up. */
export type Look = { size: Size; by: 'turn' | 'hand'; held: boolean };
export const REST: Look = { size: 'in', by: 'hand', held: false };

/** The screen has turned. Sideways fills it; standing up gives the page back only when turning was what filled it. */
export function turned(now: Look, wide: boolean): Look {
  if (wide) return now.size === 'full' || now.held ? now : { size: 'full', by: 'turn', held: false };
  return now.size === 'full' && now.by === 'turn' ? REST : now;
}
/** The button, the phone's back button, or the player's own closing. */
export const pressed = (now: Look, size: Size, wide: boolean): Look => size === now.size ? now : { size, by: 'hand', held: size === 'in' && wide };
/** The phone is held upright, by its gravity: clearly more along its length than across it. A phone lying flat says nothing. */
export const upright = (p: { x: number; y: number }): boolean => Math.abs(p.y) > 0.5 && Math.abs(p.y) > Math.abs(p.x) * 1.5;
