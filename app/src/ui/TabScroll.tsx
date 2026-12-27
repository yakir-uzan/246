import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { COME, Swap } from './motion';

/** A page with a head that scrolls away, a bar that stays, and tabs. Changing the tab keeps the head's place but starts the tab from its top.
 *  full: the bar is showing something over the whole screen; everything else steps aside without being taken down.
 *  roof: the colour behind the phone's clock.
 *  mini: a short head that comes down once the full one has left. stick: false lets the bar leave with the page. */
export function TabScroll({ tab, at, head, bar, children, roof = '#000000', full = false, mini, stick = true }: { tab: string; /** The tab's place among the tabs. */ at: number; head: ReactNode; bar: ReactNode; children: ReactNode; roof?: string; full?: boolean; mini?: ReactNode; stick?: boolean }) {
  const { top, bottom } = useSafeAreaInsets();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null), y = useRef(0), headH = useRef(0), first = useRef(true);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (y.current > headH.current) ref.current?.scrollTo({ y: headH.current, animated: false });
  }, [tab]);
  useEffect(() => { if (full) ref.current?.scrollTo({ y: 0, animated: false }); }, [full]);
  return (
    <View style={{ flex: 1, backgroundColor: '#000000' }}>
      <View style={{ height: full ? 0 : top, backgroundColor: roof }} />
      <ScrollView ref={ref} scrollEnabled={!full} stickyHeaderIndices={stick ? [1] : []} showsVerticalScrollIndicator={false} scrollEventThrottle={32} onScroll={(e) => { y.current = e.nativeEvent.contentOffset.y; if (mini) setGone(y.current > headH.current - 24); }} contentContainerStyle={{ paddingBottom: full ? 0 : bottom + 20 }}>
        <View style={full ? s.off : undefined} onLayout={(e) => { if (!full) headH.current = e.nativeEvent.layout.height; }}>{head}</View>
        <View>{bar}</View>
        <View style={full ? s.off : s.page}><Swap view={tab} at={at}>{children}</Swap></View>
      </ScrollView>
      {mini && gone && !full ? <Animated.View entering={COME} style={[s.mini, { top }]}>{mini}</Animated.View> : null}
    </View>
  );
}
const s = StyleSheet.create({ mini: { position: 'absolute', start: 0, end: 0, backgroundColor: '#000' }, off: { display: 'none' }, page: { minHeight: 600 } });
