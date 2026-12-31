import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { scrollTo, useAnimatedRef, useAnimatedStyle, useFrameCallback, useScrollOffset, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { moved, slot } from '../lib/order';
import { MS, SOFT } from './motion';
import { LTR } from './theme';

type Spots = Record<string, { x: number; w: number }>;
type Move = { spots: SharedValue<Spots>; order: SharedValue<string[]>; /** What is under the finger, and where its near end is now. */ held: SharedValue<string | null>; at: SharedValue<number> };
const go = { duration: MS.swap, easing: SOFT };
const lift = () => { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); };
const pass = () => { void Haptics.selectionAsync().catch(() => {}); };

type Props<K extends string> = {
  keys: K[]; value: K; render: (k: K) => ReactNode;
  /** The sign of the chosen one. It glides from place to place. */ mark: StyleProp<ViewStyle>;
  /** The mark is this much shorter than the thing, at both ends. */ inset?: number;
  /** Slides sideways when there is no room. */ scroll?: boolean;
  gap?: number; row?: StyleProp<ViewStyle>; cell?: StyleProp<ViewStyle>;
  /** A long press lifts a thing and it can be dragged to another place. */ onOrder?: (keys: K[]) => void;
  /** How many at the start never move. */ pin?: number;
};
/** The one row of choices in the app: tabs, pills, sides and channels. */
export function Strip<K extends string>({ keys, value, render, mark, inset = 0, scroll, gap = 0, row, cell, onOrder, pin = 0 }: Props<K>) {
  // A drag moves things only by their drawing, so nothing jumps when it ends: they stay in the tree as they were first laid out.
  const base = useRef(keys), all = useRef<Spots>({}), ids = keys.join('\n');
  if (base.current.length !== keys.length || keys.some((k) => !base.current.includes(k))) base.current = keys;
  const spots = useSharedValue<Spots>({}), order = useSharedValue<string[]>(keys), held = useSharedValue<string | null>(null), at = useSharedValue(0), chosen = useSharedValue<string>(value), ready = useSharedValue(false);
  const m = useRef<Move>({ spots, order, held, at }).current;
  useEffect(() => { order.value = ids.split('\n'); }, [ids, order]);
  useEffect(() => { chosen.value = value; }, [value, chosen]);
  const spot = useCallback((k: string, x: number, w: number) => { all.current = { ...all.current, [k]: { x, w } }; spots.value = all.current; }, [spots]);

  const box = useAnimatedRef<Animated.ScrollView>(), off = useScrollOffset(scroll ? box : null), wide = useSharedValue(0), finger = useSharedValue(0), last = useSharedValue(0);
  // The chosen one is never left outside the screen.
  useEffect(() => {
    const p = all.current[value];
    if (scroll && p && wide.value) box.current?.scrollTo({ x: Math.max(0, slot(order.value, all.current, value, gap) + p.w / 2 - wide.value / 2), animated: true });
  }, [value]); // only a new choice moves the row
  const place = () => {
    'worklet';
    const k = held.value;
    if (k === null) return;
    const w = spots.value[k]?.w ?? 0, next = moved(order.value, spots.value, k, at.value + w / 2, gap, pin);
    if (next.join() !== order.value.join()) { order.value = next; scheduleOnRN(pass); }
  };
  // Held at the edge, the row runs under the finger.
  const run = useFrameCallback(() => {
    if (held.value === null) return;
    const by = off.value - last.value;
    last.value = off.value;
    if (by) { at.value += by; place(); }
    const v = finger.value < 46 ? -7 : finger.value > wide.value - 46 ? 7 : 0;
    if (v) scrollTo(box, off.value + v, 0, false);
  }, false);
  const save = (l: string[]) => onOrder?.(l as K[]);
  const drag: Drag = {
    start: (k, x) => { 'worklet'; at.value = slot(order.value, spots.value, k, gap); finger.value = x; last.value = off.value; held.value = k; scheduleOnRN(lift); scheduleOnRN(run.setActive, true); },
    move: (x) => { 'worklet'; at.value += x - finger.value; finger.value = x; place(); },
    end: () => { 'worklet'; if (held.value === null) return; held.value = null; scheduleOnRN(run.setActive, false); scheduleOnRN(save, order.value); },
  };

  const sign = useAnimatedStyle(() => {
    const k = chosen.value, p = spots.value[k];
    if (!p) return { opacity: 0, width: 0, transform: [{ translateX: 0 }] };
    const x = held.value === k ? at.value : slot(order.value, spots.value, k, gap), first = !ready.value;
    if (first) ready.value = true;
    return { opacity: 1, width: first ? p.w - inset * 2 : withTiming(p.w - inset * 2, go), transform: [{ translateX: first || held.value === k ? x + inset : withTiming(x + inset, go) }] };
  });
  const inner = (
    <>
      {/* First, so it lies under the words. rtl-ok: placed by measured, physical places */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, LTR]}><Animated.View style={[s.mark, mark, sign]} /></View>
      {base.current.map((k) => <Cell key={k} k={k} m={m} gap={gap} style={cell} spot={spot} drag={onOrder && base.current.indexOf(k) >= pin ? drag : undefined}>{render(k)}</Cell>)}
    </>
  );
  if (!scroll) return <View style={[s.row, row]}>{inner}</View>;
  return <Animated.ScrollView ref={box} horizontal showsHorizontalScrollIndicator={false} onLayout={(e) => { wide.value = e.nativeEvent.layout.width; }} style={s.still} contentContainerStyle={row}>{inner}</Animated.ScrollView>;
}

type Drag = { start: (k: string, x: number) => void; move: (x: number) => void; end: () => void };
type CellProps = { k: string; m: Move; gap: number; style?: StyleProp<ViewStyle>; spot: (k: string, x: number, w: number) => void; drag?: Drag; children: ReactNode };
function Cell({ k, m, gap, style, spot, drag, children }: CellProps) {
  const look = useAnimatedStyle(() => {
    const p = m.spots.value[k], up = m.held.value === k;
    if (!p) return { zIndex: 0, transform: [{ translateX: 0 }, { scale: 1 }] };
    return { zIndex: up ? 2 : 0, transform: [{ translateX: up ? m.at.value - p.x : withTiming(slot(m.order.value, m.spots.value, k, gap) - p.x, go) }, { scale: withTiming(up ? 1.07 : 1, go) }] };
  });
  return <Animated.View onLayout={(e) => spot(k, e.nativeEvent.layout.x, e.nativeEvent.layout.width)} style={[style, look]}>{drag ? <Held k={k} drag={drag}>{children}</Held> : children}</Animated.View>;
}
function Held({ k, drag, children }: { k: string; drag: Drag; children: ReactNode }) {
  const pan = usePanGesture({
    activateAfterLongPress: 280,
    onActivate: (e) => { 'worklet'; drag.start(k, e.absoluteX); },
    onUpdate: (e) => { 'worklet'; drag.move(e.absoluteX); },
    onFinalize: () => { 'worklet'; drag.end(); },
  });
  return <GestureDetector gesture={pan}><View>{children}</View></GestureDetector>;
}
// rtl-ok: physical start of the measured places
const s = StyleSheet.create({ row: { flexDirection: 'row' }, still: { flexGrow: 0, flexShrink: 0 }, mark: { position: 'absolute', left: 0 } });
