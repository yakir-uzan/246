import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import shapes from './shapes.json';
import { C, LTR } from './theme';

/** The language of the app: the three digits of the logo turn into a sign and back. */
type Shape = keyof typeof shapes;
type Act = 'pulse' | 'blink' | 'turn' | 'join' | 'bounce' | 'look' | 'shake' | 'sway';
type Script = { to: [Shape, Shape, Shape]; tint: string; act: Act };
const DIGITS: [Shape, Shape, Shape] = ['d2', 'd4', 'd6'];
export const MOODS = {
  recap: { to: ['d2', 'play', 'd6'], tint: C.blue, act: 'pulse' },
  live: { to: ['d2', 'play', 'd6'], tint: C.red, act: 'pulse' },
  offline: { to: ['d2', 'signal', 'd6'], tint: C.red, act: 'blink' },
  link: { to: ['hookA', 'bar', 'hookB'], tint: C.blue, act: 'join' },
  soon: { to: ['d2', 'glass', 'd6'], tint: '#ffc21a', act: 'turn' },
  search: { to: ['search', 'd4', 'd6'], tint: C.blue, act: 'look' },
  broken: { to: ['d2', 'cross', 'd6'], tint: C.red, act: 'shake' },
  empty: { to: ['d2', 'd4', 'd6'], tint: '#ffffff', act: 'bounce' },
  squad: { to: ['d2', 'shirt', 'd6'], tint: C.blue, act: 'sway' },
  stats: { to: ['d2', 'bars', 'd6'], tint: C.blue, act: 'pulse' },
  news: { to: ['page', 'd4', 'd6'], tint: C.blue, act: 'sway' },
} satisfies Record<string, Script>;
export type Mood = keyof typeof MOODS;

