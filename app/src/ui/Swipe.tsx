import { useLayoutEffect, type ReactNode } from 'react';
import { useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { lands } from '../lib/swipe';
import { MS, SOFT } from './motion';

/** What stands under a row of choices follows the finger sideways and gives its place to the next one. */
export function Swipe<K extends string>({ keys, value, onChange, style, children }: { keys: K[]; value: K; onChange: (k: K) => void; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const { width } = useWindowDimensions(), x = useSharedValue(0), at = keys.indexOf(value), count = keys.length;
  const go = (to: number) => { const k = keys[to]; if (k !== undefined) onChange(k); else x.value = 0; };
  // One step back to the middle may be lost while the new content is being put in place, and would leave it off the screen. So the last pixel takes some frames.
  useLayoutEffect(() => { x.value = withSequence(withTiming(1, { duration: 0 }), withTiming(0, { duration: MS.sheet })); }, [value, x]);
  const pan = usePanGesture({
    enabled: count > 1, maxPointers: 1, activeOffsetX: [-18, 18], failOffsetY: [-12, 12],
    onUpdate: (e) => { 'worklet'; const to = at + (e.translationX > 0 ? 1 : -1); x.value = to < 0 || to >= count ? e.translationX * 0.18 : e.translationX; },
    onDeactivate: (e) => {
      'worklet';
      const to = lands(e.translationX, e.velocityX, width, at, count);
      if (!to) { x.value = withTiming(0, { duration: MS.swap, easing: SOFT }); return; }
      x.value = withTiming(to * width, { duration: MS.film }, (done) => { 'worklet'; if (done) scheduleOnRN(go, at + to); });
    },
  });
  const look = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return <GestureDetector gesture={pan}><Animated.View style={[style, look]}>{children}</Animated.View></GestureDetector>;
}
