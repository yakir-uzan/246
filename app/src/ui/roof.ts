import { useCallback, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { makeMutable, withTiming } from 'react-native-reanimated';
import { roofAt, roofMove } from '../lib/swipe';
import { MS, SOFT } from './motion';

/** The bar at the bottom of the app: 1 is there, 0 has stepped aside. */
export const navShown = makeMutable(1);
const nav = (on: boolean) => { navShown.value = withTiming(on ? 1 : 0, { duration: MS.swap, easing: SOFT }); };

/** The bars of a main screen make room for its list. away goes to the TopBar, onScroll to the list. */
export function useRoof() {
  const [away, setAway] = useState(false), at = useRef(roofAt());
  const show = useCallback(() => { at.current = { ...at.current, away: false, sum: 0, until: 0 }; setAway(false); nav(true); }, []);
  useFocusEffect(useCallback(() => show, [show]));
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const was = at.current.away;
    at.current = roofMove(at.current, e.nativeEvent.contentOffset.y, Date.now());
    if (at.current.away !== was) { setAway(at.current.away); nav(!at.current.away); }
  }, []);
  return { away, onScroll, show };
}