/** The second outline starts where it is nearest to the first, so points travel the short way. */
function pair(from: Shape, to: Shape): [number[], number[]] {
  const a = shapes[from], b = shapes[to], n = a.length / 2;
  if (from === to) return [a, a];
  let best = 0, least = Infinity;
  for (let k = 0; k < n; k++) {
    let sum = 0;
    for (let i = 0; i < n; i++) { const j = ((i + k) % n) * 2; sum += ((a[i * 2] ?? 0) - (b[j] ?? 0)) ** 2 + ((a[i * 2 + 1] ?? 0) - (b[j + 1] ?? 0)) ** 2; }
    if (sum < least) { least = sum; best = k; }
  }
  return [a, [...b.slice(best * 2), ...b.slice(0, best * 2)]];
}
const outline = (a: number[], b: number[], p: number) => {
  'worklet';
  let d = '';
  for (let i = 0; i < a.length; i += 2) {
    const x = (a[i] as number) + ((b[i] as number) - (a[i] as number)) * p, y = (a[i + 1] as number) + ((b[i + 1] as number) - (a[i + 1] as number)) * p;
    d += `${i ? 'L' : 'M'}${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;
  }
  return `${d}Z`;
};
const ease = (x: number) => { 'worklet'; const t = Math.min(1, Math.max(0, x)); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
/* One turn: digits, change, sign, change back. */
const TURN = 4.4, OUT = 0.6, IN = 1.15, BACK = 3.55, HOME = 4.1;
const STEP = 0.72, MOVE = 0.44;
/** One round of the loading mark, in milliseconds: from 246 back to 246. */
export const ROUND = STEP * 3000;
const signAt = (t: number) => { 'worklet'; return t < BACK ? ease((t - OUT) / (IN - OUT)) : 1 - ease((t - BACK) / (HOME - BACK)); };

const Line = Animated.createAnimatedComponent(Path);
const AP = 4, W = 36, H = 43.5, GAP = 39.6, ALL = 115.2;
type SlotProps = { i: number; k: number; t: SharedValue<number>; script?: Script };

function Slot({ i, k, t, script }: SlotProps) {
  const legs = useMemo(() => (script ? [pair(DIGITS[i] as Shape, script.to[i] as Shape)] : [0, 1, 2].map((n) => pair(DIGITS[(i + n) % 3] as Shape, DIGITS[(i + n + 1) % 3] as Shape))), [i, script]);
  const tint = script?.tint ?? '#ffffff', act = script?.act, moves = !!script && script.to[i] !== DIGITS[i];
  const props = useAnimatedProps(() => {
    if (act) { const p = signAt(t.value), [a, b] = legs[0] as [number[], number[]]; return { d: outline(a, b, p) }; }
    // Loading: every digit becomes the next one, each place a little after the one before it.
    const x = (t.value + STEP * 3 - i * 0.09) % (STEP * 3), n = Math.min(2, Math.floor(x / STEP)), [a, b] = legs[n] as [number[], number[]];
    return { d: outline(a, b, ease((x - n * STEP) / MOVE)) };
  });
  const colour = useAnimatedStyle(() => ({ opacity: signAt(t.value) }));
  const box = `${-AP} ${-AP} ${W + AP * 2} ${H + AP * 2}`;
  const style = useAnimatedStyle(() => {
    if (!act) return { opacity: 1, transform: [] };
    const p = signAt(t.value), u = Math.min(1, Math.max(0, (t.value - IN) / (BACK - IN))), wave = Math.sin(u * Math.PI * 4);
    if (!moves) return { opacity: 1 - 0.72 * p, transform: [] };
    let x = 0, y = 0, r = 0, z = 1, o = 1;
    if (act === 'pulse') z = 1 + 0.09 * Math.abs(wave);
    else if (act === 'blink') o = 1 - 0.7 * Math.abs(wave);
    else if (act === 'turn') r = 180 * ease((u - 0.3) / 0.4);
    else if (act === 'join') { x = (i === 0 ? -1 : i === 2 ? 1 : 0) * 7 * Math.abs(wave) * k; if (i === 1) o = 1 - 0.75 * Math.abs(wave); }
    else if (act === 'look') { x = 4 * wave * k; y = 3 * (1 - Math.cos(u * Math.PI * 4)) * -0.5 * k; }
    else if (act === 'shake') x = 4 * Math.sin(u * Math.PI * 10) * Math.max(0, 1 - u * 2) * k;
    else r = 8 * wave;
    return { opacity: o, transform: [{ translateX: x }, { translateY: y }, { rotate: `${r}deg` }, { scale: z }] };
  });
  return (
    // rtl-ok: the logo reads 2, 4, 6 from the left in every language
    <Animated.View style={[{ position: 'absolute', left: (i * GAP - AP) * k, top: -AP * k, width: (W + AP * 2) * k, height: (H + AP * 2) * k }, style]}>
      <Svg width="100%" height="100%" viewBox={box}><Line animatedProps={props} fill="#ffffff" /></Svg>
      {moves && tint !== '#ffffff' ? <Animated.View style={[StyleSheet.absoluteFill, colour]}><Svg width="100%" height="100%" viewBox={box}><Line animatedProps={props} fill={tint} /></Svg></Animated.View> : null}
    </Animated.View>
  );
}
/** The live ball. It rests in the 6, follows it while loading, and jumps out of it when there is nothing on. */
const BX = 18, BY = 25.65, BR = 5.4;
function Ball({ k, t, script }: { k: number; t: SharedValue<number>; script?: Script }) {
  const act = script?.act, gone = !!script && script.to[2] !== 'd6';
  const style = useAnimatedStyle(() => {
    if (!act) {
      const n = Math.min(2, Math.floor(t.value / STEP)), p = ease((t.value - n * STEP) / MOVE), from = 2 - n, to = (from + 2) % 3;
      return { opacity: 1, transform: [{ translateX: (from + (to - from) * p) * GAP * k }, { translateY: -26 * Math.sin(p * Math.PI) * k }] };
    }
    const p = signAt(t.value), u = Math.min(1, Math.max(0, (t.value - IN) / (BACK - IN)));
    const y = act === 'bounce' ? -34 * Math.abs(Math.sin(u * Math.PI * 3)) * (1 - 0.35 * u) * k : 0;
    return { opacity: gone ? 1 - p : act === 'bounce' ? 1 : 1 - 0.72 * p, transform: [{ translateX: 2 * GAP * k }, { translateY: y }] };
  });
  // rtl-ok: the logo reads 2, 4, 6 from the left in every language
  return <Animated.View style={[{ position: 'absolute', left: (BX - BR) * k, top: (BY - BR) * k, width: BR * 2 * k, height: BR * 2 * k, borderRadius: BR * k, backgroundColor: C.red }, style]} />;
}
/** width: of the whole logo. Without a mood it is the loading mark. */
export function Morph({ mood, width = 128, front = true, once }: { mood?: Mood; width?: number; /** Rests while its screen is behind another one. */ front?: boolean; /** One round, and it stays on 246. */ once?: boolean }) {
  const k = width / ALL, still = useReducedMotion(), script: Script | undefined = mood ? MOODS[mood] : undefined, long = script ? TURN : STEP * 3;
  const t = useSharedValue(0);
  useEffect(() => {
    if (still) { t.value = script ? IN : 0; return; }
    if (!front) return;
    t.value = 0;
    const round = withTiming(long, { duration: long * 1000, easing: Easing.linear });
    t.value = once ? round : withRepeat(round, -1, false);
    return () => cancelAnimation(t);
  }, [front, long, once, script, still, t]);
  return <View accessible={false} importantForAccessibility="no-hide-descendants" style={[LTR, { width, height: H * k }]}>{[0, 1, 2].map((i) => <Slot key={`${mood ?? 'busy'}${i}`} i={i} k={k} t={t} script={script} />)}<Ball k={k} t={t} script={script} /></View>;
}
