import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { Morph, ROUND } from './Morph';
import { MS, SOFT } from './motion';
import { C } from './theme';

/** The mark in assets/splash.png, as the phone draws it (app.json: imageWidth 160), so the still picture turns into the moving one in its place. */
const STILL = 131.25, WIDTH = 168;
const GROW = 500;

/** The opening: one round of the logo over the app, which loads underneath in the meantime. */
export function Opening() {
  const [step, setStep] = useState<'still' | 'play' | 'done'>('still'), calm = useReducedMotion();
  const size = useSharedValue(STILL / WIDTH), seen = useSharedValue(1);
  useEffect(() => {
    if (step !== 'play') return;
    const round = calm ? 600 : ROUND;
    if (!calm) size.value = withTiming(1, { duration: GROW, easing: SOFT });
    seen.value = withDelay(round, withTiming(0, { duration: MS.sheet, easing: SOFT }));
    const t = setTimeout(() => setStep('done'), round + MS.sheet + 60);
    return () => clearTimeout(t);
  }, [step, calm, size, seen]);
  const page = useAnimatedStyle(() => ({ opacity: seen.value })), mark = useAnimatedStyle(() => ({ transform: [{ scale: size.value }] }));
  if (step === 'done') return null;
  // The phone's own picture leaves only once this one is in its place.
  const placed = () => { void SplashScreen.hideAsync().catch(() => {}).then(() => setStep((s) => (s === 'still' ? 'play' : s))); };
  return (
    <Animated.View onLayout={placed} accessibilityLabel="246" accessibilityRole="image" accessible style={[StyleSheet.absoluteFill, s.page, page]}>
      <Animated.View style={mark}><Morph once width={WIDTH} front={step === 'play'} /></Animated.View>
    </Animated.View>
  );
}
const s = StyleSheet.create({ page: { backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' } });
