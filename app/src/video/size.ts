import { useEffect, useSyncExternalStore } from 'react';
import { BackHandler, Platform } from 'react-native';
import { log } from '../trace/trace';
import * as ScreenOrientation from 'expo-screen-orientation';

/** in: its place in the page. full: the whole screen, turning with the way the phone is held, also when the phone's own rotation is off. */
export type Size = 'in' | 'full';
let now: Size = 'in';
const ears = new Set<() => void>();
// Android's SCREEN_ORIENTATION_SENSOR: follows the sensor and ignores the system's rotation lock.
const SENSOR = 4;
const turn = (s: Size) => {
  if (Platform.OS === 'web') return;
  const done = s === 'in' ? ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP)
    : Platform.OS === 'android' ? ScreenOrientation.lockPlatformAsync({ screenOrientationConstantAndroid: SENSOR }) : ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.ALL);
  void done.catch((e: unknown) => { log(s === 'full' ? 'WARN' : 'INFO', 'fullscreen', { status: 'TURN_FAILED', code: 'FULLSCREEN_FAILED', message: e instanceof Error ? e.message : String(e) }); });
};
export const setSize = (s: Size) => { if (s === now) return; turn(s); now = s; log('INFO', 'fullscreen', { status: s === 'full' ? 'ON' : 'OFF' }); ears.forEach((f) => f()); };
export const useSize = () => useSyncExternalStore((f) => { ears.add(f); return () => { ears.delete(f); }; }, () => now, () => now);

/** While a player is open: the phone's back button makes it small first, and leaving the player stands the screen up again. */
export function useSizeGuard(open = true): void {
  useEffect(() => {
    if (!open) return;
    const b = BackHandler.addEventListener('hardwareBackPress', () => { if (now === 'in') return false; setSize('in'); return true; });
    return () => { b.remove(); setSize('in'); };
  }, [open]);
}
