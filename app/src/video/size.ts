import { useEffect, useSyncExternalStore } from 'react';
import { BackHandler, Platform } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';

/** in: its place in the page. full: the whole screen, upright. side: the whole screen, lying down, also when the phone's own rotation is off. */
export type Size = 'in' | 'full' | 'side';
let now: Size = 'in';
const ears = new Set<() => void>();
const turn = (s: Size) => { if (Platform.OS !== 'web') void ScreenOrientation.lockAsync(s === 'side' ? ScreenOrientation.OrientationLock.LANDSCAPE : ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {}); };
export const setSize = (s: Size) => { if (s === now) return; if ((s === 'side') !== (now === 'side')) turn(s); now = s; ears.forEach((f) => f()); };
export const useSize = () => useSyncExternalStore((f) => { ears.add(f); return () => { ears.delete(f); }; }, () => now, () => now);

/** While a player is open: the phone's back button makes it small first, and leaving the player stands the screen up again. */
export function useSizeGuard(): void {
  useEffect(() => {
    const b = BackHandler.addEventListener('hardwareBackPress', () => { if (now === 'in') return false; setSize('in'); return true; });
    return () => { b.remove(); setSize('in'); };
  }, []);
}
