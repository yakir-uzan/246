import { useEffect, useSyncExternalStore } from 'react';
import { BackHandler, Dimensions, Platform } from 'react-native';
import { log } from '../trace/trace';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Accelerometer } from 'expo-sensors';
import { pressed, REST, turned, upright, type Look, type Size } from './turning';

/** in: its place in the page. full: the whole screen.
 *  While a player is open the screen turns with the way the phone is held, also when the phone's own rotation is off, and sideways is always full. */
export type { Size } from './turning';
let now: Look = REST;
/** How many players are open. Without one the app stands upright. */
let open = 0;
const ears = new Set<() => void>();
// Android's SCREEN_ORIENTATION_SENSOR: follows the sensor and ignores the system's rotation lock.
const SENSOR = 4;
const wide = () => { const w = Dimensions.get('window'); return w.width > w.height; };

let free = false;
/** Lets the screen turn, or stands it up. */
function follow() {
  const next = now.size === 'full' || (open > 0 && !now.held);
  if (Platform.OS === 'web' || next === free) return;
  free = next;
  const done = !next ? ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
    : Platform.OS === 'android' ? ScreenOrientation.lockPlatformAsync({ screenOrientationConstantAndroid: SENSOR }) : ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.ALL);
  void done.catch((e: unknown) => { log(next ? 'WARN' : 'INFO', 'fullscreen', { status: 'TURN_FAILED', code: 'FULLSCREEN_FAILED', message: e instanceof Error ? e.message : String(e) }); });
}
let waiting: { remove: () => void } | null = null;
/** The gravity is read only between making the player small sideways and standing the phone up. */
function wait() {
  if (!now.held) { waiting?.remove(); waiting = null; return; }
  if (waiting) return;
  Accelerometer.setUpdateInterval(300);
  waiting = Accelerometer.addListener((p) => { if (upright(p)) become({ ...now, held: false }); });
}
function become(next: Look) {
  if (next === now) return;
  const was = now;
  now = next;
  follow(); wait();
  if (was.size === next.size) return;
  log('INFO', 'fullscreen', { status: next.size === 'full' ? 'ON' : 'OFF', reason: next.by });
  ears.forEach((f) => f());
}
export const setSize = (s: Size) => become(pressed(now, s, open > 0 && Platform.OS !== 'web' && wide()));
export const useSize = () => useSyncExternalStore((f) => { ears.add(f); return () => { ears.delete(f); }; }, () => now.size, () => now.size);

/** While a player is open: turning the phone fills the screen, the phone's back button makes it small first, and leaving the player stands the screen up again. */
export function useSizeGuard(on = true): void {
  useEffect(() => {
    if (!on) return;
    const web = Platform.OS === 'web';
    const turn = () => { if (!web) become(turned(now, wide())); };
    open += 1;
    follow(); turn();
    const d = Dimensions.addEventListener('change', turn);
    const b = BackHandler.addEventListener('hardwareBackPress', () => { if (now.size === 'in') return false; setSize('in'); return true; });
    return () => { d.remove(); b.remove(); open -= 1; if (!open) { become(REST); follow(); } };
  }, [on]);
}
