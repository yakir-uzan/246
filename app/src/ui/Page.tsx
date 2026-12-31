import { createContext, useContext, useMemo, useRef, useEffect, type ComponentRef, type ReactNode } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BASKETBALL, heroColors } from '../lib/game';
import { Back, Ball, Basket } from './Icon';
import { goBack, IconButton, Tabs } from './kit';
import { Swap } from './motion';
import { Swipe } from './Swipe';
import { T } from './T';
import { C } from './theme';

/** What a list of days needs from the page around it: where to open, and when an end is near. */
type Ends = { older: () => void; newer: () => void };
type PageApi = { /** Opens the page with this place of its content right under the whole head. */ place: (y: number) => void; /** The next growth is above the screen. */ above: () => void; ends: (e: Ends | null) => void };
const Ctx = createContext<PageApi>({ place: () => {}, above: () => {}, ends: () => {} });
export const usePage = () => useContext(Ctx);

const TABS = 38;
type Props<K extends string> = {
  color?: string; sport?: number; name: string; sub?: string; picture: (small: boolean) => ReactNode; /** The height of the large picture. */ tall: number;
  tabs: { k: K; t: string; dot?: boolean }[]; tab: K; onTab: (k: K) => void; actions?: ReactNode;
  /** A second line of choices under the head, with its height. */ bar?: ReactNode; barH?: number;
  /** Changes with whatever is shown below the head; the new content starts from its top. */ view: string;
  /** All the places a sideways finger passes through, when a tab holds more choices of its own. */ way?: { keys: string[]; at: string; go: (k: string) => void };
  /** The content is days that also load upwards. */ days?: boolean; children: ReactNode;
};
/** The page of a team, a player or a competition: a coloured head that shrinks to one line and keeps its tabs. */
export function Page<K extends string>({ color, sport, name, sub, picture, tall, tabs, tab, onTab, actions, bar, barH = 0, view, way, days, children }: Props<K>) {
  const { top, bottom } = useSafeAreaInsets();
  const strip = tabs.length > 1 ? TABS : 0, full = 8 + tall + 5 + 21 + (sub ? 16 : 0) + 6 + strip, range = full - 44 - strip, roof = top + full + barH;
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const y = useRef(new Animated.Value(0)).current, base = useRef(new Animated.Value(0)).current;
  const at = useRef({ roof, y: 0, base: 0, box: 0, all: 0, above: false, want: null as number | null, ends: null as Ends | null }).current;
  at.roof = roof;
  const rebase = (v: number) => { at.base = v; base.setValue(v); };

  const api = useMemo<PageApi>(() => {
    const settle = () => {
      if (at.want === null || !at.box || !at.all) return;
      const to = Math.max(0, Math.min(at.want, at.all - at.box));
      at.want = null; rebase(to);
      ref.current?.scrollTo({ y: to, animated: false });
    };
    return { place: (to) => { at.want = to - at.roof; requestAnimationFrame(settle); }, above: () => { at.above = true; }, ends: (e) => { at.ends = e; } };
  }, []); // the refs and values above never change

  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const shrunk = Math.max(0, Math.min(at.y - at.base, range));
    rebase(0);
    ref.current?.scrollTo({ y: shrunk, animated: false });
  }, [view]);

  const onScroll = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { y } } }], {
    useNativeDriver: true,
    listener: (e: { nativeEvent: { contentOffset: { y: number } } }) => {
      at.y = e.nativeEvent.contentOffset.y;
      if (at.want !== null || !at.ends) return;
      if (at.y < 500) at.ends.older();
      if (at.y > at.all - at.box - 700) at.ends.newer();
    },
  }), []);
  const gone = Animated.subtract(y, base).interpolate({ inputRange: [0, range], outputRange: [0, 1], extrapolate: 'clamp' });
  const shift = gone.interpolate({ inputRange: [0, 1], outputRange: [0, -range] });
  const Sport = sport === BASKETBALL ? Basket : Ball;
  return (
    <Ctx.Provider value={api}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Swipe keys={way?.keys ?? tabs.map((x) => x.k as string)} value={way?.at ?? tab} onChange={(k) => (way ? way.go(k) : onTab(k as K))} style={{ flex: 1 }}><Animated.ScrollView ref={ref} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} maintainVisibleContentPosition={days ? { minIndexForVisible: 0 } : undefined}
          onLayout={(e) => { at.box = e.nativeEvent.layout.height; }}
          onContentSizeChange={(_, h) => { if (at.above && h > at.all) { at.above = false; rebase(at.base + h - at.all); } at.all = h; }}
          contentContainerStyle={{ paddingTop: roof, paddingBottom: bottom + 20 }}>{days ? children : <Swap view={view} at={way ? way.keys.indexOf(way.at) : tabs.findIndex((x) => x.k === tab)}>{children}</Swap>}</Animated.ScrollView></Swipe>
        <Animated.View style={[s.head, { transform: [{ translateY: shift }] }]}>
          <LinearGradient colors={heroColors(color)} style={{ height: top + full, paddingTop: top, overflow: 'hidden' }}>
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>{MARKS.map(([x, v, z], i) => <View key={i} style={[s.mark, { start: `${x}%`, top: top + v }]}><Sport size={z} /></View>)}</View>
            <Animated.View style={[s.big, { opacity: gone.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>
              <View style={{ height: tall, justifyContent: 'center' }}>{picture(false)}</View>
              <T size={15.5} lh={21} center numberOfLines={1} style={{ marginTop: 5 }}>{name}</T>{sub ? <T size={12} lh={16} center numberOfLines={1}>{sub}</T> : null}
            </Animated.View>
            {strip ? <View style={{ height: TABS }}><Tabs items={tabs} value={tab} onChange={onTab} onColor /></View> : null}
          </LinearGradient>
          {bar ? <View style={{ height: barH, backgroundColor: C.bg }}>{bar}</View> : null}
        </Animated.View>
        <View pointerEvents="box-none" style={[s.line, { top }]}>
          <View style={s.acts}>{actions}</View>
          <Animated.View pointerEvents="none" style={[s.small, { opacity: gone.interpolate({ inputRange: [0.6, 1], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>{picture(true)}<T size={15} lh={20} numberOfLines={1} style={{ flexShrink: 1 }}>{name}</T></Animated.View>
          <View style={s.acts}><View style={{ flex: 1 }} /><IconButton label="חזרה" onPress={goBack}><Back size={24} sw={2.2} /></IconButton></View>
        </View>
      </View>
    </Ctx.Provider>
  );
}
/* Faint balls behind the head: place across, place down, size. */
const MARKS = [[4, 58, 62], [22, -6, 40], [66, 62, 46], [80, 8, 74]] as const;
const s = StyleSheet.create({
  head: { position: 'absolute', top: 0, start: 0, end: 0 }, mark: { position: 'absolute', opacity: 0.07 },
  big: { flex: 1, paddingTop: 8, paddingHorizontal: 90, alignItems: 'center' },
  line: { position: 'absolute', start: 0, end: 0, height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4 }, acts: { width: 92, flexDirection: 'row' },
  small: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
