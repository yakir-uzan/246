import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Modal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { cubicBezier, Easing, FadeIn, FadeOut, Keyframe, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** How everything in the app moves: starts at once, lands softly, never bounces. The one place for times and curves. */
export const MS = { press: 160, swap: 260, sheet: 320, out: 190, film: 120 } as const;
const CURVE = [0.22, 1, 0.36, 1] as const;
export const SOFT = Easing.bezier(...CURVE);
/** For a style that changes with the state: names what moves, the rest is the same everywhere. */
export const soft = (what: ('opacity' | 'transform' | 'backgroundColor' | 'borderColor')[], ms: number = MS.swap) => ({ transitionProperty: what, transitionDuration: ms, transitionTimingFunction: cubicBezier(...CURVE) });

/** Arrivals, as a style: the content itself is fully there, and the movement only passes over it. `entering` hides the content first and now and then never shows it (seen on a phone after swipes), so whole parts of a screen arrive only this way. */
const arrive = (by: { translateX: number } | { translateY: number } = { translateY: 0 }, wait = 0) => ({ animationName: { from: { opacity: 0, transform: [by] }, to: { opacity: 1, transform: ['translateX' in by ? { translateX: 0 } : { translateY: 0 }] } }, animationDuration: MS.swap, animationDelay: wait, animationFillMode: 'backwards' as const, animationTimingFunction: cubicBezier(...CURVE) });
export const come = arrive(), rise = arrive({ translateY: 12 }), /** Only when there is something to wait for. */ late = arrive(undefined, 150);
// rtl-ok: a physical shift; what comes next in Hebrew arrives from the left
const next = arrive({ translateX: -18 }), back = arrive({ translateX: 18 });

/** Coming and going of a small thing over a picture. */
export const COME = FadeIn.duration(MS.swap).easing(SOFT), GO = FadeOut.duration(MS.out);
/** The same, from a little below. */
export const RISE = new Keyframe({ 0: { opacity: 0, transform: [{ translateY: 12 }] }, 100: { opacity: 1, transform: [{ translateY: 0 }], easing: SOFT } }).duration(MS.swap);

/** One content instead of another, in the same place. at: its place in the row of choices, so it arrives from its own side. The first content is simply there. */
export function Swap({ view, at = 0, style, children }: { view: string | number; at?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const was = useRef<{ view: string | number; at: number; enter?: typeof come }>({ view, at }).current;
  if (was.view !== view) { was.enter = at === was.at ? come : at > was.at ? next : back; was.view = view; was.at = at; }
  return <Animated.View key={view} style={[style, was.enter]}>{children}</Animated.View>;
}

/** A part that opens and closes in its place, and pushes what is under it gently. now: another look of the same open part, with another height. */
export function Fold({ open = true, now, children }: { open?: boolean; now?: string | number | boolean; children: ReactNode }) {
  const was = useRef({ open, now }).current, tall = useRef(0), base = useRef(0);
  const [held, setHeld] = useState(!open), [on, setOn] = useState(open), h = useSharedValue(0);
  if (was.open !== open || was.now !== now) {
    base.current = was.open ? tall.current : 0;
    was.open = open; was.now = now;
    if (!held) setHeld(true);
    if (open && !on) setOn(true);
  }
  useEffect(() => {
    if (open) { if (held && on && tall.current) h.value = withTiming(tall.current, { duration: MS.swap, easing: SOFT }); return; }
    h.value = withTiming(0, { duration: MS.swap, easing: SOFT });
    const t = setTimeout(() => { tall.current = 0; setOn(false); }, MS.swap + 40);
    return () => clearTimeout(t);
  }, [open, h]); // the height of new content is followed by onLayout
  const box = useAnimatedStyle(() => (held ? { height: h.value } : {}), [held]);
  if (!on) return null;
  return (
    <Animated.View pointerEvents={open ? 'auto' : 'none'} style={[held && { height: base.current, overflow: 'hidden' }, box]}>
      <View style={held ? s.free : undefined} onLayout={(e) => { tall.current = e.nativeEvent.layout.height; if (!held) h.value = tall.current; else if (open) h.value = withTiming(tall.current, { duration: MS.swap, easing: SOFT }); }}>{children}</View>
    </Animated.View>
  );
}

/** Half a turn of a small arrow, for a part that folds. */
export const Turn = ({ on, children }: { on: boolean; children: ReactNode }) => <Animated.View style={[{ transform: [{ rotate: on ? '180deg' : '0deg' }] }, soft(['transform'])]}>{children}</Animated.View>;

/** A part that comes down from the bar above it and lies over the list, which stays where it was. A touch outside, or back, closes it. */
export function Drop({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const [up, setUp] = useState(open), t = useSharedValue(0), close = useRef(onClose);
  close.current = onClose;
  if (open && !up) setUp(true);
  useEffect(() => {
    t.value = withTiming(open ? 1 : 0, { duration: open ? MS.swap : MS.out, easing: SOFT });
    if (open) { const b = BackHandler.addEventListener('hardwareBackPress', () => { close.current(); return true; }); return () => b.remove(); }
    const x = setTimeout(() => setUp(false), MS.out + 30);
    return () => clearTimeout(x);
  }, [open, t]);
  const box = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: (t.value - 1) * 28 }] }));
  if (!up) return null;
  return (
    <View pointerEvents={open ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, s.drop]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="סגירה" />
      <Animated.View style={box}>{children}</Animated.View>
    </View>
  );
}

/** Everything that opens over the page. The dark comes in, the box rises into its place; a touch outside closes it. */
export function Sheet({ open, onClose, over, children }: { open: boolean; onClose: () => void; /** The room around the box. */ over?: StyleProp<ViewStyle>; children: ReactNode }) {
  const [up, setUp] = useState(open), t = useSharedValue(0), kept = useRef(children);
  // While it leaves, it still shows what it showed.
  if (open) kept.current = children;
  if (open && !up) setUp(true);
  useEffect(() => {
    t.value = withTiming(open ? 1 : 0, { duration: open ? MS.sheet : MS.out, easing: SOFT });
    if (open) return;
    const x = setTimeout(() => setUp(false), MS.out + 30);
    return () => clearTimeout(x);
  }, [open, t]);
  const dark = useAnimatedStyle(() => ({ opacity: t.value })), box = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: (1 - t.value) * 22 }, { scale: 0.96 + t.value * 0.04 }] }));
  if (!up) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <Animated.View style={[StyleSheet.absoluteFill, s.dark, dark]} />
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="סגירה" />
      <Animated.View pointerEvents="box-none" style={[s.over, over, box]}>{kept.current}</Animated.View>
    </Modal>
  );
}
const s = StyleSheet.create({ drop: { overflow: 'hidden' }, free: { position: 'absolute', top: 0, start: 0, end: 0 }, dark: { backgroundColor: '#000000b3' }, over: { flex: 1, justifyContent: 'center', padding: 22 } });
